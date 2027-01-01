import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { Bindings } from "../env";
import { addDays, todayIn } from "./dates";
import { nowIso } from "./http";

export const GOOGLE_SCOPES = {
  calendar: "https://www.googleapis.com/auth/calendar.events.readonly",
  gmail: "https://www.googleapis.com/auth/gmail.readonly",
  tasks: "https://www.googleapis.com/auth/tasks.readonly",
} as const;
export type Source = keyof typeof GOOGLE_SCOPES;
export type Connection = { user_id:string; refresh_cipher:string; sources:string; connected_at:string; last_attempt:string|null; last_success:string|null; last_error:string|null };
export const configured = (env:Bindings) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && /^[0-9a-f]{64}$/i.test(env.GOOGLE_TOKEN_KEY??"") && env.APP_URL);
export const redirectUri = (env:Bindings) => new URL("/api/v1/google/callback",env.APP_URL).toString();
function key(env:Bindings) {
  if(!configured(env)) throw Error("Google integration not configured");
  return Buffer.from(env.GOOGLE_TOKEN_KEY!,"hex");
}
export function seal(env:Bindings,userId:string,token:string) {
  const iv=randomBytes(12), cipher=createCipheriv("aes-256-gcm",key(env),iv);
  cipher.setAAD(Buffer.from(userId)); const bytes=Buffer.concat([cipher.update(token,"utf8"),cipher.final()]);
  return [iv,cipher.getAuthTag(),bytes].map(b=>b.toString("base64url")).join(".");
}
export function unseal(env:Bindings,userId:string,value:string) {
  const [iv,tag,payload]=value.split(".").map(x=>Buffer.from(x,"base64url"));
  const d=createDecipheriv("aes-256-gcm",key(env),iv);d.setAAD(Buffer.from(userId));d.setAuthTag(tag);
  return Buffer.concat([d.update(payload),d.final()]).toString("utf8");
}
export const pkce = (verifier:string) => createHash("sha256").update(verifier).digest("base64url");
type TokenResponse = {access_token?:string;refresh_token?:string;scope?:string;error?:string};
export async function exchange(env:Bindings,params:Record<string,string>):Promise<TokenResponse> {
  const res=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID!,client_secret:env.GOOGLE_CLIENT_SECRET!,...params}),signal:AbortSignal.timeout(10000)});
  if(!res.ok) throw Error("Google token request failed");
  const data=await res.json() as TokenResponse;
  if(!data.access_token) throw Error("Google access token missing");
  return data;
}
export async function googleGet<T>(url:string,token:string):Promise<T>{
  const res=await fetch(url,{headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(10000)});
  if(!res.ok) throw Error("Google API request failed");
  return res.json() as Promise<T>;
}
export async function revoke(env:Bindings,row:Connection){
  const res=await fetch("https://oauth2.googleapis.com/revoke",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({token:unseal(env,row.user_id,row.refresh_cipher)}),signal:AbortSignal.timeout(10000)});
  if(!res.ok) throw Error("Google revoke failed");
}

// Resolve the UTC instant of midnight in the user's timezone; also handles daylight saving.
function midnight(date:string,tz:string){
  const target=Date.parse(date+"T00:00:00Z");let guess=target;
  const fmt=new Intl.DateTimeFormat("en-CA",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
  for(let i=0;i<4;i++){
    const p=Object.fromEntries(fmt.formatToParts(new Date(guess)).map(x=>[x.type,x.value]));
    const local=Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
    if(local===target) return guess;
    guess+=target-local;
  }
  throw Error("Invalid local midnight");
}
export const dayBounds=(date:string,tz:string)=>[midnight(date,tz),midnight(addDays(date,1),tz)] as const;
async function pages(url:string,token:string,field:string,params:Record<string,string>,maxPages=10){
  let next="", all:Record<string,unknown>[]=[];
  for(let i=0;i<maxPages;i++){
    const q=new URLSearchParams({...params,...(next?{pageToken:next}:{})});
    const d=await googleGet<Record<string,unknown>>(url+"?"+q,token);
    if(d[field]!==undefined&&!Array.isArray(d[field]))throw Error("Invalid provider response");
    all=all.concat((d[field]??[]) as Record<string,unknown>[]);
    next=typeof d.nextPageToken==="string"?d.nextPageToken:"";
    if(!next)return all;
  }
  throw Error("Google pagination limit exceeded");
}
export async function collect(token:string,sources:Source[],date:string,tz:string){
  const [start,end]=dayBounds(date,tz);
  const lo=new Date(start).toISOString(), hi=new Date(end).toISOString();
  const summary={calendar_events:null as number|null,calendar_minutes:null as number|null,gmail_inbox:null as number|null,gmail_sent:null as number|null,tasks_completed:null as number|null};
  if(sources.includes("calendar")){
    const events=await pages("https://www.googleapis.com/calendar/v3/calendars/primary/events",token,"items",{timeMin:lo,timeMax:hi,singleEvents:"true",showDeleted:"false",maxResults:"250",fields:"nextPageToken,items(status,start,end)"});
    const valid=events.filter(e=>e.status!=="cancelled");
    summary.calendar_events=valid.length;
    summary.calendar_minutes=Math.round(valid.reduce((sum,e)=>{
      const s=Date.parse(String((e.start as {dateTime?:string})?.dateTime??"")),f=Date.parse(String((e.end as {dateTime?:string})?.dateTime??""));
      return sum+(Number.isFinite(s)&&Number.isFinite(f)?Math.max(0,Math.min(end,f)-Math.max(start,s)):0);
    },0)/60000);
  }
  if(sources.includes("gmail")){
    const query=`after:${Math.floor(start/1000)} before:${Math.floor(end/1000)}`;
    const count=async(label:string)=>(await pages("https://gmail.googleapis.com/gmail/v1/users/me/messages",token,"messages",{q:query,labelIds:label,maxResults:"500",fields:"nextPageToken,messages(id)"})).length;
    [summary.gmail_inbox,summary.gmail_sent]=await Promise.all([count("INBOX"),count("SENT")]);
  }
  if(sources.includes("tasks")){
    const lists=await pages("https://tasks.googleapis.com/tasks/v1/users/@me/lists",token,"items",{maxResults:"100",fields:"nextPageToken,items(id)"});
    if(lists.length>20)throw Error("Too many task lists");
    let completed=0;
    for(const list of lists){
      const tasks=await pages(`https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(String(list.id))}/tasks`,token,"items",{completedMin:lo,completedMax:hi,showCompleted:"true",showHidden:"true",maxResults:"100",fields:"nextPageToken,items(status,completed)"});
      completed+=tasks.filter(t=>t.status==="completed"&&Date.parse(String(t.completed))>=start&&Date.parse(String(t.completed))<end).length;
    }
    summary.tasks_completed=completed;
  }
  return summary;
}
export async function syncDate(env:Bindings,row:Connection,date:string,tz:string){
  const id=row.user_id;
  const attached=await env.DB.prepare("UPDATE google_connections SET last_attempt=? WHERE user_id=? AND refresh_cipher=?").bind(nowIso(),id,row.refresh_cipher).run();
  if(!attached.meta.changes)throw Error("Connection changed");
  try {
    const t=await exchange(env,{grant_type:"refresh_token",refresh_token:unseal(env,id,row.refresh_cipher)});
    const s=await collect(t.access_token!,JSON.parse(row.sources) as Source[],date,tz);
    const synced=nowIso();
    // Conditional insert prevents a running sync from recreating deleted data after disconnect.
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO google_daily(user_id,date,calendar_events,calendar_minutes,gmail_inbox,gmail_sent,tasks_completed,synced_at)
        SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM google_connections WHERE user_id=? AND refresh_cipher=?)
        ON CONFLICT(user_id,date) DO UPDATE SET calendar_events=excluded.calendar_events,calendar_minutes=excluded.calendar_minutes,gmail_inbox=excluded.gmail_inbox,gmail_sent=excluded.gmail_sent,tasks_completed=excluded.tasks_completed,synced_at=excluded.synced_at`)
        .bind(id,date,s.calendar_events,s.calendar_minutes,s.gmail_inbox,s.gmail_sent,s.tasks_completed,synced,id,row.refresh_cipher),
      env.DB.prepare("UPDATE google_connections SET last_success=?,last_error=NULL WHERE user_id=? AND refresh_cipher=?").bind(synced,id,row.refresh_cipher),
    ]);
    return s;
  } catch(e){
    await env.DB.prepare("UPDATE google_connections SET last_error=? WHERE user_id=? AND refresh_cipher=?").bind("Google синк амжилтгүй. Зөвшөөрлөө шалгаад дахин оролдоно уу.",id,row.refresh_cipher).run();
    throw e;
  }
}
export async function scheduledSync(env:Bindings){
  if(!configured(env))return;
  await env.DB.prepare("DELETE FROM google_oauth_states WHERE expires_at < ?").bind(nowIso()).run();
  // Bounded queue, retry failed connections once every four hours. No import before consent.
  const {results}=await env.DB.prepare(`SELECT g.*,u.timezone FROM google_connections g JOIN users u ON u.id=g.user_id WHERE u.is_active=1
    AND (g.last_attempt IS NULL OR g.last_attempt<?) ORDER BY g.last_attempt LIMIT 5`)
    .bind(new Date(Date.now()-4*3600000).toISOString()).all<Connection&{timezone:string}>();
  for(const row of results){
    const date=addDays(todayIn(row.timezone),-1);
    // This run only reads the just-finished day; manual sync handles historical dates.
    const done=await env.DB.prepare("SELECT 1 FROM google_daily WHERE user_id=? AND date=? AND synced_at>=?").bind(row.user_id,date,new Date(dayBounds(date,row.timezone)[1]).toISOString()).first();
    if(done){
      await env.DB.prepare("UPDATE google_connections SET last_attempt=? WHERE user_id=? AND refresh_cipher=?").bind(nowIso(),row.user_id,row.refresh_cipher).run();
      continue;
    }
    try{await syncDate(env,row,date,row.timezone)}catch{/* Per-user status saved; continue with next user. */}
  }
}
