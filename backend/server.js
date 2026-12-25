require("dotenv").config();
const express=require("express");
const mongoose=require("mongoose");
const connectDB=require("./config/db");
const auth=require("./middlewares/authMiddleware");
const app=express();
app.disable("x-powered-by");
app.use((req,res,next)=>{
  res.set({"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY"});
  next();
});
app.use(express.json({limit:"8kb"}));
const windows=new Map();
function limit(key,max) {
  const now=Date.now();
  let state=windows.get(key);
  if (!state || state.until<=now) {
    if (windows.size>=20000) return false;
    windows.set(key,state={count:0,until:now+60000});
  }
  return ++state.count<=max;
}
setInterval(()=>{for(const [k,v] of windows) if(v.until<=Date.now()) windows.delete(k)},60000).unref();
app.use("/api",(req,res,next)=>{
  if (!limit("ip:"+req.ip,1200)) return res.status(429).json({message:"Please retry later"});
  if (req.method==="POST" && (!req.is("application/json") || !req.body || Array.isArray(req.body)))
    return res.status(400).json({message:"Invalid request"});
  next();
});
app.use("/api/auth",(req,res,next)=>{
  if(req.method==="POST"){
    const {phone,password,name,email,district}=req.body;
    if(typeof phone!=="string" || !/^(?:0|94|\+94)?7\d{8}$/.test(phone) ||
       typeof password!=="string" || !password || password.length>256)
      return res.status(400).json({message:"Invalid phone or password"});
    if(!limit("auth:"+phone.slice(-9),10)) return res.status(429).json({message:"Please retry in a minute"});
    if(req.path.toLowerCase().replace(/\/$/,"")==="/register" &&
      (![name,email,district].every(v=>typeof v==="string" && v.trim() && v.length<=150) ||
       !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length<8 || Buffer.byteLength(password)>72))
       return res.status(400).json({message:"Check your details and use a password of at least 8 characters (max 72 bytes)."});
  }
  next();
},require("./routes/auth"));
for(const route of ["weather","alerts","outbreaks","tts"]){
  app.use("/api/"+route,auth,(req,res,next)=>{
    if(!limit(route+":"+req.user.id,route==="tts"?10:90)) return res.status(429).json({message:"Please retry later"});
    next();
  },require("./routes/"+route));
}
app.get("/",(_,res)=>res.json({message:"Govi Nena backend is running."}));
app.get("/health",(_,res)=>{
  const up=mongoose.connection.readyState===1;
  res.status(up?200:503).json({status:up?"UP":"DOWN",database:up?"CONNECTED":"UNAVAILABLE"});
});
app.use((_,res)=>res.status(404).json({message:"Not found"}));
app.use((err,req,res,next)=>res.status(err.status===413?413:err.status===400?400:500).json({message:"Request failed"}));
if(require.main===module){
  if(!process.env.MONGO_URI || Buffer.byteLength(process.env.JWT_SECRET||"")<32)
    throw Error("Set MONGO_URI and a strong JWT_SECRET (at least 32 bytes)");
  connectDB().then(()=>app.listen(process.env.PORT||5000,()=>console.log("Govi Nena API ready")));
}
module.exports=app;
