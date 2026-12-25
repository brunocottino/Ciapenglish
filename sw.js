/* Ciap-English service worker: gioco disponibile anche offline */
const V="ciap-english-v230";
const CORE=["./","./index.html","./manifest.webmanifest","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./icons/apple-touch-icon.png","./icons/favicon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!=="ciap-img-3d"&&k!=="ciap-vox").map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
  // statistiche e pagina admin: sempre dalla rete, mai in cache
  if(u.origin===location.origin&&(u.pathname.startsWith("/api/")||u.pathname.endsWith("admin.html")))return;
  // pagina: prima la rete (per avere sempre l'ultima versione), poi la copia salvata
  if(r.mode==="navigate"){e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(V).then(c=>c.put("./index.html",cp));return res}).catch(()=>caches.match("./index.html")));return}
  // immagini 3D delle parole (CDN): prima la copia salvata, così funzionano anche offline
  if(u.hostname==="cdn.jsdelivr.net"&&u.pathname.includes("fluent-emoji-3d")){e.respondWith(caches.open("ciap-img-3d").then(c=>c.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok||res.type==="opaque")c.put(r,res.clone());return res}))));return}
  // voci registrate: una volta scaricate restano sul telefono (il nome cambia se cambia la voce)
  if(u.origin===location.origin&&u.pathname.includes("/vox/")){e.respondWith(caches.open("ciap-vox").then(c=>c.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res}))));return}
  // caratteri Google e file del gioco: copia salvata, aggiornata in sottofondo
  if(u.origin===location.origin||/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){e.respondWith(caches.match(r).then(hit=>{const net=fetch(r).then(res=>{if(res.ok||res.type==="opaque"){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res}).catch(()=>hit);return hit||net}))}
});
