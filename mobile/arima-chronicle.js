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
  const banner = make('details', 'cqBanner', 'cqBanner');
  const day = make('section', 'cqDay', 'cqDay');
  const history = make('section', 'cqHistory', 'cqHistory');
  const dialog = make('dialog', 'cqDialog', 'cqDialog');
  dialog.setAttribute('aria-labelledby', 'cqDialogTitle');
  document.querySelector('.main')?.prepend(banner);
  $('journeyBar')?.after(day);
  $('journey')?.after(history);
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
  function bannerPaint(m) {
    const title = dream(), j = api.state.v54.journey || {};
    const goals = api.state.v54.lifetimeGoals || {};
    const hours = Number(m.workedHours)||0, logs = Number(m.logs)||0;
    const fmt = x => x.toLocaleString('ru-RU',{maximumFractionDigits:1});
    const measures = [[hours,goals.hours],[logs,goals.logs]].filter(([,target])=>target>0);
    const share = measures.reduce((sum,[value,target])=>sum+Math.min(1,value/target),0)/Math.max(1,measures.length);
    const road = '<div class="cqRoad" aria-label="Пройдено ' + Math.floor(share*100) + '% пути">' +
      [0,.25,.5,.75,1].map((p,i)=>'<div class="'+(share>=p?'reached':'')+'"><i></i><small>'+['Старт','Перевал','Рубеж','Вершина','Цель'][i]+'</small></div>').join('')+'</div>';
    const chapters = Array.isArray(j.chapters) ? j.chapters : [];
    const stops = chapters.map(c => {
      const n = m.journey?.counts?.get(c.id) || 0;
      return '<li><i aria-hidden="true"></i><div><b>' + E(c.name) + '</b><small>' + n + ' / ' + (Number(c.target) || 1) + ' шагов</small></div></li>';
    }).join('');
    const open = banner.open;
    banner.innerHTML = '<summary>' + brand + '<span class="cqBannerText"><small>Знамя · моя миссия</small><strong>' +
      E(title || 'Определи свою мечту') + '</strong></span><span class="cqPathHint">Путь <i>⌄</i></span></summary>' +
      '<div class="cqPath"><p>' + E(j.why || 'Каждое выполненное дело приближает к выбранной цели.') + '</p>' +
      (measures.length ? road : '') +
      '<ol class="cqStops"><li><i aria-hidden="true"></i><div><b>За всё время · '+stage(m.rankIndex||0)+'</b><small>' +
      fmt(hours)+(goals.hours?' / '+fmt(goals.hours):'')+' ч. работы · Записи '+fmt(logs)+(goals.logs?' / '+fmt(goals.logs):'')+'</small></div></li>' +
      stops + '</ol>' + button('dream', title ? 'Открыть мечту и главы' : 'Задать мечту', 'cqAction') + '</div>';
    banner.open = open;
  }
  function atRisk(m) {
    const now = new Date();
    const st = api.status(api.today());
    return !!(m?.journey?.series > 0 && !m.journey.today && !st.habitSlip && !data().rest?.[api.today()] && now.getHours() >= 18);
  }
  function dayPaint(m) {
    const d = api.day, list = roots(d), choice = data().boss?.[d];
    const boss = list.find(t => String(t.id) === String(choice)) || list.find(t => !api.done(t));
    const count = list.filter(api.done).length, risk = d === api.today() && atRisk(m);
    const tier = $('journeyBar')?.querySelector('[data-j="tiers"]');
    if (tier) {
      tier.classList.toggle('cqWarm',atRisk(m));
      tier.innerHTML=brand+'<span>Клеймо · '+(m.journey?.series||0)+' дн.</span>';
      tier.title='Серия идеальных дней и звания';
    }
    day.classList.toggle('cqWarm', risk);
    const label = boss ? (api.done(boss)?'Побеждён · ':'Босс · ')+E(boss.title) : list.length?'Все побеждены':'Добавь первое дело';
    day.innerHTML = '<button type="button" class="cqTarget" data-cq="boss" '+(!list.length?'disabled':'')+' title="Выбрать босса дня"><small>Охота · '+count+' / '+list.length+'</small><b>'+label+'</b></button>' +
      '<div class="cqDayFoot">' + button('camp', flame + (data().rest?.[d]&&!api.status(d).habitSlip?' Привал ✓':' Привал')) +
      button('history', 'Хроника') + '<button type="button" data-cq="notice" aria-label="Вечерний сигнал" title="Вечерний сигнал"><svg width="17" height="19" viewBox="0 0 20 22" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 16h14l-2-4V8a5 5 0 0 0-10 0v4zM8 19q2 3 4 0M10 1v2"/></svg></button></div>' +
      (risk?'<small class="cqStatus">Серия под угрозой · проверь, что осталось на сегодня</small>':'');
    document.querySelectorAll('[data-task-row].cqBoss').forEach(el=>el.classList.remove('cqBoss'));
    if(boss) document.querySelector('[data-task-row="'+CSS.escape(String(boss.id))+'"]')?.classList.add('cqBoss');
  }
  function historyPaint(m) {
    const d = monday(api.today()), n = Array.from({length:7}, (_, i) => api.shift(d, i)).filter(x=>x<=api.today()).reduce((a,x)=>a+total(x),0);
    const open = data().weekNames?.[d] || 'Текущая глава';
    history.innerHTML = '<div><small>Хроника · ' + E(weekLabel(d)) + '</small><b>' + E(open) +
      '</b><span>Повержено за неделю: ' + n + '</span></div>' + button('history', 'Открыть хронику', 'cqAction');
  }
  function shell(title, html) {
    dialog.innerHTML = '<div class="cqDialogHead"><div><small>ARIMA · путь</small><h2 id="cqDialogTitle">' +
      E(title) + '</h2></div>' + button('close', '×', 'cqClose') + '</div><div class="cqDialogBody">' + html + '</div>';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  function bossPicker() {
    const d = api.day, list = roots(d);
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
        '</div><div class="cqWeekActions"><button type="button" data-cq="name" data-id="' + d + '">Назвать главу</button>' +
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
    shell('Название главы', '<p>' + E(weekLabel(d)) + '</p><label class="cqField">Название' +
      '<input id="cqWeekName" maxlength="72" value="' + E(data().weekNames?.[d] || '') + '" placeholder="Глава недели"></label>' +
      button('save-name', 'Сохранить', 'cqPrimary'));
  }
  function render(m) {
    if (!m) return;
    if (owner !== api.owner) {
      owner = api.owner; metric = null; lastNotice = ''; page = 12;
      if (dialog.open) dialog.close();
    }
    const visible = !!api.owner;
    banner.hidden = history.hidden = day.hidden = !visible;
    if (!visible) return;
    metric = m;
    bannerPaint(m);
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
    } else if (a === 'dream') {
      banner.open=false; dialog.close(); api.ranks();
    }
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
      if (api.view==='tasks' && day.classList.contains('cqWarm') !== (api.day === api.today() && atRisk(metric))) dayPaint(metric);
      checkEvening();
    }
  };
  setInterval(tick, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  return {refresh:render, decoratePromotion};
};
