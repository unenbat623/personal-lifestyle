import { Hono } from "hono";
import { z } from "zod";
import type { App, UserRow } from "../env";
import { randomToken,requireUser,sha256,inFuture } from "../lib/auth";
import { configured,redirectUri,exchange,googleGet,GOOGLE_SCOPES,pkce,revoke,seal,syncDate,type Connection,type Source } from "../lib/google-sync";
import { todayIn,addDays } from "../lib/dates";
import { fail,nowIso,readBody } from "../lib/http";

const google = new Hono<App>();
const source=z.enum(["calendar","gmail","tasks"]);
google.get("/callback",async c=>{
  const redirect=(status:string)=>c.redirect("/settings?google="+status,303);
  const state=c.req.query("state"),code=c.req.query("code");
  if(!configured(c.env)||!state||state.length>200)return redirect("failed");
  const pending=await c.env.DB.prepare("DELETE FROM google_oauth_states WHERE state_hash=? AND expires_at>? RETURNING user_id,verifier,sources")
    .bind(sha256(state),nowIso()).first<{user_id:string;verifier:string;sources:string}>();
  if(!pending||!code||c.req.query("error"))return redirect("failed");
  try {
    const user=await c.env.DB.prepare("SELECT * FROM users WHERE id=? AND is_active=1").bind(pending.user_id).first<UserRow>();
    if(!user)return redirect("failed");
    const token=await exchange(c.env,{grant_type:"authorization_code",code,redirect_uri:redirectUri(c.env),code_verifier:pending.verifier});
    const profile=await googleGet<{email:string;email_verified:boolean;sub:string}>("https://openidconnect.googleapis.com/v1/userinfo",token.access_token!);
    if(!profile.email_verified||profile.email.toLowerCase()!==user.email.toLowerCase()||(user.google_id&&profile.sub!==user.google_id))return redirect("account");
    const sources=JSON.parse(pending.sources) as Source[];
    if(!token.refresh_token||!sources.every(s=>token.scope?.split(" ").includes(GOOGLE_SCOPES[s])))return redirect("permissions");
    const encrypted=seal(c.env,user.id,token.refresh_token);
    await c.env.DB.batch([
      c.env.DB.prepare(`INSERT INTO google_connections(user_id,refresh_cipher,sources,connected_at) VALUES(?,?,?,?)
        ON CONFLICT(user_id) DO UPDATE SET refresh_cipher=excluded.refresh_cipher,sources=excluded.sources,connected_at=excluded.connected_at,last_attempt=NULL,last_success=NULL,last_error=NULL`).bind(user.id,encrypted,JSON.stringify(sources),nowIso()),
      c.env.DB.prepare("DELETE FROM google_daily WHERE user_id=?").bind(user.id),
      c.env.DB.prepare("DELETE FROM google_oauth_states WHERE user_id=?").bind(user.id),
    ]);
    return redirect("connected");
  }catch{return redirect("failed")}
});
google.use(requireUser);
google.get("/status",async c=>{
  const row=await c.env.DB.prepare("SELECT sources,connected_at,last_attempt,last_success,last_error FROM google_connections WHERE user_id=?").bind(c.var.user.id).first<Connection>();
  return c.json({configured:configured(c.env),connected:!!row,sources:row?JSON.parse(row.sources):[],last_success:row?.last_success??null,last_error:row?.last_error??null});
});
google.post("/connect",async c=>{
  if(!configured(c.env))fail(503,"Google API тохируулагдаагүй");
  if(await c.env.DB.prepare("SELECT 1 FROM google_connections WHERE user_id=?").bind(c.var.user.id).first())fail(409,"Эхлээд өмнөх Google холболтоо салгана уу");
  const {sources}=await readBody(c,z.object({sources:z.array(source).min(1).max(3)}));
  const unique=[...new Set(sources)], state=randomToken(),verifier=randomToken();
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM google_oauth_states WHERE user_id=? OR expires_at<?").bind(c.var.user.id,nowIso()),
    c.env.DB.prepare("INSERT INTO google_oauth_states(state_hash,user_id,verifier,sources,expires_at) VALUES(?,?,?,?,?)").bind(sha256(state),c.var.user.id,verifier,JSON.stringify(unique),inFuture(10*60000)),
  ]);
  const url=new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search=new URLSearchParams({client_id:c.env.GOOGLE_CLIENT_ID!,redirect_uri:redirectUri(c.env),response_type:"code",scope:["openid","email",...unique.map(s=>GOOGLE_SCOPES[s])].join(" "),state,code_challenge:pkce(verifier),code_challenge_method:"S256",access_type:"offline",prompt:"consent select_account",login_hint:c.var.user.email}).toString();
  return c.json({url:url.toString()});
});
google.post("/sync",async c=>{
  if(!configured(c.env))fail(503,"Google API тохируулагдаагүй");
  const {date}=await readBody(c,z.object({date:z.iso.date()}));
  const today=todayIn(c.var.user.timezone);
  if(date>today||date<addDays(today,-365))fail(422,"Сүүлийн 366 хоногт багтах өдөр сонгоно уу");
  const row=await c.env.DB.prepare("SELECT * FROM google_connections WHERE user_id=?").bind(c.var.user.id).first<Connection>();
  if(!row)fail(409,"Google холболт байхгүй");
  try{return c.json(await syncDate(c.env,row,date,c.var.user.timezone))}catch{fail(502,"Google синк амжилтгүй. Тохиргоог шалгана уу.")}
});
google.delete("/connection",async c=>{
  const id=c.var.user.id;
  const row=await c.env.DB.prepare("SELECT * FROM google_connections WHERE user_id=?").bind(id).first<Connection>();
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM google_connections WHERE user_id=?").bind(id),
    c.env.DB.prepare("DELETE FROM google_daily WHERE user_id=?").bind(id),
    c.env.DB.prepare("DELETE FROM google_oauth_states WHERE user_id=?").bind(id),
  ]);
  let revoked=false;
  if(row&&configured(c.env))try{await revoke(c.env,row);revoked=true}catch{/* Local disconnect succeeded. */}
  return c.json({revoked});
});
export default google;
