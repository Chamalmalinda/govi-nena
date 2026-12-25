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
  return response;
}
