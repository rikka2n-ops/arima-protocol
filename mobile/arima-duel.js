// Rebuild the scene from the current account. Opening it never grants progress.
window.createArimaDuel = function (api) {
  'use strict';
  const stages = ['Хозяин','Преследователь','Пёс на цепи','Тень','Спит'];
  const forms = ['Кусок железа','Заготовка','Нож','Меч','Убийца драконов'];
  const milestones = [0,5,20,60,150];
  const count = v => Math.max(0,Math.floor(Number(v)||0));
  const add = (map,d,n=1) => map.set(d,(map.get(d)||0)+n);
  const valid = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d));
  const dialog = document.createElement('dialog');
  dialog.id='duelScene';
  dialog.setAttribute('aria-labelledby','duelTitle');
  document.body.append(dialog);
  const trigger=document.getElementById('duelLink');
  let owner;

  function beast(today) {
    const v=api.state.v54, slips=new Map(), defences=new Map();
    let first='',wins=0,legacy=0,falls=0;
    for (const h of api.state.habits) {
      if (!api.active(h,today)) continue;
      // Starting another challenge must not erase the history of an existing habit.
      const origin=h.startedOn || [v.freedomChallenge?.startDay||api.start(),...(h.slipDays||[])].filter(valid).sort()[0];
      const start=[origin,h.activationAt?api.dayFromMs(h.activationAt):''].filter(valid).sort().pop()||today;
      if (start>today) continue;
      if (!first||start<first) first=start;
      for (const d of new Set(h.slipDays||[])) {
        if (valid(d)&&d>=start&&d<=today) { add(slips,d);falls++; }
      }
      let existing=count(h.resisted);
      for (const [d,value] of Object.entries(v.duelDefences?.[h.id]||{})) {
        if (!valid(d)) continue;
        const n=Math.min(existing,count(value));
        existing-=n;
        if (d>=start&&d<=today) {add(defences,d,n);wins+=n;}
      }
      // Older versions only stored an aggregate per habit, without dates.
      legacy+=existing;
    }
    if (!first) return null;
    wins+=legacy;
    let power=Math.max(1,100-2*legacy),clean=0,cursor=first;
    function advance(end) {
      const days=Math.max(0,api.distance(cursor,end));
      power=Math.max(1,power-3*days);
      clean+=days;
    }
    // Skip quiet stretches in one operation, including years of old records.
    for (const d of [...new Set([...slips.keys(),...defences.keys()])].sort()) {
      advance(d);
      power=Math.max(1,power-2*(defences.get(d)||0));
      if (slips.has(d)&&power<100) power=Math.min(99,power+12*slips.get(d));
      cursor=slips.has(d)?api.shift(d,1):d;
    }
    advance(today);
    return {power,clean,wins,falls,stage:power>75?0:power>50?1:power>25?2:power>5?3:4};
  }

  function blade(today) {
    const byDay=new Map();
    for (const [d,store] of Object.entries(api.state.tasksByDay)) {
      if (!valid(d)||d>today) continue;
      for (const t of api.rawTasks(store)) {
        if (!api.done(t)) continue;
        const ms=Number(t.doneAt);
        const finished=ms>0&&ms<8640000000000000?api.dayFromMs(ms):d;
        add(byDay,finished<=today?finished:d);
      }
    }
    let hits=0,rust=0,last='';
    function idle(d) {
      if (last) rust=Math.min(100,rust+8*Math.max(0,api.distance(last,d)-2));
    }
    for (const d of [...byDay.keys()].sort()) {
      idle(d);last=d;
      hits+=byDay.get(d);
      rust=Math.max(0,rust-12*byDay.get(d));
    }
    idle(today);
    const form=milestones.reduce((k,n,i)=>hits>=n?i:k,0);
    const next=milestones[form+1];
    const base=milestones[form]||1;
    const quality=next?20*(form+1+(hits-base)/(next-base)):100;
    const power=hits?Math.round(quality*(1-rust/200)):0;
    return {hits,rust,form,next,power,today:byDay.get(today)||0};
  }

  function chain(index) {
    const links=Array.from({length:19},(_,i)=>{
      const x=12*i-14,y=15*Math.sin(i*Math.PI/18);
      const a=12*Math.cos(i*Math.PI/18);
      return '<g transform="translate('+x+' '+y+') rotate('+a+')"><rect x="-9" y="-4" width="18" height="8" rx="4" fill="none" stroke="#131519" stroke-width="5"/><rect x="-9" y="-4" width="18" height="8" rx="4" fill="none" stroke="url(#duelChain)" stroke-width="2.5"/><path d="M-12 0h7M5 0h7" stroke="#b6a48b" stroke-width="2.2"/></g>';
    }).join('');
    return '<g transform="translate(0 '+[62,140,105,171][index]+') rotate('+[20,-24,14,-16][index]+')">'+links+'</g>';
  }
  function wolf(b) {
    if (!b) return '<div class="duelEmpty">Добавь отказ в «Системе», чтобы увидеть Зверя.</div>';
    return '<div class="duelWolf w'+b.stage+'" style="--size:'+ [100,87,73,58,43][b.stage]+'%"><img src="arima-beast.webp" alt=""><svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="duelChain" x2="0" y2="1"><stop stop-color="#fff3db"/><stop offset=".45" stop-color="#685e56"/><stop offset="1" stop-color="#b9ac9c"/></linearGradient></defs>'+
      Array.from({length:b.stage},(_,i)=>chain(i)).join('')+'</svg></div>';
  }
  function steel(s) {
    const k=s.form;
    const shape=[
      'M68 116 85 104 118 114 130 127 120 153 94 160 66 148 61 133Z',
      'M86 64 109 60 118 78 117 174 103 181 84 174 82 88Z',
      'M103 36 Q119 68 111 136 L89 136 89 78Z',
      'M100 6 115 45 110 169 90 169 85 45Z',
      'M93 2 131 38 125 172 75 172 69 36Z'
    ][k];
    const guard=k===2?136:k===3?169:172;
    const width=k===2?23:k===3?38:43;
    const handle=k<2?'':'<g transform="translate(100 '+guard+')"><path d="M-7 0H7L5 49H-5Z" fill="#50392e" stroke="#a2856b"/>'+
      Array.from({length:7},(_,i)=>'<path d="M-6 '+(i*6+5)+'l12 5" stroke="#170f10" stroke-width="3"/>').join('')+
      '<path d="M-'+width+' 8L-11 -5 0 -9 11 -5 '+width+' 8 '+(width-3)+' 13 0 4 -'+(width-3)+' 13Z" fill="url(#duelBrass)" stroke="#d5b68b"/><path d="M0 -7 5 0 0 7 -5 0Z" fill="#321b12"/><path d="M-8 47H8L5 55 0 59 -5 55Z" fill="url(#duelBrass)"/></g>';
    // Reuse the same corrosion pattern when the amount of rust changes.
    let seed=275;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    const patina=Array.from({length:Math.ceil(s.rust*1.75)},(_,i)=>{
      const x=Math.floor(69+random()*62), y=Math.floor(15+random()*164), r=.9+random()*7;
      const edge=Array.from({length:16},(_,j)=>{
        const a=j*Math.PI/8,dist=r*(.35+random());
        return Math.round(x+Math.cos(a)*dist)+','+Math.round(y+Math.sin(a)*dist*1.6);
      }).join(' ');
      return '<polygon points="'+edge+'" fill="'+['#7c3d20','#402116','#ad6330','#623822'][i%4]+'" opacity=".73"/>';
    }).join('');
    if(k>=3) return '<svg class="duelSteel dragon f'+k+'" viewBox="0 0 160 240" aria-label="Убийца драконов · меч Гатса"><defs><clipPath id="dragonEdge"><path d="M80 2 97 23 98 171 62 171 63 23Z"/></clipPath></defs><g transform="rotate(18 80 120)"><image href="arima-dragon.webp" width="160" height="240"/><g clip-path="url(#dragonEdge)" opacity=".78"><g transform="translate(-20 0)">'+patina+'</g></g></g></svg>';
    const scratches=Array.from({length:52},(_,i)=>'<path d="M'+(60+(i*13)%70)+' '+(10+(i*79)%172)+'l22 -13" stroke="'+(i%3?'#13161d':'#fff')+'" opacity=".38" stroke-width=".65"/>').join('');
    return '<svg class="duelSteel f'+k+'" viewBox="0 0 200 240" aria-hidden="true"><defs>'+
      '<linearGradient id="duelMetal"><stop stop-color="#fbf4df"/><stop offset=".1" stop-color="#7c868f"/><stop offset=".18" stop-color="#d0d2cf"/><stop offset=".49" stop-color="#86939f"/><stop offset=".5" stop-color="#363d47"/><stop offset=".84" stop-color="#1b2029"/><stop offset=".86" stop-color="#818993"/><stop offset="1" stop-color="#eae4de"/></linearGradient>'+
      '<linearGradient id="duelBrass"><stop stop-color="#54301e"/><stop offset=".4" stop-color="#edcc98"/><stop offset=".55" stop-color="#a5774c"/><stop offset="1" stop-color="#493328"/></linearGradient>'+
      '<clipPath id="duelEdge"><path d="'+shape+'"/></clipPath></defs>'+
      '<g transform="rotate(' + [-28,24,24,20,17][k] + ' 100 120)"><path d="'+shape+'" fill="url(#duelMetal)" stroke="#ddd9cd" stroke-width="1.3"/><g clip-path="url(#duelEdge)">'+scratches+
      (k>1?'<path d="M100 40V127M94 111l6 8 6-8M94 119l6 8 6-8" stroke="#f7dec2" fill="none" stroke-width="1"/>':'')+patina+'</g>'+handle+'</g></svg>';
  }
  function view() {
    if (!api.owner||api.owner!==owner) {dialog.close();return;}
    const today=api.today(), b=beast(today), s=blade(today);
    const result=!b?'Кузня':b.power===s.power?'Равновесие':b.power>s.power?'Зверь сильнее':'Клинок сильнее';
    const left=s.next-s.hits;
    const word=left%10===1&&left%100!==11?'удар':left%10>=2&&left%10<=4&&!(left%100>=12&&left%100<=14)?'удара':'ударов';
    const hint=s.rust?'Следующее дело снимет '+Math.min(s.rust,12)+'% ржавчины.':s.next?'Ещё '+left+' '+word+' до следующей формы.':'Последняя форма выкована. Теперь сохраняй её остроту.';
    const row=(name,n)=>'<div><span>'+name+'</span><b>'+n+'</b></div>';
    const marks=n=>'<div class="duelMarks" aria-hidden="true">'+[0,1,2,3,4].map(i=>'<i class="'+(i<=n?'lit':'')+'"></i>').join('')+'</div>';
    dialog.innerHTML='<header><div><small>ДОПУСКИ　/　ЛИЧНАЯ ЛЕТОПИСЬ</small><h2 id="duelTitle">Зверь и Клинок</h2></div><button type="button" aria-label="Закрыть" data-duel-close>×</button></header>'+
      '<div class="duelCanvas"><div class="duelSide">'+wolf(b)+'</div><div class="duelSide">'+steel(s)+'</div><i class="duelAxis"></i></div>'+
      '<div class="duelScore"><div><span>Зверь</span><strong>'+(b?b.power:'—')+'</strong></div><b>'+result+'</b><div><strong>'+s.power+'</strong><span>Клинок</span></div></div>'+
      '<div class="duelColumns"><section><small>ОТКАЗЫ</small><h3>'+(b?stages[b.stage]:'Нет активных отказов')+'</h3>'+marks(b?b.stage:-1)+
      row('Чистые дни',b?b.clean:'—')+row('Отбито атак',b?b.wins:'—')+row('Срывы',b?b.falls:'—')+'</section>'+
      '<section><small>КОВКА</small><h3>'+forms[s.form]+'</h3>'+marks(s.form)+row('Всего ударов',s.hits)+row('Сегодня',s.today)+row('Ржавчина',s.rust+'%')+'</section></div>'+
      '<p class="duelHint">'+hint+'</p><details><summary>Как меняется сила</summary>'+
      '<p><b>Зверь.</b> Начинает со 100. За каждый полностью прожитый день без срывов по всем активным отказам теряет 3 силы. «Я удержался» снимает ещё 2. Срыв возвращает до 12, но ослабевший Зверь уже не вернётся к 100. Ниже 1 сила не падает.</p>'+
      '<p>Стадии при 100, 75, 50, 25 и 5 — '+stages.join(' → ')+'. Старые отметки «Я удержался» без даты учтены в начале пути.</p>'+
      '<p><b>Клинок.</b> Одно выполненное дело со всеми подзадачами — один удар. Отмена галочки убирает удар. От 1 до 150 ударов сила растёт с 20 до 100. Каждый следующий рубеж даёт 20 силы.</p>'+
      '<ol>'+forms.map((x,i)=>'<li class="'+(s.form===i?'current':'')+'">'+x+' · '+milestones[i]+'</li>').join('')+'</ol>'+
      '<p>Первый полный день без дел — отдых. Каждый следующий добавляет 8% ржавчины. Одно дело снимает 12%. Даже при 100% ржавчины клинок сохраняет половину силы и свою форму.</p></details>';
  }
  trigger.addEventListener('click',()=>{
    if(!api.owner) return;
    owner=api.owner;
    view();dialog.showModal();dialog.scrollTop=0;
  });
  dialog.addEventListener('click',e=>{if(e.target.closest('[data-duel-close]'))dialog.close();});
  dialog.addEventListener('close',()=>{if(!dialog.open){dialog.replaceChildren();owner=null;}});
  window.addEventListener('arima:account-ready',()=>{if(dialog.open) view();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&dialog.open)view();});
};
