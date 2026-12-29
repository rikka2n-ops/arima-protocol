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
  let chosen='А', account, year, mode='tasks', selected
  const editing=()=>bank(chosen)
  const title=t=>t.time?t.time+' · '+t.title:t.title
  const dayTemplates=d=>bank(which(d))?.recurringTemplates?.[weekday(d)]||[]
  function forDay(d){
    if(d<today())return []
    return dayTemplates(d).map(t=>({...t,title:title(t)}))
  }
  function unchanged(task,tpl,root=true){
    if(!tpl||task.done||task.doneAt||task.elapsedSec||task.title!==(root?title(tpl):tpl.title))return false
    return (task.children||[]).every(child=>unchanged(child,tpl.children.find(t=>t.templateId===child.recurringTemplateId),false))
  }
  // Update pristine occurrences only. Never remove individual edits, manual
  // tasks or completed work. Preserve per-date skips and nested completions.
  function change(mutate){
    const from=today(),existing=Object.keys(app.state.tasksByDay).filter(d=>valid(d)&&d>=from)
    const previous=new Map(existing.map(d=>[d,dayTemplates(d)]))
    mutate()
    for(const d of existing){
      const before=previous.get(d),after=dayTemplates(d)
      if(JSON.stringify(before)===JSON.stringify(after))continue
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
    chosen=which(today())
    app.paint()
    window.arimaTrainingProgressionRender?.()
  }
  function controls(){
    const area=$('weekOptions'),use=enabled(),ref=monday(today())
    if(!use)chosen='А'
    const range=week=>{
      const start=which(ref)===week?ref:shift(ref,7)
      return label(start)+' — '+label(shift(start,6))
    }
    area.innerHTML=`<div class="cyLine"><div><b>Расписание</b><small>${use?'Сейчас неделя '+which(today())+' · с понедельника начнётся '+which(shift(ref,7)):'Один план на каждую неделю'}</small></div>
      <label class="cyToggle"><input type="checkbox" id="cycleOn" ${use?'checked':''}> Чередовать А и Б</label></div>
      ${use?`<div class="cyAnchor"><label for="cycleAnchor">Дата в неделе А</label><input id="cycleAnchor" type="date" min="1900-01-01" max="2099-12-31" value="${anchor()}"></div>
      <div class="cyTabs">${['А','Б'].map(k=>`<button type="button" aria-pressed="${chosen===k}" data-week="${k}"><b>Неделя ${k}</b><small>${range(k)}</small></button>`).join('')}</div>
      <small>Цикл А → Б → А. Смена в понедельник. Дата привязана к началу выбранной недели. Изменения сохраняются сразу.</small>`:
      '<small>При первом включении неделя Б получит копию А. Позже их можно редактировать отдельно.</small>'}`
    $('cycleOn').onchange=e=>configure(e.target.checked,anchor())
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
    if(!enabled()){badge?.remove();return}
    if(!badge){badge=document.createElement('span');badge.id='currentWeekTag';bar.after(badge)}
    badge.textContent='Неделя '+which(app.day)
  }

  function mapData(d){
    if(d>today())return {empty:true,text:'Будущий день'}
    const rows=app.tasks(app.state.tasksByDay[d]),done=rows.filter(app.done).length
    const start=app.state.v54.freedomChallenge?.startDay||app.start()
    const active=app.state.habits.filter(h=>d>=start&&d>=(h.startedOn||start)&&app.active(h,d))
    const clean=active.filter(h=>!app.slip(h,d))
    const tasks=rows.length?done+' из '+rows.length+' дел':'Нет дел'
    const free=active.length?clean.length+' из '+active.length+' без срыва':'Нет активных привычек'
    let score=null,text=tasks+' · '+free
    if(mode==='tasks'&&rows.length)score=done/rows.length
    if(mode==='freedom'&&active.length)score=clean.length===active.length?1:0
    if(mode==='perfect'&&rows.length&&d>=app.start()){
      score=app.status(d).done?1:0
      text=(score?'Идеальный день':'День не закрыт')+' · '+text
    }
    if(mode.startsWith('h:')){
      const h=active.find(h=>'h:'+h.id===mode)
      if(h){score=app.slip(h,d)?0:1;text=h.title+' · '+(score?'без срыва':'отмечен срыв')}
      else text='Нет данных по привычке'
    }
    return {score,empty:score===null,text}
  }
  function drawMap(){
    const box=$('yearBody')
    if(!box)return
    const oldScroll=box.querySelector('.yearScroll')?.scrollLeft
    const y=Number(today().slice(0,4))
    const habits=app.state.habits
    if(mode.startsWith('h:')&&!habits.some(h=>'h:'+h.id===mode))mode='freedom'
    const choices=[['tasks','Дела'],['freedom','Свобода'],['perfect','Идеальные дни'],...habits.map(h=>['h:'+h.id,h.title])]
    if(!selected||!selected.startsWith(year+'-'))selected=year===y?today():year+'-12-31'
    const start=year+'-01-01',base=monday(start)
    let cells='',months='',recorded=0,all=0
    const dates=new Map()
    for(let d=start;d.startsWith(year+'-');d=shift(d,1)){
      const n=distance(base,d),x=Math.floor(n/7)+1,r=n%7+2
      if(d.endsWith('-01'))months+=`<span style="grid-area:1/${x}/2/span 3">${label(d).split(' ').slice(1).join(' ').slice(0,3)}</span>`
      const info=mapData(d)
      dates.set(d,info)
      if(!info.empty){recorded++;if(info.score===1)all++}
      const level=info.empty?'empty':Math.ceil(info.score*4)
      const desc=d+' · '+info.text
      cells+=`<button type="button" class="tone-${level}" style="grid-area:${r}/${x}" data-stamp="${d}" aria-label="${esc(desc)}" title="${esc(desc)}" aria-pressed="${d===selected}" ${d>today()?'disabled':''}></button>`
    }
    const metric={tasks:'Все дела выполнены',freedom:'Без срывов',perfect:'Идеальные дни'}[mode]||'Без срывов'
    box.innerHTML=`<div class="yearBar"><div><button type="button" id="yearPrev" aria-label="Предыдущий год" ${year<=1900?'disabled':''}>‹</button><b>${year}</b><button type="button" id="yearNext" aria-label="Следующий год" ${year===y?'disabled':''}>›</button></div>
      <select aria-label="Показатель карты" id="yearMode">${choices.map(([id,text])=>`<option value="${esc(id)}" ${id===mode?'selected':''}>${esc(text)}</option>`).join('')}</select></div>
      <div class="yearMetric">${metric} · ${all} из ${recorded} дн.</div>
      <div class="yearAxis"><div><span>Пн</span><span>Ср</span><span>Пт</span><span>Вс</span></div>
      <div class="yearScroll"><div class="yearGrid">${months}${cells}</div></div></div>
      <div class="yearKey"><i class="tone-empty"></i>Нет данных <i class="tone-0"></i>0% ${mode==='tasks'?'<i class="tone-1"></i><i class="tone-2"></i><i class="tone-3"></i>':''}<i class="tone-4"></i>100%</div>
      <div id="yearSelection" aria-live="polite"></div>`
    const select=d=>{
      selected=d
      const info=dates.get(d)
      const stamp=new Date(d+'T12:00').toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'long'})
      $('yearSelection').innerHTML=`<span><b>${stamp}</b>${esc(info.text)}</span><button type="button" id="yearGo">Открыть день</button>`
      $('yearGo').onclick=()=>app.open(d)
      box.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false')
      box.querySelector('[data-stamp="'+d+'"]').setAttribute('aria-pressed','true')
    }
    select(selected)
    box.querySelector('.yearGrid').onclick=e=>{if(e.target.dataset.stamp)select(e.target.dataset.stamp)}
    $('yearMode').onchange=e=>{mode=e.target.value;drawMap();$('yearMode').focus({preventScroll:true})}
    $('yearPrev').onclick=()=>{year--;drawMap()}
    $('yearNext').onclick=()=>{year++;drawMap()}
    const scroller=box.querySelector('.yearScroll')
    scroller.scrollLeft=oldScroll??(box.querySelector('[aria-pressed=true]').offsetLeft-scroller.clientWidth*.68)
  }
  function mountMap(){
    const host=$('freedomStats')||$('todayBox')
    if(!host)return
    let box=$('yearMap')
    if(!box){
      box=document.createElement('details')
      box.id='yearMap'
      box.innerHTML='<summary>Карта дисциплины <span>Год по дням</span></summary><div id="yearBody"></div>'
      host.after(box)
      box.ontoggle=()=>{if(box.open)drawMap()}
    }
    if(box.open)drawMap()
  }
  function reset(){
    account=app.owner;year=Number(today().slice(0,4));selected=today();mode='tasks';chosen=which(today())
    $('yearMap')?.remove()
  }
  function refresh(view){
    if(app.owner!==account)reset()
    if(view==='tasks')badge()
    if(view==='ranks')$('yearMap')?.remove()
    if(view==='settings')window.arimaArrangeSettings?.()
  }
  window.addEventListener('arima:account-ready',()=>{if(app.owner!==account)reset()})
  reset()
  return {forDay,editing,editingLabel,setDay,tiles,refresh}
}

