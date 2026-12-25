const axios = require("axios");
const cache = new Map();
const pending = new Map();
let nextLookup = 0;
async function place(lat,lon) {
  if (Date.now()<nextLookup) return null;
  nextLookup=Date.now()+1100;
  try {
    const {data} = await axios.get("https://nominatim.openstreetmap.org/reverse",{
      params:{format:"json",lat,lon,zoom:12},timeout:2300,
      headers:{"User-Agent":"GoviNena/2.0 (crop weather)","Accept-Language":"en"}});
    const a=data.address || {};
    return a.village || a.town || a.city || a.suburb || a.county || a.state || null;
  } catch { return null; }
}
async function load(latitude,longitude,key) {
  const [locationName,response] = await Promise.all([
    place(latitude,longitude),
    axios.get("https://api.open-meteo.com/v1/forecast", {
      params:{latitude,longitude,current:"temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code",wind_speed_unit:"kmh",timezone:"UTC"},
      timeout:7000
    }).catch(()=>null)
  ]);
  const c=response?.data?.current;
  const fmt=(v,unit)=>Number.isFinite(v)?Math.round(v)+unit:null;
  const value={locationName:locationName || key,temperature:fmt(c?.temperature_2m,"°C"),
    humidity:fmt(c?.relative_humidity_2m,"%"),windSpeed:fmt(c?.wind_speed_10m," km/h"),
    weatherCode:c?.weather_code ?? null,currentWeatherTime:c?.time || null,timezone:"UTC"};
  if(cache.size>=512) cache.delete(cache.keys().next().value);
  if(value.temperature) cache.set(key,{value,until:Date.now()+300000});
  return value;
}
exports.getWeather=async(req,res)=>{
  const {lat,lng}=req.query;
  if (![lat,lng].every(x=>typeof x==="string" && /^-?\d{1,3}(\.\d+)?$/.test(x)) ||
      Math.abs(+lat)>90 || Math.abs(+lng)>180) return res.status(400).json({message:"Invalid coordinates"});
  const y=Number((+lat).toFixed(2)),x=Number((+lng).toFixed(2));
  const key=y+", "+x;
  const hit=cache.get(key);
  if(hit?.until>Date.now()) return res.json(hit.value);
  if(!pending.has(key)) pending.set(key,load(y,x,key).finally(()=>pending.delete(key)));
  try {return res.json(await pending.get(key));}
  catch {return res.status(502).json({message:"Weather unavailable"});}
};
