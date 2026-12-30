
/* ARIMA Special Operations 2.0 — independent, portable operation tracking. */
(() => {
  'use strict';

  const DAY_MS = 86400000;
   // The app is wrapped in a closure; read its state and helpers through the explicit bridge.
  const core = window.arimaSpecialOperationsCore;
  if (!core) {
    console.error('ARIMA Special Operations: application bridge is unavailable');
    return;
  }
  const remember = label => core.captureUndo(label,{kind:'operations'});
  const state = { get v54() { return core.getState().v54; } };
  const { specialOperation, normalizeSpecialOperation, TODAY, shiftDay, validDayString, esc, uid, save, closeModal, renderAll, notify } = core;
 let filter = 'current';
  const byId = id => document.getElementById(id);

  function operations() {
    specialOperation();
    return state.v54.specialOperations;
  }

  function standardGoals(op) {
    const quotas = (op.quotas || []).map(q => ({
      ratio: Math.min(1, Math.max(0, Number(q.current) || 0) / Math.max(1, Number(q.target) || 1)),
      done: Number(q.current) >= Number(q.target)
    }));
    const tasks = (op.tasks || []).map(t => ({ ratio: t.done ? 1 : 0, done: !!t.done }));
    return [...quotas, ...tasks];
  }

  function prerequisiteClosed(id) {
    const source = state.v54.specialOperations.find(item => item.id === id);
    if (!source || source.style === 'ladder') return false;
    const items = standardGoals(source);
    return !!source.manualCompleted || (items.length > 0 && items.every(item => item.done));
  }

  function ladderStepStates(op) {
    const steps = op.steps || [];
    let previousComplete = true;
    return steps.map(step => {
      const linked = !!step.dependsOnOperationId;
      const unlocked = previousComplete && !linked;
      const done = previousComplete && (linked ? prerequisiteClosed(step.dependsOnOperationId) : !!step.done);
      previousComplete = done;
      return { done, unlocked };
    });
  }

  function goals(op) {
    if (op.style !== 'ladder') return standardGoals(op);
    const steps = ladderStepStates(op).map(step => ({ ratio: step.done ? 1 : 0, done: step.done }));
    const legacy = (op.tasks || []).map(task => ({ ratio: task.done ? 1 : 0, done: !!task.done }));
    return [...steps, ...legacy];
  }

  function status(op) {
    if (op.archived) return ['archived', 'АРХИВ'];
    const items = goals(op);
    if (op.manualCompleted || (items.length > 0 && items.every(x => x.done))) return ['completed', 'ВЫПОЛНЕНА'];
    const today = TODAY();
    if (today < op.startDay) return ['waiting', 'ОЖИДАЕТ'];
    if (today > op.endDay) return ['failed', 'СРОК ИСТЁК'];
    return ['active', 'АКТИВНА'];
  }

  function operationProgress(op) {
    const items = goals(op);
    if (!items.length) return { done: 0, total: 0, ratio: 0 };
    return {
      done: items.filter(item => item.done).length,
      total: items.length,
      ratio: items.reduce((sum, item) => sum + item.ratio, 0) / items.length
    };
  }

  function operationDate(day) {
    const d = new Date(`${day}T00:00:00`);
    return Number.isNaN(d.getTime()) ? day : d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  function dateOrdinal(day) {
    const time = new Date(`${day}T00:00:00Z`).getTime();
    return Number.isFinite(time) ? Math.floor(time / DAY_MS) : 0;
  }

  function dayWord(value) {
    const n = Math.abs(Number(value) || 0) % 100;
    const last = n % 10;
    if (n > 10 && n < 20) return 'дней';
    if (last === 1) return 'день';
    if (last >= 2 && last <= 4) return 'дня';
    return 'дней';
  }

  function deadlineInfo(op, statusKey) {
    const today = dateOrdinal(TODAY());
    const start = dateOrdinal(op.startDay);
    const end = dateOrdinal(op.endDay);
    const span = Math.max(1, end - start + 1);
    const elapsed = Math.max(0, Math.min(span, today - start + 1));
    const left = Math.max(0, end - today);
    let value;
    let fill = Math.max(0, Math.min(100, Math.round(elapsed / span * 100)));

    if (statusKey === 'archived') {
      value = 'В АРХИВЕ';
    } else if (statusKey === 'completed') {
      value = 'ВЫПОЛНЕНА';
      fill = 100;
    } else if (statusKey === 'failed') {
      const late = Math.max(1, today - end);
      value = `СРОК ИСТЁК ${late} ${dayWord(late)} НАЗАД`;
      fill = 100;
    } else if (statusKey === 'waiting' || today < start) {
      const untilStart = Math.max(1, start - today);
      value = `СТАРТ ЧЕРЕЗ ${untilStart} ${dayWord(untilStart)}`;
      fill = 0;
    } else if (today >= end) {
      value = 'ПОСЛЕДНИЙ ДЕНЬ';
      fill = 100;
    } else {
      value = `ОСТАЛОСЬ ${left} ${dayWord(left)}`;
    }

    return { value, fill, elapsed, span };
  }

  function weeklyQuotaMode() {
    const mode = state.v54.weeklyQuotaMode;
    if (['off', 'operation', 'rolling'].includes(mode)) return mode;
    return state.v54.weeklyQuotaView === false ? 'off' : 'operation';
  }

  function weekWindow(op) {
    const start = dateOrdinal(op.startDay);
    const span = Math.max(1, dateOrdinal(op.endDay) - start + 1);
    const count = Math.ceil(span / 7);
    const offsetToday = dateOrdinal(TODAY()) - start;
    const index = Math.max(0, Math.min(count - 1, Math.floor(offsetToday / 7)));
    const offset = index * 7;
    const days = Math.min(7, span - offset);
    return {
      index,
      count,
      days,
      offset,
      span,
      startDay: shiftDay(op.startDay, offset),
      endDay: shiftDay(op.startDay, offset + days - 1)
    };
  }

  function shortOperationDate(day) {
    const date = new Date(`${day}T00:00:00`);
    return Number.isNaN(date.getTime()) ? day : date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  }

  function weekQuotaProgress(quota, week) {
    const target = Math.max(1, Math.round(Number(quota.target) || 1));
    const current = Math.max(0, Math.round(Number(quota.current) || 0));
    const before = Math.round(target * week.offset / week.span);
    const through = week.index === week.count - 1 ? target : Math.round(target * (week.offset + week.days) / week.span);
    const weekTarget = Math.max(0, through - before);
    const history = Array.isArray(quota.history) ? quota.history : [];
    const datedHistory = history.map(item => {
      const timestamp = new Date(item?.at).getTime();
      if (!Number.isFinite(timestamp)) return null;
      const date = new Date(timestamp);
      const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      const delta = Number(item.delta);
      return { day, delta: Number.isFinite(delta) ? delta : (Number(item.after) || 0) - (Number(item.before) || 0) };
    }).filter(Boolean);
    const recordedDelta = datedHistory.reduce((sum, item) => sum + item.delta, 0);
    const untrackedProgress = Math.max(0, current - recordedDelta);
    const baselineForWeek = Math.min(weekTarget, Math.max(0, untrackedProgress - before));
    const historyForWeek = datedHistory
      .filter(item => item.day >= week.startDay && item.day <= week.endDay)
      .reduce((sum, item) => sum + item.delta, 0);
    const done = Math.max(0, Math.min(weekTarget, baselineForWeek + historyForWeek));
    return { done, target: weekTarget, percent: weekTarget ? Math.min(100, Math.round(done / weekTarget * 100)) : 0 };
  }

  function rollingWeekWindow(op, quota) {
    const anchorDay = validDayString(quota.weeklyAnchorDay) ? quota.weeklyAnchorDay : op.startDay;
    const today = dateOrdinal(TODAY());
    const passed = Math.max(0, today - dateOrdinal(anchorDay));
    const index = Math.floor(passed / 7);
    const startDay = shiftDay(anchorDay, index * 7);
    const resetDay = shiftDay(startDay, 7);
    return {
      index,
      days: 7,
      startDay,
      endDay: shiftDay(startDay, 6),
      resetDay,
      daysUntilReset: Math.max(0, dateOrdinal(resetDay) - today),
      operationSpan: Math.max(1, dateOrdinal(op.endDay) - dateOrdinal(op.startDay) + 1)
    };
  }

  function rollingQuotaProgress(op, quota, week) {
    const target = Math.max(1, Math.round(Number(quota.target) || 1));
    const periodWeeks = Math.max(1, Math.ceil(week.operationSpan / 7));
    const weekTarget = Math.max(1, Math.ceil(target / periodWeeks));
    const current = Math.max(0, Math.round(Number(quota.current) || 0));
    const history = Array.isArray(quota.history) ? quota.history : [];
    const changes = history.map(item => {
      const timestamp = new Date(item?.at).getTime();
      if (!Number.isFinite(timestamp)) return null;
      const date = new Date(timestamp);
      const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      const delta = Number(item.delta);
      return { day, delta: Number.isFinite(delta) ? delta : (Number(item.after) || 0) - (Number(item.before) || 0) };
    }).filter(Boolean);
    const thisWeekChanges = changes.filter(item => item.day >= week.startDay && item.day <= week.endDay);
    const recorded = thisWeekChanges.reduce((sum, item) => sum + item.delta, 0);
    const done = !thisWeekChanges.length && !history.length && week.index === 0
      ? Math.min(weekTarget, current)
      : Math.max(0, Math.min(weekTarget, recorded));
    return { done, target: weekTarget, percent: Math.min(100, Math.round(done / weekTarget * 100)) };
  }

  function weekHeaderHTML(week, rolling = false) {
    const weekLabel = rolling
      ? 'ТЕКУЩАЯ НЕДЕЛЯ'
      : `НЕДЕЛЯ ${String(week.index + 1).padStart(2, '0')} / ${String(week.count).padStart(2, '0')}`;
    const period = `${shortOperationDate(week.startDay)} — ${shortOperationDate(week.endDay)}`;
    const periodLabel = rolling
      ? `СБРОС ЧЕРЕЗ ${week.daysUntilReset} ${dayWord(week.daysUntilReset)}`
      : week.days < 7 ? `КОРОТКИЙ ОТРЕЗОК · ${week.days} ${dayWord(week.days)}` : `${week.days} ${dayWord(week.days)}`;
    return `<div class="soWeekHeader"><div class="soWeekIdentity"><span>НЕДЕЛЬНЫЙ ПЛАН</span><b>${weekLabel}</b></div><div class="soWeekPeriod"><b>${period}</b><span>${periodLabel}</span></div></div>`;
  }

  function quotaHTML(op, quota, week = null, mode = 'operation') {
    const target = Math.max(1, Number(quota.target) || 1);
    const current = Math.max(0, Number(quota.current) || 0);
    const weeklyOnly = mode === 'rolling' && !!week;
    const weekly = week ? weeklyOnly ? rollingQuotaProgress(op, quota, week) : weekQuotaProgress(quota, week) : null;
    const shownCurrent = weeklyOnly ? weekly.done : current;
    const shownTarget = weeklyOnly ? weekly.target : target;
    const percent = Math.min(100, Math.round(shownCurrent / Math.max(1, shownTarget) * 100));
    const history = (quota.history || []).slice().sort((a, b) => Number(b.at || 0) - Number(a.at || 0));
    const historyHTML = !weeklyOnly && history.length ? `<details class="soQuotaHistory"><summary>История · ${history.length}</summary><div>${history.slice(0, 8).map(item => `<span><b>${item.delta > 0 ? '+' : ''}${item.delta}</b> · ${item.before} → ${item.after}<time>${new Date(item.at).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</time></span>`).join('')}${history.length > 8 ? `<small>Показаны последние 8 изменений; все ${history.length} записей сохранены.</small>` : ''}</div></details>` : '';
    const rewards = String(quota.reward || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const rewardHTML = rewards.length ? `<div class="soQuotaReward ${current >= target ? 'earned' : ''}"><span>${current >= target ? 'НАГРАДА ЗА КВОТУ ПОЛУЧЕНА' : 'НАГРАДА ЗА ВЫПОЛНЕНИЕ КВОТЫ'}</span><ul>${rewards.map(reward => `<li>${esc(reward)}</li>`).join('')}</ul></div>` : '';
    const weeklyHTML = weekly && !weeklyOnly ? `<div class="soWeekQuota ${weekly.target ? '' : 'empty'}"><div class="soWeekQuotaHead"><span>ЭТА НЕДЕЛЯ</span><b>${weekly.target ? `${weekly.done} / ${weekly.target}${quota.unit ? ` ${esc(quota.unit)}` : ''}` : 'КВОТА НЕ ЗАПЛАНИРОВАНА'}</b></div>${weekly.target ? `<div class="soWeekQuotaBar" role="progressbar" aria-label="Прогресс квоты за неделю" aria-valuenow="${weekly.percent}" aria-valuemin="0" aria-valuemax="100"><i style="width:${weekly.percent}%"></i></div>` : ''}</div>` : '';
    const weeklyHeader = weeklyOnly ? weekHeaderHTML(week, true) : '';
    const remaining = Math.max(0, shownTarget - shownCurrent);
    const progressLabel = remaining
      ? (weeklyOnly ? `ОСТАЛОСЬ ${remaining} · НА ЭТУ НЕДЕЛЮ` : `ОСТАЛОСЬ ${remaining} ДО ЦЕЛИ`)
      : weeklyOnly ? 'НЕДЕЛЬНАЯ ЦЕЛЬ ЗАКРЫТА' : 'ЦЕЛЬ ДОСТИГНУТА';
    return `<article class="soQuota" data-quota="${esc(quota.id)}">
      ${weeklyHeader}<div class="soQuotaTop"><div class="soQuotaName">${esc(quota.title)}${quota.unit ? `<small>${esc(quota.unit)}</small>` : ''}</div><div class="soQuotaCount"><b>${shownCurrent}</b><span> / ${shownTarget}</span></div></div>
      <div class="soQuotaBar" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><i style="width:${percent}%"></i></div>${weeklyHTML}
      <div class="soQuotaBottom"><span>${progressLabel}</span><div class="soQuotaActions"><button type="button" data-specialops-progress="-1" data-op-id="${esc(op.id)}" data-quota-id="${esc(quota.id)}" aria-label="Уменьшить прогресс" ${current <= 0 ? 'disabled' : ''}>−</button><button type="button" data-specialops-progress="1" data-op-id="${esc(op.id)}" data-quota-id="${esc(quota.id)}" aria-label="Добавить прогресс">+</button></div></div>${rewardHTML}${historyHTML}
    </article>`;
  }

  function operationCard(op, index) {
    const [statusKey, statusLabel] = status(op);
    const progress = operationProgress(op);
    const percent = Math.round(progress.ratio * 100);
    const deadline = deadlineInfo(op, statusKey);
    const mode = weeklyQuotaMode();
    const week = mode === 'operation' && op.style !== 'ladder' ? weekWindow(op) : null;
    const quotas = op.style === 'ladder' ? '' : (op.quotas || []).map(q => quotaHTML(op, q, mode === 'rolling' ? rollingWeekWindow(op, q) : week, mode)).join('');
    const ladder = op.style === 'ladder' ? ladderHTML(op) : '';
    const operationSummary = op.style === 'ladder' || mode === 'rolling' ? '' : `<div class="soOperationSummary"><div><b>${progress.done} / ${progress.total}</b><span>результатов</span></div><strong>${percent}%</strong></div><div class="soOperationBar"><i style="width:${percent}%"></i></div>`;
    const legacyTasks = (op.tasks || []).map(t => `<button type="button" class="soLegacyTask ${t.done ? 'done' : ''}" data-specialops-task="${esc(t.id)}" data-op-id="${esc(op.id)}"><span>${t.done ? '✓' : ''}</span><b>${esc(t.title)}</b></button>`).join('');
    return `<article class="soOperation ${statusKey}" data-operation="${esc(op.id)}">
      <header class="soOperationHeader"><div class="soOperationIdentity"><span class="soOperationIndex">${String(index + 1).padStart(2, '0')}</span><div><h2>${esc(op.title)}</h2><div class="soOperationDates">${operationDate(op.startDay)} <span>→</span> ${operationDate(op.endDay)}</div></div></div><span class="soStatus ${statusKey}">${statusLabel}</span></header>
      <div class="soDeadline ${statusKey}" aria-label="Срок похода"><div class="soDeadlineHead"><span>ДО ЗАВЕРШЕНИЯ</span><strong>${deadline.value}</strong></div><div class="soDeadlineBar" role="progressbar" aria-label="Прошедшая часть срока" aria-valuenow="${deadline.fill}" aria-valuemin="0" aria-valuemax="100"><i style="width:${deadline.fill}%"></i></div><div class="soDeadlineMeta"><span>Срок операции</span><b>${deadline.elapsed} / ${deadline.span} ${dayWord(deadline.span)}</b></div></div>
      ${op.description ? `<p class="soDescription">${esc(op.description)}</p>` : ''}
      ${operationSummary}
      ${op.style === 'ladder' ? ladder : quotas ? `${week ? weekHeaderHTML(week) : ''}<div class="soQuotaList">${quotas}</div>` : '<div class="soNoQuota">Пока нет количественных целей. Добавь их через «Редактировать».</div>'}
      ${legacyTasks ? `<section class="soLegacy"><div class="soSectionLabel">Сохранённые обязательные задачи <span>${(op.tasks || []).filter(t => t.done).length}/${(op.tasks || []).length}</span></div>${legacyTasks}</section>` : ''}
      <footer class="soOperationFooter"><div class="soOperationHint">${op.manualCompleted ? 'Завершена вручную' : statusKey === 'waiting' ? `Начнётся через ${Math.max(1, Math.ceil((new Date(`${op.startDay}T00:00:00`).getTime() - new Date(`${TODAY()}T00:00:00`).getTime()) / DAY_MS))} дн.` : statusKey === 'failed' ? 'Операция просрочена и сохранена' : statusKey === 'completed' ? 'Все заданные результаты выполнены' : 'История прогресса сохраняется отдельно'}</div><div class="soOperationActions">
        ${statusKey !== 'archived' ? `<button type="button" class="secondaryBtn" data-specialops-edit="${esc(op.id)}">Редактировать</button>` : ''}
        ${op.style !== 'ladder' && statusKey !== 'completed' && statusKey !== 'archived' ? `<button type="button" class="secondaryBtn" data-specialops-complete="${esc(op.id)}">Завершить</button>` : op.style !== 'ladder' && op.manualCompleted ? `<button type="button" class="secondaryBtn" data-specialops-reopen="${esc(op.id)}">Снять завершение</button>` : ''}
        ${statusKey === 'archived' ? `<button type="button" class="secondaryBtn" data-specialops-restore="${esc(op.id)}">Вернуть</button>` : `<button type="button" class="secondaryBtn" data-specialops-archive="${esc(op.id)}">В архив</button>`}
        <button type="button" class="soDeleteBtn" data-specialops-delete="${esc(op.id)}">Удалить</button>
      </div></footer>
    </article>`;
  }

  const path={up:'M6 17 18 5M6 5h12v12',go:'m9 6 6 6-6 6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',flag:'M5 22V4m0 1c5-6 8 4 15-1v10c-7 5-10-5-15 1',steps:'M3 19h6v-6h6V7h6',add:'M12 5v14M5 12h14',tick:'m5 12 4 4 10-10',check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-13 0 3 3 5-6'}
const icon=(n,w=16)=>'<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path[n]+'"/></svg>'
  const format=n=>Number(n).toLocaleString('ru-RU');
  const units=(n,q)=>format(n)+(q.unit?' '+esc(q.unit):'');
  function nextAction(op) {
    if(status(op)[0]!=='active')return null;
    const days=Math.max(1,dateOrdinal(op.endDay)-dateOrdinal(TODAY())+1);
    if(op.style==='ladder'){
      const steps=ladderStepStates(op),i=steps.findIndex(s=>!s.done);
      if(i>=0)return {step:op.steps[i],text:op.steps[i].title,blocked:!steps[i].unlocked};
    }else{
      const q=op.quotas.find(q=>q.current<q.target);
      if(q){
        const amount=Math.ceil((q.target-q.current)/days);
        return {q,amount,text:q.title+' · '+format(amount)+' '+q.unit};
      }
    }
    const task=op.tasks.find(t=>!t.done);
    return task?{task,text:task.title}:null;
  }
  function taskMatch(tasks,op,action){
    return tasks.find(t=>{
      const link=t.operationLink;
      return link&&link.opId===op.id&&link.goalId===(action.q||action.step||action.task).id;
    });
  }
  function addToToday(id){
    const op=operations().find(o=>o.id===id),action=op&&nextAction(op);
    if(!action||action.blocked)return;
    const day=TODAY();
    if(taskMatch(core.flatDay(day),op,action))return notify('Уже есть в делах на сегодня');
    core.captureUndo('Дело из похода',{kind:'task-day',day});
    const kind=action.q?'quotas':action.step?'steps':'tasks';
    const operationLink={opId:id,kind,goalId:(action.q||action.step||action.task).id,amount:action.amount||1,applied:0};
    const title=(op.title===action.text?op.title:op.title+' · '+action.text).trim();
    core.dayStore(day).work.push({id:uid(),title,done:false,children:[],sortOrder:core.nextTaskOrder(day),createdAt:Date.now(),operationLink});
    save();renderAll();notify('Добавлено в «Мой день»');
  }
  function adjustQuota(op,q,delta,source){
    const before=q.current,after=Math.min(1e9,Math.max(0,before+delta));
    if(before===after)return 0;
    q.current=after;
    q.history.push({id:uid(),delta:after-before,before,after,at:Date.now(),source});
    op.updatedAt=Date.now();
    return after-before;
  }
  function celebrate(op){
    const message='Поход «'+op.title+'» завершён'+(op.reward?' · Награда — '+op.reward:'');
    requestAnimationFrame(()=>{
      notify(message);
      const el=byId('specialOperationsList')?.querySelector('[data-quest="'+CSS.escape(op.id)+'"]');
      if(el)el.classList.add('qCelebrate');
      else if(state.v54.motion!==false&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        byId('toast')?.animate?.([{transform:'scale(.96)'},{transform:'scale(1)'}],{duration:180});
    });
  }
  window.arimaSyncOperationTask=root=>{
    const list=operations();
    function sync(t){
      t.children?.forEach(sync);
      const link=t.operationLink;
      if(!link||!['steps','quotas','tasks'].includes(link.kind))return;
      const op=list.find(o=>o.id===link.opId);
      if(!op||op.archived||op.manualCompleted||(link.kind==='steps'&&op.style!=='ladder')||(link.kind==='quotas'&&op.style==='ladder'))return;
      const goal=op[link.kind].find(g=>g.id===link.goalId);
      const done=core.taskTreeDone(t);
      if(!goal||done===!!link.applied)return;
      const complete=status(op)[0]==='completed';
      if(link.kind==='quotas'){
        const amount=done?Math.min(goal.target-goal.current,Math.round(Number(link.amount)||0)):Number(link.applied);
        if(amount>0){
          const change=adjustQuota(op,goal,done?amount:-amount,'task');
          link.applied=done?change:0;
        }
      }else{
        if(link.kind==='steps'){
          const i=op.steps.indexOf(goal),states=ladderStepStates(op);
          if(!states[i].unlocked||(!done&&states.slice(i+1).some(s=>s.done)))return;
        }
        if(done&&goal.done)return;
        goal.done=done;link.applied=done?1:0;
      }
      op.updatedAt=Date.now();
      if(!complete&&status(op)[0]==='completed')celebrate(op);
    }
    sync(root);
  };
  function compactCard(op,main,tasks,expanded){
    const id=esc(op.id),[key,label]=status(op),p=operationProgress(op),ladder=op.style==='ladder';
    const action=nextAction(op),q=action?.q,linked=action&&taskMatch(tasks,op,action);
    const left=dateOrdinal(op.endDay)-dateOrdinal(TODAY())+1;
    const deadline=key==='active'?(left===1?'Последний день':left+' '+dayWord(left)+' · до '+shortOperationDate(op.endDay)):key==='waiting'?'Начало '+shortOperationDate(op.startDay):label;
    const percent=op.manualCompleted?100:Math.round(p.ratio*100);
    const line=ladder?`<div class="qSegments">${goals(op).map(g=>`<i class="${g.done?'filled':''}"></i>`).join('')}</div>`:`<div class="qLine"><div style="width:${percent}%"></div></div>`;
    const single=!ladder&&p.total===1&&op.quotas[0];
    const numbers=single?`<b>${units(single.current,single)}</b> <span>из ${units(single.target,single)}</span>`:p.total?`<b>${p.done} из ${p.total}</b> · ${ladder?'этапы':'цели'}`:'Без этапов';
    const top=`<div class="qSpread qTop"><div class="qFlex qLabel">${icon(main?'flag':ladder?'steps':'check')}${main?'Главный поход':key==='completed'?'Завершён':ladder?'Этапы':'Количество'}</div><button class="dots" type="button" aria-label="Подробности и управление" aria-expanded="${expanded}" data-quest-more>•••</button></div>`;
    const reward=op.reward?`<div class="qReward">${key==='completed'?'Получено':'Награда'} · ${esc(op.reward)}</div>`:'';
    const more=`<div class="qDetail" ${expanded?'':'hidden'}>${expanded?detailsFor(op,main):''}</div>`;
    const dayBtn=action&&!action.blocked?`<button type="button" data-quest-day ${linked?'disabled':''}>${linked?(core.taskTreeDone(linked)?'✓ Сделано':'В плане'): '+ В мой день'}</button>`:'';
    const advance=action&&!action.blocked&&!linked?`<button type="button" class="qPrior" data-quest-advance>${q?'+ '+units(action.amount,q):'✓ Готово'}</button>`:'';
    const hint=action?.blocked?'Сначала заверши связанный поход':linked&&core.taskTreeDone(linked)?'План на сегодня выполнен':action?esc(action.text):key==='active'?'Добавь этапы через меню':esc(label);
    const leftSide=`<h2>${esc(op.title)}</h2><div class="qFlex qDate">${icon('clock')} ${esc(deadline)}</div><div class="qSpread qResult"><div>${numbers}</div><strong>${percent}%</strong></div>${line}`;
    let summary;
    if(main)summary=`<div class="qSplit"><div>${leftSide}</div><aside><div class="qLabel">Сегодня</div><div class="qAction">${hint}</div><div class="qButtons">${advance}${dayBtn}</div></aside></div>`;
    else{
      const mode=weeklyQuotaMode();
      const weekly=q&&mode!=='off'?(mode==='rolling'?rollingQuotaProgress(op,q,rollingWeekWindow(op,q)):weekQuotaProgress(q,weekWindow(op))):null;
      const stat=weekly?`За неделю <b>${format(weekly.done)} / ${format(weekly.target)}</b>`:action?hint:'';
      summary=`<h3>${esc(op.title)}</h3><div class="qSpread qNum"><div>${numbers}</div><span>${esc(deadline)}</span></div>${line}<div class="qSpread qBottom"><span>${stat}</span><div class="qFlex qEdit">${q&&q.current?'<button type="button" aria-label="Уменьшить" data-quest-minus>−</button>':''}${advance}${linked?dayBtn:''}</div></div>`;
    }
    return `<section class="${main?'qMain':'qOther'} ${key==='completed'?'qDone':''}" data-quest="${id}">${window.arimaPersonal.opCover(op)}${top}${summary}${reward}${more}</section>`;
  }
  function detailsFor(op,main){
    const action=nextAction(op);
    const manage=!main&&status(op)[0]==='active'?`<div class="qButtons"><button type="button" data-quest-pin>Сделать главным</button>${action&&!action.blocked&&!taskMatch(core.flatDay(TODAY()),op,action)?'<button type="button" data-quest-day>+ В мой день</button>':''}</div>`:'';
    const custom=op.style==='quota'&&!op.archived?op.quotas.map(q=>`<form class="qCustom" data-quest-amount="${esc(q.id)}"><label>${esc(q.title)} ${esc(q.unit)} <input type="number" aria-label="Количество" min="1" max="1000000000" step="1" inputmode="numeric" required value="${action?.q===q?action.amount:1}"></label><button class="secondaryBtn" type="submit" value="-1">−</button><button type="submit" class="secondaryBtn" value="1">Добавить</button></form>`).join(''):'';
    return manage+custom+operationCard(op,state.v54.specialOperations.indexOf(op));
  }
  function questClick(button,card){
    const op=operations().find(o=>o.id===card.dataset.quest);
    if(!op)return;
    if(button.hasAttribute('data-quest-more')){
      const detail=card.querySelector('.qDetail');
      detail.hidden=!detail.hidden;
      button.setAttribute('aria-expanded',String(!detail.hidden));
      detail.innerHTML=detail.hidden?'':detailsFor(op,card.classList.contains('qMain'));
    }
    if(button.hasAttribute('data-quest-pin')){
      remember('Главный поход');state.v54.specialOperationId=op.id;state.v54.specialOperation=op;
      save();renderAll();byId('specialOperationsList').scrollIntoView({block:'start'});
    }
    if(button.hasAttribute('data-quest-day'))addToToday(op.id);
    if(button.hasAttribute('data-quest-advance')||button.hasAttribute('data-quest-minus')){
      const a=nextAction(op);
      if(a?.q)addProgress(op.id,a.q.id,button.hasAttribute('data-quest-minus')?-a.amount:a.amount);
      else if(a?.step)changeLadderStep(op.id,a.step.id);
      else if(a?.task)changeLegacyTask(op.id,a.task.id);
    }
  }
  document.addEventListener('submit',e=>{
    const form=e.target.closest('[data-quest-amount]');
    if(!form)return;
    e.preventDefault();
    const amount=form.querySelector('input').valueAsNumber;
    if(Number.isInteger(amount)&&amount>0&&amount<=1e9)addProgress(form.closest('[data-quest]').dataset.quest,form.dataset.questAmount,e.submitter?.value==='-1'?-amount:amount);
  });
  function renderPage() {
    const host = byId('specialOperationsList');
    if (!host) return;
    const all = operations();
    const visible = all.filter(op => filter === 'archived' ? op.archived : !op.archived).filter(op => op.enabled || op.title !== 'СПЕЦОПЕРАЦИЯ' || op.description || op.wallpaperData || op.quotas.length || op.steps.length || op.tasks.length);
    document.querySelectorAll('[data-specialops-filter]').forEach(button => {
      const active = button.dataset.specialopsFilter === filter;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    if (!visible.length) {
      host.innerHTML = `<div class="soEmpty"><span>◇</span><h2>${filter === 'archived' ? 'Архив пуст' : 'Пока нет походов'}</h2><p>${filter === 'archived' ? 'Операции появятся здесь после архивации.' : 'Создай цель со сроком — с количественными квотами или последовательными шагами.'}</p>${filter === 'current' ? '<button type="button" class="primaryBtn" data-specialops-create>＋ Создать поход</button>' : ''}</div>`;
      return;
    }
    const active=visible.filter(op=>status(op)[0]==='active');
    const primary=active.find(op=>op.id===state.v54.specialOperationId)||active[0];
    const rest=visible.filter(op=>op!==primary);
    const tasks=core.flatDay(TODAY()).filter(t=>t.operationLink);
    const expanded=new Set([...host.querySelectorAll('[data-quest] .qDetail:not([hidden])')].map(el=>el.closest('[data-quest]').dataset.quest));
    const show=op=>compactCard(op,op===primary,tasks,expanded.has(op.id));
    host.innerHTML=(primary?show(primary):'')+(rest.length&&primary?'<div class="qSpread qOthers">Остальные походы <span>'+rest.length+'</span></div>':'')+'<div class="qGrid">'+rest.map(show).join('')+'</div>';
  }

  function quotaRow(quota = {}) {
    const id = quota.id || '';
    const title = quota.title || '';
    const unit = quota.unit || '';
    const target = Math.max(1, Number(quota.target) || 1);
    const current = Math.max(0, Number(quota.current) || 0);
    return `<div class="soEditQuota" data-specialops-quota-row="${esc(id)}">
      <label><span>Результат</span><input data-so-field="title" maxlength="100" value="${esc(title)}" placeholder="Например, Логирование"></label>
      <label><span>Единица</span><input data-so-field="unit" maxlength="32" value="${esc(unit)}" placeholder="логов"></label>
      <label><span>Цель</span><input data-so-field="target" type="number" min="1" max="1000000000" step="1" value="${target}"></label>
      <div class="soEditQuotaCurrent">Уже выполнено <b>${current}</b>. Изменение цели не сбросит историю.</div>
      <label class="soEditQuotaReward"><span>Награда за выполнение <small>по одной награде в строке</small></span><textarea data-so-field="reward" maxlength="500" rows="2" placeholder="Например: купить новую книгу">${esc(quota.reward || '')}</textarea></label>
      <button type="button" class="soRemoveQuota" data-specialops-quota-remove aria-label="Удалить результат">×</button>
    </div>`;
  }

  function prerequisiteOptions(selectedId = '', currentId = '') {
    const eligible = operations().filter(item => item.id !== currentId && !item.archived && item.style !== 'ladder' && standardGoals(item).length > 0);
    const selectedExists = eligible.some(item => item.id === selectedId);
    const missing = selectedId && !selectedExists ? operations().find(item => item.id === selectedId) : null;
    return `<option value="">Вручную · после предыдущего шага</option>${missing ? `<option value="${esc(selectedId)}" selected>Недоступная операция · ${esc(missing.title)}</option>` : ''}${eligible.map(item => `<option value="${esc(item.id)}" ${item.id === selectedId ? 'selected' : ''}>${esc(item.title)}${item.archived ? ' · архив' : ''}</option>`).join('')}`;
  }

  function ladderStepRow(step = {}, currentId = '') {
    return `<div class="soEditStep" data-specialops-step-row="${esc(step.id || '')}">
      <label><span>Шаг лестницы</span><input data-so-step-field="title" maxlength="140" value="${esc(step.title || '')}" placeholder="Например, Закрепиться на рекрутинге"></label>
      <label><span>Условие открытия</span><select data-so-step-field="dependency">${prerequisiteOptions(step.dependsOnOperationId || '', currentId)}</select></label>
      <button type="button" class="soRemoveStep" data-specialops-step-remove aria-label="Удалить шаг">×</button>
    </div>`;
  }

  function ladderHTML(op) {
    const steps = op.steps || [];
    if (!steps.length) return '<section class="soLadder"><div class="soLadderEmpty">Добавь этапы через «Редактировать», чтобы собрать лестницу.</div></section>';
    const statuses = ladderStepStates(op);
    const doneCount = statuses.filter(step => step.done).length;
    const rows = steps.map((step, index) => {
      const complete = statuses[index].done;
      const unlocked = statuses[index].unlocked;
      const source = step.dependsOnOperationId ? operations().find(item => item.id === step.dependsOnOperationId) : null;
      const note = step.dependsOnOperationId
        ? complete ? 'УСЛОВИЕ ЗАКРЫТО' : !source ? 'СВЯЗАННАЯ ОПЕРАЦИЯ НЕ НАЙДЕНА' : source.archived ? 'ОПЕРАЦИЯ В АРХИВЕ · ВЕРНИ ЕЁ' : `ЖДЁТ ЗАВЕРШЕНИЯ · ${source.title}`
        : complete ? 'ШАГ ВЫПОЛНЕН' : unlocked ? 'СЛЕДУЮЩИЙ ШАГ' : 'ОТКРОЕТСЯ ПОСЛЕ ПРЕДЫДУЩЕГО';
      return `<li class="soLadderItem ${complete ? 'done' : ''} ${!complete && !unlocked ? 'locked' : ''}"><button type="button" class="soLadderStep" data-specialops-step="${esc(step.id)}" data-op-id="${esc(op.id)}" aria-pressed="${complete}" ${unlocked ? '' : 'disabled'}><span class="soLadderIndex">${String(index + 1).padStart(2, '0')}</span><span class="soLadderCheck" aria-hidden="true">${complete ? '✓' : ''}</span><span class="soLadderCopy"><b>${esc(step.title)}</b><small>${esc(note)}</small></span><span class="soLadderArrow" aria-hidden="true">${complete ? '✓' : unlocked ? '›' : '·'}</span></button></li>`;
    }).join('');
    const percent = Math.round(doneCount / Math.max(1, steps.length) * 100);
    return `<section class="soLadder"><header class="soLadderHeader"><div><b>ЛЕСТНИЦА БИЗНЕСА</b><span>Иди последовательно: следующий шаг откроется после предыдущего</span></div><strong>${doneCount}<i>/</i>${steps.length}</strong></header><div class="soLadderProgress" role="progressbar" aria-label="Прогресс лестницы достижений" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><i style="width:${percent}%"></i></div><ol class="soLadderList">${rows}</ol></section>`;
  }
  function openEditor(id = '') {
    const op = id ? operations().find(item => item.id === id) : null;
    if (id && !op) return;
    const layer = byId('modalLayer');
    const titleNode = byId('modalTitle');
    const bodyNode = byId('modalBody');
    if (!layer || !titleNode || !bodyNode) {
      console.error('ARIMA Special Operations: shared editor modal is missing');
      notify('Не удалось открыть форму похода. Обнови страницу.');
      return;
    }
    const start = op?.startDay || TODAY();
    const end = op?.endDay || shiftDay(start, 30);
    const style = op?.style === 'ladder' ? 'ladder' : 'quota';
    const steps = op?.steps?.length ? op.steps : [{}];
    const modal = layer.querySelector('.modal');
    modal?.classList.remove('taskDetailMode', 'moneyProtocolMode', 'builderMode', 'repeatBuilderMode');
    titleNode.textContent = op ? 'Редактировать поход' : 'Новый поход';
    bodyNode.innerHTML = `<form class="soEditor" data-specialops-form="${esc(op?.id || '')}">
      <label class="soField"><span>Название</span><input data-so-operation-title maxlength="90" required value="${esc(op?.title || '')}" placeholder="Например, SPECIAL OPERATION: LOGGING"></label>
      <label class="soField"><span>Награда за поход <small>необязательно</small></span><input data-so-reward maxlength="160" placeholder="Например, новый том манги" value="${esc(op?.reward||'')}"></label>
      <label class="soField"><span>Описание <small>необязательно</small></span><textarea data-so-operation-description maxlength="500" rows="3" placeholder="Что нужно получить за этот период">${esc(op?.description || '')}</textarea></label>
      <div class="soDateFields"><label class="soField"><span>Начало</span><input data-so-operation-start type="date" value="${esc(start)}" required></label><label class="soField"><span>Окончание</span><input data-so-operation-end type="date" value="${esc(end)}" required></label></div>
      <label class="soField soStyleField"><span>Формат похода</span><select data-so-operation-style><option value="quota" ${style === 'quota' ? 'selected' : ''}>Количественные квоты</option><option value="ladder" ${style === 'ladder' ? 'selected' : ''}>Лестница бизнеса · шаги по порядку</option></select></label>
      <div class="soEditorSection" data-so-style-section="quota" ${style === 'ladder' ? 'hidden' : ''}><div class="soEditorSectionHead"><div><b>Количественные цели</b><span>Одна строка — одна квота. Этапы прогресса считаются автоматически.</span></div><button type="button" class="secondaryBtn" data-specialops-quota-add>＋ Результат</button></div><div class="soEditQuotaList" data-specialops-quota-list>${(op?.quotas || []).map(quotaRow).join('')}</div><div class="soEditorNote">Например: «Логирование», единица «лога», цель 4. Счётчик будет показывать 0/4, затем 1/4, 2/4 и так далее.</div></div>
      <div class="soEditorSection soLadderEditor" data-so-style-section="ladder" ${style !== 'ladder' ? 'hidden' : ''}><div class="soEditorSectionHead"><div><b>Последовательность шагов</b><span>Свяжи шаг с обычным походом — он отметится сам после её завершения.</span></div><button type="button" class="secondaryBtn" data-specialops-step-add>＋ Добавить шаг</button></div><div class="soEditStepList" data-specialops-step-list>${steps.map(step => ladderStepRow(step, op?.id || '')).join('')}</div><div class="soEditorNote">Шаги открываются по порядку. Если для шага выбрана операция, поставить галочку вручную нельзя — дождись её завершения.</div></div>
      ${op?.tasks?.length ? `<div class="soEditorNote">Старые обязательные задачи сохранены отдельно и не смешиваются с квотами или шагами лестницы.</div>` : ''}
      <div class="soEditorActions"><button type="button" class="secondaryBtn" data-specialops-editor-cancel>Отмена</button><button type="submit" class="primaryBtn">${op ? 'Сохранить изменения' : 'Создать операцию'}</button></div>
    </form>`;
    window.arimaPersonal.opEditor(bodyNode.querySelector('[data-specialops-form]'),op);
    layer.classList.add('show');
    setTimeout(() => bodyNode.querySelector('[data-so-operation-title]')?.focus(), 30);
  }
  function saveEditor(form) {
    const cover=form.querySelector('[data-photo=cover]');
    if(cover?.busy)return notify('Подожди, обложка ещё загружается');
    const id = form.dataset.specialopsForm || '';
    const list = operations();
    const existing = list.find(item => item.id === id);
    const title = form.querySelector('[data-so-operation-title]').value.trim();
    const startDay = form.querySelector('[data-so-operation-start]').value;
    const endDay = form.querySelector('[data-so-operation-end]').value;
    const style = form.querySelector('[data-so-operation-style]')?.value === 'ladder' ? 'ladder' : 'quota';
    if (!title) return notify('Укажи название операции');
    if (!validDayString(startDay) || !validDayString(endDay) || endDay < startDay) return notify('Проверь даты: окончание не может быть раньше начала');
    const oldQuotas = new Map((existing?.quotas || []).map(q => [q.id, q]));
    const quotaRows = [...form.querySelectorAll('[data-specialops-quota-row]')];
    if (style === 'quota' && quotaRows.some(row => row.dataset.specialopsQuotaRow && !row.querySelector('[data-so-field="title"]').value.trim())) return notify('Укажи название квоты или удали её кнопкой ×');
    const quotas = quotaRows.map(row => {
      const old = oldQuotas.get(row.dataset.specialopsQuotaRow);
      const quotaTitle = row.querySelector('[data-so-field="title"]').value.trim();
      if (!quotaTitle) return null;
      const target = Math.max(1, Math.round(Number(row.querySelector('[data-so-field="target"]').value) || 1));
      return normalizeSpecialOperation({ ...existing, quotas: [{
        ...(old || {}), id: old?.id || uid(), title: quotaTitle,
        unit: row.querySelector('[data-so-field="unit"]').value.trim(), target,
        weeklyAnchorDay: old?.weeklyAnchorDay || TODAY(),
        reward: row.querySelector('[data-so-field="reward"]').value.trim(),
        current: old?.current || 0, history: old?.history || []
      }] }).quotas[0];
    }).filter(Boolean);
    const stepRows = [...form.querySelectorAll('[data-specialops-step-row]')];
    if (style === 'ladder' && (!stepRows.length || stepRows.some(row => !row.querySelector('[data-so-step-field="title"]').value.trim()))) return notify('Заполни название каждого шага лестницы или удали пустую строку');
    const oldSteps = new Map((existing?.steps || []).map(step => [step.id, step]));
    const steps = stepRows.map(row => {
      const old = oldSteps.get(row.dataset.specialopsStepRow);
      const stepTitle = row.querySelector('[data-so-step-field="title"]').value.trim();
      if (!stepTitle) return null;
      return { id: old?.id || uid(), title: stepTitle, done: old?.done || false, dependsOnOperationId: row.querySelector('[data-so-step-field="dependency"]').value };
    }).filter(Boolean);
    const result = normalizeSpecialOperation({
      ...(existing || {}), id: existing?.id || uid(), enabled: existing?.enabled ?? true,
      ...(cover?.changed?{wallpaperData:cover.imageValue,wallpaperName:cover.imageValue?'Обложка похода':''}:{}),
      title, reward:form.querySelector('[data-so-reward]').value, description: form.querySelector('[data-so-operation-description]').value.trim(), style,
      startDay, endDay, quotas, steps: style === 'ladder' ? steps : (existing?.steps || []), tasks: existing?.tasks || [], archived: existing?.archived || false,
      manualCompleted: existing?.manualCompleted || false, createdAt: existing?.createdAt || Date.now(), updatedAt: Date.now()
    });
    remember(existing?'Изменение похода':'Новый поход');
    if (existing) list[list.indexOf(existing)] = result;
    else list.push(result);
    state.v54.specialOperations = list;
    if(!list.some(o=>o.id===state.v54.specialOperationId&&status(o)[0]==='active'))state.v54.specialOperationId = result.id;
    specialOperation();
    save();
    closeModal();
    renderAll();
    notify(existing ? 'Поход сохранён' : 'Поход создан');
  }

  function addProgress(opId, quotaId, delta) {
    const op = operations().find(item => item.id === opId);
    const quota = op?.quotas?.find(item => item.id === quotaId);
    if (!op || !quota || op.archived) return;
    const wasComplete = status(op)[0] === 'completed';
    const before = Math.max(0, Number(quota.current) || 0);
    const after = Math.min(1e9, Math.max(0, before + Number(delta)));
    if (after === before) return;
    remember('Изменение квоты');
    adjustQuota(op,quota,delta,'manual');
    save();
    renderAll();
    if (delta > 0) {
      if (after >= Number(quota.target) && before < Number(quota.target)) notify(`Квота выполнена: ${quota.title} · ${after}/${quota.target}`);
      else if (after > before) notify(`Этап ${after}/${quota.target} · ${quota.title}`);
    } else notify(`Прогресс изменён: ${after}/${quota.target} · ${quota.title}`);
    if (!wasComplete && status(op)[0] === 'completed') celebrate(op);
  }

  function changeLadderStep(opId, stepId) {
    const op = operations().find(item => item.id === opId);
    if (!op || op.archived || op.style !== 'ladder') return;
    const index = (op.steps || []).findIndex(step => step.id === stepId);
    const step = op.steps[index];
    if (!step) return;
    const statuses = ladderStepStates(op);
    if (step.dependsOnOperationId || !statuses[index]?.unlocked) return;
    if (step.done) {
      const downstream = (op.steps || []).slice(index + 1);
      if (statuses.slice(index + 1).some(item => item.done) && !confirm('Снять этот шаг и сбросить выполненные следующие шаги?')) return;
      remember('Отмена шага похода');
      downstream.forEach(next => { if (!next.dependsOnOperationId) next.done = false; });
    }
    if(!step.done) remember('Шаг похода');
    step.done = !step.done;
    op.updatedAt = Date.now();
    save();
    renderAll();
    if(step.done&&status(op)[0]==='completed')celebrate(op);
    notify(step.done ? 'Шаг лестницы завершён' : 'Шаг снят, следующий этап снова закрыт');
  }

  function changeLegacyTask(opId, taskId) {
    const op = operations().find(item => item.id === opId);
    const task = op?.tasks?.find(item => item.id === taskId);
    if (!task || op.archived) return;
    remember('Дело похода');
    task.done = !task.done;
    op.updatedAt = Date.now();
    save();
    renderAll();
    notify(task.done ? 'Условие операции выполнено' : 'Отметка снята');
  }

  function archiveOperation(id, archived) {
    const op = operations().find(item => item.id === id);
    if (!op) return;
    remember(archived?'Перенос в архив':'Возврат из архива');
    op.archived = archived;
    op.updatedAt = Date.now();
    save();
    renderAll();
    notify(archived ? 'Операция помещена в архив' : 'Операция возвращена из архива');
  }

  function completeOperation(id, complete) {
    const op = operations().find(item => item.id === id);
    if (!op) return;
    if (op.style === 'ladder' && complete) return notify('Закрой все шаги лестницы по порядку');
    remember('Статус похода');
    op.manualCompleted = complete;
    op.completedAt = complete ? Date.now() : null;
    op.updatedAt = Date.now();
    save();
    renderAll();
    if(complete)celebrate(op);
    notify(complete ? `Операция «${op.title}» завершена вручную` : 'Ручное завершение снято');
  }

  function deleteOperation(id) {
    const op = operations().find(item => item.id === id);
    if (!op || !confirm(`Удалить «${op.title}» вместе с историей прогресса?`)) return;
    remember('Удаление похода');
    const list = operations().filter(item => item.id !== id);
    state.v54.specialOperations = list;
    if (state.v54.specialOperationId === id) state.v54.specialOperationId = list[0]?.id || '';
    if (!list.length) state.v54.specialOperation = normalizeSpecialOperation({ title: 'СПЕЦОПЕРАЦИЯ', startDay: TODAY(), endDay: shiftDay(TODAY(), 30), tasks: [] });
    specialOperation();
    save();
    renderAll();
    notify('Операция удалена');
  }

  function handleClick(event) {
    const button = event.target.closest('button');
    if (!button) return;
    const card=button.closest('[data-quest]');
    if(card&&button.matches('[data-quest-more],[data-quest-pin],[data-quest-day],[data-quest-advance],[data-quest-minus]'))return questClick(button,card);
    if (button.dataset.specialopsCreate !== undefined) openEditor();
    if (button.dataset.specialopsEdit) openEditor(button.dataset.specialopsEdit);
    if (button.dataset.specialopsFilter) { filter = button.dataset.specialopsFilter === 'archived' ? 'archived' : 'current'; renderPage(); }
    if (button.dataset.specialopsProgress) addProgress(button.dataset.opId, button.dataset.quotaId, Number(button.dataset.specialopsProgress));
    if (button.dataset.specialopsTask) changeLegacyTask(button.dataset.opId, button.dataset.specialopsTask);
    if (button.dataset.specialopsStep) changeLadderStep(button.dataset.opId, button.dataset.specialopsStep);
    if (button.dataset.specialopsArchive) archiveOperation(button.dataset.specialopsArchive, true);
    if (button.dataset.specialopsRestore) archiveOperation(button.dataset.specialopsRestore, false);
    if (button.dataset.specialopsComplete) completeOperation(button.dataset.specialopsComplete, true);
    if (button.dataset.specialopsReopen) completeOperation(button.dataset.specialopsReopen, false);
    if (button.dataset.specialopsDelete) deleteOperation(button.dataset.specialopsDelete);
    if (button.hasAttribute('data-specialops-quota-add')) {
      const list = document.querySelector('[data-specialops-quota-list]');
      list?.insertAdjacentHTML('beforeend', quotaRow());
      list?.lastElementChild?.querySelector('[data-so-field="title"]')?.focus();
    }
    if (button.hasAttribute('data-specialops-step-add')) {
      const form = button.closest('[data-specialops-form]');
      const list = form?.querySelector('[data-specialops-step-list]');
      list?.insertAdjacentHTML('beforeend', ladderStepRow({}, form.dataset.specialopsForm || ''));
      list?.lastElementChild?.querySelector('[data-so-step-field="title"]')?.focus();
    }
    if (button.hasAttribute('data-specialops-step-remove')) {
      const row = button.closest('[data-specialops-step-row]');
      if (row && (!row.dataset.specialopsStepRow || confirm('Удалить шаг лестницы и его отметку?'))) row.remove();
    }
    if (button.hasAttribute('data-specialops-quota-remove')) {
      const row = button.closest('[data-specialops-quota-row]');
      if (row && (!row.dataset.specialopsQuotaRow || confirm('Удалить эту квоту? Её история тоже будет удалена.'))) row.remove();
    }
    if (button.hasAttribute('data-specialops-editor-cancel')) closeModal();
  }

  window.arimaSpecialOperationsRender = renderPage;

  // Capture before the app-wide click delegate. The shared delegate handles
  // many controls and may stop propagation while switching views or closing panels.
  document.addEventListener('click', handleClick, true);

  document.addEventListener('change', event => {
    const select = event.target.closest('[data-so-operation-style]');
    if (!select) return;
    const form = select.closest('[data-specialops-form]');
    if (!form) return;
    form.querySelectorAll('[data-so-style-section]').forEach(section => { section.hidden = section.dataset.soStyleSection !== select.value; });
  });

  document.addEventListener('submit', event => {
    const form = event.target.closest('[data-specialops-form]');
    if (!form) return;
    event.preventDefault();
    saveEditor(form);
  });

  if (state?.v54) {
    state.v54.specialOperations = (state.v54.specialOperations || []).map(normalizeSpecialOperation);
    if (!state.v54.specialOperations.length) state.v54.specialOperations = [normalizeSpecialOperation(state.v54.specialOperation)];
    const selected = state.v54.specialOperations.find(op => op.id === state.v54.specialOperationId) || state.v54.specialOperations[0];
    state.v54.specialOperationId = selected.id;
    state.v54.specialOperation = selected;
  }
})();
