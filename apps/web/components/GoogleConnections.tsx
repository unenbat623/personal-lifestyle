"use client";
import {useEffect,useState} from "react";
import {googleStatus,connectGoogle,disconnectGoogle,type GoogleSource,type GoogleStatus} from "@/lib/api";
import {showError} from "@/lib/errors";
const options:{value:GoogleSource;title:string;description:string}[]=[
  {value:"calendar",title:"Google Calendar",description:"Үндсэн хуанлийн үйл явдлын тоо, төлөвлөсөн минут."},
  {value:"gmail",title:"Gmail",description:"Inbox дэх тухайн өдрийн имэйл, илгээсэн имэйлийн тоо. Гарчиг, агуулга, илгээгч хадгалахгүй."},
  {value:"tasks",title:"Google Tasks",description:"Тухайн өдөр дууссан ажлын тоо."},
];
export default function GoogleConnections(){
  const [status,setStatus]=useState<GoogleStatus|null>(null);
  const [selected,setSelected]=useState<GoogleSource[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const [message,setMessage]=useState("");
  function reload(){
    setError(false);
    googleStatus().then(x=>{setStatus(x);setSelected(x.sources)}).catch(()=>setError(true));
  }
  useEffect(()=>{
    reload();
    const result=new URLSearchParams(window.location.search).get("google");
    if(result)setMessage(({connected:"Google холбогдлоо. Өдрийн бүртгэл дээр синк хийж үзээрэй.",account:"LifeOS-д бүртгэлтэй ижил Google хаягаа сонгоно уу.",permissions:"Сонгосон бүх үйлчилгээний зөвшөөрөл шаардлагатай.",failed:"Google холболт амжилтгүй. Дахин оролдоно уу."} as Record<string,string>)[result]??"");
    if(result)window.history.replaceState(null,"",window.location.pathname);
  },[]);
  async function connect(){if(!selected.length||busy)return;setBusy(true);try{const {url}=await connectGoogle(selected);window.location.assign(url)}catch(e){showError(e);setBusy(false)}}
  async function disconnect(){
    if(busy||!confirm("Google холболт, өмнө синк хийсэн хураангуй мэдээллийг устгах уу? LifeOS-ийн гараар оруулсан бүртгэл хэвээр үлдэнэ."))return;
    setBusy(true);try{const r=await disconnectGoogle();setMessage(r.revoked?"Холболт болон Google зөвшөөрөл цуцлагдлаа.":"LifeOS холболт устсан. Google Account → Third-party connections хэсгээс эрхийг цуцална уу.");reload()}catch(e){showError(e)}finally{setBusy(false)}
  }
  return <section className="card space-y-4">
    <div><h2 className="text-lg font-semibold">Google холболт</h2><p className="mt-1 text-sm text-slate-400">Сонгосон мэдээллийг өдөр бүр унших эрхээр синк хийнэ. Google нэвтрэлтээс тусдаа зөвшөөрөлтэй.</p></div>
    {message&&<p role="status" className="text-sm text-indigo-200">{message}</p>}
    {error?<><p role="alert" className="text-rose-300">Холболтын төлөв ачаалж чадсангүй.</p><button className="btn-ghost" onClick={reload}>Дахин оролдох</button></>:!status?<p className="text-slate-400">Ачаалж байна…</p>:<>
      <p className={status.connected?"text-emerald-300 text-sm":"text-slate-400 text-sm"}>{status.connected?"Холбогдсон":status.configured?"Холбогдоогүй":"Серверийн Google API тохиргоо шаардлагатай"}</p>
      {options.map(o=><label key={o.value} className="flex gap-3 rounded-xl border border-white/10 p-3"><input type="checkbox" className="mt-1 h-4 w-4 accent-indigo-500" checked={selected.includes(o.value)} disabled={busy||!status.configured||status.connected} onChange={e=>setSelected(prev=>e.target.checked?[...prev,o.value]:prev.filter(s=>s!==o.value))}/><span><span className="block font-medium">{o.title}</span><span className="text-xs text-slate-400">{o.description}</span></span></label>)}
      <p className="text-xs text-slate-400">Холбосноор апп хаалттай үед ч өмнөх өдрийн мэдээллийг авах эрх олгоно. Дахин холбох эсвэл салгахад өмнөх Google хураангуй устна. Google-ийн хуучин зөвшөөрлийг бүрэн цуцлахын тулд эхлээд салгана уу.</p>
      {status.last_success&&<p className="text-xs text-slate-400">Сүүлийн амжилттай синк: {new Date(status.last_success).toLocaleString("mn-MN")}</p>}
      {status.last_error&&<p role="alert" className="text-rose-300 text-sm">{status.last_error}</p>}
      <div className="flex flex-wrap gap-2"><button className="btn-primary" disabled={busy||!status.configured||!selected.length||status.connected} onClick={connect}>Google холбох</button>{status.connected&&<button className="btn-ghost text-rose-300" disabled={busy} onClick={disconnect}>Салгах</button>}</div>
    </>}
  </section>
}
