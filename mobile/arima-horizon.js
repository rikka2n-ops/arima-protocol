// The week reads existing entries without generating recurring tasks for other dates.
window.createHorizon = function (api) {
  'use strict';
  const $ = id => document.getElementById(id);
  const home=$('view-tasks'), form=$('hAdd'), input=form.querySelector('input');
  // Feedback never owns the click. Native controls and scrolling keep their timing.
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const motion=()=>!reduced.matches&&!document.body.classList.contains('no-motion')&&api.state?.v54?.motion!==false;
  const pulses=new WeakMap();
  function press(event){
    if(event.type==='pointerdown'&&(event.button!==0||!event.isPrimary))return;
    if(event.type==='keydown'&&(event.repeat||!['Enter',' '].includes(event.key)))return;
    const control=event.target.closest('button,summary,.taskCheckWrap,[role="button"]');
    if(!control||control.matches("[data-task-open]")||!control.animate||!motion()||control.matches(':disabled,[aria-disabled="true"],.arimaMenuBackdrop,.taskGrip'))return;
    const target=control.querySelector('.taskCheckVisual')||control;
    const small=control.matches('.taskCheckWrap,.battleTaskCheck,.hPlus,.taskToolsToggle,.jHabitPhoto,[data-menu-open],#hWeek button');
    const wide=control.matches('.taskMain,.freedomInfo,.rankCardMain,summary,.arimaMenuItem,.dreamOpen');
    pulses.get(target)?.cancel();
    const pulse=target.animate([
      {scale:'1'},{scale:small?'.86':wide?'.984':'.955',offset:.27},
      {scale:small?'1.035':'1',offset:.76},{scale:'1'}
    ],{duration:155,easing:'cubic-bezier(.25,.65,.35,1)'});
    pulses.set(target,pulse);
  }
  document.addEventListener('pointerdown',press,{capture:true,passive:true});
  document.addEventListener('keydown',press,true);
  // The checked row moves immediately. Leave a brief check at the tap location.
  home.addEventListener('click',event=>{
    const check=event.target;
    if(!check.matches('input.taskCheck:checked')||!motion()||!check.animate)return;
    const cell=check.closest('.taskCheckWrap');
    if(!cell)return;
    const rect=(cell.querySelector('.taskCheckVisual')||cell).getBoundingClientRect();
    if(!rect.width)return;
    const mark=document.createElement('span');
    mark.className='hChecked';mark.setAttribute('aria-hidden','true');
    mark.style.left=(rect.left+rect.width/2)+'px';
    mark.style.top=(rect.top+rect.height/2)+'px';
    mark.textContent='✓';
    document.body.append(mark);
    const pulse=mark.animate([
      {transform:'scale(.72)',opacity:1},
      {transform:'scale(1.09)',opacity:1,offset:.35},
      {transform:'translateY(-7px) scale(.96)',opacity:0}
    ],{duration:220,easing:'ease-out'});
    const cleanup=setTimeout(()=>mark.remove(),280);
    pulse.onfinish=pulse.oncancel=()=>{clearTimeout(cleanup);mark.remove()};
  },true);
  const mast=document.createElement('header');
  mast.id='hMast';
  mast.innerHTML=`
    <div id="hArt">
      <button type="button" data-day-today="1" id="hDate" title="К сегодняшнему дню"></button>
      <h1 id="hTitle"></h1>
      <div id="hSummary" role="status"></div>
      <div class="hLine"><i></i></div>
    </div>
    <nav id="hWeek" aria-label="Выбор дня">
      <button type="button" data-day-shift="-7" aria-label="Предыдущая неделя">‹</button>
      <div></div>
      <button type="button" data-day-shift="7" aria-label="Следующая неделя">›</button>
    </nav>`;
  home.prepend(mast);
  const tools=home.querySelector('.taskQuickBar');
  home.querySelector('.taskPanel .hSection').append(tools);
  const jump=document.createElement('button');
  jump.type='button';jump.id='hJump';jump.textContent='К отказам ↓';
  home.querySelector('.taskPanel h2').after(jump);
  jump.onclick=()=>{
    $('dayModeStrip').scrollIntoView({block:'start'});
    $('hNewHabit').focus({preventScroll:true});
  };
  const toggle=tools.querySelector('[data-task-tools-toggle]');
  toggle.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
  toggle.setAttribute('aria-label','Действия с делами');
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&toggle.getAttribute('aria-expanded')==='true'){toggle.click();toggle.focus()}
  });
  home.addEventListener('click',e=>{
    const button=e.target.closest('button.taskCompletedGroup');
    if(!button)return;
    const list=button.parentElement;
    const hidden=list.classList.toggle('foldDone',!list.classList.contains('foldDone'));
    button.setAttribute('aria-expanded',String(!hidden));
  });
  tools.querySelector('.taskToolsPanel').addEventListener('click',e=>{
    if(e.target.closest('button')&&toggle.getAttribute('aria-expanded')==='true')toggle.click();
  });
  const calendar=$('hWeek').querySelector('div');
  const date=d=>new Date(d+'T12:00:00');
  const long=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'});
  const short=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'});
  const names=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  const draft=new Map();
  let selected,owner,signature='';
  function paint(){
    const day=api.day,today=api.today();
    const art=api.state.v54.scenery?.art;
    const film=art==='auto'?document.documentElement.dataset.film:art;
    if(['dawn','desk','home','night','sky'].includes(film))mast.style.setProperty('--h-art','url(arima-'+film+'.webp)');
    else mast.style.removeProperty('--h-art');
    if(!day||!api.owner)return;
    if(owner!==api.owner){draft.clear();input.value='';selected=null;owner=api.owner;dialog.close();signature=''}
    if(day!==selected){
      if(selected)draft.set(selected,input.value);
      selected=day;input.value=draft.get(day)||'';
    }
    const start=api.shift(day,-((date(day).getDay()+6)%7));
    const first=api.earliestTaskDay();
    const week=names.map((name,i)=>{
      const d=api.shift(start,i), rows=api.roots(api.state.tasksByDay[d]);
      const past=api.state.taskHistory?.[d];return {d,name,n:past?.n??rows.length,k:past?.k??rows.filter(api.done).length};
    });
    const {n,k}=week.find(x=>x.d===day);
    const all=n>0&&k===n;
    const label=day===today?'Сегодня':day===api.shift(today,-1)?'Вчера':day===api.shift(today,1)?'Завтра':short.format(date(day));
    $('hDate').textContent=day===today?long.format(date(day)):'← Сегодня';
    $('hTitle').textContent=label;
    $('hSummary').textContent=all?'Все дела выполнены':n?'Выполнено '+k+' из '+n:'День свободен';
    mast.classList.toggle('isComplete',all);
    const fill=mast.querySelector('.hLine i'),prior=fill.style.width;
    const target=(n?100*k/n:0)+'%';
    if(prior!==target){
      fill.style.width=target;
      if(prior&&fill.dataset.date===day&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&api.state.v54.motion!==false){
        fill.animate?.([{width:prior},{width:target}],{duration:165,easing:'ease-out'});
      }
    }
    fill.dataset.date=day;
    mast.classList.toggle('plain',api.state.v54.scenery?.enabled===false);
    const key=JSON.stringify([day,today,week]);
    if(key===signature)return;
    signature=key;
    const focused=calendar.contains(document.activeElement);
    calendar.innerHTML=week.map(({d,name,n,k})=>{
      const text=long.format(date(d))+(n?', выполнено '+k+' из '+n:'');
      return '<button type="button" data-day-select="'+d+'" '+(d<first?'disabled ':'')+'aria-label="'+text+'" title="'+text+'" aria-pressed="'+(d===day)+'" '+(d===today?'aria-current="date"':'')+'><span>'+name+'</span><b>'+date(d).getDate()+'</b><i style="--pct:'+(n?k/n*100:0)+'%" class="'+(n?'planned':'')+'"></i></button>';
    }).join('');
    if(focused)calendar.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const text=input.value.trim();
    if(!text||!api.owner||api.owner!==owner||selected!==api.day)return;
    api.add(text);input.value='';draft.delete(selected);input.focus({preventScroll:true});
  });
  $('hNewHabit').onclick=()=>api.addHabit();
  const dialog=document.createElement('dialog');
  dialog.id='hConfirm';dialog.setAttribute('aria-labelledby','hQuestion');
  dialog.innerHTML='<h2 id="hQuestion">Отметить срыв?</h2><p></p><div><button type="button" autofocus>Отмена</button><button type="button">Отметить</button></div>';
  document.body.append(dialog);
  const [cancel,apply]=dialog.querySelectorAll('button');
  cancel.onclick=()=>dialog.close();
  function confirmSlip(id){
    const h=api.state.habits.find(x=>String(x.id)===String(id)),day=api.day,account=api.owner;
    if(!account||!h||day>api.today())return;
    if(h.slipDays?.includes(day)){api.slip(h.id);return}
    dialog.querySelector('p').textContent=h.title+' · '+long.format(date(day));
    apply.onclick=()=>{
      dialog.close();
      if(day===api.day&&account===api.owner&&api.state.habits.includes(h)&&!h.slipDays?.includes(day))api.slip(h.id);
    };
    dialog.showModal();
  }
  window.addEventListener('arima:account-ready',()=>{
    if(owner!==api.owner){input.value='';draft.clear();dialog.close();selected=null}
  });
  return {paint,confirmSlip};
};
