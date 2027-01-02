/* Weekly templates, alternating weeks and the year in review. Local YYYY-MM-DD
   values are compared as calendar dates, independently of time zones and DST. */
window.createArimaPlanner=function(app){
  'use strict'
  const $=id=>document.getElementById(id)
  const {today,shift,distance,weekday,esc,normalize,names}=app
  const monday=d=>shift(d,-((weekday(d)+6)%7))
  const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d+'T00:00Z').toISOString().slice(0,10)===d
  const label=d=>new Date(d+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short'})
  const cycle=()=>app.state.v54.weekCycle
  const enabled=()=>!!cycle()?.enabled
  const anchor=()=>monday(valid(cycle()?.anchor)?cycle().anchor:today())
  const which=d=>enabled()&&Math.abs(distance(anchor(),monday(d))/7)%2===1?'Б':'А'
  const bank=letter=>letter==='Б'&&enabled()?cycle().second:app.state.v54
  let chosen='А', account
  const editing=()=>bank(chosen)
  const title=t=>t.time?t.time+' · '+t.title:t.title
  const startDate=()=>{
    const date=app.state.v54.recurringStartDate
    return valid(date)?date:''
  }
  const firstDay=()=>startDate()>today()?startDate():today()
  const dayTemplates=d=>d<startDate()?[]:bank(which(d))?.recurringTemplates?.[weekday(d)]||[]
  function forDay(d){
    if(d<today())return []
    return dayTemplates(d).map(t=>({...t,title:title(t)}))
  }
  function unchanged(task,tpl,root=true){
    if(!tpl||task.done||task.doneAt||task.elapsedSec||(task.durationMin&&task.durationMin!==45)||task.operationLink||
      task.note||task.notes||task.description||task.priority&&task.priority!=='normal'||
      (task.trainingProgressionBaseTitle??task.title)!==(root?title(tpl):tpl.title))return false
    return (task.children||[]).every(child=>unchanged(child,tpl.children.find(t=>t.templateId===child.recurringTemplateId),false))
  }
  // Update pristine occurrences only. Never remove individual edits, manual
  // tasks or completed work. Preserve per-date skips and nested completions.
  function change(mutate,refreshDates=false){
    const from=today(),existing=Object.keys(app.state.tasksByDay).filter(d=>valid(d)&&d>=from)
    const previous=new Map(existing.map(d=>[d,dayTemplates(d)]))
    mutate()
    for(const d of existing){
      const before=previous.get(d),after=dayTemplates(d)
      if(JSON.stringify(before)===JSON.stringify(after)){
        if(refreshDates&&after.length)app.populate(d)
        continue
      }
      const data=app.store(d)
      data.work=data.work.filter(t=>{
        if(!t.recurringTemplateId)return true
        const old=before.find(x=>x.templateId===t.recurringTemplateId)
        if(!old||!unchanged(t,old))return true
        const fresh=after.find(x=>x.templateId===old.templateId)
        if(!fresh)return false
        t.title=title(fresh)
        t.recurringTemplate=t.title
        const merge=(task,tpl)=>{
          task.children=(task.children||[]).filter(child=>{
            const next=tpl.children.find(c=>c.templateId===child.recurringTemplateId)
            if(!next)return false
            child.title=next.title
            merge(child,next)
            return true
          })
        }
        merge(t,fresh)
        return true
      })
      app.populate(d)
    }
    app.populate(from)
    app.save()
  }
  function configure(enabled,day){
    change(()=>{
      const a=app.state.v54,old=cycle()
      a.weekCycle={enabled,anchor:monday(day),second:old?.second||{
        recurringTemplates:normalize(a.recurringTemplates),
        recurringTemplateNames:names(a.recurringTemplateNames)
      }}
    })
    chosen=which(firstDay())
    app.paint()
    window.arimaTrainingProgressionRender?.()
  }
  function controls(){
    const area=$('weekOptions'),use=enabled(),first=firstDay(),ref=monday(first)
    if(!use)chosen='А'
    const range=week=>{
      const start=which(ref)===week?ref:shift(ref,7)
      return label(start)+' — '+label(shift(start,6))
    }
    const hint=first>today()
      ? 'Повторы с '+new Date(first+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'})+(use?' · неделя '+which(first):'')
      : 'Повторы действуют сейчас'
    area.innerHTML=`<div class="cyAnchor"><label for="recurringStart">Начать с</label>
      <input id="recurringStart" type="date" min="1900-01-01" max="2099-12-31" value="${startDate()||today()}" aria-describedby="recurringStatus"></div>
      <small id="recurringStatus" role="status">${hint}. Дата общая для всех дней недели. Разовые и выполненные дела сохраняются.</small>
      <div class="cyLine"><div><b>Расписание</b><small>${use?'Неделя '+which(first)+' с '+label(ref):'Один план на каждую неделю'}</small></div>
      <label class="cyToggle"><input type="checkbox" id="cycleOn" ${use?'checked':''}> Чередовать А и Б</label></div>
      ${use?`<div class="cyAnchor"><label for="cycleAnchor">Дата в неделе А</label><input id="cycleAnchor" type="date" min="1900-01-01" max="2099-12-31" value="${anchor()}"></div>
      <div class="cyTabs">${['А','Б'].map(k=>`<button type="button" aria-pressed="${chosen===k}" data-week="${k}"><b>Неделя ${k}</b><small>${range(k)}</small></button>`).join('')}</div>
      <small>Цикл А → Б → А. Смена в понедельник. Дата привязана к началу выбранной недели. Изменения сохраняются сразу.</small>`:
      '<small>При первом включении неделя Б получит копию А. Позже их можно редактировать отдельно.</small>'}`
    $('recurringStart').onchange=e=>{
      const field=e.target,date=field.value
      if(!field.validity.valid||!valid(date)){field.value=startDate()||today();return}
      if(date===startDate())return
      change(()=>{app.state.v54.recurringStartDate=date},true)
      chosen=which(firstDay())
      app.paint()
      window.arimaTrainingProgressionRender?.()
    }
    $('cycleOn').onchange=e=>configure(e.target.checked,cycle()?.anchor?anchor():first)
    if(use)$('cycleAnchor').onchange=e=>{
      if(!valid(e.target.value)||!e.target.validity.valid){e.target.value=anchor();return}
      configure(true,e.target.value)
    }
    area.querySelectorAll('[data-week]').forEach(btn=>btn.onclick=()=>{chosen=btn.dataset.week;app.paint();window.arimaTrainingProgressionRender?.()})
  }
  function tiles(){
    controls()
    const wk=editing()
    const grid=$('taskTemplateWeek')
    grid.innerHTML=[1,2,3,4,5,6,0].map(day=>{
      const tasks=wk.recurringTemplates[day],name=wk.recurringTemplateNames[day],full=app.days[day]
      return `<div class="cyRow"><button type="button" data-recurring-template-edit="${day}" aria-label="${full} · ${enabled()?'Неделя '+chosen:'Изменить'}">
        <b>${full}</b><span>${esc(name&&!name.startsWith('ШАБЛОН ·')?name:tasks.length?tasks.map(title).join(' · '):'Добавить дела')}</span><strong>${tasks.length||'+'}</strong>
      </button>${tasks.length?`<button type="button" data-recurring-template-delete="${day}" aria-label="Удалить шаблон · ${full}">×</button>`:''}</div>`
    }).join('')
  }
  const editingLabel=()=>enabled()?'Неделя '+chosen:'Каждую неделю'
  function setDay(day,items,name){
    const week=editing()
    change(()=>{
      week.recurringTemplates[day]=normalize({[day]:items})[day]
      week.recurringTemplateNames[day]=name
    })
    app.paint()
    window.arimaTrainingProgressionRender?.()
  }
  function badge(){
    const bar=$('campaignTitle')
    if(!bar)return
    let badge=$('currentWeekTag')
    if(!enabled()||app.day<startDate()){badge?.remove();return}
    if(!badge){badge=document.createElement('span');badge.id='currentWeekTag';bar.after(badge)}
    badge.textContent='Неделя '+which(app.day)
  }

  function reset(){
    account=app.owner;chosen=which(firstDay())
  }
  function refresh(view){
    if(app.owner!==account)reset()
    if(view==='tasks')badge()
    if(view==='settings')window.arimaArrangeSettings?.()
  }
  window.addEventListener('arima:account-ready',()=>{if(app.owner!==account)reset()})
  reset()
  return {forDay,editing,editingLabel,setDay,tiles,refresh}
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
