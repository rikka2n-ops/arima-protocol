// Every shell has one version. A failed install keeps the previous build.
const CACHE = 'arima-stable-2.1.4';
const FILES = [
  'arima-finale.js','arima-personal.js','arima-horizon.js','arima-horizon.css','arima-horizon.webp',
  'arima-base.css','arima-app-core.js',
  'arima-chronicle.js', 'arima-chronicle.css',
  'arima-journey.css',
  'arima-planner.css','arima-planner.js',
  'arima-freedom.css', 'arima-freedom.js', 'arima-dawn.webp', 'arima-desk.webp', 'arima-sky.webp', 'arima-home.webp', 'arima-night.webp', 'arima-face-1.webp', 'arima-face-2.webp', 'arima-face-3.webp', 'arima-face-4.webp',
  './','manifest.webmanifest','arima-config.js','arima-media.js','arima-cloud.js',
  'arima-tutorial.js','arima-product-pass.js','arima-training-progress.js',
  'arima-rank-arcs.js','arima-special-operations.js','arima-life-tools.js','arima-stable.js',
  'arima-fluid.css','arima-premium.css','arima-special-operations.css','arima-stable.css',
  'vendor/supabase-2.120.1.js','assets/arima-profile.png','assets/arima-app-icon.png','assets/arima-app-icon.svg'
];
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const tabs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const tab=tabs.find(t=>t.url.startsWith(self.registration.scope));
    if(tab){await tab.focus();tab.postMessage('arima:today');return}
    await self.clients.openWindow(new URL('./#today',self.registration.scope).href);
  })());
});
const shell = new Set(FILES.map(path => new URL(path,self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([...shell].map(url=>new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => event.waitUntil((async () => {
  const versions = await caches.keys();
  await Promise.all(versions.filter(k=>/^arima-(m\d+|stable-)/.test(k)&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request, url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin)return;
  // Never cache login redirects, profile data or API requests.
  if(url.search||url.hash)return;
  // Pages redirects index.html to the scope. Navigation requests reject a cached redirect.
  const key=url.href===new URL('index.html',self.registration.scope).href?self.registration.scope:url.href;
  if(!shell.has(key)&&!url.pathname.startsWith(new URL('assets/',self.registration.scope).pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const hit=await cache.match(key);
    if(hit && !hit.redirected)return hit;
    const response=await fetch(key===self.registration.scope?key:req);
    if(response.ok&&!response.redirected&&response.type==='basic')await cache.put(key,response.clone()).catch(()=>{});
    return response;
  })());
});
