import {expect,test} from "vitest";
import {testApi} from "./setup";
import {addDays,todayIn} from "../worker/lib/dates";
const t=testApi();
const today=()=>todayIn("Asia/Ulaanbaatar");
const uid=()=>crypto.randomUUID();
const check={sleep_hours:7.5,weight_kg:60,energy:4,mood:4,reflection:"Private"};
test("check-in round trip, updates, missing values, deletion and future date validation",async()=>{
  const token=(await t.register()).access_token, path="/daily/"+today();
  expect((await t.call("GET",path,{token})).body).toEqual({checkin:null,activities:[],google:null});
  expect((await t.call("PUT",path,{token,body:check})).status).toBe(200);
  expect((await t.call("GET",path,{token})).body.checkin).toMatchObject(check);
  expect((await t.call("PUT",path,{token,body:{...check,weight_kg:null}})).body.weight_kg).toBeNull();
  expect((await t.call("PUT",path,{token,body:{...check,sleep_hours:25}})).status).toBe(422);
  expect((await t.call("PUT","/daily/"+addDays(today(),1),{token,body:check})).status).toBe(422);
  expect((await t.call("DELETE",path,{token})).status).toBe(204);
  expect((await t.call("GET",path,{token})).body.checkin).toBeNull();
});
test("activity upsert is idempotent, validates units, and permits edit/delete",async()=>{
  const token=(await t.register()).access_token,path="/daily/"+today(),id=uid();
  const body={id,category:"income",title:"Test",notes:"",amount:25000};
  for(let i=0;i<2;i++)expect((await t.call("PUT",path+"/activity",{token,body})).status).toBe(200);
  expect((await t.call("GET",path,{token})).body.activities).toHaveLength(1);
  expect((await t.call("PUT",path+"/activity",{token,body:{...body,amount:-1}})).status).toBe(422);
  expect((await t.call("PUT",path+"/activity",{token,body:{...body,category:"work",amount:1441}})).status).toBe(422);
  expect((await t.call("PUT",path+"/activity",{token,body:{...body,category:"social"}})).status).toBe(422);
  expect((await t.call("PUT","/daily/"+addDays(today(),-1)+"/activity",{token,body})).status).toBe(409);
  expect((await t.call("PUT",path+"/activity",{token,body:{...body,amount:50000}})).body.amount).toBe(50000);
  expect((await t.call("DELETE",path+"/activity/"+id,{token})).status).toBe(204);
});
test("daily records, reports and deletes are scoped to the owner",async()=>{
  const [a,b]=await Promise.all([t.register("a@example.com"),t.register("b@example.com")]);
  const token=a.access_token,path="/daily/"+today(),id=uid();
  await t.call("PUT",path,{token,body:check});
  await t.call("PUT",path+"/activity",{token,body:{id,category:"expense",title:"private",notes:"",amount:500}});
  expect((await t.call("GET",path,{token:b.access_token})).body).toEqual({checkin:null,activities:[],google:null});
  expect((await t.call("GET","/daily/report",{token:b.access_token})).body.activities).toEqual([]);
  expect((await t.call("DELETE",path+"/activity/"+id,{token:b.access_token})).status).toBe(404);
  await t.call("DELETE",path,{token:b.access_token});
  expect((await t.call("GET",path,{token})).body.checkin.reflection).toBe("Private");
  expect((await t.call("GET",path)).status).toBe(401);
});
test("report includes existing tasks, habits and journal without leaking notes",async()=>{
  const token=(await t.register()).access_token,date=today();
  const task=(await t.call("POST","/tasks",{token,body:{title:"Test"}})).body;
  await t.call("PATCH","/tasks/"+task.id,{token,body:{status:"completed"}});
  const habit=(await t.call("POST","/habits",{token,body:{name:"Habit"}})).body;
  await t.call("POST","/habits/"+habit.id+"/toggle",{token,body:{date}});
  await t.call("PUT","/journal/"+date,{token,body:{content:"secret"}});
  await t.call("PUT","/daily/"+date,{token,body:check});
  await t.call("PUT","/daily/"+date+"/activity",{token,body:{id:uid(),category:"language",title:"secret",notes:"secret",amount:30}});
  const result=await t.call("GET",`/daily/report?from=${date}&to=${date}`,{token});
  expect(result.status).toBe(200);
  expect(result.body.tasks[date]).toBe(1);
  expect(result.body.habits).toEqual([{date,count:1}]);
  expect(result.body.journals).toEqual([{date}]);
  expect(result.body.activities).toEqual([{date,category:"language",count:1,amount:30}]);
  expect(JSON.stringify(result.body)).not.toContain("secret");
  expect(JSON.stringify(result.body)).not.toContain("Private");
  expect((await t.call("GET",`/daily/report?from=${addDays(date,-366)}&to=${date}`,{token})).status).toBe(422);
});
test("logout immediately revokes access as well as refresh tokens",async()=>{
  const token=await t.register();
  await t.call("POST","/auth/logout",{body:{refresh_token:token.refresh_token}});
  expect((await t.call("GET","/daily/report",{token:token.access_token})).status).toBe(401);
});

test("starter creates eight habits once, preserves existing records",async()=>{
  const token=(await t.register()).access_token;
  await t.call("POST","/habits",{token,body:{name:"Өдрөө дүгнэх",target_per_week:3}});
  expect((await t.call("POST","/daily/starter",{token,body:{}})).body.created).toBe(7);
  expect((await t.call("POST","/daily/starter",{token,body:{}})).body.created).toBe(0);
  const habits=(await t.call("GET","/habits",{token})).body;
  expect(habits).toHaveLength(8);
  expect(habits.find((h:{name:string})=>h.name==="Өдрөө дүгнэх").target_per_week).toBe(3);
});

test("backup includes all user records but never credentials, tokens, or other users' data",async()=>{
  const a=await t.register("a@example.com"),b=await t.register("b@example.com");
  await t.call("PUT","/daily/"+today(),{token:a.access_token,body:check});
  await t.call("PUT","/daily/"+today(),{token:b.access_token,body:{...check,reflection:"Other account confidential"}});
  const r=await t.call("GET","/users/me/export",{token:a.access_token});
  expect(r.status).toBe(200);
  expect(r.body.records.daily_checkins[0].reflection).toBe("Private");
  expect(JSON.stringify(r.body)).not.toMatch(/Other account confidential|hashed_password|refresh_token|refresh_cipher|reset_token_hash/);
  expect((await t.call("GET","/users/me/export")).status).toBe(401);
});
