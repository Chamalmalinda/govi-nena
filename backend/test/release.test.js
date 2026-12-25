const test=require("node:test");
const assert=require("node:assert/strict");
const app=require("../server");
const axios=require("axios");
const {getWeather}=require("../controllers/weatherController");
test("API authentication, invalid requests and health without MongoDB",async t=>{
  const server=await new Promise(resolve=>{const s=app.listen(0,"127.0.0.1",()=>resolve(s))});
  t.after(()=>server.close());
  const base="http://127.0.0.1:"+server.address().port;
  for(const route of ["auth/me","weather","alerts","outbreaks","tts"]){
    const response=await fetch(base+"/api/"+route);
    assert.equal(response.status,401);
    assert.match(response.headers.get("cache-control"),/no-store/);
  }
  assert.equal((await fetch(base+"/health")).status,503);
  assert.equal((await fetch(base+"/api/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:"{}"})).status,400);
});
test("weather rejects invalid locations, preserves zeroes and coalesces requests",async t=>{
  let count=0;
  t.mock.method(axios,"get",async url=>{
    if(url.includes("nominatim")) throw Error("No location name");
    count++;
    return {data:{current:{temperature_2m:0,relative_humidity_2m:80,wind_speed_10m:0}}};
  });
  const read=async(lat,lng)=>{
    let status=200;
    return getWeather({query:{lat,lng}},{status(x){status=x;return this},json(data){return {status,data}}});
  };
  assert.equal((await read("91","80")).status,400);
  assert.equal((await read("","80")).status,400);
  const [first]=await Promise.all([read("7.29","80.64"),read("7.29","80.64")]);
  assert.equal(first.data.temperature,"0°C");
  assert.equal(first.data.windSpeed,"0 km/h");
  assert.equal(first.data.humidity,"80%");
  assert.equal((await read("7.29","80.64")).data.locationName,"7.29, 80.64");
  assert.equal(count,1);
});
