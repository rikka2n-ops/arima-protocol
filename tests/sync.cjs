const assert=require('node:assert/strict');
const {setup,pageFor,sample}=require('./fixture.cjs');
async function run(s){
 const opts={owner:'account-A'}, db={state:sample(125),revision:1};
 const p=await pageFor(s,!!process.env.WEBKIT,db,opts);
 const read=()=>p.evaluate(()=>window.arimaCloudBridge.snapshot());
 const reload=async()=>{await p.reload();await p.waitForSelector('body.arima-auth-ready',{state:'attached'})};
 const task=(state,id)=>Object.values(state.tasksByDay).flatMap(d=>d.work||[]).find(t=>t.id===id);
 await p.waitForTimeout(1200);
 const ref=db.revision;db.wait=1600;
 await reload();
 const ms=await p.evaluate(()=>Math.round(performance.now()));
 console.log('Warm launch with delayed server (ms)',ms);
 await p.click('[data-task-row=t1] .taskCheckWrap');
 db.wait=0;await p.waitForTimeout(2500);
 assert(task(db.state,'t1').done,'startup overwrote local change');assert(db.revision>ref);
 // Simulate an actual reload without network and restore connectivity.
 db.offline=true;await p.click('[data-task-row=t2] .taskCheckWrap');await p.waitForTimeout(150);
 await reload();assert(task(await read(),'t2').done);
 db.offline=false;await p.evaluate(()=>window.dispatchEvent(new Event('online')));await p.waitForTimeout(1100);
 assert(task(db.state,'t2').done,'offline edit did not sync');
 console.log('Delayed startup, offline restart, upload OK');
 const A=structuredClone(db);
 opts.owner='account-B';db.revision=1;db.state=sample(1);await reload();await p.waitForTimeout(800);
 assert.equal((await read()).ranks.length,1);assert(!task(await read(),'t1').done);
 assert.equal(await p.evaluate(()=>window.arimaMedia.accountStore.get(window.__arimaUserId,'action-history-1')),null);
 opts.owner='account-A';Object.assign(db,A);await reload();await p.waitForTimeout(800);
 assert.equal((await read()).ranks.length,125);assert(task(await read(),'t1').done);
 console.log('Profile isolation OK');
 await p.click('[data-task-row=t3] .taskCheckWrap');
 db.revision++;db.state.ranks[0].name='Remote';db.state.ranks[0].fullName='Remote';
 await p.waitForTimeout(1300);
 assert.equal((await read()).ranks[0].name,'Remote');
 assert(await p.evaluate(async()=>{const backups=await window.arimaMedia.accountStore.list(window.__arimaUserId,'backup:ui:');return backups.some(x=>Object.values(JSON.parse(x.value.json).tasksByDay).some(d=>d.work.some(t=>t.id==='t3'&&t.done)))}));
 console.log('Cloud conflict with recoverable personal backup OK');
 assert.deepEqual(p.errors,[]);
}
(async()=>{const s=await setup();try{await run(s)}finally{await s.close()}})().catch(e=>{console.error(e.stack);process.exitCode=1});
