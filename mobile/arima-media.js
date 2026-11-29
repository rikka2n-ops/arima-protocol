(()=>{"use strict";
const DB="arima-user-media-v1",STORE="media";let opening=null;
const open=()=>{
  if(!globalThis.indexedDB)return Promise.reject(new Error("IndexedDB is unavailable"));
  if(!opening)opening=new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB,1);
    request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE)};
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error("Media store could not be opened"));
  });
  return opening;
};
const key=(owner,slot)=>`${owner}:${slot}`;
const token=(slot,value)=>{let hash=2166136261;for(let i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,16777619)}return`__ARIMA_MEDIA__:${slot}:${(hash>>>0).toString(16).padStart(8,"0")}`};
const run=(owner,slot,mode,value)=>open().then(db=>new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE),request=mode==="readonly"?store.get(key(owner,slot)):value?store.put(value,key(owner,slot)):store.delete(key(owner,slot));request.onsuccess=()=>resolve(request.result||null);request.onerror=()=>reject(request.error||new Error("Media storage failed"));tx.onabort=()=>reject(tx.error||new Error("Media storage transaction aborted"))}));
window.arimaMedia={available:!!globalThis.indexedDB,token,put:(owner,slot,value)=>run(owner,slot,"readwrite",value),get:(owner,slot)=>run(owner,slot,"readonly"),remove:(owner,slot)=>run(owner,slot,"readwrite","")};
})();
