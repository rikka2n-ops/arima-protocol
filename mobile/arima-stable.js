/* ARIMA STABLE • Web UI shared by desktop and touch. State is owned by the app. */
window.createArimaStable = function createArimaStable(app) {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = x => app.esc(String(x ?? ''));
  const fold = x => String(x || '').trim().toLocaleLowerCase('ru').replace(/ё/g,'е');
  const label = d => new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric', month:'short',year:'numeric'});
  const apiStore = () => window.arimaMedia?.accountStore;
  const icon = path => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  const gift=icon('M4 10v11h16V10M2 6.5h20V11H2zM12 7v14M12 6.5C9-3 1 4 7 6.5h10C23 4 15-3 12 6.5');
  const pen=icon('M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4');
  const trash=icon('M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7');
  const lens=icon('M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6');
  // One line-icon family for both navigation layouts.
  const navigation={
    tasks:'M9 5h12M9 12h12M9 19h12M2 5l1 1 2-2M2 12l1 1 2-2M2 19l1 1 2-2',
    ranks:'M3 11l9-7 9 7M3 18l9-7 9 7',
    specialops:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 1v4M23 12h-4M12 19v4M1 12h4',
    settings:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0'
  };
  document.addEventListener('DOMContentLoaded',()=>{for(const button of document.querySelectorAll('.navBtn[data-view],.arimaMenuItem[data-menu-view]')){
    const d=navigation[button.dataset.view||button.dataset.menuView];
    if(d&&button.firstElementChild)button.firstElementChild.innerHTML=icon(d);
  }
    // Move the existing button, so there is only one portrait, one focus target and one set of IDs.
    const compact=matchMedia('(max-width:820px)');
    const rail=document.querySelector('.railBottom'), head=document.querySelector('.arimaMenuHead');
    const card=$('rankRailCard'), drawer=$('arima-mobile-menu');
    const place=()=>{
      card.toggleAttribute('data-menu-close',compact.matches);
      if(compact.matches) head.after(card);
      else {
        rail.append(card);
        if(drawer.classList.contains('open'))head.querySelector('[data-menu-close]').click();
      }
    };
    place();compact.addEventListener('change',place);
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape' && drawer.classList.contains('open')){
        head.querySelector('[data-menu-close]').click();
        document.querySelector('[data-menu-open]').focus();
      }
    });
  },{once:true});
  const sections = {progress:'Прогресс дня',arc:'Путь к званию',habits:'Трекер привычек',meals:'Питание'};
  const root = document.querySelector('#view-settings .settingsGroups');
  const group = document.createElement('details');
  group.className='settingsGroup'; group.id='stPreferences';
  group.innerHTML=`<summary><span class="settingsGroupIcon">☷</span><span class="settingsGroupTitle"><b>Главный экран и инструменты</b><span>Виджеты, шаблоны, история и диагностика</span></span><span class="settingsGroupArrow">›</span></summary>
    <div class="stPref"><div><h3>На главном экране</h3>${Object.entries(sections).map(([k,v])=>`<label>${v}<input type="checkbox" data-st-pref="${k}"></label>`).join('')}
    <label>Сначала после задач<select data-st-pref="first" aria-label="Порядок блоков"><option value="habits">Привычки</option><option value="meals">Питание</option></select></label></div>
    <div><h3>Инструменты</h3>${Object.entries({search:'Найти в ARIMA',templates:'Шаблоны дел',history:'История изменений',health:'Диагностика'}).map(([k,v])=>`<button data-st-action="${k}">${v}<span>›</span></button>`).join('')}
    <small>ARIMA STABLE · 1.3</small></div></div>`;
  root.querySelector('.rankGroup').after(group);
  const quick=document.createElement('button');
  quick.type='button';quick.id='stFind';quick.title='Поиск · Ctrl K';quick.setAttribute('aria-label','Поиск по приложению');
  quick.dataset.stAction='search';quick.innerHTML=lens+'<span>Поиск</span><kbd>Ctrl K</kbd>';
  document.querySelector('.arimaMobileMenuButton').after(quick);
  const dialog=document.createElement('dialog');
  dialog.id='stDialog';dialog.setAttribute('aria-labelledby','stTitle');
  document.body.appendChild(dialog);
  const calls = new Map();
  function show(title,html,action){
    const wasOpen=dialog.open;
    dialog.innerHTML=`<header><h2 id="stTitle">${title}</h2><button type="button" aria-label="Закрыть" data-st-close>×</button></header><div class="stScroll">${html}</div>`;
    dialog.onclick=e=>{
      if(e.target.closest('[data-st-close]'))dialog.close();
      else if(e.target.closest('button'))action?.(e.target.closest('button'));
    };
    if(!wasOpen)dialog.showModal();
  }
  dialog.addEventListener('close',()=>{if(!dialog.open){dialog.replaceChildren();dialog.onclick=null}});
  function invoke(action){
    if(!app.user||!document.body.classList.contains('arima-auth-ready'))return;
    document.querySelector('.taskTools.open [data-task-tools-toggle]')?.click();
    calls.get(action)?.();
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-st-action]');
    if(button)invoke(button.dataset.stAction);
  });
  document.addEventListener('keydown',e=>{
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!$('modalLayer').classList.contains('show')){
      e.preventDefault(); invoke('search');
    }
  });
  const preferences=()=>app.state.v54?.homeLayout||{};
  function layout(){
    const pref=preferences(), home=$('view-tasks');
    for(const entry of document.querySelectorAll('.arimaMenuItem[data-menu-view],.navBtn[data-view]')){
      if((entry.dataset.menuView||entry.dataset.view)===app.view)entry.setAttribute('aria-current','page');
      else entry.removeAttribute('aria-current');
    }
    for(const k of Object.keys(sections))home.classList.toggle('stNo-'+k,pref[k]===false);
    home.classList.toggle('stMealsFirst',pref.first==='meals');
    for(const el of group.querySelectorAll('[data-st-pref]')){
      const k=el.dataset.stPref;
      if(k==='first')el.value=pref.first==='meals'?'meals':'habits';
      else el.checked=pref[k]!==false;
    }
  }
  group.addEventListener('change',e=>{
    const k=e.target.dataset.stPref;
    if(!k)return;
    app.captureUndo('Настройка главного экрана',{kind:'home'});
    app.state.v54.homeLayout={...preferences(),[k]:k==='first'?e.target.value:e.target.checked};
    layout(); app.save(); app.notify('Главный экран обновлён',true);
  });
  function progress(done,total,m){
    const el=$('stProgress'),pct=total?Math.round(done/total*100):0;
    el.hidden=false;
    el.innerHTML=`<div><b>${app.day===app.today()?'Дела сегодня':label(app.day)}</b><span>${done} из ${total}</span></div>
      <progress aria-label="Выполнение дел" max="100" value="${pct}"></progress>`;
  }

  // Render only the selected page of the rank catalogue, including on small screens.
  const manager=$('rankManager'), pane=$('stRankPane'), arcs=$('rankArcsSettingsHost');
  const find=$('stRankSearch'), filter=$('stArc'), list=$('rankSettingsList');
  let page=0, items=[], tab='list';
  const size=12;
  function showTab(t){
    tab=t; pane.hidden=t!=='list'; arcs.hidden=t!=='arcs';
    for(const b of manager.querySelectorAll('[data-st-tab]'))b.setAttribute('aria-pressed',String(b.dataset.stTab===t));
    if(!arcs.hidden)window.arimaRankArcsRender?.();
    else paintRanks();
  }
  function paintRanks(){
    const q=fold(find.value), selected=Number(filter.value);
    const matches=items.filter(({rank:r,index})=>(!selected||Number(r.arc)===selected)&&(!q||fold(r.fullName||r.name).includes(q)||fold(r.code)===q||String(index+1)===q));
    const pages=Math.max(1,Math.ceil(matches.length/size));page=Math.min(Math.max(0,page),pages-1);
    const rows=matches.slice(page*size,(page+1)*size);
    list.innerHTML=rows.map(({rank:r,index})=>{
      const name=esc(r.fullName||r.name),count=r.rewards?.length||0;
      return `<article class="stRank" data-st-index="${index}">
       <img alt="" loading="lazy" decoding="async" src="${esc(r.avatar||'assets/arima-profile.png')}">
       <div class="stName"><small>Арка ${Number(r.arc)} · ${esc(r.code||index+1)} · ${Number(r.days)} дн.${r.money>0?' · $'+Number(r.money).toLocaleString('ru-RU'):''}</small><b>${name}</b>
       <span>${esc(app.rankRarity(r).name.toLowerCase())}</span></div>
       <button type="button" data-st-rewards aria-label="Награды — ${name}">${gift}${count?'Награды · '+count:'Добавить награду'}</button>
       <div class="stActions"><button type="button" data-rank-edit="${esc(r.id)}" aria-label="Изменить звание ${name}" title="Изменить звание">${pen}</button>
       ${!app.rankLocked(r.id)&&items.length>1?`<button type="button" data-rank-delete="${esc(r.id)}" aria-label="Удалить звание ${name}" title="Удалить звание">${trash}</button>`:''}</div>
      </article>`;
    }).join('') || `<p>${items.length?'Совпадений нет. Измени запрос или выбери все арки.':'Добавь первое звание.'}</p>`;
    if(pages>1)list.insertAdjacentHTML('beforeend',`<div class="stPages"><button data-step="-1" aria-label="Предыдущие звания" ${page?'':'disabled'}>‹</button><span>${page*size+1}–${page*size+rows.length} из ${matches.length}</span><button data-step="1" aria-label="Следующие звания" ${page===pages-1?'disabled':''}>›</button></div>`);
  }
  function settings(){
    items=app.state.ranks.slice().sort(app.rankProgressCompare).map((rank,index)=>({rank,index}));
    const choices=[...new Set(items.map(x=>Number(x.rank.arc)||1))].sort((a,b)=>a-b);
    const prev=Number(filter.value);
    filter.innerHTML='<option value="">Все арки</option>'+choices.map(a=>`<option value="${a}">Арка ${a}</option>`).join('');
    if(choices.includes(prev))filter.value=String(prev);
    manager.querySelector('[data-st-tab=list]').textContent='Звания · '+items.length;
    manager.querySelector('[data-st-tab=arcs]').textContent='Арки · '+choices.length;
    if(tab==='list')paintRanks();
  }
  find.oninput=filter.onchange=()=>{page=0;paintRanks()};
  manager.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.stTab)showTab(b.dataset.stTab);
    if(b.dataset.step){page+=Number(b.dataset.step);paintRanks();manager.scrollIntoView({block:'start'})}
    if(b.hasAttribute('data-st-rewards')){
      const r=items[Number(b.closest('[data-st-index]').dataset.stIndex)]?.rank;
      if(!r)return;
      app.openRankModal(r.id);
      const field=$('mRankRewards');
      field.focus({preventScroll:true});field.setSelectionRange(field.value.length,field.value.length);
      field.closest('.field').scrollIntoView({block:'center'});
    }
  });
  function jump(view,after){
    dialog.close();app.navigate(view);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(app.view===view)after();
    }));
  }
  function reveal(el){
    if(!el)return;
    for(let d=el;d;d=d.parentElement)if(d.tagName==='DETAILS')d.open=true;
    requestAnimationFrame(()=>{el.scrollIntoView({block:'center'});el.classList.add('stFound');setTimeout(()=>el.classList.remove('stFound'),1600)});
  }
  function byId(selector,key,id){return [...document.querySelectorAll(selector)].find(e=>e.dataset[key]===String(id))}

  calls.set('search',()=>{
    const entries=[];
    const add=(name,meta,go)=>entries.push({name,meta,go,key:fold(name+' '+meta)});
    for(const g of root.querySelectorAll('details.settingsGroup')){
      const title=g.querySelector('summary b')?.textContent.trim();
      if(title)add(title,'Система',()=>jump('settings',()=>reveal(g.querySelector('summary'))));
    }
    for(const [day,data] of Object.entries(app.state.tasksByDay||{}).sort(([a],[b])=>b.localeCompare(a))){
      const walk=(arr,parent)=>{for(const t of arr||[]){
        add(t.title,(parent?'Шаг':'Дело')+' · '+label(day)+' '+day,()=>{
          dialog.close();app.goTask(day,parent);
          requestAnimationFrame(()=>requestAnimationFrame(()=>reveal(byId('[data-task-row]','taskRow',t.id))));
        });
        walk(t.children,t.id);
      }};
      if(Array.isArray(data))walk(data,null);else for(const sec of ['work','food','water','supplements'])walk(data?.[sec],null);
    }
    for(const h of app.state.habits)add(h.title,'Привычки',()=>jump('settings',()=>reveal(byId('[data-habit-edit]','habitEdit',h.id)||$('habitManagementCard'))));
    for(const r of app.state.ranks)add(r.fullName||r.name,'Звание '+r.code+' · Арка '+r.arc,()=>jump('settings',()=>{
      filter.value='';find.value='';page=Math.max(0,Math.floor(items.findIndex(x=>x.rank.id===r.id)/size));showTab('list');
      reveal(byId('[data-rank-edit]','rankEdit',r.id)?.closest('article')||manager);
    }));
    for(const o of app.state.v54.specialOperations||[]){
      if(!o.enabled&&!o.archived&&!o.quotas?.length&&!o.steps?.length&&o.title==='СПЕЦОПЕРАЦИЯ')continue;
      add(o.title,o.archived?'Спецоперация · Архив':'Спецоперация',()=>jump('specialops',()=>{
        document.querySelector('[data-specialops-filter="'+(o.archived?'archived':'current')+'"]')?.click();
        requestAnimationFrame(()=>reveal(byId('[data-operation]','operation',o.id)));
      }));
    }
    let results=[];
    show('Поиск',`<input type="search" autofocus id="stQuery" placeholder="Дело, привычка, звание, операция или раздел" aria-label="Запрос"><div id="stResults"></div>`,b=>results[Number(b.dataset.result)]?.go());
    const input=$('stQuery');
    input.oninput=()=>{
      const q=fold(input.value).split(/\s+/);
      results=entries.filter(x=>q.every(word=>x.key.includes(word))).slice(0,50);
      $('stResults').innerHTML=results.map((r,i)=>`<button data-result="${i}"><strong>${esc(r.name)}</strong><small>${esc(r.meta)}</small></button>`).join('')||'<p>Совпадений нет.</p>';
    };
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)results[0]?.go()};
    input.oninput();input.focus();
  });
  const presets=[
    ['Начало дня',['Выпить воды','Разминка','Выбрать главное дело']],
    ['Фокус',['Выбрать результат','Отключить уведомления','Поработать 25 минут','Подвести итог']],
    ['Тренировка',['Разминка','Основная часть','Заминка']],
    ['Вечер',['Подвести итоги','Составить план на завтра']]
  ];
  calls.set('templates',()=>{
    show('Шаблоны дел',`<p>${label(app.day)} · Одно дело с шагами. Перед добавлением можно изменить любой пункт.</p>
    <div class="stChoices">${presets.map(([title],i)=>`<button data-preset="${i}">${title}</button>`).join('')}</div>
    <label>Название<input id="stTemplateName" maxlength="160"></label>
    <label>Шаги, по одному в строке<textarea id="stSteps" rows="5" maxlength="3000"></textarea></label>
    <p role="status" id="stMessage"></p><button class="stPrimary" data-apply>Добавить в план</button>`,button=>{
      if(button.dataset.preset!==undefined){select(Number(button.dataset.preset));return}
      if(!button.hasAttribute('data-apply'))return;
      const title=$('stTemplateName').value.trim(),steps=$('stSteps').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
      if(!title||!steps.length){$('stMessage').textContent='Введи название и хотя бы один шаг.';return}
      if(app.rootDay(app.day).some(t=>fold(t.title)===fold(title))){
        $('stMessage').textContent='Такое дело уже есть в этом дне. Измени название.';return;
      }
      const make=title=>({title,id:app.uid(),category:'work',priority:'normal',done:false,children:[],elapsedSec:0,durationMin:0,createdAt:Date.now()});
      app.captureUndo('Добавление шаблона',{kind:'task-day',day:app.day});
      const t={...make(title),children:steps.map(make),sortOrder:app.nextTaskOrder(app.day)};
      app.dayStore(app.day).work.push(t);app.save();dialog.close();app.goTask(app.day,null);
      requestAnimationFrame(()=>requestAnimationFrame(()=>reveal(byId('[data-task-row]','taskRow',t.id))));
      app.notify('Дело добавлено',true);
    });
    function select(i){
      dialog.querySelectorAll('[data-preset]').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      $('stTemplateName').value=presets[i][0];$('stSteps').value=presets[i][1].join('\n');$('stMessage').textContent='';
    }
    select(0);
  });

  // Metadata is local to this account. Undo snapshots live in memory only.
  let trail=[], owner='', broken=false;
  async function loadHistory(){
    const id=app.user;
    if(id===owner)return;
    owner=id;trail=[];broken=false;
    if(!id||!apiStore())return;
    try{
      const data=await apiStore().get(id,'action-history-1');
      if(owner===id&&Array.isArray(data))trail=[...data,...trail].slice(-60);
    }catch{broken=true}
  }
  function record({label,time=Date.now()}){
    if(!app.user||owner!==app.user)return;
    trail.push({label,time});trail=trail.slice(-60);
    if(apiStore())apiStore().put(owner,'action-history-1',trail).catch(()=>{broken=true});
  }
  calls.set('history',()=>{
    const undo=app.history.at(-1);
    show('История изменений',`<p>Последние действия на этом устройстве. Отмена доступна в текущем сеансе. Для восстановления прошлой версии открой копии.</p>
      ${undo?`<button class="stPrimary" data-undo>Отменить · ${esc(undo.label)}</button>`:''}
      <button data-copies>Резервные копии ›</button>${broken?'<p>Не удалось прочитать или сохранить историю на устройстве.</p>':''}
      ${trail.slice().reverse().map(x=>`<div class="stLine"><b>${esc(x.label)}</b><small>${esc(new Date(x.time).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))}</small></div>`).join('')||'<p>Здесь появятся изменения дел, привычек и званий.</p>'}`,b=>{
      if(b.hasAttribute('data-copies'))jump('settings',()=>reveal($('v68Group2')?.querySelector('summary')));
      if(b.hasAttribute('data-undo')&&undo===app.history.at(-1)){dialog.close();app.undoLastAction()}
    });
  });
  calls.set('health',async()=>{
    const id=app.user;
    show('Диагностика',`<p>ARIMA STABLE · 1.3</p><div id="stReport" aria-live="polite"></div><button data-history>История и копии ›</button>`,()=>invoke('history'));
    const report=$('stReport');
    const storage=await navigator.storage?.estimate?.().catch(()=>null);
    let ok=false;
    try{if(apiStore()){await apiStore().get(id,'action-history-1');ok=true}}catch{}
    if(!report.isConnected||id!==app.user)return;
    const mode=$('arima-cloud-status-detail')?.dataset.state||'local';
    const stats=[['Интернет',navigator.onLine?'В сети':'Офлайн'],['Облако',({connected:'Подключено',pending:'Ожидание отправки',offline:'Нет сети',error:'Ошибка'})[mode]||'Локально'],
      ['Локальная база',ok?'Доступна':'Недоступна'],['Кэш сайта',navigator.serviceWorker?.controller?'Активен':'Не активен'],
      ['Хранилище сайта',storage?Math.ceil(storage.usage/1048576)+' МБ':'Нет данных'],
      ['Звания',app.state.ranks.length],['Привычки',app.state.habits.length],['Дела на выбранный день',app.rootDay(app.day).length]];
    report.innerHTML=stats.map(([k,v])=>`<div class="stLine"><span>${k}</span><b>${v}</b></div>`).join('')+`<p>${esc($('arima-cloud-status-detail')?.textContent)}</p>`;
  });
  function reset(){
    app.clearHistory();dialog.close();items=[];list.replaceChildren();arcs.replaceChildren();arcs.dataset.rankArcsRendered='';
    page=0;find.value='';filter.value='';tab='list';pane.hidden=false;arcs.hidden=true;
    for(const b of manager.querySelectorAll('[data-st-tab]'))b.setAttribute('aria-pressed',String(b.dataset.stTab==='list'));
  }
  window.addEventListener('arima:account-ready',()=>{loadHistory();layout();if(app.view==='settings')settings()});
  return {settings,layout,record,progress,reset};
};
