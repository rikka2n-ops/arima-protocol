(() => {
  'use strict';

  const VERSION = 2;
  const DEFAULTS = {
    habits: { easy: 30, normal: 60, hard: 90, extreme: 120 },
    tasks: { small: 30, normal: 60, hard: 90, major: 120 },
  };
  const $ = (id) => document.getElementById(id);
  const bridge = () => window.arimaCloudBridge?.product;
  let lastOwner = '';
  let modalObserver = null;
  let reconcilingUndo = false;

  const clampXp = (value) => Math.max(-1000000000000, Math.min(1000000000000, Math.floor(Number(value) || 0)));
  const today = () => bridge()?.invoke?.('TODAY') || new Date().toISOString().slice(0, 10);
  const read = () => bridge()?.read?.() || null;
  const mutate = (fn, render = true) => {
    const api = bridge();
    if (!api?.update) return null;
    const next = api.update((state) => {
      state.v54 = state.v54 || {};
      state.v54.motivation = normalize(state.v54.motivation);
      fn(state.v54.motivation, state);
      return state;
    }, false);
    if (render) api.invoke?.('renderAll')?.();
    return next;
  };
  const normalize = (raw) => {
    const value = raw && typeof raw === 'object' ? raw : {};
    const xp = value.xp && typeof value.xp === 'object' ? value.xp : {};
    const defaults = xp.defaults && typeof xp.defaults === 'object' ? xp.defaults : {};
    const legacyDefaults = { habits: { easy: 2, normal: 4, hard: 6, extreme: 8 }, tasks: { small: 2, normal: 5, hard: 10, major: 20 } };
    const rateDefaults = Object.fromEntries(Object.keys(DEFAULTS).map((kind) => [kind, Object.fromEntries(Object.keys(DEFAULTS[kind]).map((key) => {
      const saved = defaults[kind]?.[key], migrated = Number(xp.version || 0) < VERSION && Number(saved) === legacyDefaults[kind][key] ? DEFAULTS[kind][key] : saved;
      return [key, Math.max(0, Math.min(100000, Math.floor(Number(migrated ?? DEFAULTS[kind][key]) || 0)))];
    }))]));
    const actions = xp.actions && typeof xp.actions === 'object' ? xp.actions : {};
    const history = Array.isArray(xp.history) ? xp.history.filter((item) => item && typeof item === 'object') : [];
    const rawSessions = xp.sessions && typeof xp.sessions === 'object' && !Array.isArray(xp.sessions) ? xp.sessions : {};
    const sessions = Object.fromEntries(Object.entries(rawSessions).map(([key, session]) => [String(key), {
      kind: session?.kind === 'habit' ? 'habit' : 'task', day: dateOnly(session?.day), refId: String(session?.refId || ''), title: String(session?.title || ''),
      elapsedSec: Math.max(0, Number(session?.elapsedSec) || 0), earnedRaw: Math.max(0, Number(session?.earnedRaw) || 0),
      ratePerHour: safeRate(session?.ratePerHour), plannedMin: safeMinutes(session?.plannedMin), running: !!session?.running,
      startedAt: Math.max(0, Number(session?.startedAt) || 0), status: session?.status === 'done' ? 'done' : 'pending', completedAt: Math.max(0, Number(session?.completedAt) || 0),
      segments: Array.isArray(session?.segments) ? session.segments.filter((segment) => segment && Number(segment.to) >= Number(segment.from)).map((segment) => ({ from: Math.max(0, Number(segment.from) || 0), to: Math.max(0, Number(segment.to) || 0), ratePerHour: safeRate(segment.ratePerHour) })) : [],
    }]));
    const activeTimerKey = String(xp.activeTimerKey || '');
    return {
      mode: value.mode === 'xp' ? 'xp' : value.mode === 'clean' ? 'clean' : '',
      choiceConfirmed: value.choiceConfirmed === true,
      timeline: (Array.isArray(value.timeline) ? value.timeline : []).filter((entry) => entry && ['clean', 'xp'].includes(entry.mode) && /^\d{4}-\d{2}-\d{2}$/.test(String(entry.fromDay || ''))).map((entry) => ({ mode: entry.mode, fromDay: String(entry.fromDay) })).sort((a, b) => a.fromDay.localeCompare(b.fromDay)),
      xp: {
        version: VERSION,
        total: Math.max(0, clampXp(xp.total)),
        history,
        actions,
        sessions,
        activeTimerKey: sessions[activeTimerKey]?.running ? activeTimerKey : '',
        defaults: {
          habits: rateDefaults.habits,
          tasks: rateDefaults.tasks,
        },
      },
    };
  };
  const model = () => {
    const state = read();
    if (!state) return null;
    state.v54 = state.v54 || {};
    const value = normalize(state.v54.motivation);
    state.v54.motivation = value;
    return { state, value, xp: value.xp };
  };
  const listRanks = (state) => (Array.isArray(state?.ranks) ? state.ranks : []).slice().sort((a, b) => Number(a.xpThreshold || 0) - Number(b.xpThreshold || 0));
  const rankAt = (state, total) => {
    const ranks = listRanks(state);
    let index = 0;
    for (let i = 0; i < ranks.length; i += 1) if (Number(ranks[i].xpThreshold || 0) <= total) index = i;
    return { ranks, index, current: ranks[index] || null, next: ranks[index + 1] || null };
  };
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Math.max(0, Math.round(Number(n) || 0)).toLocaleString('ru-RU');
  const fmtSigned = (n) => `${Number(n) > 0 ? '+' : Number(n) < 0 ? '−' : ''}${fmt(Math.abs(Number(n) || 0))}`;
  const pct = (value, limit) => limit > 0 ? Math.max(0, Math.min(100, value / limit * 100)) : 100;
  const dateOnly = (value) => String(value || '').slice(0, 10);
  const sumHistory = (history, predicate) => history.reduce((sum, row) => sum + (predicate(row) ? clampXp(row.delta) : 0), 0);
  const timerKey = (kind, day, id) => `${kind}:${dateOnly(day)}:${String(id)}`;
  const localDay = (timestamp) => { const date = new Date(timestamp); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };
  const safeRate = (value) => Math.max(0, Math.min(100000, Math.floor(Number(value) || 0)));
  const safeMinutes = (value) => Math.max(0, Math.min(1000000, Math.floor(Number(value) || 0)));
  const modeForDay = (motivation, day) => {
    let mode = 'clean';
    (motivation.timeline || []).forEach((entry) => { if (entry.fromDay <= day) mode = entry.mode; });
    return mode;
  };

  function pushLedger(motivation, key, kind, day, refId, amount, title, action) {
    const xp = motivation.xp;
    const previous = xp.actions[key] || { state: 'none', delta: 0, cycle: 0 };
    const currentTotal = Math.max(0, clampXp(xp.total));
    if (action === 'complete' && ['none', 'reversed'].includes(previous.state)) {
      const delta = Math.max(0, clampXp(amount));
      if (!delta) {
        xp.actions[key] = { state: 'active', delta: 0, cycle: Number(previous.cycle || 0) + 1 };
        return null;
      }
      const row = { id: `${key}:${Number(previous.cycle || 0) + 1}:credit`, key, kind, day, refId: String(refId), title: String(title || ''), delta, at: Date.now() };
      xp.history.push(row);
      xp.actions[key] = { state: 'active', delta, cycle: Number(previous.cycle || 0) + 1 };
      xp.total = Math.max(0, currentTotal + delta);
      return row;
    }
    if (action === 'undo' && previous.state === 'active') {
      if (!Number(previous.delta)) {
        xp.actions[key] = { state: 'reversed', delta: 0, cycle: Number(previous.cycle || 0) };
        return null;
      }
      const delta = -Math.max(0, clampXp(previous.delta));
      const row = { id: `${key}:${Number(previous.cycle || 0)}:reversal`, key, kind, day, refId: String(refId), title: String(title || ''), delta, at: Date.now(), correction: true };
      xp.history.push(row);
      xp.actions[key] = { state: 'reversed', delta: previous.delta, cycle: Number(previous.cycle || 0) };
      xp.total = Math.max(0, currentTotal + delta);
      return row;
    }
    return null;
  }

  function sessionFor(xp, kind, day, id) {
    return xp.sessions?.[timerKey(kind, day, id)] || null;
  }

  function sessionTotals(session, now = Date.now()) {
    if (!session) return { seconds: 0, rawXp: 0 };
    const runningSeconds = session.running ? Math.max(0, now - Number(session.startedAt || now)) / 1000 : 0;
    return {
      seconds: Math.max(0, Number(session.elapsedSec) || 0) + runningSeconds,
      rawXp: Math.max(0, Number(session.earnedRaw) || 0) + runningSeconds * safeRate(session.ratePerHour) / 3600,
    };
  }

  function addSessionSegment(session, now = Date.now()) {
    if (!session?.running) return;
    const from = Math.max(0, Number(session.startedAt) || now), to = Math.max(from, now);
    const seconds = (to - from) / 1000;
    if (seconds > 0) {
      session.elapsedSec = Math.max(0, Number(session.elapsedSec) || 0) + seconds;
      session.earnedRaw = Math.max(0, Number(session.earnedRaw) || 0) + seconds * safeRate(session.ratePerHour) / 3600;
      session.segments = Array.isArray(session.segments) ? session.segments : [];
      session.segments.push({ from, to, ratePerHour: safeRate(session.ratePerHour) });
    }
    session.running = false;
    session.startedAt = 0;
  }

  function secondsByDayForSession(session, now = Date.now()) {
    const segments = Array.isArray(session?.segments) ? session.segments.slice() : [];
    if (session?.running && Number(session.startedAt) > 0) segments.push({ from: Number(session.startedAt), to: now });
    const totals = {};
    segments.forEach((segment) => {
      let cursor = Math.max(0, Number(segment.from) || 0), end = Math.max(cursor, Number(segment.to) || cursor);
      while (cursor < end) {
        const day = localDay(cursor), date = new Date(cursor);
        const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
        const boundary = Math.min(end, midnight > cursor ? midnight : end);
        totals[day] = (totals[day] || 0) + (boundary - cursor) / 1000;
        cursor = boundary;
      }
    });
    return totals;
  }

  function pauseActiveTimer(xp, now = Date.now()) {
    const key = String(xp.activeTimerKey || ''), session = xp.sessions?.[key];
    if (session?.running) addSessionSegment(session, now);
    xp.activeTimerKey = '';
    return session || null;
  }

  function finishSessionDraft(xp, kind, day, id) {
    const key = timerKey(kind, day, id), session = xp.sessions?.[key];
    if (!session) return null;
    if (session.running) {
      addSessionSegment(session, Date.now());
      if (xp.activeTimerKey === key) xp.activeTimerKey = '';
    }
    const totals = sessionTotals(session), result = {
      seconds: totals.seconds,
      xp: clampXp(Math.round(totals.rawXp)),
      xpPerHour: totals.seconds > 0 ? totals.rawXp * 3600 / totals.seconds : safeRate(session.ratePerHour),
      plannedMin: safeMinutes(session.plannedMin),
      timeByDay: secondsByDayForSession(session),
    };
    session.status = 'done';
    session.completedAt = Date.now();
    return result;
  }

  function attachTimeDetails(row, details) {
    if (!row || !details) return;
    row.activeSec = Math.max(0, Number(details.seconds) || 0);
    row.timeByDay = details.timeByDay || {};
    row.xpPerHour = safeRate(details.xpPerHour);
    row.plannedMin = safeMinutes(details.plannedMin);
  }

  function formatElapsed(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0)), hours = Math.floor(total / 3600), minutes = Math.floor((total % 3600) / 60), secs = total % 60;
    return hours ? `${hours}:${String(minutes).padStart(2, '0')}` : `${minutes}:${String(secs).padStart(2, '0')}`;
  }

  function timerNotice(message) {
    const notify = bridge()?.invoke?.('notify');
    if (typeof notify === 'function') notify(message);
    else bridge()?.purposePanelNotify?.(message);
  }

  function toggleTimer(button) {
    const kind = button.dataset.timeKind === 'habit' ? 'habit' : 'task';
    const day = dateOnly(button.dataset.timeDay || today()), id = String(button.dataset.timeId || ''), state = read();
    if (!id || !state) return;
    const motivation = normalize(state.v54?.motivation);
    if (motivation.mode !== 'xp' || modeForDay(motivation, day) !== 'xp' || day > today()) {
      timerNotice('Таймер XP доступен только для текущих и прошедших дней режима XP');
      return;
    }
    let item = null;
    if (kind === 'habit') {
      item = state.habits?.find((habit) => String(habit.id) === id);
      if (!item) return;
      if (item.slipDays?.includes(day)) { timerNotice('За день со срывом XP за привычку не начисляется'); return; }
      if (motivation.xp.actions[`habit:${day}:${id}`]?.state === 'active') { timerNotice('Сначала отмени выполнение привычки, затем запусти таймер'); return; }
      if (Number(item.activationAt || 0) > new Date(`${day}T23:59:59.999`).getTime()) { timerNotice('Эта привычка ещё не активна'); return; }
    } else {
      item = locateTask(state, day, id)?.node;
      if (!item) return;
      if (item.done) { timerNotice('Сначала верни дело в активный список, затем запусти таймер'); return; }
    }
    const key = timerKey(kind, day, id), now = Date.now();
    let pausedTitle = '', action = 'started';
    mutate((next) => {
      const xp = next.xp; xp.sessions = xp.sessions && typeof xp.sessions === 'object' ? xp.sessions : {};
      if (xp.activeTimerKey && xp.activeTimerKey !== key) {
        const old = pauseActiveTimer(xp, now);
        if (old) pausedTitle = old.title || 'другое дело';
      }
      let session = xp.sessions[key];
      if (session?.running) {
        addSessionSegment(session, now); xp.activeTimerKey = ''; action = 'paused';
      } else {
        if (!session || session.status === 'done') {
          session = xp.sessions[key] = { kind, day, refId: id, title: item.title || (kind === 'habit' ? 'Привычка' : 'Дело'), elapsedSec: 0, earnedRaw: 0, ratePerHour: 0, plannedMin: 0, segments: [], running: false, startedAt: 0, status: 'pending', completedAt: 0 };
        }
        session.kind = kind; session.day = day; session.refId = id; session.title = item.title || session.title;
        session.ratePerHour = safeRate(item.xpPerHour ?? 60); session.plannedMin = safeMinutes(item.plannedMin);
        session.startedAt = now; session.running = true; session.status = 'pending'; xp.activeTimerKey = key;
      }
    }, false);
    repaint();
    if (pausedTitle) timerNotice(`Предыдущий таймер поставлен на паузу · ${pausedTitle}`);
    else if (action === 'paused') timerNotice('Таймер на паузе · время сохранено');
    else timerNotice(`Таймер запущен · ${safeRate(item.xpPerHour ?? 60)} XP/ч`);
  }

  function pauseCurrentTimer() {
    let title = '';
    mutate((motivation) => { const session = pauseActiveTimer(motivation.xp, Date.now()); title = session?.title || ''; }, false);
    repaint();
    timerNotice(title ? `Таймер на паузе · ${title}` : 'Активного таймера нет');
  }

  function taskIndexForDay(state, day) {
    const index = new Map(), store = state?.tasksByDay?.[dateOnly(day)] || {};
    const visit = (task) => {
      if (!task || typeof task !== 'object') return;
      index.set(String(task.id), task);
      (Array.isArray(task.children) ? task.children : []).forEach(visit);
    };
    Object.values(store).filter(Array.isArray).forEach((tasks) => tasks.forEach(visit));
    return index;
  }

  function locateTask(state, day, id) {
    const store = state?.tasksByDay?.[day];
    if (!store || typeof store !== 'object') return null;
    let found = null;
    const walk = (node, path) => {
      const next = [...path, node];
      if (String(node.id) === String(id)) { found = { node, path: next }; return; }
      (Array.isArray(node.children) ? node.children : []).some((child) => { walk(child, next); return !!found; });
    };
    Object.values(store).filter(Array.isArray).some((roots) => roots.some((root) => { walk(root, []); return !!found; }));
    return found;
  }

  function taskTransition(day, rootId, rootWasDone, rootIsDone, rootAmount, nodeId, nodeWasDone, nodeIsDone, nodeAmount) {
    const cleanDay = dateOnly(day), before = model();
    if (!before) return;
    const allowCredit = before.value.mode === 'xp' && cleanDay <= today() && modeForDay(before.value, cleanDay) === 'xp';
    const rootChanged = rootWasDone !== rootIsDone, nodeChanged = nodeWasDone !== nodeIsDone;
    if (!rootChanged && !nodeChanged) return;
    const root = locateTask(before.state, cleanDay, rootId)?.node;
    const clickedInfo = locateTask(before.state, cleanDay, nodeId);
    const clicked = clickedInfo?.node;
    if (!root || !clicked) return;
    if (!allowCredit) {
      const candidates = [String(rootId)];
      const addIds = (item) => { candidates.push(String(item.id)); (Array.isArray(item.children) ? item.children : []).forEach(addIds); };
      clickedInfo.path.slice(1, -1).forEach((item) => candidates.push(String(item.id)));
      if (nodeChanged && !nodeIsDone) addIds(clicked);
      if (!candidates.some((id) => before.value.xp.actions[`task:${id}`]?.state === 'active')) return;
    }
    let rankNotice = null, earned = 0, completedSeconds = 0, timedActions = 0;
    const oldRank = rankAt(before.state, before.xp.total).current;
    let projectedTotal = before.xp.total;
    mutate((motivation) => {
      if (rootChanged && (allowCredit || !rootIsDone)) {
        const key = `task:${String(rootId)}`;
        const time = rootIsDone ? finishSessionDraft(motivation.xp, 'task', cleanDay, rootId) : null;
        const row = rootIsDone ? (time ? pushLedger(motivation, key, 'task', cleanDay, rootId, time.xp, root.title || 'Дело', 'complete') : null) : pushLedger(motivation, key, 'task', cleanDay, rootId, rootAmount, root.title || 'Дело', 'undo');
        if (time) { completedSeconds += time.seconds; timedActions += 1; }
        if (row && time) { attachTimeDetails(row, time); earned += row.delta; }
        if (row && row.delta > 0) {
          projectedTotal += row.delta;
          const nextRank = rankAt(before.state, projectedTotal).current;
          if (nextRank && nextRank.id !== oldRank?.id) rankNotice = nextRank;
        }
      }
      if (nodeChanged && (allowCredit || !nodeIsDone)) {
        const candidates = [];
        const byId = new Map();
        const addCandidate = (item) => byId.set(String(item.id), item);
        const walk = (item) => { candidates.push(item); (Array.isArray(item.children) ? item.children : []).forEach(walk); };
        if (nodeIsDone) clickedInfo.path.slice(1, -1).filter((item) => item.done).forEach(addCandidate);
        else clickedInfo.path.slice(1, -1).forEach(addCandidate);
        walk(clicked);
        candidates.forEach(addCandidate);
        candidates.splice(0, candidates.length, ...byId.values());
        if (nodeIsDone) {
          candidates.forEach((item) => {
            if (String(item.id) === String(rootId)) return;
            const info = locateTask(before.state, cleanDay, item.id);
            if (!info || info.path.slice(0, -1).some((ancestor) => {
              if (safeRate(ancestor.xpPerHour ?? 0) <= 0) return false;
              return sessionTotals(sessionFor(motivation.xp, 'task', cleanDay, ancestor.id)).seconds > 0;
            })) return;
            const key = `task:${String(item.id)}`;
            const time = finishSessionDraft(motivation.xp, 'task', cleanDay, item.id);
            if (!time) return;
            const row = pushLedger(motivation, key, 'task', cleanDay, item.id, time.xp, item.title || 'Дело', 'complete');
            if (time) { completedSeconds += time.seconds; timedActions += 1; }
            if (row) { attachTimeDetails(row, time); earned += row.delta; }
            if (row && row.delta > 0) {
              projectedTotal += row.delta;
              const nextRank = rankAt(before.state, projectedTotal).current;
              if (nextRank && nextRank.id !== oldRank?.id) rankNotice = nextRank;
            }
          });
        } else {
          candidates.forEach((item) => {
            const key = `task:${String(item.id)}`;
            pushLedger(motivation, key, 'task', cleanDay, item.id, 0, item.title || 'Дело', 'undo');
          });
        }
      }
    }, false);
    if (!reconcilingUndo) repaint();
    if (earned > 0) setTimeout(() => timerNotice(`Дело выполнено · ${Math.max(1, Math.round(completedSeconds / 60))} мин · +${fmt(earned)} XP`), 0);
    else if (nodeIsDone && allowCredit && timedActions === 0) setTimeout(() => timerNotice('XP не начислен · сначала запусти таймер и затем заверши дело'), 0);
    if (rankNotice) bridge()?.purposePanelNotify?.(`Новое звание · ${rankNotice.fullName || rankNotice.name} · XP ${fmt(rankNotice.xpThreshold)}`);
  }

  function habitAction(button) {
    const state = read();
    const day = dateOnly(button.closest('[data-tracker-day]')?.dataset.trackerDay || today());
    const habit = state?.habits?.find((item) => String(item.id) === String(button.dataset.xpHabit));
    if (!habit) return;
    const currentMode = normalize(state.v54?.motivation);
    if (currentMode.mode !== 'xp' || modeForDay(currentMode, day) !== 'xp' || day > today()) {
      bridge()?.purposePanelNotify?.('XP начисляется за выполнение в дни режима XP');
      return;
    }
    if (Number(habit.activationAt || 0) && Number(habit.activationAt) > new Date(`${day}T23:59:59`).getTime()) {
      bridge()?.purposePanelNotify?.('Эта привычка ещё не активна');
      return;
    }
    const key = `habit:${day}:${habit.id}`;
    const entry = normalize(state.v54?.motivation).xp.actions[key];
    const complete = entry?.state !== 'active';
    if (complete && Array.isArray(habit.slipDays) && habit.slipDays.includes(day)) {
      bridge()?.purposePanelNotify?.('В этот день уже отмечено нарушение · XP не начисляется');
      return;
    }
    let rankNotice = null, timeAward = null;
    const oldRank = rankAt(state, normalize(state.v54?.motivation).xp.total).current;
    mutate((motivation) => {
      const time = complete ? finishSessionDraft(motivation.xp, 'habit', day, habit.id) : null;
      if (complete && !time) { timeAward = { missing: true }; return; }
      const row = complete ? pushLedger(motivation, key, 'habit', day, habit.id, time.xp, habit.title || 'Привычка', 'complete') : pushLedger(motivation, key, 'habit', day, habit.id, 0, habit.title || 'Привычка', 'undo');
      if (time) timeAward = { xp: row?.delta || 0, seconds: time.seconds };
      if (row && time) attachTimeDetails(row, time);
      if (row && row.delta > 0) {
        const after = normalize(motivation).xp.total;
        const nextRank = rankAt(state, after).current;
        if (nextRank && nextRank.id !== oldRank?.id) rankNotice = nextRank;
      }
    }, false);
    repaint();
    if (timeAward?.missing) timerNotice('XP не начислен · сначала запусти таймер и затем отметь привычку');
    else if (timeAward) timerNotice(`Привычка выполнена · ${Math.max(1, Math.round(timeAward.seconds / 60))} мин · +${fmt(timeAward.xp)} XP`);
    if (rankNotice) bridge()?.purposePanelNotify?.(`Новое звание · ${rankNotice.fullName || rankNotice.name} · XP ${fmt(rankNotice.xpThreshold)}`);
  }

  function reconcileTaskUndo(day, beforeStore, afterStore) {
    const snapshot = (store) => {
      const nodes = new Map(), roots = new Map();
      const walk = (item, rootId) => {
        const id = String(item.id), children = Array.isArray(item.children) ? item.children : [];
        const done = children.length ? children.every((child) => treeDone(child)) : !!item.done;
        nodes.set(id, { id, rootId, done, item });
        children.forEach((child) => walk(child, rootId));
      };
      const treeDone = (item) => { const children = Array.isArray(item.children) ? item.children : []; return children.length ? children.every(treeDone) : !!item.done; };
      Object.values(store || {}).filter(Array.isArray).forEach((list) => list.forEach((root) => { roots.set(String(root.id), root); walk(root, String(root.id)); }));
      return { nodes, roots };
    };
    const before = snapshot(beforeStore), after = snapshot(afterStore);
    const ids = new Set([...before.nodes.keys(), ...after.nodes.keys()]);
    reconcilingUndo = true;
    try {
      ids.forEach((id) => {
        const oldNode = before.nodes.get(id), newNode = after.nodes.get(id);
        if (!oldNode || !newNode || oldNode.done === newNode.done) return;
        const rootId = newNode.rootId, oldRoot = before.nodes.get(rootId), newRoot = after.nodes.get(rootId);
        taskTransition(day, rootId, !!oldRoot?.done, !!newRoot?.done, Number(newRoot?.item?.xpValue ?? oldRoot?.item?.xpValue) || 0, id, oldNode.done, newNode.done, Number(newNode.item?.xpValue ?? oldNode.item?.xpValue) || 0);
      });
    } finally { reconcilingUndo = false; }
    repaint();
  }

  function paintHabitChecks() {
    const state = read();
    const motivation = normalize(state?.v54?.motivation);
    document.querySelectorAll('#dayModeHabits [data-habit-toggle]').forEach((legacy) => {
      const row = legacy.closest('.battleRow');
      if (!row || row.querySelector('[data-xp-habit]')) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `${legacy.className} xpHabitCheck`;
      button.removeAttribute('data-habit-toggle');
      button.dataset.xpHabit = legacy.dataset.habitToggle;
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-label', 'Отметить выполнение');
      legacy.insertAdjacentElement('afterend', button);
    });
    document.querySelectorAll('[data-xp-habit]').forEach((button) => {
      const day = dateOnly(button.closest('[data-tracker-day]')?.dataset.trackerDay || today());
      const key = `habit:${day}:${button.dataset.xpHabit}`;
      const active = motivation.xp.actions[key]?.state === 'active';
      const habit = state?.habits?.find((item) => String(item.id) === String(button.dataset.xpHabit));
      button.textContent = active ? '✓' : '';
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
      button.setAttribute('aria-label', active ? 'Отменить выполнение · скорректировать XP' : `Отметить после таймера · ${safeRate(habit?.xpPerHour ?? 60)} XP/ч`);
      button.title = active ? 'Отменить выполнение' : `Отметить выполнение · ${safeRate(habit?.xpPerHour ?? 60)} XP за час активной работы`;
      button.classList.toggle('xpDone', active);
      button.closest('.battleRow')?.classList.toggle('xpDoneRow', active);
    });
  }

  function makeTimeWidget(kind, id, day) {
    const widget = document.createElement('div');
    widget.className = `arimaTimeWidget ${kind === 'task' ? 'taskTimeWidget' : 'habitTimeWidget'}`;
    widget.dataset.timeWidget = kind;
    const button = document.createElement('button');
    button.type = 'button'; button.dataset.timeToggle = '1'; button.dataset.timeKind = kind; button.dataset.timeId = String(id); button.dataset.timeDay = dateOnly(day);
    const label = document.createElement('span'); label.className = 'arimaTimeLabel';
    widget.append(button, label);
    return widget;
  }

  function updateTimeWidget(widget, motivation, item) {
    const kind = widget.dataset.timeWidget, button = widget.querySelector('[data-time-toggle]');
    const day = dateOnly(button?.dataset.timeDay), id = String(button?.dataset.timeId || ''), session = sessionFor(motivation.xp, kind, day, id);
    const totals = sessionTotals(session), running = !!session?.running;
    const actionKey = kind === 'habit' ? `habit:${day}:${id}` : `task:${id}`;
    const actionActive = motivation.xp.actions[actionKey]?.state === 'active';
    const alreadyDone = kind === 'task' ? !!item?.done || actionActive : actionActive;
    const rate = safeRate(item?.xpPerHour ?? 60), planned = safeMinutes(item?.plannedMin), elapsedMinutes = totals.seconds / 60;
    const label = widget.querySelector('.arimaTimeLabel');
    if (button) {
      button.textContent = running ? 'Ⅱ' : alreadyDone ? '✓' : '▶';
      button.disabled = alreadyDone;
      button.title = running ? 'Поставить таймер на паузу' : alreadyDone ? 'Сначала отмени выполнение' : totals.seconds > 0 ? 'Продолжить таймер' : 'Запустить таймер';
      button.setAttribute('aria-label', button.title);
    }
    if (label) {
      const stateLabel = alreadyDone ? ' · ГОТОВО' : session?.status === 'done' ? ' · ПОВТОР' : '';
      const planLabel = planned > 0 && elapsedMinutes >= planned * 2 ? ' · ПРОВЕРЬ ПЛАН' : '';
      label.textContent = `${formatElapsed(totals.seconds)} · ${fmt(rate)} XP/ч${stateLabel}${planLabel}`;
      label.title = `${Math.floor(totals.seconds)} секунд активной работы${planned ? ` · план ${planned} мин` : ''}`;
      label.classList.toggle('overPlan', !!planLabel);
    }
    if (kind === 'habit') {
      const row = widget.closest('.battleRow'), count = row?.querySelector('.battleCount'), progress = row?.querySelector('.battleProgress i');
      if (count) count.textContent = alreadyDone ? '1/1' : '0/1';
      if (progress) {
        const target = planned || 60, fill = alreadyDone ? 100 : Math.min(100, elapsedMinutes / target * 100);
        progress.style.width = `${fill}%`; row?.style.setProperty('--elapsed', `${fill}%`);
      }
    }
  }

  function paintTimeControls() {
    const state = read();
    if (!state) return;
    const motivation = normalize(state.v54?.motivation), enabled = motivation.mode === 'xp';
    document.querySelectorAll('.arimaTimeWidget').forEach((widget) => { if (!enabled) widget.remove(); });
    if (!enabled) return;
    const taskDay = dateOnly($('taskContent')?.dataset.taskDay || today()), taskIndex = taskIndexForDay(state, taskDay);
    document.querySelectorAll('#taskContent [data-task-row]').forEach((row) => {
      const id = String(row.dataset.taskRow || ''), task = taskIndex.get(id);
      if (!task) return;
      let widget = row.querySelector('.taskTimeWidget');
      if (!widget) {
        widget = makeTimeWidget('task', id, taskDay);
        row.querySelector('.taskMain')?.insertAdjacentElement('afterend', widget) || row.append(widget);
      }
      const toggle = widget.querySelector('[data-time-toggle]');
      if (toggle) { toggle.dataset.timeId = id; toggle.dataset.timeDay = taskDay; }
      widget.dataset.timeRate = String(safeRate(task.xpPerHour ?? 60)); widget.dataset.timePlanned = String(safeMinutes(task.plannedMin)); widget.dataset.timeDone = task.done ? 'true' : 'false';
      row.classList.toggle('timeTrackable', !task.done);
      updateTimeWidget(widget, motivation, task);
    });
    const habitBox = $('dayModeHabits'), day = dateOnly(habitBox?.dataset.trackerDay || today());
    document.querySelectorAll('#dayModeHabits .battleRow').forEach((row) => {
      const id = String(row.querySelector('[data-xp-habit]')?.dataset.xpHabit || row.querySelector('[data-habit-toggle]')?.dataset.habitToggle || '');
      const habit = state.habits?.find((item) => String(item.id) === id);
      if (!habit) return;
      let widget = row.querySelector('.habitTimeWidget');
      if (!widget) { widget = makeTimeWidget('habit', id, day); row.append(widget); }
      const toggle = widget.querySelector('[data-time-toggle]');
      if (toggle) { toggle.dataset.timeId = id; toggle.dataset.timeDay = day; }
      widget.dataset.timeRate = String(safeRate(habit.xpPerHour ?? 60)); widget.dataset.timePlanned = String(safeMinutes(habit.plannedMin)); widget.dataset.timeDone = 'false';
      updateTimeWidget(widget, motivation, habit);
    });
  }

  function refreshTimeWidgets() {
    const snapshot = bridge()?.readTimerSnapshot?.();
    const motivation = snapshot ? { mode: snapshot.mode, xp: { actions: snapshot.actions || {}, sessions: snapshot.sessions || {}, activeTimerKey: snapshot.activeTimerKey || '' } } : normalize(read()?.v54?.motivation);
    if (motivation.mode !== 'xp') return;
    document.querySelectorAll('.arimaTimeWidget').forEach((widget) => {
      const button = widget.querySelector('[data-time-toggle]');
      if (!button) return;
      updateTimeWidget(widget, motivation, { done: widget.dataset.timeDone === 'true', xpPerHour: Number(widget.dataset.timeRate || 60), plannedMin: Number(widget.dataset.timePlanned || 0) });
    });
    const active = motivation.xp.sessions[motivation.xp.activeTimerKey];
    const status = active ? `${active.title || 'Дело'} · ${formatElapsed(sessionTotals(active).seconds)} · ${fmt(safeRate(active.ratePerHour))} XP/ч` : 'Нет активного таймера';
    document.querySelectorAll('.arimaXpTimerStatus b').forEach((node) => { node.textContent = status; });
    document.querySelectorAll('.arimaXpActiveTimer > span').forEach((node) => { node.textContent = active ? `${active.title || 'Дело'} · ${formatElapsed(sessionTotals(active).seconds)}` : 'Таймер не запущен'; });
  }

  function secondsForDay(xp, day, kind = '') {
    return (xp.history || []).reduce((total, row) => total + (!kind || row.kind === kind ? Math.max(0, Number(row.timeByDay?.[day]) || 0) : 0), 0);
  }

  function activeSecondsForDay(xp, day) {
    const stored = secondsForDay(xp, day);
    const sessions = Object.values(xp.sessions || {}).reduce((sum, session) => sum + (session.status !== 'done' ? Number(secondsByDayForSession(session)[day] || 0) : 0), 0);
    return stored + sessions;
  }

  function mainDashboard(state, motivation) {
    const host = $('arima-motivation-home');
    if (!host) return;
    if (motivation.mode !== 'xp') { host.hidden = true; return; }
    if (!host.closest('.view.active')) return;
    host.hidden = false;
    const statsOpen = host.querySelector('.arimaXpStats')?.open || false;
    const xp = motivation.xp, currentDay = today();
    const todayRows = xp.history.filter((row) => dateOnly(row.day) === currentDay);
    const todayTasks = sumHistory(todayRows, (row) => row.kind === 'task');
    const todayHabits = sumHistory(todayRows, (row) => row.kind === 'habit');
    const current = rankAt(state, xp.total), from = Number(current.current?.xpThreshold || 0), to = Number(current.next?.xpThreshold || 0);
    const progress = current.next ? pct(xp.total - from, to - from) : 100;
    const activeSession = xp.sessions[xp.activeTimerKey], activeTimerText = activeSession ? `${escapeHtml(activeSession.title || 'Дело')} · ${formatElapsed(sessionTotals(activeSession).seconds)}` : 'Таймер не запущен';
    host.innerHTML = `<section class="arimaXpSummary"><div class="arimaXpTitle"><span>СИСТЕМА ПРОГРЕССА</span><b>TIME XP</b></div><div class="arimaXpMain"><div><small>НАКОПЛЕНО</small><strong>${fmt(xp.total)} XP</strong></div><div><small>ТЕКУЩЕЕ ЗВАНИЕ</small><strong>${escapeHtml(current.current?.name || 'Новичок')}</strong></div><div><small>XP СЕГОДНЯ</small><strong>${fmtSigned(todayTasks + todayHabits)} XP</strong></div><div><small>АКТИВНОЕ ВРЕМЯ СЕГОДНЯ</small><strong>${formatElapsed(activeSecondsForDay(xp, currentDay))}</strong></div></div><div class="arimaXpActiveTimer"><span>${activeTimerText}</span>${activeSession ? '<button type="button" data-time-pause-active>ПАУЗА</button>' : ''}</div><div class="arimaXpNext"><div><span>${current.next ? `ДО ЗВАНИЯ · ${escapeHtml(current.next.name)}` : 'ДОСТИГНУТ ВЕРХНИЙ РАНГ'}</span><b>${current.next ? `${fmt(Math.max(0, to - xp.total))} XP` : `${fmt(xp.total)} XP`}</b></div><i><em style="width:${progress}%"></em></i><small>${fmt(xp.total)} / ${current.next ? fmt(to) : fmt(xp.total)} XP</small></div><div class="arimaXpSplit"><span>Привычки <b>${fmtSigned(todayHabits)}</b></span><span>Задачи <b>${fmtSigned(todayTasks)}</b></span><span>Всего <b>${fmtSigned(todayTasks + todayHabits)}</b></span></div></section><details class="arimaXpStats"><summary>СТАТИСТИКА XP И ВРЕМЕНИ</summary><div id="arima-xp-stats"></div></details>`;
    host.querySelector('.arimaXpStats').open = statsOpen;
    renderStats(state, xp);
  }

  function renderStats(state, xp) {
    const host = $('arima-xp-stats');
    if (!host) return;
    const now = new Date(), month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monday = new Date(now); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const weekStart = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`, currentDay = today();
    const week = sumHistory(xp.history, (row) => dateOnly(row.day) >= weekStart && dateOnly(row.day) <= currentDay);
    const monthTotal = sumHistory(xp.history, (row) => dateOnly(row.day).startsWith(month));
    const tasks = sumHistory(xp.history, (row) => row.kind === 'task');
    const habits = sumHistory(xp.history, (row) => row.kind === 'habit');
    const recent = xp.history.slice().reverse().slice(0, 12);
    const allTimeSeconds = xp.history.reduce((total, row) => total + Object.values(row.timeByDay || {}).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0), 0);
    const taskSeconds = xp.history.filter((row) => row.kind === 'task').reduce((total, row) => total + Object.values(row.timeByDay || {}).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0), 0);
    const habitSeconds = xp.history.filter((row) => row.kind === 'habit').reduce((total, row) => total + Object.values(row.timeByDay || {}).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0), 0);
    const completed = xp.history.filter((row) => row.delta > 0);
    const secondsInRange = (start, end) => xp.history.reduce((total, row) => total + Object.entries(row.timeByDay || {}).reduce((sum, [day, value]) => sum + (day >= start && day <= end ? Math.max(0, Number(value) || 0) : 0), 0), 0);
    const weekSeconds = secondsInRange(weekStart, currentDay), monthSeconds = secondsInRange(`${month}-01`, currentDay);
    const plannedSeconds = completed.reduce((total, row) => total + Math.max(0, Number(row.plannedMin) || 0) * 60, 0);
    const averageSeconds = completed.length ? allTimeSeconds / completed.length : 0;
    host.innerHTML = `<div class="arimaXpStatGrid"><span>За неделю <b>${fmtSigned(week)} XP</b></span><span>За месяц <b>${fmtSigned(monthTotal)} XP</b></span><span>За задачи <b>${fmtSigned(tasks)} XP</b></span><span>За привычки <b>${fmtSigned(habits)} XP</b></span><span>Активное время сегодня <b>${formatElapsed(activeSecondsForDay(xp, currentDay))}</b></span><span>Активное время за неделю <b>${formatElapsed(weekSeconds)}</b></span><span>Активное время за месяц <b>${formatElapsed(monthSeconds)}</b></span><span>За всё время <b>${formatElapsed(allTimeSeconds)}</b></span><span>Время задач <b>${formatElapsed(taskSeconds)}</b></span><span>Время привычек <b>${formatElapsed(habitSeconds)}</b></span><span>Среднее за дело <b>${formatElapsed(averageSeconds)}</b></span><span>План / факт <b>${formatElapsed(plannedSeconds)} / ${formatElapsed(allTimeSeconds)}</b></span><span>Завершено действий <b>${fmt(completed.length)}</b></span></div><div class="arimaXpHistory">${recent.length ? recent.map((row) => `<div><span>${escapeHtml(row.title || (row.kind === 'task' ? 'Дело' : 'Привычка'))}<small>${escapeHtml(row.day || '')}${row.activeSec ? ` · ${formatElapsed(row.activeSec)} активно` : ''}${row.correction ? ' · корректировка' : ''}</small></span><b class="${row.delta < 0 ? 'negative' : ''}">${fmtSigned(row.delta)} XP</b></div>`).join('') : '<p>Начислений пока нет.</p>'}</div>`;
  }

  function renderXpRankView(state, motivation) {
    const host = $('arima-motivation-ranks'), grid = $('rankGrid');
    if (!host || !grid) return;
    if (motivation.mode !== 'xp') { host.hidden = true; grid.hidden = false; return; }
    if (!host.closest('.view.active')) return;
    host.hidden = false; grid.hidden = true;
    const total = motivation.xp.total, ranks = listRanks(state), current = rankAt(state, total);
    const next = current.next, from = Number(current.current?.xpThreshold || 0), to = Number(next?.xpThreshold || 0), progress = next ? pct(total - from, to - from) : 100;
    const arcs = [...new Set(ranks.map((rank) => Math.max(1, Number(rank.arc) || 1)))];
    host.innerHTML = `<section class="arimaXpSummary arimaXpRankSummary"><div class="arimaXpTitle"><span>XP · ПРОГРЕСС ЗВАНИЙ</span><b>${fmt(total)} XP</b></div><div class="arimaXpRankNext"><img src="${escapeHtml(current.current?.avatar || 'assets/arima-profile.png')}" alt="" onerror="this.onerror=null;this.src='assets/arima-profile.png'"><div><small>ТЕКУЩЕЕ ЗВАНИЕ</small><strong>${escapeHtml(current.current?.fullName || current.current?.name || 'Новичок')}</strong><span>${next ? `До ${escapeHtml(next.fullName || next.name)} · ${fmt(Math.max(0, to - total))} XP` : 'Все звания открыты'}</span></div><b>${fmt(progress)}%</b></div><i class="arimaXpRankTrack"><em style="width:${progress}%"></em></i></section>${arcs.map((arc) => `<section class="arimaXpArc"><header>АРКА ${arc === 1 ? 'I' : arc === 2 ? 'II' : arc}</header><div>${ranks.filter((rank) => Math.max(1, Number(rank.arc) || 1) === arc).map((rank) => { const threshold = Math.max(0, Number(rank.xpThreshold) || 0), unlocked = total >= threshold; const rarity = escapeHtml(rank.rarity || ''); return `<article class="arimaXpRankCard ${unlocked ? 'unlocked' : 'locked'}"><div class="arimaXpRankArt"><img loading="lazy" src="${escapeHtml(rank.avatar || 'assets/arima-profile.png')}" alt="${escapeHtml(rank.name || '')}" onerror="this.onerror=null;this.src='assets/arima-profile.png'"></div><div class="arimaXpRankBody"><div class="arimaXpRankCode">${escapeHtml(rank.code || '')}<small>${unlocked ? 'ОТКРЫТО' : 'ЗАКРЫТО'}</small></div><small class="arimaXpRarity">${rarity || `XP · АРКА ${arc}`}</small><b>${escapeHtml(rank.fullName || rank.name || '')}</b><span>ПОРОГ · ${fmt(threshold)} XP</span></div></article>`; }).join('')}</div></section>`).join('') || '<p>Добавь звания в настройках.</p>'}`;
  }

  function renderSettings(state, motivation) {
    const host = $('arima-motivation-settings');
    if (!host) return;
    if (!host.closest('.view.active')) return;
    const xp = motivation.xp;
    const table = (kind, label) => `<div class="arimaXpDefaults"><strong>${label}</strong>${Object.entries(xp.defaults[kind]).map(([key, value]) => `<label>${({ easy: 'Лёгкая', normal: 'Обычная', hard: 'Сложная', extreme: 'Очень сложная', small: 'Маленькая', major: 'Масштабная' })[key]}<span class="arimaXpRateInput"><input type="number" min="0" max="100000" step="1" data-xp-default="${kind}:${key}" value="${value}"><small>XP/ч</small></span></label>`).join('')}</div>`;
    const recent = xp.history.slice().reverse().slice(0, 8);
    const active = xp.sessions[xp.activeTimerKey];
    const activeSummary = active ? `${escapeHtml(active.title || 'Дело')} · ${formatElapsed(sessionTotals(active).seconds)} · ${fmt(safeRate(active.ratePerHour))} XP/ч` : 'Нет активного таймера';
    host.innerHTML = `<div class="settingsHead">Система мотивации</div><div class="settingsBody"><div class="arimaXpModeRow"><div><b>ТЕКУЩИЙ РЕЖИМ</b><span>${motivation.mode === 'xp' ? 'TIME XP · опыт за активное время' : 'CLEAN DAYS · последовательность чистых дней'}</span></div><button type="button" class="secondaryBtn" data-xp-switch="${motivation.mode === 'xp' ? 'clean' : 'xp'}">ПЕРЕКЛЮЧИТЬ</button></div><p class="settingsNote">XP зачисляется только при завершении дела. Паузы не считаются; ставки и таймеры сохраняются в данных аккаунта и синхронизируются между устройствами.</p><div class="arimaXpTimerStatus"><span>ТАЙМЕР</span><b>${activeSummary}</b>${active ? '<button type="button" data-time-pause-active>ПАУЗА</button>' : ''}</div><div class="arimaXpSettingsGrid">${table('habits', 'XP за час привычки')}${table('tasks', 'XP за час задачи')}</div><div class="arimaXpSettingFoot"><span>Общий баланс XP</span><b>${fmt(xp.total)} XP</b></div><div class="arimaXpHistoryTitle">Последние начисления и корректировки</div><div class="arimaXpHistory">${recent.length ? recent.map((row) => `<div><span>${escapeHtml(row.title || 'Действие')}<small>${escapeHtml(row.day || '')}${row.activeSec ? ` · ${formatElapsed(row.activeSec)} активно` : ''}${row.correction ? ' · отмена' : ` · ${row.kind === 'task' ? 'задача' : 'привычка'}`}</small></span><b class="${row.delta < 0 ? 'negative' : ''}">${fmtSigned(row.delta)} XP</b></div>`).join('') : '<p>История пока пустая.</p>'}</div></div>`;
  }

  function decorateRankSettings(state) {
    if (!$('rankSettingsList')?.closest('.view.active')) return;
    document.querySelectorAll('#rankSettingsList .rankSettingRow').forEach((row) => {
      const id = row.querySelector('[data-rank-edit]')?.dataset.rankEdit;
      const rank = state.ranks?.find((item) => String(item.id) === String(id));
      if (!rank || row.querySelector('.arimaXpRankSetting')) return;
      const cell = document.createElement('div');
      cell.className = 'rankSettingReq arimaXpRankSetting';
      cell.innerHTML = `<b>${fmt(rank.xpThreshold || 0)}</b><span>XP-порог</span>`;
      row.insertBefore(cell, row.querySelector('.rankSettingActions'));
    });
  }

  function enhanceRewardFields() {
    const data = model();
    if (!data) return;
    const title = $('modalTitle')?.textContent || '';
    for (const [id, kind, isNew, normalKey] of [
      ['mTaskXp', 'tasks', /^(Новое дело|Новый шаг)/.test(title), 'normal'],
      ['mHabitXp', 'habits', title.startsWith('Новый враг'), 'normal'],
    ]) {
      const input = $(id), field = input?.closest('.xpRewardField');
      if (!input || !field || field.dataset.xpPresets === '1') continue;
      if (isNew && String(input.value) === (kind === 'tasks' ? '5' : '4')) input.value = String(data.xp.defaults[kind][normalKey]);
      const wrap = document.createElement('label');
      wrap.className = 'xpPresetRow';
      wrap.append(document.createTextNode('Шаблон сложности'));
      const select = document.createElement('select');
      select.innerHTML = `<option value="">Выбрать готовое значение</option>${Object.entries(data.xp.defaults[kind]).map(([key, value]) => `<option value="${key}">${({ easy: 'Лёгкая', small: 'Маленькая', normal: 'Обычная', hard: 'Сложная', extreme: 'Очень сложная', major: 'Масштабная' })[key]} · ${value} XP/ч</option>`).join('')}`;
      select.addEventListener('change', () => {
        const value = data.xp.defaults[kind][select.value];
        if (value !== undefined) input.value = String(value);
      });
      wrap.appendChild(select);
      field.appendChild(wrap);
      field.dataset.xpPresets = '1';
    }
  }

  function repaint() {
    const state = read();
    if (!state) return;
    state.v54 = state.v54 || {};
    const motivation = normalize(state.v54.motivation);
    state.v54.motivation = motivation;
    document.body.dataset.motivationMode = motivation.mode || '';
    mainDashboard(state, motivation);
    renderXpRankView(state, motivation);
    renderSettings(state, motivation);
    decorateRankSettings(state);
    paintHabitChecks();
    paintTimeControls();
  }

  function setMode(mode) {
    if (!['clean', 'xp'].includes(mode)) return;
    const old = model()?.value.mode;
    if (old && old !== mode && !window.confirm(`Переключить систему на ${mode === 'xp' ? 'XP' : 'CLEAN DAYS'}? Прогресс обеих систем сохранится отдельно.`)) return;
    mutate((motivation) => {
      if (old === 'xp' && mode !== 'xp') pauseActiveTimer(motivation.xp, Date.now());
      if (mode === 'xp') sealCompletedActions(read(), motivation, today());
      motivation.mode = mode;
      motivation.choiceConfirmed = true;
      const day = today(), last = motivation.timeline[motivation.timeline.length - 1];
      if (last?.fromDay === day) last.mode = mode;
      else motivation.timeline.push({ mode, fromDay: day });
    }, true);
    repaint();
    hideChooser();
  }

  function sealCompletedActions(state, motivation, day) {
    const store = state?.tasksByDay?.[day];
    if (!store || typeof store !== 'object') return;
    const visit = (task) => {
      if (task?.done) {
        const key = `task:${String(task.id)}`;
        if (!motivation.xp.actions[key]) motivation.xp.actions[key] = { state: 'legacy', delta: 0, cycle: 0 };
      }
      (Array.isArray(task?.children) ? task.children : []).forEach(visit);
    };
    Object.values(store).filter(Array.isArray).forEach((roots) => roots.forEach(visit));
  }

  let pendingMode = '';
  function ensureChooser() {
    const owner = String(window.__arimaUserId || '');
    const ready = document.body.classList.contains('arima-auth-ready') && owner;
    const data = model();
    if (!ready || !data || data.value.choiceConfirmed) { hideChooser(); return; }
    let layer = $('arimaMotivationChooser');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'arimaMotivationChooser';
      layer.className = 'arimaMotivationChooser';
      layer.innerHTML = `<section class="arimaMotivationDialog" role="dialog" aria-modal="true" aria-labelledby="arimaMotivationTitle"><header><small>ARIMA · ПЕРВЫЙ ЗАПУСК</small><h1 id="arimaMotivationTitle">ВЫБЕРИ СВОЮ СИСТЕМУ ПРОГРЕССА</h1><p>Выбор сохранится в аккаунте. Его можно изменить в настройках.</p></header><div class="arimaMotivationOptions"><button type="button" data-pick-mode="clean"><b>CLEAN DAYS</b><span>Оценивай устойчивость дня. Система чистых дней и текущая механика ARIMA останутся прежними.</span><i>Прогресс зависит от выполнения дневных требований и последовательности успешных дней.</i></button><button type="button" data-pick-mode="xp"><b>TIME XP</b><span>Получай опыт за время, которое действительно потратил на дело.</span><i>Запусти таймер, поставь его на паузу во время отдыха и заверши дело, чтобы получить XP.</i></button></div><footer><span>Чистые дни сохраняются при любом выборе.</span><button type="button" data-pick-confirm disabled>ПОДТВЕРДИТЬ ВЫБОР</button></footer></section>`;
      document.body.appendChild(layer);
    }
    layer.hidden = false;
    if (layer.dataset.owner !== owner) pendingMode = data.value.mode || '';
    layer.dataset.owner = owner;
    layer.querySelectorAll('[data-pick-mode]').forEach((item) => item.classList.toggle('selected', item.dataset.pickMode === pendingMode));
    const confirmButton = layer.querySelector('[data-pick-confirm]');
    if (confirmButton) confirmButton.disabled = !pendingMode;
  }
  function hideChooser() { const layer = $('arimaMotivationChooser'); if (layer) layer.hidden = true; pendingMode = ''; }

  document.addEventListener('click', (event) => {
    const pauseActive = event.target.closest?.('[data-time-pause-active]');
    if (pauseActive) { event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation(); pauseCurrentTimer(); return; }
    const timer = event.target.closest?.('[data-time-toggle]');
    if (timer) { event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation(); toggleTimer(timer); return; }
    const habit = event.target.closest?.('[data-xp-habit]');
    if (habit) { event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation(); habitAction(habit); return; }
    const pick = event.target.closest?.('[data-pick-mode]');
    if (pick) { pendingMode = pick.dataset.pickMode; document.querySelectorAll('[data-pick-mode]').forEach((item) => item.classList.toggle('selected', item === pick)); const confirm = document.querySelector('[data-pick-confirm]'); if (confirm) confirm.disabled = false; return; }
    if (event.target.closest?.('[data-pick-confirm]')) { if (pendingMode) setMode(pendingMode); return; }
    const switcher = event.target.closest?.('[data-xp-switch]');
    if (switcher) { setMode(switcher.dataset.xpSwitch); return; }
  }, true);
  document.addEventListener('change', (event) => {
    const input = event.target.closest?.('[data-xp-default]');
    if (!input) return;
    const [kind, key] = input.dataset.xpDefault.split(':');
    mutate((motivation) => { motivation.xp.defaults[kind][key] = Math.max(0, Math.min(100000, Math.floor(Number(input.value) || 0))); }, false);
  }, true);

  function injectStyles() {
    if ($('arima-motivation-style')) return;
    const style = document.createElement('style'); style.id = 'arima-motivation-style';
    style.textContent = `
      [hidden]{display:none!important}
      .arimaMotivationChooser{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:20px;background:rgba(2,3,5,.97);color:#eff1f4}
      .arimaMotivationDialog{width:min(760px,100%);max-height:min(90dvh,900px);overflow:auto;border:1px solid rgba(var(--acc-rgb,120,150,230),.46);border-radius:22px;background:#0b0d12;box-shadow:0 24px 100px #000;padding:clamp(22px,5vw,42px);animation:arimaMotivationIn .18s ease-out both}
      .arimaMotivationDialog header small,.arimaXpTitle span{color:var(--acc-l,#9ab9ff);font-size:10px;font-weight:900;letter-spacing:.18em}
      .arimaMotivationDialog h1{margin:12px 0 8px;font-size:clamp(20px,4vw,30px);letter-spacing:.04em;line-height:1.15}
      .arimaMotivationDialog header p{margin:0;color:#a3a8b2;font-size:14px;line-height:1.6}
      .arimaMotivationOptions{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:24px 0}
      .arimaMotivationOptions button{display:grid;gap:12px;min-height:180px;padding:20px;border:1px solid #2a2e36;border-radius:16px;background:#11141a;color:#f1f3f6;text-align:left;cursor:pointer;transition:border-color .12s,background .12s,transform .12s}
      .arimaMotivationOptions button:hover{border-color:var(--acc-l,#9ab9ff);transform:translateY(-2px)}.arimaMotivationOptions button.selected{border-color:var(--acc-l,#9ab9ff);background:rgba(var(--acc-rgb,120,150,230),.12);box-shadow:inset 0 0 0 1px var(--acc-l,#9ab9ff)}
      .arimaMotivationOptions b{font-size:17px;letter-spacing:.12em}.arimaMotivationOptions span{font-size:14px;font-weight:800;line-height:1.45}.arimaMotivationOptions i{color:#969ca8;font-size:12px;font-style:normal;line-height:1.55}
      .arimaMotivationDialog footer{display:flex;align-items:center;justify-content:space-between;gap:14px;color:#969ca8;font-size:12px}.arimaMotivationDialog footer button,.arimaXpModeRow button{min-height:42px;padding:0 18px;border:1px solid var(--acc-l,#9ab9ff);border-radius:11px;background:var(--acc,#526da8);color:#fff;font-size:11px;font-weight:900;letter-spacing:.06em}.arimaMotivationDialog footer button:disabled{opacity:.42;cursor:not-allowed}
      .arimaXpDashboard{margin:0 0 10px}.arimaXpSummary{padding:14px 16px;border:1px solid rgba(var(--acc-rgb,120,150,230),.34);border-radius:14px;background:rgba(7,9,13,.97);color:#f0f2f5}.arimaXpTitle,.arimaXpMain,.arimaXpNext>div,.arimaXpSplit,.arimaXpRankNext{display:flex;align-items:center;justify-content:space-between;gap:14px}.arimaXpTitle b{font-size:12px;letter-spacing:.12em}.arimaXpMain{justify-content:flex-start;flex-wrap:wrap;margin:13px 0;gap:10px}.arimaXpMain>div{display:grid;gap:4px;min-width:120px;padding-right:24px}.arimaXpMain small,.arimaXpNext span,.arimaXpRankNext small{color:#858b97;font-size:8px;font-weight:900;letter-spacing:.1em}.arimaXpMain strong{font-size:17px;line-height:1.15}.arimaXpNext>div{font-size:10px}.arimaXpNext b{color:var(--acc-l,#9ab9ff)}.arimaXpNext>i,.arimaXpRankTrack{display:block;height:5px;margin:8px 0 5px;border-radius:8px;background:#222731;overflow:hidden}.arimaXpNext em,.arimaXpRankTrack em{display:block;height:100%;border-radius:inherit;background:var(--acc-l,#9ab9ff);transition:width .16s ease}.arimaXpNext>small{color:#737985;font-size:8px}.arimaXpSplit{justify-content:flex-start;flex-wrap:wrap;margin-top:11px;padding-top:10px;border-top:1px solid #22252c;color:#aeb3be;font-size:10px}.arimaXpSplit span{padding-right:16px}.arimaXpSplit b{margin-left:5px;color:#c5d2f2}
      .arimaXpStats{margin-top:7px;border:1px solid #252932;border-radius:12px;background:rgba(7,8,11,.94);color:#ddd}.arimaXpStats summary{padding:10px 13px;font-size:9px;font-weight:900;letter-spacing:.1em;cursor:pointer}.arimaXpStatGrid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;padding:0 12px 10px}.arimaXpStatGrid span{display:grid;gap:5px;padding:9px;border:1px solid #242832;border-radius:8px;color:#969ca8;font-size:9px}.arimaXpStatGrid b{color:#e5e8ed;font-size:11px}.arimaXpHistory{padding:0 12px 10px}.arimaXpHistory>div{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid #1e2229;color:#d9dce2;font-size:10px}.arimaXpHistory small{display:block;margin-top:4px;color:#777e8a;font-size:8px}.arimaXpHistory b{white-space:nowrap;color:#a9c5ff}.arimaXpHistory b.negative{color:#e39a9d}.arimaXpHistory p{margin:8px 0;color:#818894;font-size:10px}
      .arimaXpModeRow{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:5px 0 12px;border-bottom:1px solid #252932}.arimaXpModeRow>div{display:grid;gap:6px}.arimaXpModeRow b,.arimaXpHistoryTitle{font-size:10px;font-weight:900;letter-spacing:.1em}.arimaXpModeRow span{color:#a1a7b2;font-size:11px}.arimaXpSettingsGrid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:18px 0}.arimaXpDefaults{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px;border:1px solid #282c34;border-radius:10px;background:#0b0d11}.arimaXpDefaults>strong{grid-column:1/-1;font-size:10px}.arimaXpDefaults label{display:grid;gap:5px;color:#969ca8;font-size:9px}.arimaXpDefaults input{width:100%;height:34px;padding:0 9px;border:1px solid #2a2e37;border-radius:7px;background:#101319;color:#f3f4f6}.arimaXpSettingFoot{display:flex;justify-content:space-between;padding:10px 0;border-top:1px solid #22252c;color:#959ba6;font-size:10px}.arimaXpSettingFoot b{color:#d7e2ff}.arimaXpHistoryTitle{margin:12px 0 7px}.rankSettingRow{grid-template-columns:52px 72px minmax(160px,1fr) repeat(4,92px) auto!important}.arimaXpRankSetting b{color:#c3d4ff!important}
      .xpPresetRow{display:grid;gap:5px;margin-top:8px;color:#818995;font-size:9px}.xpPresetRow select{width:100%;height:32px;padding:0 8px;border:1px solid #2a2e37;border-radius:7px;background:#101319;color:#dce1ea;font-size:10px}
      .arimaXpRankSummary{margin-bottom:12px}.arimaXpRankNext{justify-content:flex-start}.arimaXpRankNext img{width:52px;height:60px;border:1px solid #343a45;border-radius:8px;background:#050609;object-fit:cover}.arimaXpRankNext>div{display:grid;gap:4px;min-width:0}.arimaXpRankNext strong{overflow:hidden;font-size:14px;text-overflow:ellipsis;white-space:nowrap}.arimaXpRankNext span{color:#9ba2af;font-size:10px}.arimaXpRankNext>b{margin-left:auto;color:var(--acc-l,#9ab9ff);font-size:15px}.arimaXpArc{margin:0 0 12px;padding:12px;border:2px solid rgba(var(--acc-rgb,120,150,230),.5);border-radius:14px;background:rgba(5,7,10,.95)}.arimaXpArc>header{margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid rgba(var(--acc-rgb,120,150,230),.35);font-size:11px;font-weight:1000;letter-spacing:.14em}.arimaXpArc>div{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.arimaXpRankCard{overflow:hidden;border:1px solid #323640;border-radius:13px;background:#0b0d12}.arimaXpRankCard.unlocked{border-color:rgba(var(--acc-rgb,120,150,230),.54)}.arimaXpRankCard.locked{opacity:.62;filter:saturate(.6)}.arimaXpRankArt{height:clamp(100px,14vw,170px);background:#08090d}.arimaXpRankArt img{width:100%;height:100%;object-fit:cover;filter:grayscale(.25)}.arimaXpRankBody{display:grid;gap:6px;padding:10px}.arimaXpRankCode{display:flex;justify-content:space-between;font-size:16px;font-weight:1000}.arimaXpRankCode small{align-self:center;color:#8f98a6;font-size:7px;letter-spacing:.08em}.arimaXpRarity{color:#8e96a4;font-size:7px;letter-spacing:.08em}.arimaXpRankBody>b{overflow:hidden;font-size:10px;text-overflow:ellipsis;white-space:nowrap}.arimaXpRankBody>span{padding-top:6px;border-top:1px solid #242832;color:#b6c8f1;font-size:8px;font-weight:900}
      .arimaTimeWidget{z-index:5;display:flex;align-items:center;gap:5px;max-width:145px;color:#aab1bf;font-size:8px;line-height:1;white-space:nowrap}.arimaTimeWidget button{display:grid;place-items:center;flex:none;width:25px;height:25px;padding:0;border:1px solid rgba(var(--acc-rgb,120,150,230),.42);border-radius:50%;background:rgba(10,12,17,.96);color:var(--acc-l,#a9c5ff);font-size:10px;font-weight:900;cursor:pointer;touch-action:manipulation}.arimaTimeWidget button:active{transform:scale(.92)}.arimaTimeWidget button:disabled{opacity:.6;cursor:default}.arimaTimeLabel{overflow:hidden;text-overflow:ellipsis}.arimaTimeLabel.overPlan{color:#e6c27a}.taskTimeWidget{position:absolute;top:50%;right:9px;transform:translateY(-50%);padding:4px 5px;border:1px solid #292e37;border-radius:9px;background:rgba(8,10,14,.96)}body[data-motivation-mode="xp"] #taskContent .taskMain{padding-right:150px!important}.task.editMode .taskTimeWidget{display:none!important}.habitTimeWidget{position:absolute;top:50%;right:8px;transform:translateY(-50%);padding:3px 4px;border:1px solid rgba(220,230,245,.16);border-radius:9px;background:rgba(8,10,14,.96)}body[data-motivation-mode="xp"] #dayModeHabits .battleRow{position:relative!important;padding-right:116px!important}body[data-motivation-mode="xp"] #dayModeHabits .battleMid{min-width:0;padding-right:2px!important}.arimaXpRateInput{display:flex;align-items:center;gap:5px}.arimaXpRateInput input{min-width:0}.arimaXpRateInput small{color:#8992a1;font-size:8px}.arimaXpTimerStatus{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:12px 0;padding:10px;border:1px solid #292e37;border-radius:9px;background:#0b0d11}.arimaXpTimerStatus span{color:#9198a5;font-size:8px;font-weight:900;letter-spacing:.1em}.arimaXpTimerStatus b{overflow:hidden;color:#d9e3f7;font-size:10px;text-overflow:ellipsis;white-space:nowrap}.xpTimePlan input{width:100%}
      .arimaXpActiveTimer{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 10px;padding:7px 10px;border:1px solid rgba(var(--acc-rgb,120,150,230),.25);border-radius:9px;background:rgba(5,7,10,.94)}.arimaXpActiveTimer span{overflow:hidden;color:#d9e3f7;font-size:10px;text-overflow:ellipsis;white-space:nowrap}.arimaXpTimerStatus button,.arimaXpActiveTimer button{flex:none;padding:6px 9px;border:1px solid #444d5c;border-radius:7px;background:#151921;color:#e1e6ef;font-size:8px;font-weight:900;cursor:pointer}body[data-motivation-mode="xp"] #dayModeHabits .battleStreak{display:none!important}body[data-motivation-mode="xp"] #dayModeHabits .battleCount{position:absolute!important;right:126px!important;top:50%!important;transform:translateY(-50%)!important;z-index:4!important;color:#b9c3d4!important;font-size:8px!important;font-variant-numeric:tabular-nums!important}.habitTimeWidget{max-width:112px!important}.habitTimeWidget .arimaTimeLabel{max-width:70px!important}
      body[data-motivation-mode="xp"] #campaignBar{display:none!important}body[data-motivation-mode="xp"] #view-ranks .rankHeroFinal,body[data-motivation-mode="xp"] #view-ranks .rankFreezeRankBlock,body[data-motivation-mode="xp"] #view-ranks .rankArcSwitcher,body[data-motivation-mode="xp"] #view-ranks .todayBox{display:none!important}
      .xpHabitCheck{display:none!important;grid-column:2!important;grid-row:1!important}body[data-motivation-mode="xp"] #dayModeHabits [data-habit-toggle]{display:none!important}body[data-motivation-mode="xp"] #dayModeHabits [data-xp-habit]{display:inline-flex!important;align-items:center;justify-content:center;border-color:rgba(var(--acc-rgb,120,150,230),.5);color:#dce7ff}body[data-motivation-mode="xp"] #dayModeHabits [data-xp-habit].xpDone{border-color:#5dbd83;background:rgba(42,120,71,.35);color:#c6f5d6}body[data-motivation-mode="xp"] #dayModeHabits .battleRow.xpDoneRow{border-color:rgba(93,190,125,.42)}
      @keyframes arimaMotivationIn{from{opacity:0;transform:translateY(7px) scale(.99)}to{opacity:1;transform:none}}
      @media(max-width:760px){.arimaMotivationChooser{padding:12px}.arimaMotivationDialog{max-height:calc(100dvh - 24px);padding:21px;border-radius:17px}.arimaMotivationOptions{grid-template-columns:1fr;gap:8px;margin:16px 0}.arimaMotivationOptions button{min-height:0;padding:14px;gap:7px}.arimaMotivationDialog footer{align-items:stretch;flex-direction:column}.arimaMotivationDialog footer button{width:100%}.arimaXpMain{gap:8px}.arimaXpMain>div{min-width:92px;padding-right:8px}.arimaXpMain strong{font-size:14px}.arimaXpStatGrid{grid-template-columns:1fr 1fr}.arimaXpSettingsGrid{grid-template-columns:1fr}.arimaXpArc>div{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.arimaXpRankArt{height:128px}.rankSettingRow{grid-template-columns:52px 58px minmax(130px,1fr) repeat(4,66px) 86px auto!important}.arimaTimeWidget{max-width:124px}.taskTimeWidget{right:4px;gap:3px}.taskTimeWidget .arimaTimeLabel{max-width:91px;font-size:7px}body[data-motivation-mode="xp"] #taskContent .taskMain{padding-right:123px!important}.habitTimeWidget{right:5px;gap:3px;max-width:94px!important}.habitTimeWidget .arimaTimeLabel{max-width:56px!important;font-size:7px}body[data-motivation-mode="xp"] #dayModeHabits .battleRow{padding-right:98px!important}body[data-motivation-mode="xp"] #dayModeHabits .battleCount{right:103px!important}}
      @media(prefers-reduced-motion:reduce){.arimaMotivationDialog{animation:none}.arimaXpNext em,.arimaXpRankTrack em{transition:none}}
    `;
    document.head.appendChild(style);
  }

  function connectRenderHooks() {
    const api = bridge();
    if (!api?.invoke || !api?.setMethod || window.__arimaMotivationRenderHooks) return false;
    window.__arimaMotivationRenderHooks = true;
    for (const name of ['renderAll', 'renderRanks', 'renderSettings']) {
      const original = api.invoke(name);
      if (typeof original !== 'function') continue;
      api.setMethod(name, function (...args) {
        const result = original(...args);
        queueMicrotask(repaint);
        return result;
      });
    }
    return true;
  }

  function start() {
    injectStyles();
    connectRenderHooks();
    repaint();
    ensureChooser();
    const modalBody = $('modalBody');
    if (modalBody) {
      modalObserver = new MutationObserver(enhanceRewardFields);
      modalObserver.observe(modalBody, { childList: true, subtree: true });
      enhanceRewardFields();
    }
    window.addEventListener('arima:account-ready', () => {
      const owner = String(window.__arimaUserId || '');
      if (owner !== lastOwner) lastOwner = owner;
      repaint(); ensureChooser();
    });
    window.addEventListener('arima:state-saved', repaint);
    window.arimaMotivation = { mode: () => bridge()?.motivationMode?.() ?? normalize(read()?.v54?.motivation).mode, taskTransition, reconcileTaskUndo, toggleTimer };
    setInterval(refreshTimeWidgets, 1000);
    let last = '';
    setInterval(() => {
      const owner = String(window.__arimaUserId || '');
      const auth = document.body.classList.contains('arima-auth-ready');
      const mode = bridge()?.motivationMode?.() ?? normalize(read()?.v54?.motivation).mode;
      const key = `${owner}:${auth}:${mode}`;
      if (key !== last) { last = key; if (owner !== lastOwner) lastOwner = owner; repaint(); ensureChooser(); }
    }, 350);
  }

  const ready = window.arimaCloudReady;
  if (ready && typeof ready.then === 'function') ready.then(start).catch(() => start());
  else start();
})();
