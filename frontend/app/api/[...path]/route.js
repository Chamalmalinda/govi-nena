import { NextResponse } from "next/server";

const paths = new Set(["POST auth/login","POST auth/register","GET auth/me",
  "GET weather","GET alerts","GET outbreaks","POST outbreaks"]);
const secure = process.env.NODE_ENV === "production";
const name = secure ? "__Host-gn_session" : "gn_session";
const headers = {"Cache-Control":"private, no-store","Vary":"Cookie"};
function json(data,status=200) {
  return NextResponse.json(data,{status,headers});
}
function session(response,token) {
  response.cookies.set(name,token,{path:"/",httpOnly:true,secure,sameSite:"lax",maxAge:token?604800:0});
  return response;
}
async function gateway(req,{params}) {
  const path = (await params).path.join("/");
  const post = req.method === "POST";
  if (post && (req.headers.get("x-gn-request") !== "1" ||
      (req.headers.has("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin"))) {
    return json({message:"Invalid origin"},403);
  }
  if (post && path === "auth/logout") return session(json({ok:true}),"");
  if (!paths.has(req.method+" "+path)) return json({message:"Not found"},404);
  const login = path === "auth/login";
  const needsSession = !login && path !== "auth/register";
  const token = req.cookies.get(name)?.value;
  if (needsSession && !token) return json({message:"Sign in again"},401);
  const origin = process.env.BACKEND_URL || (!secure && "http://127.0.0.1:5000");
  if (!origin || (secure && !origin.startsWith("https://") && !/^http:\/\/(?:localhost|127\.0\.0\.1)(?::[0-9]{1,5})?\/?$/i.test(origin))) return json({message:"Configure server BACKEND_URL"},503);
  let body;
  if (post) {
    if (!req.headers.get("content-type")?.startsWith("application/json")) return json({message:"JSON required"},415);
    if (Number(req.headers.get("content-length"))>8192) return json({message:"Request too large"},413);
    body = await req.text();
    if (Buffer.byteLength(body)>8192) return json({message:"Request too large"},413);
  }
  try {
    const url = new URL("/api/"+path, origin);
    if (!post) url.search = req.nextUrl.search;
    const response = await fetch(url,{method:req.method,body,cache:"no-store",redirect:"error",
      signal:AbortSignal.timeout(18000),headers:{"Content-Type":"application/json",
        ...(needsSession?{Authorization:"Bearer "+token}:{})}});
    const data = await response.json();
    if (login && response.ok && data.token) return session(json({user:data.user}),data.token);
    if (path === "auth/register" && response.ok) return json({ok:true},201);
    if (needsSession && response.status === 401) return session(json({message:"Sign in again"},401),"");
    return json(data,response.status);
  } catch {
    return json({message:"Service unavailable. Please retry."},502);
  }
}
export {gateway as GET,gateway as POST};
