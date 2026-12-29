/* The tour runs on examples only. It never writes to the profile. */
(()=>{
  'use strict'
  const get=selector=>document.querySelector(selector)
  const root=get('#view-settings .settingsGroups')
  const help=document.createElement('details')
  help.id='arima-help-settings'
  help.className='settingsGroup tutorialSettingsGroup'
  help.innerHTML=`<summary><span class="settingsGroupIcon">?</span><span class="settingsGroupTitle"><b>Обучение</b><span>От первого дела до своей системы · 14 шагов</span></span><span class="settingsGroupArrow">›</span></summary>
    <div class="cyHelp"><button id="arima-repeat-tutorial" type="button">Пройти обучение</button><small>Без изменений в твоих делах, привычках и званиях.</small></div>`
  root.append(help)
  const dlg=document.createElement('dialog')
  dlg.id='arima-tutorial-spot'
  dlg.setAttribute('aria-labelledby','arima-tutorial-title')
  document.body.append(dlg)
// Navigate the real interface. The exercises below live only inside the dialog.
  dlg.setAttribute('aria-describedby','tourCopy')
  const steps=[
    ['tasks','#hMast','Мой день','Для чего нужна ARIMA',
     'Выбери одно дело, которое приближает тебя к цели. Разбей его на шаги и отмечай сделанное. В «Отказах» следи за привычкой, которая мешает. Начни с выбора цели для примера.',
     ['Скопить на поездку','Подготовиться к экзамену'],'Пример готов. Дальше покажу, как превратить цель в действие.'],
    ['tasks','#hAdd','Операции','Запиши первое действие',
     'Внизу списка есть строка для нового дела. Укажи, что именно сделаешь, и нажми плюс. В примере выбери действие, которое можно закончить сегодня.',
     ['Попробовать стать лучше','Конкретное дело'],['Звучит как желание. Выбери второй вариант, чтобы было понятно, когда ставить галочку.','Дело добавлено в пример. Настоящий список остался без изменений.']],
    ['tasks','.taskPanel .hSection','Операции','Открой дело и добавь шаги',
     'Нажми на название дела, чтобы войти внутрь. Кнопка «+» добавляет шаг. Кружок слева завершает дело со всеми шагами. Нажми на два кружка по очереди.',
     ['Подготовить','Сделать'],'Два шага из двух. Стрелка в карточке вернёт тебя к списку.'],
    ['tasks','.taskPanel .hSection','Операции','Выбери главное на день',
     'В строке дела нажми «⋯» и выбери «Сделать главной». Красная метка покажет, с чего начать. Выбор действует на эту дату. После выполнения подсветка перейдёт к следующему делу.',
     ['⋯  Меню дела'],'Сделать главной'],
    ['tasks','#hNewHabit','Отказы','Заметь, что мешает',
     'Нажми плюс в «Отказах». Назови привычку и запиши, зачем хочешь от неё отказаться. Например, «Лента перед сном» и «Хочу просыпаться отдохнувшим». Выбери замену для примера.',
     ['Оставить телефон на кухне','Почитать 10 минут'],'План готов. Когда потянет открыть ленту, у тебя уже есть другое действие.'],
    ['tasks','#dayModeStrip','Отказы','Различай желание и срыв',
     'Нажми на название привычки, если тянет сорваться. Там можно взять паузу. Щит нужен, если срыв уже произошёл. Потренируйся поставить и отменить отметку.',
     ['Отметить срыв'],'Отменить отметку'],
    ['tasks','#hWeek','Мой день','Проверь итог дня',
     'Чистый день зависит от правил в «Системе». Если включены дела и отказы, закрой все дела и проведи день без срывов. Проверь пример. Один срыв не стирает предыдущие дни.',
     ['Дела 2 / 3','Без срывов ✓'],'Чистый день засчитан в примере.'],
    ['settings','.planGroup summary','Система · Планер','Настрой повторяющиеся дела',
     'Открой день недели в планере. Добавь название и время, при желании шаги. Нажми «Сделать главной» под временем и «Сохранить день». Ручной выбор на конкретную дату будет важнее шаблона.',
     ['Сделать главной'],'Теперь у каждого такого понедельника есть главное дело.'],
    ['settings','#cycleOn','Система · Планер','Раздели недели А и Б',
     'Включи «Чередовать А и Б» и укажи любую дату из недели А. Недели сменяются по понедельникам. У каждой своё время и главное дело. Нажми на Б, потом вернись к А.',
     ['Неделя А','Неделя Б'],['Пн · 08:30 · Математика','Пн · 12:00 · История']],
    ['ranks','#dreamHero','Допуски','Держи цель перед глазами',
     'Нажми на баннер мечты, затем «Изменить». Укажи название, зачем это тебе и, если хочешь, свою картинку. Выбери пример, чтобы увидеть связь с делом.',
     ['Моя поездка','Моя учёба'],['Япония · Сегодня отложу первые 500 ₽.','Сдать экзамен · Сегодня решу три задачи.']],
    ['ranks','#rankGrid','Допуски','Создай своё первое звание',
     'У нового профиля нет готовых званий и фотографий. Выбери «Создать звание» или открой «Система → Звания». Назови его, задай число чистых дней и придумай награду. Попробуй добрать последний день.',
     ['Засчитать третий день'],'3 / 3 · Первое звание открыто. Награда в примере — вечер в кино.'],
    ['specialops','#view-specialops .pageHead','Походы','Собери большую цель',
     'Поход нужен для цели с отдельным сроком. Например, прочитать книгу за месяц. В походе отслеживай весь объём, а в делах на день оставь один понятный шаг.',
     ['Прочитать 10 страниц'],'10 из 300 страниц. До конца осталось 290.'],
    ['settings','#arima-help-settings summary','Система','Сохрани важное',
     'Приложение хранит списки за сегодня и 13 предыдущих дней. Затем остаются только итоги. Будущие дела и шаблоны сохраняются. Если нужны старые тексты, заранее сделай экспорт JSON в настройках. Здесь же внизу можно повторить обучение.',
     ['Где мои данные?'],'В «Системе» найди «Данные». Экспорт сохраняет текущий профиль в файл.'],
    ['tasks','#hAdd','Мой день','Теперь твой ход',
     'Начни с одного настоящего дела. Введи его в строку под списком и поставь галочку, когда закончишь. Остальное можно настроить позже.',
     [],'']
  ]
  let i=0,goal=0,session=null,anchor=null,frame=0
  const screen=()=>get('.view.active')?.id.replace('view-','')||'tasks'
  const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.body.classList.contains('no-motion')
  const go=view=>{if(screen()!==view)get('.navBtn[data-view="'+view+'"]')?.click()}
  function locate(){
    if(!session||!dlg.open)return
    const box=dlg.querySelector('.tourCard'),ring=dlg.querySelector('.tourRing')
    let target=anchor
    if(!target?.getClientRects().length)target=get('.view.active .pageHead')||get('.view.active')
    if(!target)return
    const mobile=innerWidth<800
    const main=get('.main'),bounds=main.getBoundingClientRect()
    const maxY=Math.min(innerHeight,bounds.bottom)
    const area=mobile?Math.max(92,maxY-box.offsetHeight-18):maxY-bounds.top
    const top=mobile?Math.max(8,Math.min(bounds.top+8,area/3)):bounds.top+12
    const before=target.getBoundingClientRect()
    const mid=mobile?(top+area)/2:top+area*.37
    main.scrollTop+=before.top+Math.min(before.height,84)/2-mid
    const b=target.getBoundingClientRect()
    const x=Math.max(6,b.left-5),y=Math.max(5,b.top-5)
    const width=Math.min(innerWidth-x-6,b.width+10),height=Math.min(mobile?area-y:innerHeight-y-6,b.height+10,146)
    ring.hidden=height<12||width<12
    Object.assign(ring.style,{left:x+'px',top:y+'px',width:width+'px',height:Math.max(0,height)+'px'})
    if(!mobile){
      const topChoice=y+height+14
      box.style.top=Math.max(12,Math.min(innerHeight-box.offsetHeight-12,topChoice+box.offsetHeight<=innerHeight?topChoice:y-box.offsetHeight-16))+'px'
    }else box.style.removeProperty('top')
  }
  function position(){
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(locate)
  }
  function paint(){
    const [view,selector,section,title,text,choices]=steps[i]
    go(view)
    if(view==='settings'){
      const d=get(i===12?'#arima-help-settings':'.planGroup')
      if(d)d.open=true
    }
    anchor=get(selector)
    let labels=[...choices]
    if(i===1)labels[1]=goal?'Решить три задачи':'Отложить 500 ₽'
    if(i===2)labels=goal?['Открыть сборник','Решить три задачи']:['Проверить баланс','Перевести 500 ₽ в копилку']
    const buttons=labels.map((label,j)=>'<button type="button" data-try="'+j+'" aria-pressed="'+(i===8&&j===0)+'">'+(i===2?'○　':'')+label+'</button>').join('')
    const extra=i===7?'Пн · 08:30　Утренняя прогулка':i===10?'2 / 3 чистых дней':i===3?(goal?'Решить три задачи':'Отложить 500 ₽'):''
    dlg.innerHTML='<div class="tourRing" aria-hidden="true"></div><section class="tourCard"><div class="tourTop"><span>'+section+'</span><span>'+(i+1)+' / '+steps.length+'</span></div>'+
      '<div class="learnTrack"><i style="width:'+100*(i+1)/steps.length+'%"></i></div>'+
      '<div class="tourBody"><h2 id="arima-tutorial-title">'+title+'</h2><p id="tourCopy">'+text+'</p>'+
      (buttons?'<section class="tourDemo"><small>ПРИМЕР · БЕЗ СОХРАНЕНИЯ</small>'+(extra?'<strong>'+extra+'</strong>':'')+'<div class="tourButtons">'+buttons+'</div><output role="status">'+(i===8?steps[i][5][0]:'')+'</output></section>':'')+
      '</div><div id="arima-tutorial-controls"><button data-action="close">Закрыть</button>'+(i?'<button data-action="back">Назад</button>':'')+'<button data-action="next">'+(i===steps.length-1?'К делам':'Далее →')+'</button></div></section>'
    if(!dlg.open)dlg.showModal()
    dlg.querySelector('[data-action=next]').focus({preventScroll:true})
    locate();position()
    if(motion())dlg.querySelector('.tourBody').animate([{opacity:.55,transform:'translateX(9px)'},{opacity:1,transform:'none'}],{duration:165,easing:'ease-out'})
  }
  function attempt(button){
    const j=Number(button.dataset.try),buttons=[...dlg.querySelectorAll('[data-try]')],result=dlg.querySelector('output')
    const answer=steps[i][5]
    let message=Array.isArray(answer)?answer[j]:answer
    if(i===0)goal=j
    if(i===2){
      const checked=button.getAttribute('aria-pressed')!=='true'
      button.setAttribute('aria-pressed',String(checked))
      button.textContent=(checked?'✓':'○')+button.textContent.slice(1)
      const n=buttons.filter(b=>b.getAttribute('aria-pressed')==='true').length
      if(n!==2)message='Шаги · '+n+' из 2'
    }else{
      const pressed=button.getAttribute('aria-pressed')==='true'
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
      if(i===3){
        if(!pressed){button.textContent=answer;message='Выбери пункт в открывшемся меню.'}
        else {button.textContent='✓ Главное дело';button.disabled=true;message='Выбор на сегодня. Завтра снова действует планер.'}
      }
      if(i===5){
        button.textContent=pressed?'Отметить срыв':answer
        button.setAttribute('aria-pressed',String(!pressed))
        message=pressed?'Отметка снята.':'Срыв записан в примере. Нажми ещё раз, чтобы отменить.'
      }
      if(i===6){
        const good=j===0
        buttons.forEach((b,k)=>{b.setAttribute('aria-pressed',String(good));b.textContent=k===0?(good?'Дела 3 / 3':'Дела 2 / 3'):'Без срывов ✓'})
        if(!good)message='Привычки в порядке. Осталось закрыть одно дело.'
      }
      if(i===7){button.textContent='✓ Главное дело';button.disabled=true}
      if(i===10||i===11){button.disabled=true;button.textContent=i===10?'✓ 3 из 3':'✓ 10 страниц';if(i===10)dlg.querySelector('.tourDemo strong').textContent='Первое звание'}
    }
    result.textContent=message
    position()
  }
  function finish(done=false){
    if(!session)return
    const prev=session;session=null;cancelAnimationFrame(frame)
    if(dlg.open)dlg.close()
    if(prev.owner!==window.__arimaUserId)return
    prev.groups.forEach(([el,open])=>{if(el.isConnected)el.open=open})
    field.value=prev.query;filter()
    go(done?'tasks':prev.view)
    get('.main').scrollTop=done?0:prev.scroll
    if(!done&&prev.focus?.isConnected)prev.focus.focus({preventScroll:true})
  }
  dlg.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    if(button.hasAttribute('data-try'))return attempt(button)
    const action=button.dataset.action
    if(action==='close')return finish()
    if(action==='next'&&i===steps.length-1)return finish(true)
    i+=action==='back'?-1:1
    paint()
  }
  dlg.addEventListener('cancel',e=>{e.preventDefault();finish()})
  dlg.addEventListener('close',()=>{if(!dlg.open)finish()})
  window.addEventListener('resize',()=>{if(session)position()})
  const start=()=>{
    if(session||!window.__arimaUserId)return
    session={owner:window.__arimaUserId,view:screen(),scroll:get('.main').scrollTop,focus:document.activeElement,query:field.value,groups:rows().map(g=>[g,g.open])}
    field.value='';filter()
    i=0;goal=0;paint()
    window.arimaCloudBridge.tourSeen()
  }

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
      const text=[...g.querySelectorAll('summary b,.settingsGroupTitle,.settingsHead,.toggleText b,label,h3,button,.settingsNote')].map(e=>e.textContent).join(' ')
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
    const order=['.planGroup','.habitManagementGroup','.dayGroup','#stPreferences','.rankGroup','.lifeToolsGroup','#v68Group','#v68Group2','.dataGroup','#arima-help-settings']
    for(const group of rows()){
      const n=order.findIndex(s=>group.matches(s))
      group.style.setProperty('order',n<0?'7':String(n),'important')
    }
    if(field.value)filter()
  }
  window.arimaArrangeSettings()
  window.addEventListener('arima:account-ready',()=>{
    if(session?.owner!==window.__arimaUserId){session=null;if(dlg.open)dlg.close()}
    field.value='';filter()
    if(window.__arimaUserId&&window.arimaCloudBridge?.tourPending)start()
  })
})()
