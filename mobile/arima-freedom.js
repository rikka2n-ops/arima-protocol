/* ARIMA web • The existing day ledger and rank engine remain authoritative. */
window.createArimaFreedom = function createArimaFreedom(api) {
  'use strict'
  const root=document.documentElement
  const get=selector=>document.querySelector(selector)
  const esc=value=>api.esc(String(value??''))
  const el=(name,cls,content)=>{
    const node=document.createElement(name)
    node.className=cls
    if(content!==undefined)node.textContent=content
    return node
  }
  const motion=()=>api.state.v54.motion!==false&&!matchMedia('(prefers-reduced-motion: reduce)').matches
  const day=get('.sideDayPicker'),hub=get('#view-tasks')
  const header=get('.topbar')
  const trigger=document.createElement('button')
  trigger.id='sceneSwitch'
  trigger.type='button'
  trigger.title='Атмосфера и сравнение'
  trigger.setAttribute('aria-label','Атмосфера и сравнение')
  trigger.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 16h18M5 20h14M3 11l1 .5M6 5l1 1m5-4v2m6 1-1 1m4 5-1 .5M7 16a5 5 0 1 1 10 0"/></svg><span>Атмосфера</span>'
  header.insertBefore(trigger,get('#stFind')||get('.topActions'))
  const dialog=document.createElement('dialog')
  dialog.id='sceneOptions'
  dialog.setAttribute('aria-labelledby','sceneHead')
  document.body.appendChild(dialog)
  const icon=`<svg width="35" height="27" viewBox="0 0 46 36" fill="#fa473c"><path d="M1 34 21 2h10L11 34zM16 34 32 9l4 9-10 16zM31 34l7-11 6 11z"/></svg>`
  const logo=document.createElement('i');logo.id='sceneLogo';logo.innerHTML=icon;get('.brand').prepend(logo)
  const artBoard=document.createElement('div')
  artBoard.id='mobileIllustration'
  artBoard.innerHTML='<div class="season"></div><b></b>'
  hub.prepend(artBoard)
  const subtitle=document.createElement('span');subtitle.className='season';day?.appendChild(subtitle)
  function snow(e){
   const dust=document.createElement('div')
   dust.className='winterDust';dust.setAttribute('aria-hidden','true')
   dust.innerHTML=Array.from({length:14},(_,i)=>`<i style="left:${i*41%111}%;animation-duration:${6+i%7}s;animation-delay:-${(i*5.7)%13}s;opacity:${.16+i%5*.08};width:${i%3+1}px"></i>`).join('')
   e.appendChild(dust)
  }
  snow(artBoard);if(day)snow(day)
  const scenes=[['auto','Авто'],['dawn','Утро'],['desk','Окно'],['home','Закат'],['night','Ночь'],['sky','Свобода']]
  const opts=()=>api.state.v54.scenery||{}
  const enabled=()=>opts().enabled!==false
  let currentArc=1, owner, lastDay, lastStatus, lastClosed='', finalTimer, finalOpen=false
  let waiting=null, clock=0, sound, wind, soundLevel
  const lightBars=[day,artBoard].filter(Boolean).map(target=>{
    const bar=el('div','cityLights')
    bar.setAttribute('aria-hidden','true')
    target.append(bar)
    return bar
  })
  function portrait(img,rank){
    if(!img)return
    const src=img.getAttribute('src')||''
    const stock=!src||/^(\.\/)?assets\/(rank-\d+|arima-profile|arima-app-icon)\.png$/.test(src)
    if(!stock||!enabled()||opts().hero===false){
      img.removeAttribute('data-stage')
      return
    }
    const ranks=api.state.ranks
    const earned=api.state.v54.rankCareer?.unlockedIds||[]
    const index=rank?ranks.indexOf(rank):ranks.findIndex(r=>r.id===api.state.v54.equippedRankId)
    const n=index>=0?index:Math.max(0,earned.length-1)
    const stage=Math.min(4,1+Math.floor(n*4/Math.min(18,Math.max(1,ranks.length))))
    img.dataset.stage=String(stage)
  }
  function scene(status=api.status(api.day)){
    const d=api.day, today=api.today(), t=status.tasks
    const total=t.roots.length, done=t.doneCount, ratio=total?done/total:0
    const perfect=t.done&&status.done&&!status.habitSlip&&d<=today
    const level=ratio===1?'night':ratio>=.75?'lights':ratio>=.5?'home':ratio>=.25?'morning':'dawn'
    const hour=new Date().getHours()
    const timeFilm=hour<5||hour>=21?'night':hour<9?'dawn':hour<17?'sky':'home'
    const auto=api.detail?'desk':perfect?'sky':d===today?timeFilm:level
    const light=perfect?1:Math.round(ratio*75)/100
    root.style.setProperty('--j-shade',String(.4-.37*light))
    root.style.setProperty('--j-glow',String(light))
    root.toggleAttribute('data-j-perfect',perfect)
    // Stable per date, with a single quiet accent on occasional days.
    const seed=Math.floor(Date.parse(today+'T00:00:00Z')/86400000)
    const weather=motion()&&enabled()&&opts().rare!==false&&today===d&&seed%5===0
    const effect=weather?['rain','feather','star'][Math.floor(seed/5)%3]:''
    if(root.dataset.jWeather!==effect)root.dataset.jWeather=effect
    const selected=scenes.find(([id])=>id===opts().art)?.[0]||'auto'
    const film=selected==='auto'?auto:selected
    if(root.dataset.film!==film)root.dataset.film=film
    const count=api.distance(api.start(),d)+1
    const date=count>0?'День '+count:'До начала арки'
    const caption=api.detail?'В фокусе':perfect?'Чистый день':t.done?'Дела закрыты':
      total&&total-done===1?'Одно дело':d>today?'План на день':
      api.state.v70?.campaignTitle||api.state.v54.campaignTitle||'Путь к свободе'
    subtitle.textContent=date+'　/　'+caption
    artBoard.querySelector('b').textContent=caption
    artBoard.querySelector('.season').textContent='Арка '+api.roman(currentArc)+'　/　'+date
    for(const bar of lightBars){
      // A discrete new light for every task, up to 60 lamps in a very large list.
      const count=Math.min(total,60)
      const lit=Math.ceil(ratio*count)
      if(bar.dataset.lights===count+':'+lit)continue
      bar.dataset.lights=count+':'+lit
      while(bar.children.length>count)bar.lastChild.remove()
      for(let i=0;i<count;i++){
        if(!bar.children[i]){
          const lamp=el('i','')
          lamp.style.left=(43+((i*37+9)%50))+'%'
          lamp.style.bottom=(6+((i*17+2)%22))+'%'
          bar.append(lamp)
        }
        bar.children[i].classList.toggle('lit',i<lit)
      }
    }
  }
  function apply(){
    root.toggleAttribute('data-winter',enabled())
    root.toggleAttribute('data-compact-scene',!!opts().compact)
    root.toggleAttribute('data-winter-snow',opts().snow!==false)
    trigger.setAttribute('aria-pressed',String(enabled()))
    portrait(get('#rankRailAvatar'))
    portrait(get('#rankHeroAvatar'),api.state.ranks.find(r=>r.code===get('#rankHeroCode')?.textContent))
    scene()
  }
  function updateOptions(change){
    api.state.v54.scenery={...opts(),...change}
    api.save()
    apply()
  }
  function audioContext(){
    if(!sound)sound=new (window.AudioContext||window.webkitAudioContext)()
    if(sound.state==='suspended')sound.resume().catch(()=>{})
    return sound
  }
  function clickSound(){
    if(!enabled())return false
    if(api.state.v54.sound===false)return true
    try{
      const ctx=audioContext(), start=ctx.currentTime
      for(const [delay,freq] of [[0,980],[.026,540]]){
        const o=ctx.createOscillator(),gain=ctx.createGain()
        o.type='triangle'
        o.frequency.setValueAtTime(freq,start+delay)
        o.frequency.exponentialRampToValueAtTime(175,start+delay+.036)
        gain.gain.setValueAtTime(.052,start+delay)
        gain.gain.exponentialRampToValueAtTime(.0001,start+delay+.046)
        o.connect(gain).connect(ctx.destination)
        o.start(start+delay);o.stop(start+delay+.05)
      }
    }catch{}
    return true
  }
  function breeze(on){
    if(wind){wind.stop();wind=null}
    if(!on)return
    try{
      const ctx=audioContext(), buf=ctx.createBuffer(1,ctx.sampleRate*6,ctx.sampleRate)
      const data=buf.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
      const filter=ctx.createBiquadFilter()
      filter.type='lowpass';filter.frequency.value=310
      wind=ctx.createBufferSource();wind.buffer=buf;wind.loop=true
      soundLevel=ctx.createGain();soundLevel.gain.value=.12
      wind.connect(filter).connect(soundLevel).connect(ctx.destination)
      wind.start()
    }catch{wind=null}
  }
  const closeBtn='<button type="button" data-choice="close" aria-label="Закрыть">×</button>'
  function panel(mode,label,content){
    dialog.dataset.mode=mode
    dialog.innerHTML='<div class="asHead"><h2 id="sceneHead">'+esc(label)+'</h2>'+closeBtn+'</div>'+content
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=0
  }
  function settings(){
    const pref=opts(),on=enabled()
    const toggle=(key,label,value)=>`<label>${label}<input type="checkbox" data-pref="${key}" ${value?'checked':''}></label>`
    panel('settings','Атмосфера',`
      <div class="asPair"><button data-choice="old" aria-pressed="${!on}">Оригинал</button><button data-choice="new" aria-pressed="${on}">Путь к свободе</button></div>
      <div class="asCards">${scenes.map(([id,label])=>`<button data-choice="${id}" aria-pressed="${on&&(pref.art||'auto')===id}" style="--still:url('arima-${id==='auto'?'face-3':id}.webp')">${label}</button>`).join('')}</div>
      <p>В режиме «Авто» сцена следует за временем суток. Каждое дело добавляет свет, а идеальный день открывает светлую версию города.</p>
      ${toggle('compact','Компактная панель дня',pref.compact)}
      ${toggle('hero','Развитие героя',pref.hero!==false)}
      ${toggle('snow','Снег',pref.snow!==false)}
      ${toggle('rare','Редкие явления',pref.rare!==false)}
      ${toggle('final','Финальная сцена дня',pref.final!==false)}
      ${toggle('sound','Звуки ARIMA',api.state.v54.sound!==false)}
      ${toggle('wind','Шум ветра до выхода',!!wind)}
      <p>Личные портреты званий всегда в приоритете.</p>`)
  }
  trigger.addEventListener('click',()=>{if(api.owner)settings()})
  dialog.addEventListener('change',e=>{
    if(!api.owner||api.owner!==owner)return
    const k=e.target.dataset.pref
    if(!k)return
    const val=e.target.checked
    if(k==='wind'){breeze(val);e.target.checked=!!wind;return}
    if(k==='sound'){api.state.v54.sound=val;api.save();if(val)clickSound();return}
    updateOptions({[k]:val})
  })

  // A pause is a private timer for this device. Only explicit confirmations count.
  const key=()=> 'arima-pause-v1:'+api.owner
  const daysText=n=>n+' '+api.word(n)
  const byId=id=>api.state.habits.find(h=>String(h.id)===String(id))
  const nowHabits=()=>api.state.habits.filter(h=>api.active(h,api.today()))
  let selectedHabit=null
  function saveTimer(next){
    waiting=next
    try{
      if(next)sessionStorage.setItem(key(),JSON.stringify(next))
      else sessionStorage.removeItem(key())
    }catch{}
    clearInterval(clock)
    tick()
    if(next)clock=setInterval(tick,1000)
  }
  function tick(){
    const remaining=waiting?Math.max(0,Math.ceil((waiting.until-Date.now())/1000)):0
    const text=remaining?Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):''
    const btn=get('#pauseNow')
    if(btn)btn.textContent=waiting?(text||'Как ты?'):'Меня тянет'
    const timer=get('#pauseTime')
    if(timer&&dialog.open)timer.textContent=text||'Как ты сейчас?'
    const postpone=get('#pauseAgain')
    if(postpone)postpone.hidden=remaining>0
    if(!remaining)clearInterval(clock)
  }
  function history(h,until){
    const from=[h.startedOn,api.state.v54.freedomChallenge?.startDay||api.start(),
      h.activationAt?api.dayFromMs(h.activationAt):''].filter(Boolean).sort().pop()
    const slips=h.slipDays.filter(d=>d>=from&&d<=until).sort()
    let record=0, anchor=from
    for(const slip of slips){
      record=Math.max(record,api.distance(anchor,slip))
      anchor=api.shift(slip,1)
    }
    const current=Math.max(0,api.distance(anchor,until)+1)
    const clean=Math.max(0,api.distance(from,until)+1-slips.length)
    const minutes=clean*(h.minutesLost||0)
    const time=(minutes>=60?Math.floor(minutes/60)+' ч ':'')+(minutes%60?minutes%60+' мин':minutes?'':'0 мин')
    return {current,record:Math.max(record,current),slips,clean,time}
  }
  function habits(box,active,slips){
    const today=api.day===api.today()
    const head=box.querySelector('.battleHead')
    const title=head.querySelector('.battleTitle')
    if(!active.length)return
    const canPause=today&&active.length
    const row=el('div','freedomHead')
    head.before(row)
    row.append(head)
    title.textContent='Свобода'
    const label=api.day<=api.today()?(active.length-slips)+' / '+active.length:'План'
    title.append(el('span','freeCount',label))
    if(today&&box.classList.contains('collapsed')===false){
      const streak=Math.min(...active.map(h=>history(h,api.day).current))
      const foot=el('div','freedomFoot',daysText(streak)+' без срывов по всем активным привычкам')
      box.append(foot)
    }
    head.setAttribute('aria-label','Трекер вредных привычек · '+label)
    if(canPause){
      const pause=el('button','pauseNow','Меня тянет')
      pause.type='button';pause.id='pauseNow'
      pause.addEventListener('click',()=>chooseHabit())
      row.append(pause)
      tick()
    }
    box.querySelectorAll('.battleRow').forEach((item,index)=>{
      const h=active[index]
      if(!h)return
      const info=history(h,api.day>api.today()?api.today():api.day)
      const photo=item.querySelector('.battleAvatar')
      if(photo){
        const picker=el('button','jHabitPhoto')
        picker.type='button'
        picker.title='Изменить аватар · '+h.title
        picker.setAttribute('aria-label',picker.title)
        photo.className='jHabitImage'
        photo.alt=''
        photo.width=36;photo.height=36
        photo.before(picker);picker.append(photo)
        picker.onclick=()=>openHabitModal(h.id)
      }
      const mid=item.querySelector('.battleMid')
      const detail=el(today?'button':'div','freedomInfo')
      detail.append(el('b','',h.title),el('small','',h.minutesLost?'≈ '+info.time.trim()+' свободно':'Рекорд · '+daysText(info.record)))
      if(today){
        detail.type='button'
        detail.setAttribute('aria-label',h.title+' · Открыть историю и поддержку')
        detail.onclick=()=>chooseHabit(h.id)
      }
      mid.replaceWith(detail)
      const streak=item.querySelector('.battleStreak')
      streak.textContent=api.day>api.today()?'—':daysText(info.current)
      item.querySelector('.battleTaskCheck').setAttribute('aria-label',
        (api.slipped(h,api.day)?'Снять отметку о срыве':'Зафиксировать срыв')+' · '+h.title)
    })
  }
  function chooseHabit(id){
    const list=nowHabits()
    if(!list.length||!api.owner)return
    if(waiting&&!list.some(h=>String(h.id)===String(waiting.id)))saveTimer(null)
    const h=list.find(x=>String(x.id)===String(waiting?.id??id))||list[0]
    selectedHabit=h.id
    const info=history(h,api.today())
    const why=h.reason||api.state.v54.journey?.why||api.state.v54.purposeWhy
    const alt=h.replacement||api.state.v64?.rules?.[h.id]||'Отойди от того, что тебя тянет. Налей воды и пройдись.'
    const next=api.status(api.today()).tasks.roots.find(t=>!api.taskTreeDone(t))
    panel('pause','Меня тянет',`
      <div class="pauseArt"><b>Дай себе паузу.</b><span>Выбери следующее действие.</span></div>
      ${list.length<2||waiting?`<h3>${esc(h.title)}</h3>`:`<select aria-label="Привычка" id="pauseSelect">${list.map(x=>`<option value="${esc(x.id)}" ${x===h?'selected':''}>${esc(x.title)}</option>`).join('')}</select>`}
      <div class="pauseStats"><span>Сейчас<b>${daysText(info.current)}</b></span><span>Рекорд<b>${daysText(info.record)}</b></span><span>Справился<b>${h.resisted||0}</b></span></div>
      ${h.minutesLost?`<p>Вернулось ≈ ${info.time} · ${info.clean} дн. × ${h.minutesLost} мин. Оценка по дням без срыва с начала отслеживания.</p>`:''}
      <p class="jAlt">${esc(alt)}</p>
      ${why?`<blockquote>${esc(why)}</blockquote>`:''}
      <details class="pauseWhy"><summary>Причина, замена и время</summary>
        <textarea id="pauseWhy" rows="2" maxlength="240" aria-label="Моя причина" placeholder="Я хочу вернуть себе…">${esc(h.reason)}</textarea>
        <textarea id="jAlt" rows="2" maxlength="160" aria-label="Действие на замену" placeholder="Что сделаю вместо этого">${esc(h.replacement)}</textarea>
        <label>Минут в день раньше <input id="jMinutes" type="number" min="0" max="1440" placeholder="0" value="${Number(h.minutesLost)||''}"></label>
        <button data-choice="reason">Сохранить</button>
      </details>
      ${waiting?'<strong id="pauseTime" role="timer"></strong><p>Пауза продолжится, если закрыть окно. Отметь сам, когда желание пройдёт.</p>':''}
      <div class="pauseActions">
        <button data-choice="delay" class="showRank" id="pauseAgain">${waiting?'Ещё 10 минут':'Отложить на 10 минут'}</button>
        ${next?`<button data-choice="doTask">Заняться делом · ${esc(next.title)}</button>`:''}
        <button data-choice="resisted">Я удержался</button>
        ${api.day===api.today()?`<button data-choice="slip" class="dimAction">${api.slipped(h,api.today())?'Снять отметку о срыве':'Отметить срыв'}</button>`:''}
        ${waiting?'<button data-choice="stop" class="dimAction">Завершить без отметки</button>':''}
      </div>
      <details class="pauseWhy"><summary>История срывов · ${info.slips.length}</summary>
        <p>${info.slips.length?info.slips.slice().reverse().map(esc).join(' · '):'Срывов за этот период нет.'}</p>
      </details>`)
    const select=get('#pauseSelect')
    if(select)select.onchange=()=>chooseHabit(select.value)
    tick()
  }
  function pauseAction(action){
    const h=byId(selectedHabit)
    if(!h||!api.active(h,api.today())){dialog.close();return}
    if(action==='reason'){
      h.reason=get('#pauseWhy').value.trim().slice(0,240)
      h.replacement=get('#jAlt').value.trim().slice(0,160)
      h.minutesLost=Math.min(1440,Math.max(0,Math.round(Number(get('#jMinutes').value)||0)))
      api.refresh()
      api.save();chooseHabit(h.id)
    }else if(action==='slip'){
      saveTimer(null);dialog.close();api.slipToday(h.id)
    }else if(action==='delay'){
      saveTimer({id:h.id,until:Date.now()+600000})
      chooseHabit(h.id)
    }else if(action==='doTask'){
      const task=api.status(api.today()).tasks.roots.find(t=>!api.taskTreeDone(t))
      dialog.close()
      if(task)api.openTask(task.id)
    }else if(action==='resisted'||action==='stop'){
      saveTimer(null)
      dialog.close()
      if(action==='resisted'){
        h.resisted=(h.resisted||0)+1
        const v=api.state.v54, d=api.today(), saved=v.duelDefences||{}
        const log=Object.hasOwn(saved,h.id)?saved[h.id]:{}
        v.duelDefences={...saved,[h.id]:{...log,[d]:(Number(log[d])||0)+1}}
        api.save()
        api.refresh();api.notify(h.title+' · Удержался '+h.resisted+' раз')
      }
    }
  }
  function stats(m){
    const hero=get('#view-ranks .rankHeroFinal')
    if(!hero)return
    const box=get('#freedomStats')||el('details','freedomStats')
    const open=box.open
    box.id='freedomStats'
    const {perfect,best,series}=m.journey,completed=Object.entries(api.state.tasksByDay).reduce((n,[d,v])=>d>api.today()?n:n+api.rawTasks(v).filter(api.taskTreeDone).length,0)
    const resisted=api.state.habits.reduce((n,h)=>n+(h.resisted||0),0)
    const data=[['Выполнено дел',completed],['Чистых дней',m.streak],['Идеальных дней',perfect],
      ['Позывов преодолено',resisted],['Сейчас подряд',series],['Лучшая серия идеальных дней',best],['Получено званий',m.career.unlockedIds.length]]
    box.innerHTML=`<summary>Мой путь <span>${daysText(m.streak)} · ${completed} дел</span></summary>
      <div>${data.map(([label,count])=>`<div><b>${count}</b>${label}</div>`).join('')}</div>
      <p>Идеальный день — чистый день с выполненным списком дел. Серия и чистые дни считаются с начала арки. Учитываются отметки действующего списка привычек.</p>`
    box.open=open
    if(!box.isConnected)hero.after(box)
  }

  function finishDay(status){
    const today=api.today()
    const active=nowHabits()
    const clean=active.filter(h=>!api.slipped(h,today)).length
    const n=api.distance(api.start(),today)+1
    lastClosed=today
    finalOpen=true
    panel('final','Привал у костра',`
      <div class="finalArt"><div class="cqFirelight" aria-hidden="true"></div><span>АРКА ${api.roman(currentArc)}　/　ДЕНЬ ${n}</span><b>Все дела закрыты.</b></div>
      <div class="finalTotals"><strong>${status.tasks.doneCount} из ${status.tasks.roots.length} дел</strong>
        ${active.length?`<strong>${clean} из ${active.length} без срыва</strong>`:''}</div>
      <p>${['Сегодня ты сдержал слово.','Всё, что было намечено, сделано.','Ещё один день, за который ты можешь быть спокоен.'][n%3]||'Сегодня ты сдержал слово.'}</p>
      <button class="showRank" data-choice="close">Продолжить</button>`)
    clearTimeout(finalTimer)
    finalTimer=setTimeout(()=>{if(finalOpen)dialog.close()},4200)
  }
  dialog.addEventListener('close',()=>{
    clearTimeout(finalTimer)
    selectedHabit=null
    if(!dialog.open)dialog.replaceChildren()
    const wasFinal=finalOpen
    finalOpen=false
    if(wasFinal&&api.owner===owner)api.showPromotion()
  })
  dialog.addEventListener('click',e=>{
    if(!api.owner||api.owner!==owner){dialog.close();return}
    const action=e.target.closest('button')?.dataset.choice
    if(!action){
      if(e.target===dialog){
        const b=dialog.getBoundingClientRect()
        if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()
      }
      return
    }
    if(action==='close'){dialog.close();return}
    if(dialog.dataset.mode==='pause'){pauseAction(action);return}
    if(dialog.dataset.mode!=='settings')return
    if(['old','new'].includes(action))updateOptions({enabled:action==='new'})
    else if(scenes.some(([id])=>id===action))updateOptions({enabled:true,art:action})
    dialog.close()
  })
  function checked({done,row}){
    if(!done||!row||!enabled()||!motion())return
    const name=row.querySelector('.taskTitle')
    const box=row.querySelector('.taskCheckVisual')
    box?.animate?.([{transform:'scale(.72)'},{transform:'scale(1.13)'},{transform:'scale(1)'}],{duration:275})
    name?.animate?.([{opacity:1,transform:'translateX(4px)'},{opacity:.75,transform:'translateX(0)'}],{duration:430,easing:'ease-out'})
  }
  function account(){
    if(owner!==api.owner){
      owner=api.owner
      lastDay=lastStatus=undefined;lastClosed=''
      finalOpen=false
      if(dialog.open)dialog.close()
      clearInterval(clock)
      waiting=null
      breeze(false)
      if(owner)try{
        const obj=JSON.parse(sessionStorage.getItem(key()))
        if(obj&&Number.isFinite(obj.until)&&byId(obj.id))saveTimer(obj)
      }catch{}
    }
    if(owner)apply()
    else root.removeAttribute('data-winter')
  }
  function render(m){
    if(owner!==api.owner)account()
    if(!api.owner)return
    currentArc=m.activeArc||1
    const status=api.status(api.day)
    scene(status)
    portrait(get('#rankRailAvatar'))
    if(api.view==='ranks'){
      portrait(get('#rankHeroAvatar'),m.current)
      stats(m)
    }
    if(waiting&&(!byId(waiting.id)||!api.active(byId(waiting.id),api.today())))saveTimer(null)
    const ready=status.done&&status.tasks.done&&!status.habitSlip
    if(lastDay===api.day&&api.day===api.today()&&!lastStatus&&ready&&lastClosed!==api.day&&
       api.view==='tasks'&&!api.promoting&&!dialog.open&&enabled()&&opts().final!==false&&
       !api.state.v54.focusMode&&motion()&&!get('#modalLayer.show')){
      finishDay(status)
    }
    if(!ready&&finalOpen)dialog.close()
    lastDay=api.day
    lastStatus=ready
  }
  window.addEventListener('arima:account-ready',account)
  window.addEventListener('pagehide',()=>breeze(false))
  let hour=new Date().getHours()
  function checkTime(){
    const next=new Date().getHours()
    if(owner&&owner===api.owner&&!document.hidden&&next!==hour){hour=next;scene()}
  }
  setInterval(checkTime,60000)
  document.addEventListener('visibilitychange',checkTime)
  return {habits,render,clickSound,checked,scene,portrait,get showingFinal(){return finalOpen}}
}

