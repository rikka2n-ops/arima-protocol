const {setup,sample,pageFor}=require('./fixture.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const touch=!!process.env.WEBKIT;
async function run(s){
 const ctx=await s.browser.newContext({serviceWorkers:'allow'});
 const anon=await ctx.newPage();anon.setDefaultTimeout(7500);
 await ctx.route('**/*',r=>r.request().url().startsWith(s.url+'/')?r.continue():r.abort());
 await anon.goto(s.url);
 await anon.waitForSelector('#arima-cloud-email');
 assert(await anon.evaluate(()=>!!window.supabase?.createClient));
 console.log('Bundled SDK and signed-out screen OK');
 if(!touch){
   await anon.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:30000});
   const cached=await anon.evaluate(async()=>{
     const hit=await caches.match(new URL('./',location.href));
     return !!hit && hit.ok && !hit.redirected;
   });
   assert(cached,'Pages must cache the canonical URL without a redirect');
   await ctx.setOffline(true);
   const response=await anon.reload({waitUntil:'domcontentloaded'});
   assert(response.ok() && response.fromServiceWorker(),'Offline navigation must be served from the service worker');
   await anon.waitForSelector('#arima-cloud-email');console.log('PWA offline shell OK');
 }
 await ctx.close();
 const db={state:sample(200,500),revision:1};
 const p=await pageFor(s,touch,db);
 const click=async selector=>{const el=p.locator(selector).first();if(touch)await el.tap();else await el.click()};
 const nav=async view=>{if(touch)await click('[data-menu-open]');await click(touch?'[data-menu-view='+view+']':'.navBtn[data-view='+view+']');await p.waitForTimeout(250)};
 const state=()=>p.evaluate(()=>window.arimaCloudBridge.snapshot());
 const ss=async tag=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+tag+(touch?'-phone':'-desktop')+'.png'})};
 p.on('dialog',d=>d.accept());
 p.setDefaultTimeout(8000);
 try{
  await p.waitForSelector('.taskList .task');
  const start=Date.now();await click('[data-task-row=t0] .taskCheckWrap');await p.waitForSelector('[data-task-row=t0].done',{state:'attached'});
  console.log('500 tasks / 200 ranks: mark incl. Playwright ms',Date.now()-start);
  assert.equal(await p.locator('.taskList .task').count(),500);
  assert(await p.locator('[data-task-row=t0] input').isChecked());
  await click('[data-task-tools-toggle]');await click('#focusToggle');
  await p.waitForTimeout(250);
  assert(!await p.isVisible('#campaignBar'));assert(!await p.isVisible('#dayModeStrip'));assert(!await p.isVisible('#view-tasks .sideDayPicker'));
  if(!await p.isVisible('#focusToggle'))await click('[data-task-tools-toggle]');await click('#focusToggle');
  await nav('ranks');await p.waitForSelector('[data-rank-open]');
  assert.equal(await p.locator('[data-rank-open]').count(),200);
  await click('[data-rank-rewards-toggle=st3]');assert(await p.locator('[data-rank-reward-check=st3]').isVisible());
  console.log('focus mode, rank rewards OK');
  await nav('settings');await click('.habitManagementGroup>summary');await click('#addHabitSettingsBtn');await p.fill('#mHabitTitle','Кофе');await click('#mHabitSave');
  await p.waitForFunction(()=>window.arimaCloudBridge.snapshot().habits.some(h=>h.title==='Кофе'));
  const added=(await state()).habits.find(h=>h.title==='Кофе').id;
  await click('[data-habit-edit="'+added+'"]');await p.fill('#mHabitTitle','Сладкий кофе');await click('#mHabitSave');
  await click('[data-habit-delete="'+added+'"]');assert.equal((await state()).habits.length,1);
  console.log('habit add, edit, delete OK');
  await click('#lifeToolsGroup>summary');
  await p.fill('[data-life-highlight="0"]','Мой результат');
  await click('[data-life-review-save]');
  assert(JSON.stringify((await state()).v54.lifeTools.weeklyReviews).includes('Мой результат'));
  await click('[data-life-week="-7"]');await click('[data-life-week="7"]');
  assert.equal(await p.inputValue('[data-life-highlight="0"]'),'Мой результат');
  await click('#lifeToolsGroup>summary');
  await click('#arima-v70-advanced>summary');
  const expand=async selector=>p.locator(selector).evaluate(el=>{for(let d=el;d;d=d.parentElement)if(d.tagName==='DETAILS')d.open=true});
  await expand('#styleChooser');
  for(const style of ['classic','total-black','protocol-minimal']){await click('[data-app-style="'+style+'"]');assert.equal((await state()).v54.appStyle,style)}
  console.log('weekly highlights and styles OK');
  await expand('#exportBtn');const download=p.waitForEvent('download');await click('#exportBtn');
  const file=await (await download).path();const payload=JSON.parse(fs.readFileSync(file,'utf8'));
  assert.equal(payload.ownerUserId,'fixture-account');assert(JSON.stringify(payload).includes('Мой результат'));
  await p.setInputFiles('#importFile',{name:'data.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(payload))});
  await p.waitForTimeout(650);
  assert.equal((await state()).ranks.length,200);assert.match(await p.locator('#toastMessage').innerText(),/Данные импортированы/);
  console.log('JSON export and import OK');
  await expand('#arima-help-settings button');await click('#arima-help-settings button');
  await p.waitForSelector('#arima-tutorial-title');await click('#arima-tutorial-controls [data-action=next]');
  await p.waitForTimeout(250);await p.waitForSelector('#arima-tutorial-spot');await click('#arima-tutorial-controls [data-action=close]');
  assert.deepEqual(p.errors,[]);console.log('tutorial startup and step navigation OK');
 }catch(e){await ss('qa-fail');throw e}
}
(async()=>{const s=await setup();try{await run(s)}finally{await s.close()}})().catch(e=>{console.error(e.stack);process.exitCode=1});
