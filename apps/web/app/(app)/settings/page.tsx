"use client";

import { useRouter } from "next/navigation";
import { useUser } from "@/lib/useUser";
import { useState } from "react";
import { showError } from "@/lib/errors";
import { logout, exportMyData, updateProfile } from "@/lib/api";
import GoogleConnections from "@/components/GoogleConnections";
import { LogoutIcon } from "@/components/icons";

export default function SettingsPage() {
  const user = useUser();
  const router = useRouter();
  const [exporting,setExporting]=useState(false);
  const [name,setName]=useState(user.name??"");
  const [zone,setZone]=useState(user.timezone);
  const [savingProfile,setSavingProfile]=useState(false);
  async function saveProfile(e:React.FormEvent){
    e.preventDefault();setSavingProfile(true);
    try{await updateProfile({name:name.trim()||null,timezone:zone.trim()});window.location.reload()}
    catch(err){showError(err);setSavingProfile(false)}
  }
  async function exportData(){
    setExporting(true);try{const data=await exportMyData();const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="lifeos-private-backup.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){showError(e)}finally{setExporting(false)}
  }

  async function onLogout() {
    try { await logout(); router.replace("/login"); } catch (err) { showError(err); }
  }

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Тохиргоо</h1>

      <form className="card space-y-4" onSubmit={saveProfile}>
        <h2 className="card-title !mb-0">👤 Профайл</h2>
        <div className="grid gap-3 text-sm">
          <div className="flex justify-between border-b border-white/[0.05] pb-3">
            <span className="text-slate-400">Нэр</span>
            <input className="input max-w-[65%]" aria-label="Нэр" maxLength={120} value={name} onChange={e=>setName(e.target.value)} disabled={savingProfile}/>
          </div>
          <div className="flex justify-between border-b border-white/[0.05] pb-3">
            <span className="text-slate-400">Имэйл</span>
            <span>{user.email}</span>
          </div>
          <div className="flex justify-between border-b border-white/[0.05] pb-3">
            <span className="text-slate-400">Цагийн бүс</span>
            <input className="input max-w-[65%]" aria-label="Цагийн бүс" list="timezones" required maxLength={80} value={zone} onChange={e=>setZone(e.target.value)} disabled={savingProfile}/><datalist id="timezones">{["Asia/Ulaanbaatar","Asia/Shanghai","Asia/Seoul","Asia/Tokyo","Europe/London","America/New_York","UTC"].map(z=><option key={z} value={z}/>)}</datalist>
          </div>
          <div className="flex justify-between border-b border-white/[0.05] pb-3">
            <span className="text-slate-400">Хэл</span>
            <span>{user.language === "mn" ? "Монгол" : user.language}</span>
          </div>
          <div className="flex justify-between border-b border-white/[0.05] pb-3">
            <span className="text-slate-400">Албан ёсны эрх</span>
            <span className={`font-semibold ${user.role === "admin" ? "text-amber-400" : "text-slate-200"}`}>
              {user.role === "admin" ? "Админ (Admin)" : "Хэрэглэгч (User)"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Нэвтрэх хэлбэр</span>
            <span className="text-slate-200">
              {user.auth_provider === "google" ? "Google OAuth" : "Имэйл / Нууц үг"}
            </span>
          </div>
        </div>
        <button className="btn-primary" disabled={savingProfile||(name===(user.name??"")&&zone===user.timezone)}>{savingProfile?"Хадгалж байна…":"Профайл хадгалах"}</button>
      </form>

      <GoogleConnections />
      <section className="card space-y-3"><h2 className="text-lg font-semibold">Миний мэдээлэл</h2><p className="text-sm text-slate-400">Зорилго, дадал, ажил, тэмдэглэл, өдрийн бүртгэл болон Google хураангуйгаа JSON файл болгон татаж аваарай. Нууц мэдээлэл агуулж болох тул файлыг хувийн, хамгаалалттай газар хадгална уу.</p><button className="btn-ghost" disabled={exporting} onClick={exportData}>{exporting?"Татаж байна…":"Миний бүх бүртгэлийг татах"}</button></section>
      <div className="card">
        <h2 className="card-title">🔐 Нэвтрэлт</h2>
        <p className="mb-4 text-sm text-slate-500">
          Гарах товч дарахад энэ төхөөрөмж дээрх нэвтрэлт дуусна.
        </p>
        <button onClick={onLogout} className="btn-ghost text-rose-400 hover:!bg-rose-500/10">
          <LogoutIcon /> Гарах
        </button>
      </div>

      <p className="text-center text-xs text-slate-600">
        LifeOS
      </p>
    </div>
  );
}
