/* The tour runs on examples only. It never writes to the profile. */
(()=>{
  'use strict'
  const get=selector=>document.querySelector(selector)
  const root=get('#view-settings .settingsGroups')
  const help=document.createElement('details')
  help.id='arima-help-settings'
  help.className='settingsGroup tutorialSettingsGroup'
  help.innerHTML=`<summary><span class="settingsGroupIcon">?</span><span class="settingsGroupTitle"><b>Обучение</b><span>Пять коротких шагов на примерах</span></span><span class="settingsGroupArrow">›</span></summary>
    <div class="cyHelp"><button id="arima-repeat-tutorial" type="button">Пройти обучение</button><small>Без изменений в твоих делах, привычках и званиях.</small></div>`
  root.append(help)
  const dlg=document.createElement('dialog')
  dlg.id='arima-tutorial-spot'
  dlg.setAttribute('aria-labelledby','arima-tutorial-title')
  document.body.append(dlg)
  const steps=[
    ['home','Начни с одного дела','В «Операциях» нажми кружок, чтобы завершить дело. По названию открываются его шаги. Попробуй на примере.',
      '<label class="learnCheck"><input type="checkbox" id="tryTask"><span>Собрать рюкзак</span><small>0 из 1</small></label>'],
    ['desk','Когда тянет сорваться','В блоке «Свобода» можно сделать паузу, вспомнить свою причину и выбрать замену. Внеси минуты в день, чтобы оценить возвращённое время. Только ты отмечаешь, когда желание прошло.',
      '<button data-try="pause">Меня тянет</button>'],
    ['sky','Что такое чистый день','Закрой дела и включённые обязательные пункты дня. При срыве день не засчитается. В «Свободе» кружок рядом с привычкой отмечает срыв, повторное нажатие снимает отметку.',
      '<div class="learnResult">4 из 4 дел　·　2 из 2 без срыва<br><b>День закрыт</b></div>'],
    ['dawn','Две разные недели','В «Системе» открой планер. Включи чередование и выбери дату из недели А. В расписании Б можно поменять время или целиком заменить дела. Недельный цикл начинается в понедельник.',
      '<div class="cyTabs"><button data-try="a" aria-pressed="true">Неделя А</button><button data-try="b" aria-pressed="false">Неделя Б</button></div><p id="tryTime">Пн　08:30 · Математика</p>'],
    ['night','Посмотри, как идёшь','В «Допусках» задай мечту и выбери дела для первой главы. Ниже раскрой карту дисциплины. Выбери показатель и нажми на день. Чем ярче квадрат, тем выше результат. Пустая ячейка означает, что данных нет.',
      '<div class="learnActions"><button data-go="plan">Настроить планер</button><button data-go="map">Открыть карту</button></div>']
  ]
  let i=0
  function paint(){
    const [image,title,text,demo]=steps[i]
    dlg.innerHTML=`<div class="learnArt" style="--learn:url('arima-${image}.webp')"><small>ARIMA　/　${i+1} ИЗ ${steps.length}</small><h2 id="arima-tutorial-title">${title}</h2></div>
      <div class="learnContent"><div class="learnTrack"><i style="width:${100*(i+1)/steps.length}%"></i></div>
      <p>${text}</p><small>Пример · не влияет на прогресс</small><div class="learnDemo">${demo}</div>
      <div id="arima-tutorial-controls"><button data-action="close">Закрыть</button>${i?'<button data-action="back">Назад</button>':''}<button data-action="next">${i+1===steps.length?'Готово':'Далее →'}</button></div></div>`
    dlg.scrollTop=0
    if(dlg.open)dlg.querySelector('[data-action=next]').focus({preventScroll:true})
  }
  dlg.addEventListener('change',e=>{
    if(e.target.id==='tryTask')get('.learnCheck small').textContent=e.target.checked?'1 из 1':'0 из 1'
  })
  dlg.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    const {action,go}=button.dataset,attempt=button.dataset.try
    if(action==='close'||action==='next'&&i===steps.length-1)return dlg.close()
    if(action){i+=action==='back'?-1:1;paint();return}
    if(attempt==='pause')get('.learnDemo').innerHTML='<p>Хочу высыпаться перед парами.</p><button data-try="ok">Желание прошло</button>'
    if(attempt==='ok')get('.learnDemo').textContent='Отметка принята. Таймер сам её не ставит.'
    if(attempt==='a'||attempt==='b'){
      dlg.querySelectorAll('[data-try]').forEach(x=>x.setAttribute('aria-pressed',String(x===button)))
      get('#tryTime').textContent=attempt==='a'?'Пн　08:30 · Математика':'Пн　12:00 · История'
    }
    if(go){
      dlg.close()
      window.arimaTutorialSwitchView?.(go==='map'?'ranks':'settings')
      requestAnimationFrame(()=>requestAnimationFrame(()=>jump(go==='map'?'#yearMap':'.planGroup')))
    }
  }
  const start=()=>{i=0;paint();if(!dlg.open)dlg.showModal()}
  window.openArimaTutorial=start
  get('#arima-repeat-tutorial').onclick=start
  const head=document.createElement('div')
  head.id='systemTools'
  head.innerHTML=`<input type="search" aria-label="Поиск по настройкам" placeholder="Найти настройку…" autocomplete="off">
    <div><button data-fast=".planGroup">Планер</button><button data-fast=".habitManagementGroup">Привычки</button><button data-fast="#sceneSwitch">Атмосфера</button><button data-fast="help">Обучение</button></div>
    <small role="status" hidden>Ничего не найдено. Попробуй «планер» или «звук».</small>`
  root.before(head)
  const field=head.querySelector('input')
  const rows=()=>[...root.children].filter(g=>g.matches('details.settingsGroup'))
  function filter(){
    const q=field.value.trim().toLowerCase().replaceAll('ё','е')
    for(const g of rows()){
      const text=[...g.querySelectorAll('summary b,.settingsGroupTitle,.settingsHead,.toggleText b,label,h3,button')].map(e=>e.textContent).join(' ')
      const extra=g.matches('.planGroup')?'планер учеба расписание пара пары неделя недели а б повторы время':g.matches('.habitManagementGroup')?'свобода срыв трекер':g.matches('.dataGroup')?'импорт экспорт копия':''
      g.classList.toggle('sysFiltered',!!q&&!(text+' '+extra).toLowerCase().replaceAll('ё','е').includes(q))
    }
    head.querySelector('small').hidden=!q||rows().some(g=>!g.classList.contains('sysFiltered')&&g.getClientRects().length)
  }
  function jump(selector){
    field.value='';filter()
    const target=get(selector)
    if(!target)return
    for(let n=target;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true
    requestAnimationFrame(()=>target.scrollIntoView({block:'start'}))
  }
  head.onclick=e=>{
    const s=e.target.closest('button')?.dataset.fast
    if(!s)return
    if(s==='help')start()
    else if(s==='#sceneSwitch')get(s)?.click()
    else jump(s)
  }
  field.oninput=filter
  field.onkeydown=e=>{
    if(e.key==='Escape'){field.value='';filter()}
    if(e.key==='Enter'){
      e.preventDefault()
      const g=rows().find(g=>!g.classList.contains('sysFiltered')&&g.getClientRects().length)
      if(g){g.open=true;g.scrollIntoView({block:'start'})}
    }
  }
  window.arimaArrangeSettings=()=>{
    const order=['.planGroup','.habitManagementGroup','.dayGroup','#stPreferences','.rankGroup','.lifeToolsGroup','#v68Group','#v68Group2','#arima-help-settings','.dataGroup']
    for(const group of rows()){
      const n=order.findIndex(s=>group.matches(s))
      group.style.setProperty('order',n<0?'7':String(n),'important')
    }
    if(field.value)filter()
  }
  window.arimaArrangeSettings()
  window.addEventListener('arima:account-ready',()=>{
    if(dlg.open)dlg.close()
    field.value='';filter()
  })
})()
