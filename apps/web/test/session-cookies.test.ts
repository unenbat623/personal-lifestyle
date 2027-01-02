import { expect, test } from "vitest";
import { testApi } from "./setup";

const t=testApi();
const browser={"X-LifeOS-Session":"cookie","Origin":"https://life.test","Sec-Fetch-Site":"same-origin"};
const credentials={email:"cookie@example.com",password:"strongpass123",name:"Cookie user"};
const jar=(res:Response)=>res.headers.getSetCookie().map(x=>x.split(";")[0]).join("; ");
const login=()=>t.raw("POST","/auth/register",{headers:browser,body:credentials});

test("browser login sets Secure HttpOnly SameSite cookies and never returns raw tokens",async()=>{
  const res=await login();
  expect(res.status).toBe(201);
  expect(await res.json()).toEqual({token_type:"cookie"});
  expect(res.headers.getSetCookie()).toHaveLength(2);
  for(const cookie of res.headers.getSetCookie()){
    expect(cookie).toContain("HttpOnly");expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Strict");expect(cookie).toContain("Path=/api/v1");
  }
  const c=jar(res);
  expect((await t.raw("GET","/users/me",{headers:{...browser,Cookie:c}})).status).toBe(200);
  expect((await t.raw("GET","/users/me",{headers:{Cookie:c}})).status).toBe(401);
});

test("cookie writes require explicit browser header and reject cross-origin CSRF",async()=>{
  const c=jar(await login());
  for(const headers of [{Cookie:c},{...browser,Cookie:c,Origin:"https://untrusted.test"},{...browser,Cookie:c,"Sec-Fetch-Site":"cross-site"}]){
    expect((await t.raw("POST","/tasks",{headers,body:{title:"malicious"}})).status).toBeGreaterThanOrEqual(400);
  }
  expect((await t.raw("POST","/tasks",{headers:{...browser,Cookie:c},body:{title:"My task"}})).status).toBe(201);
  const res=await t.raw("GET","/tasks",{headers:{...browser,Cookie:c}});
  expect(await res.json()).toHaveLength(1);
});

test("legacy refresh exchanges once for cookies without exposing new tokens",async()=>{
  const old=await t.register();
  const migrated=await t.raw("POST","/auth/refresh",{headers:browser,body:{refresh_token:old.refresh_token}});
  expect(migrated.status).toBe(200);expect(await migrated.json()).toEqual({token_type:"cookie"});
  expect((await t.call("GET","/users/me",{token:old.access_token})).status).toBe(401);
  expect((await t.call("POST","/auth/refresh",{body:{refresh_token:old.refresh_token}})).status).toBe(401);
  expect((await t.raw("GET","/users/me",{headers:{...browser,Cookie:jar(migrated)}})).status).toBe(200);
});

test("cookie refresh rotates and logout revokes both access and refresh",async()=>{
  const first=jar(await login());
  const nextRes=await t.raw("POST","/auth/refresh",{headers:{...browser,Cookie:first},body:{}});
  expect(nextRes.status).toBe(200);
  const next=jar(nextRes);
  expect(next).not.toBe(first);
  expect((await t.raw("GET","/users/me",{headers:{...browser,Cookie:first}})).status).toBe(401);
  expect((await t.raw("POST","/auth/refresh",{headers:{...browser,Cookie:first},body:{}})).status).toBe(401);
  const logout=await t.raw("POST","/auth/logout",{headers:{...browser,Cookie:next},body:{}});
  expect(logout.status).toBe(204);expect(logout.headers.getSetCookie().every(v=>v.includes("Max-Age=0"))).toBe(true);
  expect((await t.raw("GET","/users/me",{headers:{...browser,Cookie:next}})).status).toBe(401);
  expect((await t.raw("POST","/auth/refresh",{headers:{...browser,Cookie:next},body:{}})).status).toBe(401);
});

test("profile updates only permitted fields, validates time zone, stays private",async()=>{
  const first=await t.register();
  const second=await t.register("other@example.com");
  const patch=(data:unknown)=>t.call("PATCH","/users/me",{token:first.access_token,body:data});
  expect((await patch({timezone:"Invalid/Zone"})).status).toBe(422);
  expect((await patch({role:"admin",name:"Attempt"})).status).toBe(422);
  expect((await patch({name:"  VÆRTIS ",timezone:"Asia/Shanghai"})).body).toMatchObject({name:"VÆRTIS",timezone:"Asia/Shanghai",role:"user"});
  expect((await t.call("GET","/users/me",{token:second.access_token})).body.timezone).toBe("Asia/Ulaanbaatar");
});

test("repeat task completion does not change the original completion time",async()=>{
  const {access_token:token}=await t.register();
  const created=await t.call("POST","/tasks",{token,body:{title:"Task"}});
  const url="/tasks/"+created.body.id;
  expect((await t.call("PATCH",url,{token,body:{status:"completed"}})).status).toBe(200);
  await t.env.DB.prepare("UPDATE tasks SET completed_at=? WHERE id=?").bind("2026-12-31T06:00:00.000Z",created.body.id).run();
  expect((await t.call("PATCH",url,{token,body:{status:"completed"}})).body.completed_at).toBe("2026-12-31T06:00:00.000Z");
  expect((await t.call("PATCH",url,{token,body:{status:"planned"}})).body.completed_at).toBeNull();
});
