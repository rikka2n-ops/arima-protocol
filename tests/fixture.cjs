// Local browser fixture. Only the Supabase transport is replaced, IndexedDB and application scripts are real.
const { chromium, webkit } = require('playwright');
const fs = require('node:fs'), path=require('node:path');
const http=require('node:http');
async function setup(){
 const base=path.resolve(__dirname,'../mobile');
 const server=http.createServer((req,res)=>{
  // Cloudflare Pages canonicalizes the entry before serving HTML.
  if(req.url==='/index.html'){res.writeHead(308,{Location:'/'});return res.end()}
  const file=path.resolve(base,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
  if(!file.startsWith(base+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
  res.setHeader('Content-Type',({js:'application/javascript',css:'text/css',html:'text/html; charset=utf-8',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'})[file.split('.').pop()]||'application/octet-stream');
  fs.createReadStream(file).pipe(res);
 });
 const browser=await (process.env.WEBKIT?webkit:chromium).launch({executablePath:process.env.TEST_BROWSER||undefined});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 return {browser,server,url:process.env.WEB_ORIGIN||'http://127.0.0.1:'+server.address().port,close:async()=>{await browser.close();server.close()}};
}
function sample(count=125,taskCount=4) {
 const d=new Date(); d.setMinutes(d.getMinutes()-d.getTimezoneOffset());const day=d.toISOString().slice(0,10);
 return {ranks:Array.from({length:count},(_,i)=>({id:'st'+i,fullName:'Звание '+(i+1),name:'Звание '+(i+1),days:i+1,arc:i<18?1:i<35?2:3,money:0,rewards:i===3?['Книга']:[]})),
 tasksByDay:{[day]:{work:Array.from({length:taskCount},(_,i)=>({id:'t'+i,title:['Утро','Работа','Тренировка','Чтение'][i]||'Дело '+i,done:false,children:i?[]:[{title:'Пробежка',id:'s0'},{title:'Душ',id:'s1'}]}))}},
 habits:[{id:'samplehabit',title:'Без сахара',slipDays:[]}],v54:{rankCriteriaVersion:99,rankMoneyPlanVersion:99}};
}
async function pageFor(s,phone,db,opts={}){
 const ctx=await s.browser.newContext({viewport:phone?{width:390,height:844}:{width:1440,height:900},isMobile:phone,hasTouch:phone,serviceWorkers:opts.sw?'allow':'block'});
 const p=await ctx.newPage();p.setDefaultTimeout(4500);p.errors=[];
 p.on('pageerror',e=>{p.errors.push(e.message);console.log('pageerror',e.stack.slice(0,400))});
 p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource')){console.log('console',m.text().slice(0,190));p.errors.push(m.text())}});
 await ctx.route('**/*',r=>r.request().url().startsWith(s.url+'/')?r.continue():r.abort());
 await p.exposeFunction('fixtureQuery',async q=>{
  if(db.wait)await new Promise(r=>setTimeout(r,db.wait));
  if(db.offline)throw Error('offline');
  if(q.patch){if(q.rev!==db.revision)return {data:null}; db.state=q.patch.state;db.revision=q.patch.revision;}
  return {data:db.state?{revision:db.revision,...(q.fields==='revision'?{}:{state:db.state})}:null};
 });
 await p.exposeFunction('fixtureOwner',()=>opts.owner||'fixture-account');
 await p.addInitScript(()=>{
  window.supabase={createClient:()=>({auth:{onAuthStateChange(){},getSession:async()=>({data:{session:{user:{id:await window.fixtureOwner(),email:'fixture@example.test'}}}})},from:()=>({
    rev:0,select(fields){this.fields=fields;return this},eq(k,v){if(k==='revision')this.rev=v;return this},insert(v){this.patch=v;return this},update(v){this.patch=v;return this},maybeSingle(){if(!navigator.onLine)throw Error('offline');return window.fixtureQuery({fields:this.fields,rev:this.rev,patch:this.patch})}
  })})};
 });
 await p.goto(s.url);await p.waitForSelector('body.arima-auth-ready',{state:'attached'});return p;
}
module.exports={setup,sample,pageFor};
