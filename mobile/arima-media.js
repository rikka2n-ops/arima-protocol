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
const tokens=new Map();
window.addEventListener("arima:account-ready",()=>tokens.clear());
const token=(slot,value)=>{
 const cached=tokens.get(slot);
 if(cached?.data===value)return cached.result;
 let hash=2166136261;for(let i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,16777619)}const result=`__ARIMA_MEDIA__:${slot}:${(hash>>>0).toString(16).padStart(8,"0")}`;
 if(tokens.size>=12)tokens.clear();
 tokens.set(slot,{data:value,result});return result;
};
const run=(owner,slot,mode,value)=>open().then(db=>new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE),request=mode==="readonly"?store.get(key(owner,slot)):value!==undefined?store.put(value,key(owner,slot)):store.delete(key(owner,slot));let result=null,settled=false;const fail=error=>{if(settled)return;settled=true;reject(error||new Error("Storage transaction failed"))};request.onsuccess=()=>{result=request.result??null};request.onerror=()=>fail(request.error);tx.oncomplete=()=>{if(settled)return;settled=true;resolve(result)};tx.onerror=()=>fail(tx.error);tx.onabort=()=>fail(tx.error||new Error("Storage transaction aborted"))}));
const authOwner="__supabase_auth__",authSlot=k=>"token:"+k,localStorageStats=()=>{let entries=0,bytes=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i),v=localStorage.getItem(k)||"";entries++;bytes+=(k?.length||0)+v.length}}catch{}return{entries,approxBytes:bytes*2}},signalAuthError=(key,error)=>{try{window.dispatchEvent(new CustomEvent("arima:auth-storage-error",{detail:{key,message:error?.message||String(error||""),localStorage:localStorageStats()}}))}catch{}};
const authStorage={getItem:async key=>{try{const saved=await run(authOwner,authSlot(key),"readonly");if(typeof saved==="string")return saved}catch{}let legacy=null;try{legacy=localStorage.getItem(key)}catch{}if(legacy!==null){try{await run(authOwner,authSlot(key),"readwrite",legacy);try{localStorage.removeItem(key)}catch{}}catch{}}return legacy},setItem:async(key,value)=>{try{await run(authOwner,authSlot(key),"readwrite",String(value))}catch(idbError){try{localStorage.setItem(key,String(value));return}catch(localError){signalAuthError(key,localError);const error=new Error("Не удалось сохранить сессию: хранилище устройства заполнено или недоступно. Данные приложения не удалялись.");error.name="QuotaExceededError";error.cause=localError||idbError;throw error}}},removeItem:async key=>{let idbError=null;try{await run(authOwner,authSlot(key),"readwrite",undefined)}catch(e){idbError=e}let localError=null;try{localStorage.removeItem(key)}catch(e){localError=e}if(idbError||localError){const error=idbError||localError;signalAuthError(key,error);throw new Error("Не удалось надёжно удалить сохранённую сессию устройства. Повтори выход после восстановления хранилища.")}}};
// Split the two hot snapshots into a small record and an immutable image table.
// Commit them in the same transaction. Compare the generation in the database
// before reusing a table, since another tab can write between two edits.
const hot=slot=>slot==="profile"||slot==="synced";
const tables=new Map();
window.addEventListener("arima:account-ready",()=>{
 for(const [k,v] of tables)if(v.owner!==window.__arimaUserId)tables.delete(k);
});
function packProfile(value){
 const images=[],paths=[],indices=new Map();
 function walk(v,path){
  if(typeof v==="string"&&v.length>4096&&v.startsWith("data:image/")){
   if(!indices.has(v)){indices.set(v,images.length);images.push(v)}
   paths.push([path,indices.get(v)]);return null;
  }
  if(!v||typeof v!=="object")return v;
  if(Array.isArray(v))return v.map((x,i)=>walk(x,path.concat(i)));
  if(Object.getPrototypeOf(v)!==Object.prototype)return v;
  const copy={...v};
  for(const k of Object.keys(copy))copy[k]=walk(v[k],path.concat(k));
  return copy;
 }
 const body=walk(value,[]);
 return {body,images,paths};
}
function unpackProfile(record,images){
 if(!images)throw Error("Missing offline image table");
 for(const [path,index] of record.paths){
  let node=record.body;
  for(let i=0;i<path.length;i++){
   const k=path[i];
   if(!node||!Object.prototype.hasOwnProperty.call(node,k))throw Error("Invalid offline image path");
   if(i===path.length-1){
    if(typeof images[index]!=="string"||node[k]!==null)throw Error("Invalid offline image");
    node[k]=images[index];
   }else node=node[k];
  }
 }
 return record.body;
}
async function profileRecord(owner,slot,value,write){
 const db=await open(),id=key(owner,"state:"+slot),assets=key(owner,"pictures:"+slot);
 const packed=write&&value!==undefined?packProfile(value):null;
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,write?"readwrite":"readonly"),store=tx.objectStore(STORE);
  let result=null,next=null;
  tx.onabort=()=>reject(tx.error||new Error("Profile transaction aborted"));
  tx.oncomplete=()=>{
   if(next&&(!window.__arimaUserId||owner===window.__arimaUserId))tables.set(id,next);
   else tables.delete(id);
   resolve(result);
  };
  if(write&&!packed?.images.length){
   if(value===undefined)store.delete(id);else store.put(value,id);
   store.delete(assets);return;
  }
  const request=store.get(id);
  request.onsuccess=()=>{
   try{
    const prev=request.result,cached=tables.get(id);
    const valid=prev?.format==="arima.pictures.1"&&cached&&prev.tag===cached.tag;
    if(write){
     const {body,images,paths}=packed;
     const same=valid&&images.length===cached.images.length&&images.every((v,i)=>v===cached.images[i]);
     const tag=same?cached.tag:Date.now().toString(36)+Math.random().toString(36).slice(2);
     if(!same)store.put({images,tag},assets);
     store.put({format:"arima.pictures.1",body,paths,tag},id);
     next={owner,images,tag};return;
    }
    if(prev?.format!=="arima.pictures.1"){result=prev??null;return}
    if(valid){next=cached;result=unpackProfile(prev,cached.images);return}
    const read=store.get(assets);
    read.onsuccess=()=>{
     try{
      if(read.result?.tag!==prev.tag)throw Error("Incomplete offline image table");
      next={owner,tag:prev.tag,images:read.result.images};
      result=unpackProfile(prev,next.images);
     }catch(error){tx.abort();reject(error)}
    };
   }catch(error){tx.abort();reject(error)}
  };
 });
}
const accountStore={
 get:(owner,slot)=>hot(slot)?profileRecord(owner,slot,undefined,false):run(owner,"state:"+slot,"readonly"),
 put:(owner,slot,value)=>hot(slot)?profileRecord(owner,slot,value,true):run(owner,"state:"+slot,"readwrite",value),
 remove:(owner,slot)=>hot(slot)?profileRecord(owner,slot,undefined,true):run(owner,"state:"+slot,"readwrite",undefined),
 keys:(owner,prefix)=>listEntries(owner,prefix,true),list:(owner,prefix)=>listEntries(owner,prefix,false)};
const listEntries=(owner,prefix="",keysOnly)=>open().then(db=>new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readonly"),store=tx.objectStore(STORE),items=[],start=key(owner,"state:"+prefix),end=start+"\uffff",request=keysOnly?store.openKeyCursor(IDBKeyRange.bound(start,end)):store.openCursor(IDBKeyRange.bound(start,end));request.onsuccess=()=>{const cursor=request.result;if(cursor){const name=String(cursor.key).slice((owner+":state:").length);items.push(keysOnly?name:{key:name,value:cursor.value});cursor.continue()}};request.onerror=()=>reject(request.error||new Error("Storage listing failed"));tx.oncomplete=()=>resolve(items);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error("Storage listing aborted"))}));
window.arimaMedia={available:!!globalThis.indexedDB,token,put:(owner,slot,value)=>run(owner,slot,"readwrite",value),get:(owner,slot)=>run(owner,slot,"readonly"),remove:(owner,slot)=>run(owner,slot,"readwrite",undefined),authStorage,accountStore,localStorageStats};
})();
