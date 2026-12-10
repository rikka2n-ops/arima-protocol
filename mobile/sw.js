const C='arima-m102',A=['./','index.html','manifest.webmanifest','assets/arima-app-icon.png','assets/arima-app-icon.svg','arima-config.js','arima-media.js','arima-cloud.js','arima-fluid.css','arima-premium.css','arima-tutorial.js','arima-product-pass.js','rank-purpose-panels.js','arima-training-progress.js','arima-rank-arcs.js','arima-special-operations.js','arima-special-operations.css'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(A)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const request=e.request;if(request.method!=='GET')return;const url=new URL(request.url),sameOrigin=url.origin===self.location.origin,staticSdk=url.hostname==='cdn.jsdelivr.net'&&request.destination==='script';if(!sameOrigin&&!staticSdk)return;e.respondWith((async()=>{const cache=await caches.open(C);try{const response=await fetch(request);if(response.ok)e.waitUntil(cache.put(request,response.clone()).catch(()=>{}));if(response.status>=500)return await cache.match(request)||response;return response}catch{return await cache.match(request)||Response.error()}})())});







