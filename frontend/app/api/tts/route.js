export async function GET(req) {
  const prod=process.env.NODE_ENV==="production";
  const token=req.cookies.get(prod?"__Host-gn_session":"gn_session")?.value;
  if(!token) return new Response(null,{status:401});
  const origin=process.env.BACKEND_URL || (!prod && "http://127.0.0.1:5000");
  if(!origin || (prod && !origin.startsWith("https://") && !/^http:\/\/(?:localhost|127\.0\.0\.1)(?::[0-9]{1,5})?\/?$/i.test(origin))) return new Response(null,{status:503});
  try {
    const url=new URL("/api/tts",origin);
    url.search=req.nextUrl.search;
    const audio=await fetch(url,{headers:{Authorization:"Bearer "+token},redirect:"error",
      signal:AbortSignal.timeout(15000),cache:"no-store"});
    if(!audio.ok) return new Response(null,{status:audio.status});
    return new Response(audio.body,{headers:{"Content-Type":"audio/mpeg","Cache-Control":"private, no-store"}});
  }catch{return new Response(null,{status:502});}
}
