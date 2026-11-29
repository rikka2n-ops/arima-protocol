(() => {
  const steps = [
    { title: 'Операции и ежедневный план', selector: '[data-view="tasks"]', view: 'tasks', text: 'Здесь находится рабочий день: добавляй задачи и подзадачи, отмечай выполнение, веди привычки и смотри ход дня. Изменения сохраняются автоматически на устройстве.' },
    { title: 'Допуски и звания', selector: '[data-view="ranks"]', view: 'ranks', text: 'В этом разделе собраны звания, критерии продвижения и награды. Проверяй условия следующего звания и отмечай выполнение требований по мере прогресса.' },
    { title: 'Система и настройки', selector: '[data-view="settings"]', view: 'settings', text: 'Здесь настраиваются профиль, распорядок, цели, напоминания, интерфейс и данные. Перед переносом между устройствами можно сделать экспорт или резервную копию.' },
    { title: 'Спецоперация и протоколы', selector: '[data-mob="specops"]', fallback: '[data-view="settings"]', view: 'settings', text: 'Спецоперация помогает собрать отдельный режим работы с собственными целями и правилами. На телефоне для неё есть отдельная кнопка; на ПК открой раздел «Система» и настройки спецоперации.' },
    { title: 'Аккаунт и синхронизация', selector: '#arima-cloud-user', text: 'Войди по почте и паролю, чтобы связать этот прогресс со своим аккаунтом. При первом подключении выбери, переносить ли локальные данные в облако. Если устройства изменили данные независимо, приложение попросит выбрать версию.' },
    { title: 'Обновления программы', selector: '#arima-update-check', fallback: '[data-view="settings"]', view: 'settings', text: 'В установленной версии Windows можно проверить обновления кнопкой справа внизу. Новая версия загрузится из релиза, после чего программа предложит перезапуск. Сайт и PWA обновляются после публикации новой версии сайта.' },
    { title: 'Готово — можно начинать', text: 'Начни с плана дня, затем отмечай выполненное и следи за продвижением в званиях. Обучение всегда можно открыть этой кнопкой ещё раз. Перед крупными изменениями сохраняй резервную копию в разделе «Система».' }
  ];
  const style = document.createElement('style');
  style.textContent = `
  #arima-tutorial-launcher{position:fixed;left:14px;bottom:16px;z-index:99990;border:1px solid #3b5944;background:#101713;color:#d6e8da;padding:9px 12px;font:700 11px system-ui,sans-serif;letter-spacing:.03em;cursor:pointer;box-shadow:0 8px 30px #0008}
  #arima-tutorial-launcher:hover{border-color:#6cab7a;background:#142019;color:#fff}
  #arima-tutorial-shade{position:fixed;inset:0;z-index:1000000;display:none;background:rgba(0,0,0,.58)}
  #arima-tutorial-shade.open{display:block}
  #arima-tutorial-spot{position:fixed;display:none;z-index:1000001;pointer-events:none;border:2px solid #77d891;border-radius:9px;box-shadow:0 0 0 9999px rgba(0,0,0,.66),0 0 24px #63ca7d88;transition:all .18s ease}
  #arima-tutorial-card{position:fixed;z-index:1000002;left:50%;bottom:22px;transform:translateX(-50%);width:min(520px,calc(100vw - 24px));box-sizing:border-box;background:#0c0d0f;border:1px solid #393c40;color:#eee;padding:20px;box-shadow:0 20px 80px #000b;font:14px/1.5 system-ui,sans-serif}
  #arima-tutorial-meta{color:#8fc99d;font-size:10px;letter-spacing:.1em;text-transform:uppercase;margin-bottom:7px}
  #arima-tutorial-card h2{font-size:20px;line-height:1.2;margin:0 0 9px;color:#f5f6f5}
  #arima-tutorial-card p{margin:0;color:#b5b8bc}
  #arima-tutorial-progress{height:3px;background:#25282b;margin:16px 0 14px;overflow:hidden}
  #arima-tutorial-progress i{display:block;height:100%;width:0;background:linear-gradient(90deg,#3e9b58,#86df9c);transition:width .2s}
  #arima-tutorial-controls{display:flex;justify-content:space-between;gap:8px;align-items:center}
  #arima-tutorial-controls div{display:flex;gap:7px}
  #arima-tutorial-controls button{min-height:38px;padding:0 12px;background:#17271c;border:1px solid #4b7955;color:#e5f2e8;font:700 11px system-ui,sans-serif;cursor:pointer}
  #arima-tutorial-controls button.secondary{background:#111214;border-color:#3c3e42;color:#c9cbcf}
  #arima-tutorial-controls button:disabled{opacity:.4;cursor:default}
  @media(max-width:600px){#arima-tutorial-launcher{left:9px;bottom:70px;padding:8px 10px}#arima-tutorial-card{bottom:8px;padding:17px}#arima-tutorial-controls button{padding:0 10px}}
  `;
  document.head.appendChild(style);const clarityStyle=document.createElement('style');clarityStyle.textContent='#arima-tutorial-shade{background:rgba(4,7,6,.44)!important;backdrop-filter:blur(3px)}#arima-tutorial-spot{border-color:#b7efbb;box-shadow:0 0 0 9999px rgba(2,5,4,.3),0 0 30px #83d89299}#arima-tutorial-card{width:min(620px,calc(100vw - 32px));max-height:min(64vh,520px);overflow:auto;background:linear-gradient(145deg,#f8fbf7,#e9f0e8)!important;border:1px solid #b9cdbb;border-radius:24px;color:#17231a!important;padding:clamp(20px,4vw,30px);box-shadow:0 22px 80px #0008;font:15px/1.65 system-ui,sans-serif}#arima-tutorial-meta{display:inline-flex;align-items:center;background:#dcebdd;border:1px solid #c4dbc7;border-radius:999px;color:#235c31;padding:5px 10px;margin:0 0 14px;font-size:11px;letter-spacing:.07em}#arima-tutorial-card h2{font-size:clamp(21px,3vw,27px);color:#17231a!important;margin:0 0 9px}#arima-tutorial-card p{color:#46564a!important}#arima-tutorial-progress{height:7px;background:#d2ddd3;border-radius:99px;margin:20px 0 18px}#arima-tutorial-controls button{min-height:44px;padding:0 16px;border-radius:12px;background:linear-gradient(135deg,#397d48,#286337);border:1px solid #397d48;color:#fff;font-size:13px}#arima-tutorial-controls button.secondary{background:#fff;border-color:#aab9ac;color:#26392a}@media(max-width:600px){#arima-tutorial-card{left:50%;bottom:calc(10px + env(safe-area-inset-bottom));width:calc(100vw - 20px);max-height:70dvh;padding:19px 17px}#arima-tutorial-controls{flex-wrap:wrap}#arima-tutorial-controls>button{flex:1}#arima-tutorial-controls div{flex:2}#arima-tutorial-controls div button{flex:1}}';document.head.appendChild(clarityStyle);
  const launcher = document.createElement('button');
  launcher.id = 'arima-tutorial-launcher'; launcher.type = 'button'; launcher.textContent = 'Обучение'; launcher.setAttribute('aria-label', 'Открыть обучение по функциям ARIMA');
  const shade = document.createElement('div'); shade.id = 'arima-tutorial-shade'; shade.setAttribute('aria-hidden', 'true');
  const spotlight = document.createElement('div'); spotlight.id = 'arima-tutorial-spot'; spotlight.setAttribute('aria-hidden', 'true');
  const card = document.createElement('section'); card.id = 'arima-tutorial-card'; card.style.display = 'none'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'arima-tutorial-title');
  card.innerHTML = '<div id="arima-tutorial-meta"></div><h2 id="arima-tutorial-title"></h2><p id="arima-tutorial-text"></p><div id="arima-tutorial-progress"><i></i></div><div id="arima-tutorial-controls"><button class="secondary" data-action="close">Закрыть</button><div><button class="secondary" data-action="back">Назад</button><button data-action="next">Далее</button></div></div>';
  document.body.append(launcher, shade, spotlight, card);
  let index = 0, currentTarget = null;
  const findTarget = (step) => (step.selector ? document.querySelector(step.selector) : null) || (step.fallback ? document.querySelector(step.fallback) : null);
  const placeSpotlight = () => {
    if (!currentTarget || !shade.classList.contains('open')) return;
    const r = currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) { spotlight.style.display = 'none'; return; }
    const pad = 5;
    spotlight.style.display = 'block'; spotlight.style.left = `${Math.max(2, r.left - pad)}px`; spotlight.style.top = `${Math.max(2, r.top - pad)}px`;
    spotlight.style.width = `${Math.min(innerWidth - 4, r.width + pad * 2)}px`; spotlight.style.height = `${Math.min(innerHeight - 4, r.height + pad * 2)}px`;
  };
  const render = () => {
    const step = steps[index]; currentTarget = null;
    if (step.view) document.querySelector(`[data-view="${step.view}"]`)?.click();
    currentTarget = findTarget(step);
    if (currentTarget) { shade.style.background = 'rgba(0,0,0,.18)'; currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }
    document.getElementById('arima-tutorial-meta').textContent = `Обучение · шаг ${index + 1} из ${steps.length}`;
    document.getElementById('arima-tutorial-title').textContent = step.title;
    document.getElementById('arima-tutorial-text').textContent = step.text;
    card.querySelector('#arima-tutorial-progress i').style.width = `${((index + 1) / steps.length) * 100}%`;
    card.querySelector('[data-action="back"]').disabled = index === 0;
    card.querySelector('[data-action="next"]').textContent = index === steps.length - 1 ? 'Завершить' : 'Далее';
    spotlight.style.display = 'none';
    if (currentTarget) requestAnimationFrame(() => requestAnimationFrame(placeSpotlight));
    else shade.style.background = 'rgba(0,0,0,.48)';
  };
  const close = () => { card.style.display = 'none'; shade.classList.remove('open'); shade.setAttribute('aria-hidden', 'true'); spotlight.style.display = 'none'; document.body.classList.remove('arima-tutorial-open'); };
  const start = () => { index = 0; card.style.display = 'block'; shade.style.background = 'rgba(0,0,0,.18)'; shade.classList.add('open'); shade.setAttribute('aria-hidden', 'false'); document.body.classList.add('arima-tutorial-open'); render(); card.querySelector('[data-action="next"]').focus(); };
  launcher.addEventListener('click', start);
  card.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]')?.dataset.action; if (!action) return;
    if (action === 'close') close();
    if (action === 'back' && index > 0) { index--; render(); }
    if (action === 'next') { if (index === steps.length - 1) { try { if(window.__arimaUserId)localStorage.setItem('arima_tutorial_completed_v1__'+window.__arimaUserId,'1'); } catch {} close(); } else { index++; shade.style.background = 'rgba(0,0,0,.18)'; render(); } }
  });
  window.addEventListener('resize', placeSpotlight); window.addEventListener('scroll', placeSpotlight, true);
  window.addEventListener('keydown', (event) => { if (!shade.classList.contains('open')) return; if (event.key === 'Escape') close(); if (event.key === 'ArrowRight' && index < steps.length - 1) { index++; render(); } if (event.key === 'ArrowLeft' && index > 0) { index--; render(); } });
})();


