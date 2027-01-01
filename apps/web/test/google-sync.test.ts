import {afterEach,expect,test,vi} from "vitest";
import {testApi} from "./setup";
import {collect,dayBounds,GOOGLE_SCOPES,seal,unseal,scheduledSync} from "../worker/lib/google-sync";
import {todayIn,addDays} from "../worker/lib/dates";
const t=testApi();
const setup=()=>{t.env.GOOGLE_CLIENT_ID="client";t.env.GOOGLE_CLIENT_SECRET="secret";t.env.GOOGLE_TOKEN_KEY="ab".repeat(32)};
afterEach(()=>vi.unstubAllGlobals());
test("timezone boundaries are local, including DST",()=>{
  expect(dayBounds("2027-01-01","Asia/Ulaanbaatar").map(t=>new Date(t).toISOString())).toEqual(["2026-12-31T16:00:00.000Z","2027-01-01T16:00:00.000Z"]);
  const [a,b]=dayBounds("2026-03-08","America/New_York");expect(b-a).toBe(23*3600000);
});
test("encryption binds refresh token to account",()=>{
  setup();const c=seal(t.env,"a","refresh");
  expect(c).not.toContain("refresh");
  expect(unseal(t.env,"a",c)).toBe("refresh");
  expect(()=>unseal(t.env,"b",c)).toThrow();
});
test("no consent, no sync; production config required",async()=>{
  const token=(await t.register()).access_token;
  expect((await t.call("GET","/google/status",{token})).body).toMatchObject({configured:false,connected:false});
  expect((await t.call("POST","/google/connect",{token,body:{sources:["calendar"]}})).status).toBe(503);
  setup();
  expect((await t.call("POST","/google/sync",{token,body:{date:todayIn("Asia/Ulaanbaatar")}})).status).toBe(409);
});
test("collection deduplicates pages by traversal, filters times, excludes sensitive fields",async()=>{
  const mock=vi.fn(async (input:string)=>{
    const u=new URL(input);
    if(u.hostname==="www.googleapis.com")return Response.json({items:[{status:"confirmed",start:{dateTime:"2026-12-31T15:00:00Z"},end:{dateTime:"2026-12-31T17:00:00Z"}},{status:"cancelled"},{start:{date:"2027-01-01"},end:{date:"2027-01-02"}}]});
    if(u.hostname==="gmail.googleapis.com"){
      expect(u.searchParams.get("fields")).toBe("nextPageToken,messages(id)");
      if(u.searchParams.get("pageToken")==="next")return Response.json({messages:[{id:"second"}]});
      return Response.json({messages:[{id:"first"}],nextPageToken:"next"});
    }
    if(u.pathname.includes("/users/"))return Response.json({items:[{id:"list"}]});
    return Response.json({items:[{status:"completed",completed:"2027-01-01T00:00:00Z"},{status:"completed",completed:"2027-01-01T16:00:00Z"}]});
  });
  vi.stubGlobal("fetch",mock);
  expect(await collect("token",["calendar","gmail","tasks"],"2027-01-01","Asia/Ulaanbaatar")).toEqual({calendar_events:2,calendar_minutes:60,gmail_inbox:2,gmail_sent:2,tasks_completed:1});
});
test("OAuth state is single-use; sync writes only aggregates, disconnect erases them",async()=>{
  setup();const token=(await t.register()).access_token,date=todayIn("Asia/Ulaanbaatar");
  const start=await t.call("POST","/google/connect",{token,body:{sources:["calendar"]}});
  expect(start.status).toBe(200);
  const url=new URL(start.body.url);expect(url.searchParams.get("code_challenge_method")).toBe("S256");
  expect(url.searchParams.get("scope")).toContain(GOOGLE_SCOPES.calendar);
  const mock=vi.fn(async(input:string)=>{
    const u=new URL(input);
    if(u.hostname==="oauth2.googleapis.com"&&u.pathname==="/token")return Response.json({access_token:"access",refresh_token:"refresh",scope:GOOGLE_SCOPES.calendar});
    if(u.hostname==="openidconnect.googleapis.com")return Response.json({email:"test@example.com",email_verified:true,sub:"abc"});
    if(u.hostname==="oauth2.googleapis.com"&&u.pathname==="/revoke")return new Response(null,{status:200});
    return Response.json({items:[{start:{date},end:{date:addDays(date,1)}}]});
  });
  vi.stubGlobal("fetch",mock);
  // Call the route directly because the API test helper expects JSON, not a redirect.
  const {default:api}=await import("../worker/api");
  const callback="/api/v1/google/callback?state="+url.searchParams.get("state")+"&code=code";
  const r=await api.request(callback,{},t.env);
  expect(r.headers.get("location")).toBe("/settings?google=connected");
  expect((await api.request(callback,{},t.env)).headers.get("location")).toBe("/settings?google=failed");
  const status=(await t.call("GET","/google/status",{token})).body;
  expect(status).toMatchObject({connected:true,sources:["calendar"]});
  expect(JSON.stringify(status)).not.toContain("refresh");
  expect((await t.call("POST","/google/sync",{token,body:{date}})).status).toBe(200);
  expect((await t.call("GET","/daily/"+date,{token})).body.google).toMatchObject({calendar_events:1,calendar_minutes:0,gmail_inbox:null});
  const row=await t.env.DB.prepare("SELECT refresh_cipher FROM google_connections").first<{refresh_cipher:string}>();
  expect(row?.refresh_cipher).not.toContain("refresh");
  await t.env.DB.prepare("UPDATE google_connections SET last_attempt=NULL").run();
  await scheduledSync(t.env);
  expect((await t.call("GET","/daily/"+addDays(date,-1),{token})).body.google).not.toBeNull();
  expect((await t.call("DELETE","/google/connection",{token})).body).toEqual({revoked:true});
  expect((await t.call("GET","/daily/"+date,{token})).body.google).toBeNull();
  expect((await t.call("GET","/google/status",{token})).body.connected).toBe(false);
});
