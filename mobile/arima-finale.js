// Small, account-scoped effects. No counters stored in the user's task data.
window.createArimaFinale=function(api){
  'use strict';
  const $=id=>document.getElementById(id);
  const pictures=()=>api.state.v54.personal?.images||{};
  const scope=()=>window.__arimaUserId;
  const soundKeys={task:'Выполнено дело',rank:'Новое звание',day:'Идеальный день'};
  const gifType=f=>f?.type==='image/gif'||/\.gif$/i.test(f?.name||'');
  async function gif(file){
    if(file.size>4194304)throw Error('GIF до 4 МБ');
    const header=new Uint8Array(await file.slice(0,10).arrayBuffer());
    if(!/^GIF8[79]a/.test(String.fromCharCode(...header)))throw Error('Повреждённый GIF');
    const w=header[6]+256*header[7],h=header[8]+256*header[9];
    if(!w||!h||w*h>4194304||Math.max(w,h)>4096)throw Error('GIF до 4 Мп и 4096 пикселей по стороне');
    const blob=new Blob([file],{type:'image/gif'}),url=URL.createObjectURL(blob);
    try{
      const img=new Image();img.src=url;await img.decode();
      return await new Promise((ok,fail)=>{
        const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>fail(reader.error);reader.readAsDataURL(blob)
      })
    }finally{URL.revokeObjectURL(url)}
  }

  // The next task is a hint, never a change to the user's main task or sort order.
  let previous='',previousAt=0,chain=0;
  function impulse(done){
    const stamp=performance.now(),key=[scope(),api.day,api.parent].join('/');
    chain=done?previous===key&&stamp-previousAt<=10*60000?Math.min(chain+1,4):1:0;
    previous=key;previousAt=stamp;
    return chain
  }
  const exit=document.createElement('button');
  exit.type='button';exit.id='soloExit';exit.textContent='Выйти из фокуса';exit.dataset.focusToggle='1';
  const taskPanel=document.querySelector('#view-tasks .taskPanel');
  taskPanel.prepend(exit);
  const end=document.createElement('p');end.id='soloEnd';end.setAttribute('role','status');
  $('taskContent').after(end);
  function tasks(){
    const content=$('taskContent'),list=content.querySelector('.taskList,.taskBrowserList');
    const focus=!!api.state.v54.focusMode&&!api.editing;
    const open='[data-task-row]:not(.done,.editMode)';
    const first=list?.querySelector(open),solo=focus&&(list?.querySelector(open+':has(.nextGlow)')||first);
    const last=first&&!api.parent&&!first.nextElementSibling?.matches(open+', [data-more=open]')?first:null;
    const old=list?.querySelector('.lastStand');
    if(old!==last){
      old?.classList.remove('lastStand');old?.querySelector('.standNote')?.remove();
      if(last){
        last.classList.add('lastStand');
        const note=document.createElement('small');note.className='standNote';note.textContent='Остался один шаг';
        last.querySelector('.taskTitle').prepend(note);
      }
    }
    const before=list?.querySelector('.soloTask');
    if(before!==solo){before?.classList.remove('soloTask');if(solo)solo.classList.add('soloTask')}
    taskPanel.classList.toggle('soloMode',focus);
    const finished=!!(focus&&list&&!first&&list.querySelector('.task.done'));
    taskPanel.classList.toggle('soloFinished',finished);
    if(finished)end.textContent=api.parent?'Все шаги выполнены':'Все дела выполнены';

  }
  function medal(active,days){
    const tier=active.length?[365,180,90,30,7].find(n=>days>=n):0,card=$('rankRailCard');
    if(!card)return;
    let mark=$('ironWill');
    if(!tier){mark?.remove();return}
    if(!mark){mark=document.createElement('span');mark.id='ironWill';card.append(mark)}
    if(mark.textContent!==String(tier)){
      mark.textContent=tier;mark.dataset.level=tier;
      mark.title='Железная воля · '+tier+' дн. без срывов';
      mark.setAttribute('aria-label',mark.title);
    }
  }
  function rail(m){
    const today=api.today(),active=api.state.habits.filter(h=>api.active(h,today));
    medal(active,active.length?Math.min(...active.map(h=>api.streak(h,today))):0);
    const rank=m.current,wall=rank&&m.career.unlockedIds.includes(String(rank.id))?rank.wallpaper:'';
    if(rankOwner!==scope()||rankWall!==wall){rankOwner=scope();rankWall=wall;api.wall(api.state.v54.backgroundData||'')}
  }
  let rankWall='',rankOwner;
  function finalScene(dialog){
    const art=dialog.querySelector('.finalArt'),image=pictures().finish;
    if(art&&/^data:image\/(?:png|webp|jpeg|gif);base64,[a-z0-9+/=]+$/i.test(image||'')){
      art.style.background='linear-gradient(0deg,#090a0cf2,transparent 90%),url("'+image+'") center/cover';
    }
    const text=api.state.v54.personal?.finishText?.trim?.();
    const line=dialog.querySelector('.finalTotals + p');
    if(line&&text)line.textContent=text;
    play('day');
  }
  // Audio clips never enter account exports, cloud state or the public web bundle.
  const clips=new Map(),seq=new Map();
  let context,source,clipOwner,loadToken=0;
  const store=()=>window.arimaMedia?.accountStore;
  function unlock(){
    if(!clips.size||!scope()||clipOwner!==scope()||api.state.v54.sound===false)return;
    try{
      context??=new (window.AudioContext||window.webkitAudioContext)();
      if(context.state==='suspended'||context.state==='interrupted')context.resume().catch(()=>{});
      for(const clip of clips.values())if(!clip.ready)clip.ready=context.decodeAudioData(clip.data.slice(0)).catch(()=>null);
    }catch{}
  }
  document.addEventListener('pointerdown',unlock,{passive:true,capture:true});
  document.addEventListener('keydown',unlock,true);
  function play(key,preview=false){
    if(!preview&&api.state.v54.sound===false)return false;
    const clip=clips.get(key);if(!clip||clipOwner!==scope())return false;
    unlock();
    if(!context||!clip.ready)return false;
    const token=++loadToken;
    clip.ready.then(buffer=>{
      if(!buffer||token!==loadToken||clip!==clips.get(key)||clipOwner!==scope())return;
      try{source?.stop()}catch{}
      source=context.createBufferSource();source.buffer=buffer;
      const gain=context.createGain();gain.gain.value=.65;source.connect(gain).connect(context.destination);
      source.start(0,0,Math.min(key==='task'?2:8,buffer.duration))
    });
    return true
  }
  function paintSound(key){
    const row=document.querySelector('[data-clip="'+key+'"]');if(!row)return;
    const clip=clips.get(key);
    row.querySelector('small').textContent=clip?.name||'Стандартный';
    row.querySelectorAll('button').forEach(b=>b.hidden=!clip);
  }
  function account(){
    if(clipOwner===scope())return;
    clipOwner=scope();chain=0;previous='';loadToken++;
    try{source?.stop()}catch{}
    clips.clear();seq.clear();
    const id=scope();if(!id||!store())return;
    for(const k of Object.keys(soundKeys)){
      paintSound(k);
      store().get(id,'clip:'+k).then(c=>{
        if(c?.data&&scope()===id&&!seq.has(k)){clips.set(k,c);paintSound(k)}
      }).catch(()=>{})
    }
  }
  window.addEventListener('arima:account-ready',account);
  function sounds(root){
    account();
    for(const [k,title] of Object.entries(soundKeys)){
      const row=document.createElement('div');row.dataset.clip=k;row.className='arClip wide';
      row.innerHTML='<div><b>'+title+'</b><small></small></div><label>Загрузить<input type="file" accept="audio/*" aria-label="'+title+'"></label><button type="button" aria-label="Прослушать">▷</button><button type="button" aria-label="Убрать звук">×</button>';
      root.append(row);paintSound(k);
      const input=row.querySelector('input'),[listen,remove]=row.querySelectorAll('button');
      listen.onclick=()=>{if(api.state.v54.sound===false){api.notify('Включи звуки ARIMA');return}play(k,true)};
      const change=async f=>{
        const id=scope(),token=Symbol();seq.set(k,token);
        const live=()=>scope()===id&&seq.get(k)===token;
        try{
          if(!id||!store())throw Error('Хранилище недоступно');
          if(f){
            if(f.size>1048576)throw Error('Выбери звук до 1 МБ');
            context??=new (window.AudioContext||window.webkitAudioContext)();
            const data=await f.arrayBuffer(),buffer=await context.decodeAudioData(data.slice(0));
            if(!live())return;
            if(buffer.duration>12)throw Error('Выбери отрывок до 12 секунд');
            const item={name:f.name,data};await store().put(id,'clip:'+k,item);
            if(live())clips.set(k,{...item,ready:Promise.resolve(buffer)})
          }else{
            await store().remove(id,'clip:'+k);
            if(live())clips.delete(k)
          }
          if(live())paintSound(k);
        }catch(e){if(live())api.notify(e.name==='Error'?e.message:'Не удалось сохранить звук. Попробуй MP3 или WAV.')}
      };
      remove.onclick=()=>change(null);
      input.onchange=()=>{const f=input.files[0];input.value='';if(f)change(f)}
    }
  }
  // A local calendar export also works without a push service or an active browser tab.
  const link=new URL('./#today',location.href).href;
  function calendar(rem){
    const rules=rem.list.filter(r=>r.on&&/^([01]\d|2[0-3]):[0-5]\d$/.test(r.t));
    if(!rules.length){api.notify('Включи хотя бы одно время в списке');return}
    const esc=s=>String(s).replace(/\\/g,'\\\\').replace(/\r\n|[\r\n]/g,'\\n').replace(/[,;]/g,'\\$&');
    const fold=s=>{
      let n=0,value='';
      for(const ch of s){const len=new TextEncoder().encode(ch).length;if(n+len>75){value+='\r\n ';n=1}value+=ch;n+=len}
      return value
    };
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ARIMA//Daily//RU','CALSCALE:GREGORIAN'];
    const now=new Date(),date=api.today().replaceAll('-',''),stamp=now.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
    for(const [i,r] of rules.entries()){
      const title=esc(r.txt||'Мой день');
      lines.push('BEGIN:VEVENT','UID:arima-'+encodeURIComponent(r.id||i)+'@'+location.hostname,'DTSTAMP:'+stamp,
        'DTSTART:'+date+'T'+r.t.replace(':','')+'00','DURATION:PT5M','RRULE:FREQ=DAILY','TRANSP:TRANSPARENT',
        'SUMMARY:'+title,'URL:'+link,'DESCRIPTION:'+esc('Открыть ARIMA · '+link),
        'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0S','DESCRIPTION:'+title,'END:VALARM','END:VEVENT');
    }
    const file=new Blob([lines.concat('END:VCALENDAR','').map(fold).join('\r\n')],{type:'text/calendar;charset=utf-8'});
    const url=URL.createObjectURL(file),a=document.createElement('a');
    a.href=url;a.download='ARIMA.ics';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  async function system(title,body,id,test=false){
    try{
      if(!('Notification' in window)||Notification.permission!=='granted'){
        if(test)api.notify('Сначала разреши уведомления. На iPhone запусти ARIMA с домашнего экрана.');
        return;
      }
      const opt={body,icon:'assets/arima-app-icon.png',tag:'arima-'+id};
      const reg=await navigator.serviceWorker?.getRegistration();
      if(reg?.active&&reg.showNotification)await reg.showNotification(title,opt);
      else if(navigator.standalone)throw Error('worker');
      else {const note=new Notification(title,opt);note.onclick=()=>{window.focus();api.todayView();note.close()}}
      if(test)api.notify('Запрос отправлен. Проверь Центр уведомлений.');
    }catch{if(test)api.notify('Система не приняла уведомление. Проверь разрешения и перезапусти ARIMA.')}
  }
  function alertTools(){
    const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    const install=ios&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches;
    return '<div class="settingsNote">'+(install?'На iPhone с iOS 16.4 или новее открой в Safari «Поделиться» → «На экран Домой». Запусти ARIMA с иконки и нажми «Разрешить». ':'')+
      'Таймер работает, пока активна страница. Для оповещений при закрытой ARIMA добавь расписание в Календарь.</div>'+
      '<div class="v68Pre"><button type="button" data-r="calendar">Скачать расписание .ics</button><button type="button" data-r="today">Ссылка на дела</button></div>'+
      '<details class="settingsNote"><summary>Календарь и экран блокировки iPhone</summary><p>Импортируй файл .ics в отдельный календарь и разреши оповещения Календаря. Файл содержит текст и время включённых строк. События повторяются ежедневно, даже если выключить ARIMA. После правок замени старый календарь, чтобы не было дублей.</p><p>Для быстрого входа скопируй ссылку на дела. В «Командах» создай команду «Открыть URL» с этой ссылкой и добавь её на экран блокировки. В Safari может потребоваться отдельный вход.</p></details>';
  }
  async function copyToday(){
    try{await navigator.clipboard.writeText(link);api.notify('Ссылка на дела скопирована')}
    catch{prompt('Ссылка на дела',link)}
  }
  let pending=location.hash==='#today';
  function openToday(){
    if(!pending||!scope())return;
    pending=false;if(location.hash==='#today')history.replaceState(null,'',location.pathname+location.search);
    api.todayView();
  }
  window.addEventListener('hashchange',()=>{pending=location.hash==='#today';openToday()});
  window.addEventListener('arima:account-ready',()=>queueMicrotask(openToday));
  navigator.serviceWorker?.addEventListener('message',e=>{if(e.data==='arima:today'){pending=true;openToday()}});
  return {gif,gifType,play,sounds,impulse,rail,tasks,finalScene,alertTools,system,calendar,copyToday,
    rankWallpaper:()=>rankOwner===scope()?rankWall:''};
};

