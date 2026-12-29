// Personal journey, evening rest and weekly history for ARIMA.
window.createArimaChronicle = function(api) {
  'use strict';
  const E = x => api.esc(String(x ?? ''));
  const $ = id => document.getElementById(id);
  const make = (tag, id, cls) => {
    const el = document.createElement(tag);
    el.id = id;
    el.className = cls;
    return el;
  };
  const banner = make('section','dreamHero','dreamHero');
  const history = make('section','cqHistory','cqHistory');
  const dialog = make('dialog','cqDialog','cqDialog');
  dialog.setAttribute('aria-labelledby','cqDialogTitle');
  banner.hidden=true;
  banner.innerHTML='<button type="button" class="dreamOpen" data-cq="dream"><img alt="" decoding="async" hidden><span>МЕЧТА</span><strong></strong></button><div class="dreamTools"><button type="button" data-cq="path">Путь ↗</button><button type="button" data-cq="camp" hidden>Привал</button><button type="button" data-j="tiers" class="dreamMobileMark"></button></div>';
  $('view-tasks').prepend(banner);
  $('journey').after(history);
  const compactMark=banner.querySelector('.dreamMobileMark');
  $('campaignTitle').before(compactMark);
  const mark=make('button','dreamMark','dreamMark');
  mark.type='button';mark.dataset.j='tiers';
  $('rankRailCard').before(mark);
  document.body.append(dialog);

  const brand = '<svg class="cqBrand" viewBox="0 0 32 40" fill="none" aria-hidden="true"><path d="M16 2 29 9v16L16 38 3 25V9Z" stroke="currentColor" stroke-width="1.7"/><path d="m16 7 3 11-3 13-3-13Z" fill="currentColor"/><path d="m6 13 6 3m14-3-6 3M6 20l6 3m14-3-6 3" stroke="currentColor" stroke-width="1.5"/></svg>';
  const flame = '<svg class="cqFlame" viewBox="0 0 48 56" fill="none" aria-hidden="true"><path d="M24 3c3 15 15 18 15 32a15 15 0 0 1-30 0c0-8 5-15 11-20-1 8 2 10 4 11 4-6 4-14 0-23Z" fill="currentColor"/><path d="M24 30c2 6 8 8 8 15a8 8 0 0 1-16 0c0-5 5-9 8-15Z" fill="#ffd6a2"/></svg>';
  const forge = '<svg class="cqForgeArt" viewBox="0 0 100 160" aria-hidden="true"><defs><linearGradient id="cqSteel" x1="0" x2="1" y1="0" y2="0"><stop stop-color="#6b7783"/><stop offset=".48" stop-color="#f0f3f5"/><stop offset=".5" stop-color="#929da8"/><stop offset="1" stop-color="#4f5963"/></linearGradient></defs><path d="M50 4 64 37 56 113 44 113 36 37Z" fill="url(#cqSteel)" stroke="#dce4e9" stroke-width="1"/><path d="M50 8v105" stroke="#fff" opacity=".65"/><path class="cqHeat" d="M37 40 44 110 50 110 50 14Z" fill="#fb713c"/><path d="M29 115 50 110 71 115 68 120 50 117 32 120Z" fill="#9ca7b1"/><path d="M45 121h10l-2 25h-6Z" fill="#64717c"/><path d="m44 148 6-4 6 4-6 8Z" fill="#b9c3cb"/></svg>';
  let metric, owner, page = 12, selected = '', lastNotice = '';
  const stages = ['Странник', 'Наёмник', 'Охотник', 'Одержимый'];
  const stage = i => stages[Math.min(3, Math.max(0, Math.floor(i * 4 / Math.max(1, api.state.ranks.length))))];
  const data = () => {
    const v = api.state.v54;
    if (!v.chronicle || typeof v.chronicle !== 'object') v.chronicle = {};
    return v.chronicle;
  };
  const persist = patch => { Object.assign(data(), patch); api.save(); };
  const monday = d => api.shift(d, -((new Date(d + 'T12:00:00').getDay() + 6) % 7));
  const date = d => new Date(d + 'T12:00:00').toLocaleDateString('ru-RU', {day:'numeric', month:'short'});
  const weekLabel = d => date(d) + ' — ' + date(api.shift(d, 6));
  const roots = d => api.rawTasks(api.state.tasksByDay[d] || {});
  const total = d => roots(d).filter(api.done).length;
  const validDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(new Date(d + 'T12:00:00').getTime());
  const button = (action, label, cls = '') => '<button type="button" class="' + cls + '" data-cq="' + action + '">' + label + '</button>';
  const dream = () => {
    const j = api.state.v54.journey || {};
    return j.title || (api.state.v54.purposeGoal !== api.defaults.purposeGoal ? api.state.v54.purposeGoal : '') || '';
  };
  const entry=()=>api.state.v54.journey||{};
  const cover=()=>/^data:image\/(?:webp|jpeg|png);base64,/i.test(entry().banner||'')?entry().banner:'';
  const description=()=>entry().why??(api.state.v54.purposeWhy!==api.defaults.purposeWhy?api.state.v54.purposeWhy:'');
  let editing=0;
  function displayImage(img,src){
    if(src){if(img.getAttribute('src')!==src)img.src=src;}
    else img.removeAttribute('src');
    img.hidden=!src;
  }
  function bannerPaint(){
    const name=dream()||'Добавить мечту',label=banner.querySelector('strong');
    if(label.textContent!==name)label.textContent=name;
    displayImage(banner.querySelector('img'),cover());
    banner.querySelector('[data-cq="camp"]').hidden=api.day!==api.today()||new Date().getHours()<18;
  }
  function pathPanel(){
    const m=metric, goals=api.state.v54.lifetimeGoals||{};
    const fmt=n=>Number(n||0).toLocaleString('ru-RU',{maximumFractionDigits:1});
    const values=[[m.workedHours,goals.hours],[m.logs,goals.logs]].filter(x=>x[1]>0);
    const ratio=values.reduce((sum,[v,n])=>sum+Math.min(1,v/n),0)/Math.max(1,values.length);
    const road='<div class="cqRoad">'+['Старт','Перевал','Рубеж','Вершина','Цель'].map((x,i)=>'<div class="'+(ratio>=i/4?'reached':'')+'"><i></i><small>'+x+'</small></div>').join('')+'</div>';
    shell('Путь',road+'<p>'+stage(m.rankIndex||0)+' · '+fmt(m.workedHours)+(goals.hours?' / '+fmt(goals.hours):'')+' ч. работы<br>Записи · '+fmt(m.logs)+(goals.logs?' / '+fmt(goals.logs):'')+'</p><div class="dreamActions">'+
      button('camp','Привал у костра')+button('history','Хроника')+button('boss','Выбрать босса дня')+button('notice','Вечерний сигнал')+'</div>');
  }
  function dreamPanel(){
    shell(dream()||'Мечта','<img class="dreamPreview" alt="" hidden><p class="dreamDescription"></p><div class="dreamActions">'+button('edit-dream','Изменить','cqPrimary')+button('close','Закрыть')+'</div>');
    displayImage(dialog.querySelector('img'),cover()||'arima-dawn.webp');
    dialog.querySelector('.dreamDescription').textContent=description()||'Здесь можно написать, о чём ты мечтаешь и почему это важно.';
  }
  async function compress(file){
    if(!/^image\/(?:jpeg|png|webp|avif|gif|heic|heif)$/i.test(file.type)||file.size>32*1024*1024)throw Error('Выбери фотографию до 32 МБ.');
    const url=URL.createObjectURL(file), img=new Image();
    try{
      img.src=url;await img.decode();
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
      const scale=Math.min(1,1440/img.naturalWidth,960/img.naturalHeight);
      for(const [factor,quality] of [[1,.82],[.86,.75],[.68,.7],[.52,.62]]){
        canvas.width=Math.max(1,Math.round(img.naturalWidth*scale*factor));
        canvas.height=Math.max(1,Math.round(img.naturalHeight*scale*factor));
        ctx.fillStyle='#101116';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
        if(blob&&blob.size<=165*1024){
          return await new Promise((resolve,reject)=>{
            const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob);
          });
        }
      }
      throw Error('Выбери картинку меньшего размера.');
    } finally {URL.revokeObjectURL(url);}
  }
  function editDream(){
    const account=api.owner, ticket=++editing;
    let src=cover();
    shell('Моя мечта','<form id="dreamEditor"><img alt="" class="dreamPreview" hidden><label class="cqField">Картинка<input type="file" id="dreamFile" accept="image/*"></label><button type="button" id="dreamClear">Убрать картинку</button><label class="cqField">Название<input id="dreamName" required maxlength="160" placeholder="ЯПОНИЯ"></label><label class="cqField">Описание<textarea id="dreamText" rows="6" placeholder="Что это за мечта и почему она важна для тебя?"></textarea></label><p role="status"></p><div class="dreamActions"><button class="cqPrimary" type="submit">Сохранить</button>'+button('dream','Отмена')+'</div></form>');
    const form=$('dreamEditor'),img=form.querySelector('img'),file=$('dreamFile'),note=form.querySelector('[role=status]'),save=form.querySelector('[type=submit]'),clear=$('dreamClear');
    const active=()=>ticket===editing&&account===api.owner&&api.owner&&form.isConnected&&dialog.open;
    $('dreamName').value=dream();$('dreamText').value=description()||'';
    const preview=()=>{displayImage(img,src);clear.hidden=!src;};
    preview();
    clear.onclick=()=>{src='';file.value='';note.textContent='';preview();};
    file.onchange=async()=>{
      if(!file.files[0])return;
      file.disabled=clear.disabled=save.disabled=true;note.textContent='Сжимаю картинку…';
      try{
        const image=await compress(file.files[0]);if(!active())return;
        src=image;preview();note.textContent='Готово · '+Math.ceil(src.length*.75/1024)+' КБ';
      }catch(err){note.textContent=err.name==='EncodingError'?'Не удалось открыть фото. Попробуй JPEG или PNG.':err.message;file.value='';}
      finally{file.disabled=clear.disabled=save.disabled=false;}
    };
    form.onsubmit=e=>{
      e.preventDefault();if(!active()||save.disabled)return;
      const title=$('dreamName').value.trim();
      if(!title){note.textContent='Введи название мечты.';return;}
      api.state.v54.journey={...entry(),title,why:$('dreamText').value,banner:src};
      api.save();bannerPaint();dreamPanel();
    };
  }
  function atRisk(m){
    return !!(new Date().getHours()>=18&&m?.journey?.series>0&&!m.journey.today&&!data().rest?.[api.today()]&&!api.status(api.today()).habitSlip);
  }
  function dayPaint(m){
    const d=api.day, list=roots(d), choice=data().boss?.[d];
    const boss=list.find(t=>String(t.id)===String(choice))||list.find(t=>!api.done(t)&&/^ворк$/i.test(t.title.trim()))||list.find(t=>!api.done(t));
    const old=$('taskContent')?.querySelector('.cqBoss');
    const row=boss&&$('taskContent')?.querySelector('[data-task-row="'+CSS.escape(String(boss.id))+'"]');
    if(old!==row){old?.classList.remove('cqBoss');old?.removeAttribute('title');}
    if(row){row.classList.add('cqBoss');row.title='Босс дня';}
    bannerPaint();
  }
  function updateMark(m){
    const n=m.journey?.series||0,risk=atRisk(m);
    for(const el of [mark,compactMark]){
      if(el.dataset.n!==String(n)){el.innerHTML=brand+'<span>'+n+'</span>';el.dataset.n=n;}
      el.classList.toggle('cqWarm',risk);
      el.title='Клеймо · '+n+' дн.'+(risk?' · Серия под угрозой':'');
      el.setAttribute('aria-label',el.title);
    }
  }

  function historyPaint(m) {
    const d = monday(api.today()), n = Array.from({length:7}, (_, i) => api.shift(d, i)).filter(x=>x<=api.today()).reduce((a,x)=>a+total(x),0);
    const open = data().weekNames?.[d] || 'Эта неделя';
    history.innerHTML = '<div><small>Хроника · ' + E(weekLabel(d)) + '</small><b>' + E(open) +
      '</b><span>Повержено за неделю: ' + n + '</span></div>' + button('history', 'Открыть хронику', 'cqAction');
  }
  function shell(title, html) {
    dialog.innerHTML = '<div class="cqDialogHead"><div><small>ARIMA · путь</small><h2 id="cqDialogTitle">' +
      E(title) + '</h2></div>' + '<button type="button" aria-label="Закрыть окно" class="cqClose" data-cq="close">×</button>' + '</div><div class="cqDialogBody">' + html + '</div>';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  function bossPicker() {
    const d = api.day, list = roots(d);
    if(!list.length)return shell('Босс дня','<p>Сначала добавь дело в список.</p>');
    shell('Враги дня', '<p>Назначь одно дело боссом дня. Отметь его в списке, когда справишься.</p>' +
      list.map(t => '<button type="button" class="cqPick" data-cq="pick" data-id="' + E(t.id) + '">' +
        '<span>' + E(t.title) + '</span><small>' + (api.done(t) ? 'Готово' : String(data().boss?.[d]) === String(t.id) ? 'Выбрано' : 'Выбрать') + '</small></button>').join(''));
  }
  function camp(dayKey = api.day) {
    selected = dayKey;
    const d = dayKey, st = api.status(d), n = total(d), all = roots(d).length;
    const slips = st.habitSlip;
    shell('Привал у костра', '<div class="cqCamp">' + flame + '<div><small>' + E(date(d)) +
      '</small><h3>' + (slips ? 'Путь продолжается' : 'Тихий итог дня') + '</h3></div></div>' +
      '<p>' + (slips ? 'Пройденное сохранилось. Выбери одно действие, с которого продолжишь.' :
        'Остановись на минуту. Отметь сделанное и выбери следующий шаг.') + '</p>' +
      '<div class="cqFacts"><span>Дела <b>' + n + ' / ' + all + '</b></span><span>Привычки <b>' +
      (slips ? 'Был срыв' : 'Без срыва') + '</b></span></div>' +
      '<label class="cqField">Мысль на завтра (необязательно)<textarea id="cqNote" maxlength="400" placeholder="Что поможет продолжить?">' +
      E(data().camps?.[d] || '') + '</textarea></label>' +
      (d===api.today()&&!slips&&!metric.journey.today&&metric.journey.series>0?
        '<label class="cqRest"><input type="checkbox" id="cqRest" '+(data().rest?.[d]?'checked':'')+'>Сохранить серию на время привала</label><p class="cqFine">Только на сегодня. Пропущенный день не даст очков. Срыв прерывает серию. Если закроешь день, он засчитается как обычно.</p>':
        '<p class="cqFine">Заметка не меняет выполненные дела или серию.</p>') +
      button('save-camp', 'Сохранить привал', 'cqPrimary'));
  }
  function weeks() {
    const today = monday(api.today()), dates = Object.keys(api.state.tasksByDay || {}).filter(validDay);
    const start = [today, ...dates, api.start(), ...Object.keys(data().camps||{}), ...Object.keys(data().weekNames||{}), ...Object.keys(api.state.v54.lifeTools?.weeklyReviews||{}), ...api.state.habits.flatMap(h=>h.slipDays||[])].filter(validDay).sort()[0];
    const first = monday(start || today), out = [];
    for (let d = today; d >= first && out.length < page; d = api.shift(d, -7)) out.push(d);
    return {out, more: out.length > 0 && out.at(-1) > first};
  }
  function chronicle() {
    const m = metric || {}, w = weeks(), camps = data().camps || {};
    const trophies = [
      [Number(m.completed) >= 1, 'Первое дело'],
      [Number(m.completed) >= 25, '25 дел'],
      [Number(m.journey?.best) >= 7, 'Серия 7 дней'],
      [Number(m.journey?.perfect) >= 30, '30 чистых дней']
    ].filter(x => x[0]).map(x => '<span class="cqTrophy">✦ ' + E(x[1]) + '</span>').join('');
    const cards = w.out.map(d => {
      const ds = Array.from({length:7}, (_, i) => api.shift(d, i));
      const n = ds.reduce((s, x) => s + (x<=api.today()?total(x):0), 0);
      const highlights = api.state.v54.lifeTools?.weeklyReviews?.[d]?.highlights || [];
      const review = highlights.filter(Boolean).map(x=>'<p>✦ '+E(x)+'</p>').join('');
      const title = n>=25?'Долгий марш':n>=10?'Набирая ход':n?'Первые победы':'Перед рассветом';
      const marks = ds.map(x => {
        const st = x <= api.today() ? api.status(x) : null;
        const kind = !st ? 'future' : st.habitSlip ? 'scar' : st.done && st.tasks.done ? 'clean' : data().rest?.[x] ? 'rest' : 'quiet';
        return '<span class="cqMark ' + kind + '" title="' + E(date(x) + (kind === 'scar' ? ' · срыв' : kind === 'clean' ? ' · чистый день' : kind === 'rest'?' · привал':'')) + '">' +
          new Date(x + 'T12:00:00').toLocaleDateString('ru-RU', {weekday:'short'}) + '</span>';
      }).join('');
      const freezeDays = new Set((m.freeze?.log || []).filter(x => x.event === 'freeze').map(x => x.day));
      const campCount = ds.filter(x => Object.prototype.hasOwnProperty.call(camps, x) || freezeDays.has(x)).length;
      return '<article class="cqWeek"><div><small>' + E(weekLabel(d)) + '</small><h3>' +
        E(data().weekNames?.[d] || title) + '</h3></div>'+review+'<p>Повержено: ' + n +
        (campCount ? ' · Привалов: ' + campCount : '') + '</p><div class="cqMarks">' + marks +
        '</div><div class="cqWeekActions"><button type="button" data-cq="name" data-id="' + d + '">Назвать неделю</button>' +
        '<button type="button" data-cq="week-camp" data-id="' + d + '">Привал</button></div></article>';
    }).join('');
    shell('Хроника пути', '<div class="cqTrophies"><small>Шрамы и трофеи</small><div>' +
      (trophies || '<span>Первые трофеи появятся по мере выполнения дел.</span>') +
      '</div><p class="cqFine">Зелёный — идеальный день, янтарный — привал, красный — срыв.</p></div>' +
      '<div class="cqWeeks">' + cards + '</div>' + (w.more ? button('more', 'Показать ещё', 'cqAction') : ''));
  }
  function nameWeek(d) {
    if (!validDay(d)) return;
    selected = d;
    shell('Название недели', '<p>' + E(weekLabel(d)) + '</p><label class="cqField">Название' +
      '<input id="cqWeekName" maxlength="72" value="' + E(data().weekNames?.[d] || '') + '" placeholder="Название недели"></label>' +
      button('save-name', 'Сохранить', 'cqPrimary'));
  }
  function render(m) {
    if (!m) return;
    if (owner !== api.owner) {
      owner = api.owner; metric = null; lastNotice = ''; page = 12;
      if (dialog.open) dialog.close();banner.querySelector('img').removeAttribute('src');banner.querySelector('strong').textContent='';dialog.replaceChildren();
    }
    const visible = !!api.owner;
    banner.hidden = history.hidden = mark.hidden = !visible;
    if (!visible) return;
    metric = m;
    updateMark(m);
    if(api.view==='tasks') dayPaint(m);
    if(api.view==='ranks') historyPaint(m);
    checkEvening();
  }
  function decoratePromotion(layer, rank) {
    const art = layer.querySelector('.rankPromotionArt');
    if (art && !art.querySelector('.cqForgeArt')) {
      art.insertAdjacentHTML('beforeend', forge);
      art.classList.add('cqForge');
    }
    const body = layer.querySelector('.rankPromotionBody');
    if (body && !body.querySelector('.cqRankLabel')) {
      const idx = api.state.ranks.findIndex(r => r.id === rank.id);
      const title = stage(idx);
      body.querySelector('.rankPromotionKicker')?.insertAdjacentHTML('afterend', '<small class="cqRankLabel">Ковка · ' + E(title) + '</small>');
    }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-cq]');
    if (!b || !api.owner) return;
    const a = b.dataset.cq;
    if (a === 'close') dialog.close();
    else if (a === 'boss') bossPicker();
    else if (a === 'pick') {
      const d = api.day;
      if (roots(d).some(t => String(t.id) === b.dataset.id)) {
        persist({boss:{...data().boss, [d]:b.dataset.id}}); dialog.close(); if (metric) dayPaint(metric);
      }
    } else if (a === 'camp') camp();
    else if (a === 'save-camp') {
      const d = selected;
      const rest={...data().rest};
      if(d===api.today() && $('cqRest') && !api.status(d).habitSlip) {
        if($('cqRest').checked) rest[d]=true; else delete rest[d];
      }
      persist({rest,camps:{...data().camps, [d]:$('cqNote')?.value.trim() || ''}});
      dialog.close(); api.refresh(); api.notify('Привал сохранён');
    } else if (a === 'history') { page = 12; chronicle(); }
    else if (a === 'more') { page += 12; chronicle(); }
    else if (a === 'name') nameWeek(b.dataset.id);
    else if (a === 'save-name') {
      const name = $('cqWeekName')?.value.trim(), names = {...data().weekNames};
      if (name) names[selected] = name; else delete names[selected];
      persist({weekNames:names}); chronicle(); if (metric) historyPaint(metric);
    } else if (a === 'week-camp') {
      const d = b.dataset.id;
      shell('Привал недели', '<p>' + E(weekLabel(d)) + ' · выбери день для заметки.</p>' +
        Array.from({length:7}, (_, i) => api.shift(d, i)).filter(x => x <= api.today()).map(x =>
          '<button type="button" class="cqPick" data-cq="day-camp" data-id="' + x + '"><span>' + E(date(x)) +
          '</span><small>' + (Object.prototype.hasOwnProperty.call(data().camps || {}, x) ? 'Есть заметка' : 'Открыть') + '</small></button>').join('') +
        button('history', 'Назад к хронике', 'cqAction'));
    } else if (a === 'day-camp' && validDay(b.dataset.id)) {
      camp(b.dataset.id);
    } else if (a === 'dream') dreamPanel();
    else if (a === 'edit-dream') editDream();
    else if (a === 'path') pathPanel();
  });
  // Notifications are optional and run while the app is open.
  function checkEvening() {
    if (!api.owner || !metric || !data().eveningNotice || !atRisk(metric)) return;
    const d = api.today();
    if (data().notifiedDay === d || lastNotice === d || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const account=api.owner;
    lastNotice = d;
    const show = async () => {
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (account!==api.owner || !data().eveningNotice || !atRisk(metric)) return;
        if (reg?.showNotification) await reg.showNotification('ARIMA · Клеймо серии', {body:'До конца дня есть время вернуться к делам.', icon:'assets/arima-app-icon.png', tag:'arima-evening'});
        else new Notification('ARIMA · Клеймо серии', {body:'До конца дня есть время вернуться к делам.'});
        if (account===api.owner) persist({notifiedDay:d});
      } catch (_) { lastNotice = ''; }
    };
    void show();
  }
  function noticeSettings() {
    const on = !!data().eveningNotice;
    shell('Вечерний сигнал', '<p>При незакрытой серии после 18:00 ARIMA напомнит о делах, пока приложение открыто. Браузер попросит разрешение.</p>' +
      button(on ? 'notice-off' : 'notice-on', on ? 'Выключить сигнал' : 'Включить сигнал', 'cqPrimary'));
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-cq]');
    if (!b || !api.owner) return;
    if (b.dataset.cq === 'notice') noticeSettings();
    if (b.dataset.cq === 'notice-off') { persist({eveningNotice:false}); dialog.close(); }
    if (b.dataset.cq === 'notice-on') {
      try {
        if (typeof Notification === 'undefined') throw Error('unsupported');
        const account=api.owner;
        const permission = await Notification.requestPermission();
        if (account!==api.owner) return;
        if (permission !== 'granted') throw Error('denied');
        persist({eveningNotice:true}); dialog.close(); checkEvening();
      } catch (_) { shell('Вечерний сигнал','<p>Браузер не разрешил уведомления. Клеймо продолжит подсвечиваться в приложении.</p>'); }
    }
  });
  const tick = () => {
    if (metric && api.owner) {
      updateMark(metric);if(api.view==='tasks')bannerPaint();
      checkEvening();
    }
  };
  setInterval(tick, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  return {refresh:render, decoratePromotion};
};
