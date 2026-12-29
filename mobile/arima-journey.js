// ARIMA 1.4 · personal chapters, perfect-day honours and direct manipulation.
window.createArimaJourney=function(api){
  'use strict'
  const $=id=>document.getElementById(id), E=x=>api.esc(String(x??'')), today=api.today
  const tiers=[['Безымянный',0],['Странник',3],['Искатель',7],['Посвящённый',14],['Страж',30],['Рыцарь',60],['Вестник',100],['Белый ястреб',150],['Суверен',250],['Абсолют',365]]
  const rank=n=>tiers.reduce((at,[,need],i)=>n>=need?i:at,0)
  const data=()=>api.state.v54.journey||{}
  const chapters=()=>Array.isArray(data().chapters)?data().chapters:[]
  const current=()=>chapters().at(-1)
  const rows=d=>api.rawTasks(api.state.tasksByDay[d]||{})
  const tierMark=k=>{
    let wings=''
    for(let i=0;i<Math.min(k,5);i++){
      const y=12+i*5
      wings+=`<path d="M25 ${y+8} Q14 ${y+8} ${3+3*i} ${y-4} L25 ${y+4}Z"/>`
    }
    return `<svg class="jMark" aria-hidden="true" viewBox="0 0 64 54" fill="currentColor">
      ${wings}<g transform="translate(64) scale(-1 1)">${wings}</g>
      <path d="M32 6 36 23 32 52 28 23Z"/>
      ${k>=5?'<path d="M32 0 34 4 32 8 30 4Z"/>':''}
      ${Array.from({length:Math.max(0,k-5)},(_,i)=>`<path d="M${24-5*i} 6l2 3-2 3-2-3z M${40+5*i} 6l2 3-2 3-2-3z"/>`).join('')}
    </svg>`
  }
  const panel=$('journey'),bar=$('journeyBar'),dlg=document.createElement('dialog')
  dlg.id='jPanel';dlg.setAttribute('aria-labelledby','jTitle');document.body.appendChild(dlg)
  let owner,last,level,queued=null,feedbackDay='',combo=new Map(),seen=new Set(),lastCheck=0,wasView,toastTimer
  const reset=()=>{
    owner=api.owner;last=null;level=null;queued=null;wasView=null
    combo.clear();seen.clear();feedbackDay='';lastCheck=0
    dlg.close();panel.replaceChildren();bar.replaceChildren()
    clearTimeout(toastTimer);$('jPulse')?.remove()
  }
  window.addEventListener('arima:account-ready',()=>{if(api.owner!==owner)reset()})
  function shell(title,html,submit){
    dlg.innerHTML=`<div class="jHead"><h2 id="jTitle">${title}</h2><button type="button" aria-label="Закрыть" data-j="close">×</button></div><form>${html}</form>`
    dlg.querySelector('form').onsubmit=e=>{
      e.preventDefault()
      if(owner===api.owner&&owner)submit?.(new FormData(e.target))
    }
    if(!dlg.open)dlg.showModal()
    dlg.scrollTop=0
  }
  const btn=(id,label)=>`<button type="button" data-j="${id}">${label}</button>`
  const field=(title,key,text,placeholder,len=100)=>`<label>${title}<input name="${key}" maxlength="${len}" placeholder="${placeholder}" value="${E(text)}" ${key==='why'?'':'required pattern=".*\\S.*"'}></label>`
  function edit(fresh=false){
    const c=fresh?null:current(),v=api.state.v54
    const values=[data().title??(v.purposeGoal!==api.defaults.purposeGoal?v.purposeGoal:''),data().why??(v.purposeWhy!==api.defaults.purposeWhy?v.purposeWhy:'')]
    shell(fresh?'Новая глава':'МЕЧТА',
      (fresh?`<p>Глава «${E(current().name)}» останется в истории вместе с её делами.</p>`:
        field('К чему я иду','title',values[0],'Например, открыть свою студию',150)+field('Почему это важно','why',values[1],'Что изменится в твоей жизни?',240))+
      field('Глава '+api.roman(chapters().length+Number(!c)),'name',c?.name,'Например, собрать портфолио',72)+
      `<label>Сколько дел нужно выполнить в главе<input type="number" name="target" min="1" max="9999" required value="${Number(c?.target)||10}"></label>
      <p>Одна галочка у связанного дела даёт один шаг. Подзадачи отдельно не считаются.</p><button class="jPrimary">${fresh?'Начать главу':'Сохранить'}</button>`,form=>{
        const next={id:c?.id||api.uid(),name:form.get('name').trim(),target:Number(form.get('target')),date:c?.date||today()}
        const d={...data(),chapters:[...(c?chapters().slice(0,-1):chapters()),next]}
        if(!fresh){d.title=form.get('title').trim();d.why=form.get('why').trim()}
        api.state.v54.journey=d;api.save();dlg.close();api.refresh()
        if(!c&&rows(api.day).length)link()
        else api.notify('Глава сохранена')
      })
  }
  function link(){
    const c=current()
    if(!c)return edit()
    const tasks=api.ordered(api.day),day=api.day
    if(!tasks.length){
      shell('Шаг к мечте',`<p>Добавь дело в список и включи «Шаг к мечте» в его карточке.</p>${btn('add','Добавить дело')}`);return
    }
    shell('Шаги к мечте',`<p>${E(c.name)} · ${E(day)}</p>`+tasks.map((t,i)=>{
      const old=t.jChapter&&t.jChapter!==c.id
      return `<label class="jOption"><input type="checkbox" name="task" value="${i}" ${t.jChapter===c.id?'checked':''} ${old?'disabled':''}>${E(t.title)}${old?' · другая глава':''}</label>`
    }).join('')+'<button class="jPrimary">Сохранить</button>',form=>{
      if(day!==api.day||current()?.id!==c.id)return dlg.close()
      const chosen=new Set(form.getAll('task'))
      api.undo('Шаги к мечте',{kind:'task-day',day})
      tasks.forEach((t,i)=>{if(chosen.has(String(i)))t.jChapter=c.id;else if(t.jChapter===c.id)delete t.jChapter})
      api.save();dlg.close();api.refresh();api.notify('Связи с мечтой сохранены',true)
    })
  }
  function taskOption(t){
    const c=current()
    if(!c)return ''
    const saved=chapters().find(x=>x.id===t?.jChapter)||c
    return `<label class="jOption"><input id="jTask" type="checkbox" value="${E(saved.id)}" ${t?.jChapter?'checked':''}> Шаг к мечте · ${E(saved.name)}</label>`
  }
  function assign(t){
    const el=$('jTask')
    if(!el)return
    if(el.checked)t.jChapter=el.value;else delete t.jChapter
  }
  const ratio=(n,total)=>`<progress value="${Math.min(n,total)}" max="${total}" aria-label="${n} из ${total}"></progress>`
  const stepCount=(j,c)=>j.counts.get(c.id)||0
  function draw(j,k){
    const d=data(),c=current(),n=c?stepCount(j,c):0,next=tiers[k+1]
    const open=panel.querySelector('details')?.open
    const archive=chapters().slice(0,-1).reverse().map(x=>`<p>${E(x.name)} · ${stepCount(j,x)} / ${Number(x.target)}</p>`).join('')
    panel.innerHTML=`<div class="jDream">
      <div class="jHead"><strong>МЕЧТА</strong>${btn('edit',c?'Изменить':'Задать мечту')}</div>
      <h3>${c?E(d.title):'К чему ты идёшь?'}</h3>
      <p>${c?E(d.why):'Выбери свою цель и свяжи с ней дела из списка.'}</p>
      ${c?`<div class="jHead"><b>${api.roman(chapters().length)} · ${E(c.name)}</b><span>${n} / ${Number(c.target)}</span></div>
        ${ratio(n,Number(c.target))}
        <p>${n>=c.target?'Глава пройдена. ':''}Шагов за месяц · ${j.month}　За всё время · ${j.total}</p>
        <div class="jButtons">${btn('link','Выбрать дела')+btn('fresh','Новая глава')}</div>
        <details ${open?'open':''}><summary>Последние шаги и главы</summary>${j.recent.map(x=>`<p>${x.date} · ${E(x.name)}</p>`).join('')||'<p>Здесь появятся выполненные дела.</p>'}${archive}</details>`:''}
      </div>
      <div class="jLevel">
        <div class="jHead"><strong>ИДЕАЛЬНЫЕ ДНИ</strong>${btn('tiers','Звания')}</div>
        <div class="jTitle">${tierMark(k)}<div>${tiers[k][0]}<p>${j.perfect} всего · ${j.series} подряд</p></div></div>
        ${next?ratio(j.perfect,next[1])+`<p>До звания «${next[0]}» · ${next[1]-j.perfect} дн.</p>`:'<p>Все десять званий получены.</p>'}
        <p>Личный рекорд · ${j.best} дн.<br>До нового рекорда · ${j.best+1-j.series} дн.</p>
      </div>`
  }
  function render(j){
    if(owner!==api.owner)reset()
    if(!owner)return
    const k=rank(j.perfect),c=current()
    if(level!=null&&k>level&&api.view==='tasks'&&api.day===today()&&j.today&&k>Number(data().celebrated||0))queued=k
    if(queued!=null&&queued>k)queued=null
    last=j;level=k
    if(api.view==='tasks'){
      const label=c?c.name:'Мечта'
      bar.innerHTML=`<button type="button" data-j="path" title="Открыть мечту и главы">${tierMark(k)}<span>${E(label)}</span>${c?`<small>${stepCount(j,c)}/${Number(c.target)}</small>`:''}</button><button type="button" data-j="tiers">Серия · ${j.series} дн.</button>`
    }else if(api.view==='ranks')draw(j,k)
    if(wasView!==api.view&&api.state.v54.motion!==false&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      $('view-'+api.view)?.animate?.([{opacity:.7},{opacity:1}],{duration:180,easing:'ease-out'})
    }
    wasView=api.view
  }
  function ladder(){
    if(!last)return
    shell('Идеальные дни',`<p>Полностью закрой непустой список, обязательные пункты и удержи привычки. Сегодняшняя серия сохраняется до конца дня. Дни считаются с начала арки, пропуск прерывает серию. Выбранный у костра привал сохраняет серию без прибавки дней. Срыв всегда прерывает её.</p>
      <p>Подряд · ${last.series}　Рекорд · ${last.best}　Всего · ${last.perfect}</p>`+
      tiers.map(([name,need],i)=>`<div class="jTier ${i<=level?'earned':''}">${tierMark(i)}<span>${name}</span>${need} дн.</div>`).join('')+
      '<p>Звания за идеальные дни дополняют основные допуски. Их условия и награды сохранены.</p>')
  }
  function promotion(){
    if(dlg.open)return true
    if(queued==null||!owner||api.owner!==owner)return false
    if(document.querySelector('dialog[open],#modalLayer.show'))return true
    const k=queued;queued=null
    shell('Новое звание',`<div class="jReveal">${tierMark(k)}<h3>${tiers[k][0]}</h3><p>${last.perfect} идеальных дней · ${last.series} подряд</p><p>Сегодня ты сдержал слово.</p></div><button class="jPrimary">Принять звание</button>`,()=>dlg.close())
    api.state.v54.journey={...data(),celebrated:k};api.save()
    return true
  }
  dlg.addEventListener('close',()=>{if(!dlg.open&&owner&&api.owner===owner)requestAnimationFrame(api.promote)})
  document.addEventListener('click',e=>{
    const a=e.target.closest('[data-j]')?.dataset.j
    if(!a||!owner||owner!==api.owner)return
    if(a==='close')dlg.close()
    if(a==='path'){
      api.toRanks()
      requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}))
    }
    if(a==='edit'||a==='fresh')edit(a==='fresh')
    if(a==='tiers')ladder()
    if(a==='link')link()
    if(a==='add'){dlg.close();api.newTask()}
  })
  function check(id,next,prior){
    if(api.day!==today())return ''
    if(feedbackDay!==api.day){
      feedbackDay=api.day;combo.clear();seen=new Set(prior);lastCheck=0
    }
    if(!next){combo.delete(id);return ''}
    if(seen.has(id))return ''
    const first=!seen.size&&prior.length===0
    seen.add(id)
    const now=Date.now()
    if(now-lastCheck>15*60000)combo.clear()
    combo.set(id,true);lastCheck=now
    const count=combo.size
    const text=first?'День начат':count>1?count+' подряд':''
    if(text){
      let pulse=$('jPulse')
      if(!pulse){pulse=document.createElement('div');pulse.id='jPulse';pulse.setAttribute('aria-hidden','true');document.body.append(pulse)}
      pulse.textContent=text
      if(api.state.v54.motion!==false&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        pulse.animate?.([{opacity:0,transform:'translate(-50%,6px)'},{opacity:1,transform:'translate(-50%,0)'},{opacity:1,offset:.77},{opacity:0}],{duration:1600})
      clearTimeout(toastTimer);toastTimer=setTimeout(()=>pulse.remove(),1580)
    }
    return text
  }
  return {render,check,promotion,taskOption,assign}
}

// Restrict reordering to a single list and completion group. Ordinary touches still scroll.
window.arimaBindGrip=function(){
  const list=document.getElementById('taskContent')
  if(!list||list.dataset.jBound)return
  list.dataset.jBound='true'
  let drag=null,frame=0
  function move(){
    frame=0
    if(!drag)return
    if(!drag.row.isConnected)return end()
    const {row,y,scroll}=drag
    const box=scroll.getBoundingClientRect()
    const delta=y<box.top+48?-10:y>box.bottom-48?10:0
    if(delta){
      const initial=scroll.scrollTop
      scroll.scrollTop+=delta
      if(initial!==scroll.scrollTop)frame=requestAnimationFrame(move)
    }
    const hit=document.elementFromPoint(drag.x,y)?.closest('[data-task-row]')
    if(drag.hit!==hit)drag.hit?.removeAttribute('data-j-insert')
    drag.hit=null
    if(hit&&hit!==row&&hit.parentElement===row.parentElement&&hit.classList.contains('done')===row.classList.contains('done')){
      const r=hit.getBoundingClientRect()
      drag.hit=hit;drag.before=y<r.top+r.height/2
      hit.dataset.jInsert=drag.before?'before':'after'
    }
  }
  function end(e,commit=false){
    if(!drag||(e&&drag.pointer!==e.pointerId))return
    const d=drag;drag=null
    cancelAnimationFrame(frame);frame=0
    d.row.classList.remove('jDragging')
    d.hit?.removeAttribute('data-j-insert')
    if(commit&&d.hit?.isConnected&&d.row.isConnected){
      reorderTaskByDrag(d.row.dataset.taskRow,d.hit.dataset.taskRow,d.before)
    }
  }
  list.addEventListener('pointerdown',e=>{
    const button=e.target.closest('.jGrip')
    if(!button||e.button!==0||drag||!e.isPrimary)return
    e.preventDefault()
    const row=button.closest('[data-task-row]')
    let scroll=list
    while(scroll&&!(scroll.scrollHeight>scroll.clientHeight&&/auto|scroll/.test(getComputedStyle(scroll).overflowY)))scroll=scroll.parentElement
    button.setPointerCapture(e.pointerId)
    drag={row,pointer:e.pointerId,x:e.clientX,y:e.clientY,scroll:scroll||document.scrollingElement}
    row.classList.add('jDragging')
  })
  list.addEventListener('pointermove',e=>{
    if(!drag||drag.pointer!==e.pointerId)return
    drag.x=e.clientX;drag.y=e.clientY
    if(!frame)frame=requestAnimationFrame(move)
  })
  list.addEventListener('pointerup',e=>{if(drag&&drag.pointer===e.pointerId){cancelAnimationFrame(frame);drag.y=e.clientY;drag.x=e.clientX;move();end(e,true)}})
  for(const name of ['pointercancel','lostpointercapture'])list.addEventListener(name,e=>end(e))
  list.addEventListener('keydown',e=>{
    if(e.key==='Escape')end()
    const grip=e.target.closest('.jGrip')
    if(!grip||!['ArrowDown','ArrowUp'].includes(e.key))return
    e.preventDefault()
    const id=grip.closest('[data-task-row]').dataset.taskRow
    moveTask(id,e.key==='ArrowDown'?1:-1)
    Array.from(list.querySelectorAll('.jGrip')).find(b=>b.closest('[data-task-row]').dataset.taskRow===id)?.focus()
  })
}
