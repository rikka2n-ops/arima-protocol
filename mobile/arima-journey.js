// ARIMA 1.4 · personal chapters, perfect-day honours and direct manipulation.
window.createArimaJourney=function(api){
  'use strict'
  const $=id=>document.getElementById(id), E=x=>api.esc(String(x??'')), today=api.today
  const tiers=[['Безымянный',0],['Странник',3],['Искатель',7],['Посвящённый',14],['Страж',30],['Рыцарь',60],['Вестник',100],['Белый ястреб',150],['Суверен',250],['Абсолют',365]]
  const rank=n=>tiers.reduce((at,[,need],i)=>n>=need?i:at,0)
  const data=()=>api.state.v54.journey||{}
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
  const ratio=(n,total)=>`<progress value="${Math.min(n,total)}" max="${total}" aria-label="${n} из ${total}"></progress>`
  function draw(j,k){
    const next=tiers[k+1]
    panel.innerHTML=`<div class="jLevel">
        <div class="jHead"><strong>ИДЕАЛЬНЫЕ ДНИ</strong>${btn('tiers','Звания')}</div>
        <div class="jTitle">${tierMark(k)}<div>${tiers[k][0]}<p>${j.perfect} всего · ${j.series} подряд</p></div></div>
        ${next?ratio(j.perfect,next[1])+`<p>До звания «${next[0]}» · ${next[1]-j.perfect} дн.</p>`:'<p>Все десять званий получены.</p>'}
        <p>Личный рекорд · ${j.best} дн.<br>До нового рекорда · ${j.best+1-j.series} дн.</p>
      </div>`
  }
  function render(j){
    if(owner!==api.owner)reset()
    if(!owner)return
    const k=rank(j.perfect)
    if(level!=null&&k>level&&api.view==='tasks'&&api.day===today()&&j.today&&k>Number(data().celebrated||0))queued=k
    if(queued!=null&&queued>k)queued=null
    last=j;level=k
    if(api.view==='ranks')draw(j,k)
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
    if(a==='tiers')ladder()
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
  return {render,check,promotion}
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
