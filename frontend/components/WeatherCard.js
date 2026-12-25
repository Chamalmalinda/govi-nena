"use client";
import {useState,useEffect} from "react";
import {CloudSun,RefreshCw} from "lucide-react";
import {resolveScanLocation,getBestCoords} from "@/lib/location";
import {apiFetch} from "@/lib/api";

export default function WeatherCard({user,language,permission}){
  const [data,setData]=useState(null);
  const [attempt,setAttempt]=useState(0);
  const si=language==="si";
  const gps=permission==="granted" || permission==="hidden";
  useEffect(()=>{
    if(!user) return;
    const abort=new AbortController();
    async function load(){
      const {coords,source}=gps?await resolveScanLocation():getBestCoords(user.district);
      if(abort.signal.aborted)return;
      if(!coords) {setData({});return;}
      const [lng,lat]=coords.map(n=>n.toFixed(2));
      setData(null);
      try{
        const res=await apiFetch(`/api/weather?lat=${lat}&lng=${lng}`,{signal:abort.signal});
        if(!res.ok) throw Error();
        const current=await res.json();
        if(!abort.signal.aborted) setData({...current,source});
      }catch{if(!abort.signal.aborted)setData({source});}
    }
    load();
    const update=()=>{if(!document.hidden)setAttempt(a=>a+1)};
    const timer=setInterval(update,600000);
    window.addEventListener("online",update);
    return ()=>{abort.abort();clearInterval(timer);window.removeEventListener("online",update)};
  },[user,gps,attempt]);
  const exact=data?.source==="gps";
  return <section className="mx-6 mt-5 rounded-2xl border border-green-200 bg-green-50 p-4 text-green-950" aria-live="polite">
    <div className="flex items-center gap-3">
      <CloudSun size={28}/>
      <div className="flex-1">
        <p className="font-semibold">{exact?(data.locationName||"GPS"):user?.district}</p>
        <p className="text-xs">{exact?"GPS":si?"දිස්ත්‍රික් ඇස්තමේන්තුව":"District estimate"}</p>
      </div>
      <strong className="text-xl">{data?.temperature || "—"}</strong>
      <button aria-label={si?"යළි ලබාගන්න":"Refresh weather"} className="p-2" onClick={()=>setAttempt(a=>a+1)}><RefreshCw size={17} className={!data?"animate-spin":""}/></button>
    </div>
    <p className="mt-2 text-sm">{!data?(si?"ලබාගනිමින්…":"Loading…"):data.temperature?
      <>{si?"ආර්ද්‍රතාව":"Humidity"} {data.humidity || "—"} · {si?"සුළඟ":"Wind"} {data.windSpeed || "—"}</>:
      (si?"කාලගුණ දත්ත ලබාගත නොහැක":"Weather unavailable")}</p>
    <p className="mt-2 text-[10px] text-green-800"><a href="https://open-meteo.com/">Open-Meteo</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></p>
  </section>
}
