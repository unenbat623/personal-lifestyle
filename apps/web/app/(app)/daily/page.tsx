"use client";

import {useEffect,useState,useRef} from "react";
import Link from "next/link";
import {useUser} from "@/lib/useUser";
import {dateInZone,addStarterHabits,getDaily,getDailyReport,saveCheckin,saveActivity,deleteActivity,deleteCheckin,syncGoogle,googleStatus,type DailyData,type DailyActivity,type DailyReport,type ActivityCategory,type GoogleStatus} from "@/lib/api";
import {showError} from "@/lib/errors";

const categories:Record<ActivityCategory,string>={work:"Ажил / карьер",study:"Суралцах",language:"Гадаад хэл",fitness:"Дасгал",income:"Орлого",expense:"Зарлага",nutrition:"Хооллолт",social:"Харилцаа",travel:"Аялал",personal:"Хувийн хөгжил",other:"Бусад"};
const timed=["work","study","language","fitness"];
const money=["income","expense"];
const amountLabel=(cat:ActivityCategory)=>money.includes(cat)?"₮":timed.includes(cat)?"мин":"";
const formatted=(n:number)=>n.toLocaleString("mn-MN");
const blankCheck={sleep_hours:"",weight_kg:"",energy:"",mood:"",reflection:""};
const blankActivity=()=>({id:crypto.randomUUID(),category:"work" as ActivityCategory,title:"",amount:"",notes:""});
const n=(s:string)=>s.trim()===""?null:Number(s);
const rangeStart=(date:string,days:number)=>{const d=new Date(date+"T00:00:00Z");d.setUTCDate(d.getUTCDate()-days);return d.toISOString().slice(0,10)};
type Form=typeof blankCheck;
export default function DailyPage(){
  const user=useUser();
  const [clock,setClock]=useState(()=>new Date());
  useEffect(()=>{const t=setInterval(()=>setClock(new Date()),60000);return()=>clearInterval(t)},[]);
  const today=dateInZone(user.timezone,clock);
  const [date,setDate]=useState(today);
  const [daily,setDaily]=useState<DailyData|null>(null);
  const [check,setCheck]=useState<Form>(blankCheck);
  const [act,setAct]=useState<ReturnType<typeof blankActivity>|null>(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [period,setPeriod]=useState<"7"|"30"|"year">("30");
  const [report,setReport]=useState<DailyReport|null>(null);
  const [reportError,setReportError]=useState(false);
  const [google,setGoogle]=useState<GoogleStatus|null>(null);
  const [revision,setRevision]=useState(0);
  const [reportRevision,setReportRevision]=useState(0);
  const request=useRef(0);
  const from=period==="year"?today.slice(0,4)+"-01-01":rangeStart(today,Number(period)-1);
  const end=period==="year"?today.slice(0,4)+"-12-31":today;

  useEffect(()=>{let alive=true;googleStatus().then(x=>{if(alive)setGoogle(x)}).catch(()=>{});return()=>{alive=false}},[]);
  useEffect(()=>{
    const seq=++request.current;
    setLoading(true);setError("");setNotice("");setDaily(null);setAct(null);
    getDaily(date).then(data=>{
      if(seq!==request.current)return;
      setDaily(data);
      const c=data.checkin;
      setCheck(c?{sleep_hours:c.sleep_hours?.toString()??"",weight_kg:c.weight_kg?.toString()??"",energy:c.energy?.toString()??"",mood:c.mood?.toString()??"",reflection:c.reflection}:blankCheck);
      setAct(blankActivity());
    }).catch(()=>{if(seq===request.current)setError("Мэдээлэл ачаалж чадсангүй. Хадгалсан мэдээлэл дээр дарж бичихгүй.")}).finally(()=>{if(seq===request.current)setLoading(false)});
    return()=>{request.current++};
  },[date,revision]);
  useEffect(()=>{let alive=true;setReport(null);setReportError(false);getDailyReport(from,today).then(r=>{if(alive)setReport(r)}).catch(()=>{if(alive)setReportError(true)});return()=>{alive=false}},[from,today,reportRevision]);
  async function run(action:()=>Promise<unknown>,message:string){
    if(busy)return;setBusy(true);setNotice("");
    try{await action();setNotice(message);setReportRevision(x=>x+1)}catch(e){showError(e)}finally{setBusy(false)}
  }
  const field=(key:keyof Form,label:string,step:string,max?:number)=>(
    <label className="space-y-1 text-sm text-slate-300">{label}<input disabled={busy} className="input" type="number" step={step} min={key==="weight_kg"?0.1:0} max={max} value={check[key]} onChange={e=>setCheck(p=>({...p,[key]:e.target.value}))}/></label>
  );
  const setDay=(day:string)=>{
    if(busy||day===date||day>today)return;
    const c=daily?.checkin;
    const changed=Object.entries(check).some(([k,v])=>v!==String(c?.[k as keyof typeof c]??""));
    const a=daily?.activities.find(x=>x.id===act?.id);
    const edited=act&&((a&&act.category!==a.category)||act.title!==(a?.title??"")||act.amount!==(a?.amount?.toString()??"")||act.notes!==(a?.notes??""));
    if((changed||edited)&&!confirm("Хадгалаагүй өөрчлөлт байна. Өөр өдөр рүү шилжих үү?"))return;
    setDate(day);
  };
  const edit=(a:DailyActivity)=>setAct({id:a.id,category:a.category,title:a.title,amount:a.amount?.toString()??"",notes:a.notes});
  const totals=(cat:ActivityCategory)=>report?.activities.filter(a=>a.category===cat).reduce((sum,a)=>sum+(a.amount??0),0)??0;
  const recorded=new Set([...(report?.checkins.map(x=>x.date)??[]),...(report?.activities.map(x=>x.date)??[]),...(report?.habits.map(x=>x.date)??[]),...(report?.journals.map(x=>x.date)??[]),...Object.keys(report?.tasks??{}),...(report?.google.filter(x=>[x.calendar_events,x.calendar_minutes,x.gmail_inbox,x.gmail_sent,x.tasks_completed].some(v=>(v??0)>0)).map(x=>x.date)??[])]);
  const googleRows=daily?.google;
  const dayTotal=(cats:ActivityCategory[])=>daily?.activities.filter(a=>cats.includes(a.category)).reduce((total,a)=>total+(a.amount??0),0)??0;
  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-sm text-indigo-300">LifeOS · {today.slice(0,4)}</p><h1 className="mt-1 text-3xl font-bold">Өдрийн бүртгэл</h1><p className="mt-2 text-sm text-slate-400">Бодит ахицаа тэмдэглэж, амьдралынхаа бүх талын мэдээллийг нэг дор хар.</p></div>
      <div className="flex items-end gap-2"><label className="text-sm text-slate-300">Өдөр<input aria-label="Бүртгэлийн өдөр" className="input mt-1" type="date" max={today} value={date} disabled={busy} onChange={e=>{if(e.target.value)setDay(e.target.value)}}/></label><button className="btn-ghost h-11 shrink-0" disabled={busy||date===today} onClick={()=>setDay(today)}>Өнөөдөр</button></div>
    </header>
    <section className="card flex flex-wrap items-center justify-between gap-4"><div><h2 className="font-semibold">Өөрийн хөгжлийн суурь дадлууд</h2><p className="text-sm text-slate-400 mt-1">Хоол, нойр, хөдөлгөөн, хэл, карьер, санхүү, харилцаа, эргэцүүлэл — 8 дадал.</p></div><button className="btn-ghost" disabled={busy||loading} onClick={()=>void run(async()=>{await addStarterHabits()},"Суурь дадлууд нэмэгдлээ. Өмнөх дадлыг өөрчлөөгүй.")}>Дадлууд нэмэх</button></section>
    {notice&&<p role="status" className="text-emerald-300">{notice}</p>}
    {daily&&!loading&&<section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Сонгосон өдрийн хураангуй">
      {[[ "Үйл ажиллагаа",String(daily.activities.length)],[ "Бүртгэсэн идэвх",formatted(dayTotal(["work","study","language","fitness"]))+" мин"],["Орлого",formatted(dayTotal(["income"]))+" ₮"],["Зарлага",formatted(dayTotal(["expense"]))+" ₮"]].map(([label,value])=><div className="card !p-3 min-w-0" key={label}><p className="text-xs text-slate-400">{label}</p><p className="mt-2 text-lg font-semibold break-words">{value}</p></div>)}
    </section>}
    {loading?<p role="status" className="card">Өдрийн мэдээлэл ачаалж байна…</p>:error?<div className="card"><p role="alert" className="text-rose-300">{error}</p><button className="btn-ghost mt-3" onClick={()=>setRevision(x=>x+1)}>Дахин оролдох</button></div>:daily&&act?<>
    <div className="grid gap-5 lg:grid-cols-2">
      <form className="card space-y-4" onSubmit={e=>{e.preventDefault();void run(async()=>{const updated=await saveCheckin(date,{sleep_hours:n(check.sleep_hours),weight_kg:n(check.weight_kg),energy:n(check.energy),mood:n(check.mood),reflection:check.reflection});setDaily(d=>d&&({...d,checkin:updated}))},"Өдрийн тэмдэглэл хадгалагдлаа")}}>
        <div><h2 className="text-lg font-semibold">Бие ба сэтгэл</h2><p className="text-xs text-slate-400">Мэдэхгүй хэмжилтээ хоосон үлдээгээрэй.</p></div>
        <div className="grid grid-cols-2 gap-3">{field("sleep_hours","Нойр (цаг)","0.1",24)}{field("weight_kg","Жин (кг)","0.1",1000)}
        {(["energy","mood"] as const).map(key=><label key={key} className="space-y-1 text-sm text-slate-300">{key==="energy"?"Эрч хүч":"Сэтгэл санаа"}<select disabled={busy} className="input" value={check[key]} onChange={e=>setCheck(p=>({...p,[key]:e.target.value}))}><option value="">Бүртгээгүй</option>{[1,2,3,4,5].map(v=><option key={v} value={v}>{v}/5</option>)}</select></label>)}</div>
        <label className="block text-sm text-slate-300">Өнөөдрийн эргэцүүлэл<textarea disabled={busy} className="input mt-1 min-h-24" maxLength={10000} value={check.reflection} onChange={e=>setCheck(p=>({...p,reflection:e.target.value}))}/></label>
        <div className="flex flex-wrap gap-2"><button className="btn-primary" disabled={busy}>Хадгалах</button>{daily.checkin&&<button type="button" className="btn-ghost text-rose-300" disabled={busy} onClick={()=>{if(confirm("Энэ өдрийн эрүүл мэнд, эргэцүүллийн бүртгэлийг устгах уу?"))void run(async()=>{await deleteCheckin(date);setDaily(d=>d&&({...d,checkin:null}));setCheck(blankCheck)},"Бүртгэл устлаа")}}>Устгах</button>}</div>
      </form>
      <form className="card space-y-4" onSubmit={e=>{e.preventDefault();void run(async()=>{const updated=await saveActivity(date,{...act,amount:n(act.amount)});setDaily(d=>d&&({...d,activities:[updated,...d.activities.filter(a=>a.id!==updated.id)]}));setAct(blankActivity())},"Үйл ажиллагаа хадгалагдлаа")}}>
        <h2 className="text-lg font-semibold">{daily.activities.some(a=>a.id===act.id)?"Бүртгэл засах":"Үйл ажиллагаа нэмэх"}</h2>
        <label className="block text-sm text-slate-300">Төрөл<select disabled={busy} className="input mt-1" value={act.category} onChange={e=>setAct(a=>a&&({...a,category:e.target.value as ActivityCategory,amount:""}))}>{Object.entries(categories).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
        <label className="block text-sm text-slate-300">Юу хийсэн бэ?<input disabled={busy} required className="input mt-1" maxLength={180} placeholder="Жишээ: англи хэлээр ярьсан" value={act.title} onChange={e=>setAct(a=>a&&({...a,title:e.target.value}))}/></label>
        {amountLabel(act.category)&&<label className="block text-sm text-slate-300">Дүн ({amountLabel(act.category)})<input disabled={busy} className="input mt-1" type="number" step="1" min={money.includes(act.category)?1:0} max={money.includes(act.category)?1000000000:1440} required={money.includes(act.category)} value={act.amount} onChange={e=>setAct(a=>a&&({...a,amount:e.target.value}))}/></label>}
        <label className="block text-sm text-slate-300">Тайлбар<textarea disabled={busy} className="input mt-1" maxLength={2000} value={act.notes} onChange={e=>setAct(a=>a&&({...a,notes:e.target.value}))}/></label>
        <div className="flex gap-2"><button className="btn-primary" disabled={busy}>Хадгалах</button><button type="button" className="btn-ghost" disabled={busy} onClick={()=>setAct(blankActivity())}>Шинэ бүртгэл</button></div>
      </form>
    </div>
    <section className="card space-y-3"><h2 className="text-lg font-semibold">Өдрийн үйл ажиллагаа</h2>
      {!daily.activities.length?<p className="text-slate-400 text-sm">Одоогоор бүртгэлгүй.</p>:daily.activities.map(a=><div key={a.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 py-3"><div className="min-w-0 flex-1"><p className="text-xs text-indigo-300">{categories[a.category]}</p><p className="break-words font-medium">{a.title}</p>{a.notes&&<p className="text-sm break-words text-slate-400">{a.notes}</p>}{a.amount!==null&&<p className="text-sm">{formatted(a.amount)} {amountLabel(a.category)}</p>}</div><div className="flex gap-2"><button className="btn-ghost" disabled={busy} onClick={()=>edit(a)}>Засах</button><button className="btn-ghost text-rose-300" disabled={busy} onClick={()=>{if(confirm("Энэ бүртгэлийг устгах уу?"))void run(async()=>{await deleteActivity(date,a.id);setDaily(d=>d&&({...d,activities:d.activities.filter(x=>x.id!==a.id)}));if(act.id===a.id)setAct(blankActivity())},"Бүртгэл устлаа")}}>Устгах</button></div></div>)}
    </section>
    <section className="card space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Google автомат бүртгэл</h2>{google?.connected?<button className="btn-ghost" disabled={busy} onClick={()=>void run(async()=>{await syncGoogle(date);const updated=await getDaily(date);setDaily(d=>d&&({...d,google:updated.google}))},"Google синк амжилттай")}>Синк хийх</button>:<Link className="btn-ghost" href="/settings">Холбох</Link>}</div>
    {googleRows?<><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{[["Хуанлийн үйл явдал",googleRows.calendar_events],["Төлөвлөсөн минут",googleRows.calendar_minutes],["Inbox дэх тухайн өдрийн имэйл",googleRows.gmail_inbox],["Илгээсэн имэйл",googleRows.gmail_sent],["Google Tasks дууссан",googleRows.tasks_completed]].filter(([,v])=>v!==null).map(([label,value])=><div className="rounded-xl bg-white/5 p-3" key={label}><p className="text-xs text-slate-400">{label}</p><p className="text-xl font-semibold">{value}</p></div>)}</div><p className="text-xs text-slate-400">Сүүлийн синк: {new Date(googleRows.synced_at).toLocaleString("mn-MN",{timeZone:user.timezone})}. Төлөвлөсөн хугацаа бодит оролцоо гэсэн үг биш.</p></>:<p className="text-sm text-slate-400">Энэ өдөр Google-ийн мэдээлэл синк хийгдээгүй.</p>}
    </section></>:null}
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Ахицын тайлан</h2><select className="input !w-auto" aria-label="Хугацаа" value={period} onChange={e=>setPeriod(e.target.value as typeof period)}><option value="7">7 хоног</option><option value="30">30 хоног</option><option value="year">Энэ жил</option></select></div>
      {reportError?<div><p role="alert" className="text-rose-300">Тайлан ачаалж чадсангүй.</p><button className="btn-ghost mt-2" onClick={()=>setReportRevision(x=>x+1)}>Дахин оролдох</button></div>:!report?<p className="text-slate-400">Ачаалж байна…</p>:<>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[[ "Бүртгэлтэй өдөр",String(recorded.size)],["Дотоод ажил дуусгасан",String(Object.values(report.tasks).reduce((a,b)=>a+b,0))],["Хийсэн дадал",String(report.habits.reduce((a,b)=>a+b.count,0))],["Хэл сурсан",formatted(totals("language"))+" мин"],["Дасгал",formatted(totals("fitness"))+" мин"],["Ажилласан",formatted(totals("work"))+" мин"],["Орлого",formatted(totals("income"))+" ₮"],["Зарлага",formatted(totals("expense"))+" ₮"]].map(([label,value])=><div key={label} className="rounded-xl bg-white/[0.04] p-3"><p className="text-xs text-slate-400">{label}</p><p className="mt-2 break-words text-lg font-semibold">{value}</p></div>)}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[["Суралцсан",formatted(totals("study"))+" мин"],["Цэвэр бүртгэсэн орлого",formatted(totals("income")-totals("expense"))+" ₮"],["Сүүлийн бүртгэсэн жин",report.checkins.filter(c=>c.weight_kg!==null).at(-1)?.weight_kg?.toString()??"—"],["Дундаж нойр",(()=>{const values=report.checkins.flatMap(c=>c.sleep_hours===null?[]:[c.sleep_hours]);return values.length?(values.reduce((a,b)=>a+b,0)/values.length).toFixed(1)+" цаг":"—"})()]].map(([label,value])=><div key={label} className="rounded-xl bg-white/[0.04] p-3"><p className="text-xs text-slate-400">{label}</p><p className="mt-2 break-words text-lg font-semibold">{value}</p></div>)}</div>
      <div className="flex flex-wrap gap-1" aria-label="Бүртгэлтэй өдрүүд">
        {Array.from({length:Math.round((Date.parse(end)-Date.parse(from))/86400000)+1},(_,i)=>rangeStart(end,i)).reverse().map(d=><button title={d} aria-label={d+(d>today?" — ирээдүй":recorded.has(d)?" — бүртгэлтэй":" — бүртгэлгүй")} key={d} className={`${period==="year"?"h-3 w-3":"h-8 min-w-8 px-1"} rounded-md focus:outline-indigo-400 ${d>today?"bg-white/[0.03]":recorded.has(d)?"bg-emerald-400":"bg-white/10"}`} onClick={()=>setDay(d)} disabled={busy||d>today}>{period!=="year"?Number(d.slice(-2)):null}</button>)}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">{Object.entries(categories).map(([key,label])=>{const count=report.activities.filter(a=>a.category===key).reduce((n,a)=>n+a.count,0);return <div key={key} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2 text-sm"><span className="text-slate-400">{label}</span><span>{count} бүртгэл</span></div>})}</div>
      <p className="text-xs text-slate-400">Ногоон өдөр = дор хаяж нэг бүртгэл. Тэг дүн нь бүртгэсэн үйл ажиллагааны нийлбэр бөгөөд алга болсон мэдээллийг орлохгүй.</p>
      <button className="btn-ghost" onClick={()=>{const a=document.createElement("a");const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));a.href=url;a.download=`lifeos-report-${from}-${today}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}}>Тайлан татах (JSON)</button>
      </>}
    </section>
    <div className="flex flex-wrap gap-2"><Link className="btn-ghost" href="/habits">Дадал</Link><Link className="btn-ghost" href="/goals">Зорилго</Link><Link className="btn-ghost" href="/journal">Тэмдэглэл</Link></div>
  </div>
}
