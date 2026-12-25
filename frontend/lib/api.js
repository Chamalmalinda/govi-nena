export async function apiFetch(path,options={}) {
  const normalized=new URL(path,window.location.origin);
  if(normalized.origin!==window.location.origin || !normalized.pathname.startsWith("/api/")) throw Error("Invalid API path");
  for(const field of ["lat","lng"]){
    const value=normalized.searchParams.get(field);
    if(value && Number.isFinite(+value)) normalized.searchParams.set(field,(+value).toFixed(2));
  }
  const response = await fetch(normalized, {...options,cache:"no-store",credentials:"same-origin",
    headers:{...options.headers,"X-GN-Request":"1"}});
  if (response.status===401 && !path.startsWith("/api/auth/")) {
    localStorage.removeItem("govi_nena_session");
    localStorage.removeItem("govi_nena_user");
    window.location.replace("/login");
  }
  if(response.ok && normalized.pathname==="/api/weather") {
    const data=await response.clone().json().catch(()=>null);
    if(data && data.temperature==null && !options.signal?.aborted) {
      const fallback=await directWeather(normalized.searchParams);
      if(options.signal?.aborted) throw new DOMException("Aborted","AbortError");
      if(fallback) return new Response(JSON.stringify({...data,...fallback}),{
        headers:{"Content-Type":"application/json","Cache-Control":"private, no-store"}
      });
    }
  }
  return response;
}

// Use a direct forecast only after the authenticated server returns a location without a temperature.
const forecasts=new Map();
const inFlight=new Map();
async function directWeather(params) {
  const latitude=params.get("lat"),longitude=params.get("lng");
  if(!latitude||!longitude||![latitude,longitude].every(v=>Number.isFinite(+v)) ||
    Math.abs(+latitude)>90 || Math.abs(+longitude)>180) return null;
  const query=new URLSearchParams({latitude,longitude,current:"temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code"}).toString();
  const cached=forecasts.get(query);
  if(cached && cached.until>Date.now()) return cached.value;
  if(inFlight.has(query)) return inFlight.get(query);
  const task=fetchForecast(query).then(value=>{
    if(forecasts.size>=32) forecasts.delete(forecasts.keys().next().value);
    forecasts.set(query,{value,until:Date.now()+(value?300000:15000)});
    return value;
  }).finally(()=>inFlight.delete(query));
  inFlight.set(query,task);
  return task;
}
async function fetchForecast(query){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),7000);
  try {
    const result=await fetch("https://api.open-meteo.com/v1/forecast?"+query,{
      signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer",
      redirect:"error",cache:"no-store"
    });
    if(!result.ok) return null;
    const {current:c}=await result.json();
    if(!Number.isFinite(c?.temperature_2m)) return null;
    const fmt=(v,u)=>Number.isFinite(v)?Math.round(v)+u:null;
    return {temperature:fmt(c.temperature_2m,"°C"),humidity:fmt(c.relative_humidity_2m,"%"),
      windSpeed:fmt(c.wind_speed_10m," km/h"),weatherCode:c.weather_code??null,
      currentWeatherTime:c.time??null,timezone:"UTC",weatherSource:"browser"};
  }catch{return null;}
  finally{clearTimeout(timer);}
}
