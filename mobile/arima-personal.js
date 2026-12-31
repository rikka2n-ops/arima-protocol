// Per-account presentation. Keep media compressed and scoped to the existing profile.
window.createArimaPersonal = function(api){
  'use strict';
  const $=id=>document.getElementById(id), E=api.esc;
  const screens={tasks:'Мой день',ranks:'Допуски',specialops:'Походы',settings:'Настройки'};
  const periods=[['dawn','Утро','05–09'],['late','Полуутро','09–12'],['noon','Обед','12–15'],['tea','Полдник','15–18'],['eve','Вечер','18–22'],['night','Ночь','22–05']];
  const layouts={gallery:{dream:'Мечта',overview:'Прогресс',ranks:'Звания'}};
  const prefs=()=>api.state.v54.personal||{};
  const clean=(s,n=120)=>typeof s==='string'?s.trim().slice(0,n):'';
  const picture=s=>typeof s==='string'&&/^data:image\/(?:jpeg|png|webp|gif);base64,/i.test(s)?s:'';
  const name=k=>clean(prefs().names?.[k],22)||screens[k];
  const brand=()=>clean(prefs().brand,20)||'ARIMA';
  const arc=n=>clean(prefs().arcs?.[n],38)||'АРКА '+api.roman(n);
  const rgb=color=>/^#[\da-f]{6}$/i.test(color)?color:'#ee5748';
  const rarities=()=>Array.isArray(prefs().rarities)?prefs().rarities.filter(t=>/^user-[\w-]+$/.test(t?.key)&&clean(t.name,28)).map(t=>{
    const color=rgb(t.color);
    return {key:t.key,name:clean(t.name,28),color,soft:color+'24',glow:color+'55'};
  }):[];
  const lines=key=>clean(prefs()[key],8000).split('\n').map(s=>s.trim()).filter(Boolean);
  const dayIndex=day=>Math.floor(Date.parse(day+'T00:00:00Z')/86400000);
  const baseTitle=document.title;
  const originalLabels={};
  const setText=(el,value)=>{if(el&&el.textContent!==value)el.textContent=value};
  const defaultOrder=k=>Object.keys(layouts[k]);
  function order(k){
    const keys=defaultOrder(k),list=prefs()[k];
    return Array.isArray(list)&&list.length===keys.length&&keys.every(x=>list.includes(x))?list:keys;
  }
  function arrange(){
    const blocks={dream:$('dreamHero'),overview:$('rankOverview'),ranks:$('rankGrid')};
    order('gallery').forEach((key,i)=>blocks[key]?.style.setProperty('order',String(i),'important'));
  }
  function identity(){
    const p=prefs(),logo=$('sceneLogo'),image=picture(p.images?.logo);
    if(logo){
      let img=$('ownLogo');
      if(!img){img=document.createElement('img');img.id='ownLogo';img.alt='';logo.after(img)}
      if(image&&img.getAttribute('src')!==image)img.src=image;
      if(!image)img.removeAttribute('src');
      document.body.classList.toggle('ownLogo',!!image);
    }
    setText(document.querySelector('.brand strong'),brand());
    setText(document.querySelector('.arimaMenuHead>span'),brand());
    for(const k of Object.keys(screens)){
      const nav=document.querySelector('.navBtn[data-view="'+k+'"] span:last-child');
      const item=document.querySelector('[data-menu-view="'+k+'"]');
      const title=$('view-'+k)?.querySelector('.pageHead .pageTitle');
      originalLabels[k]??={title:title?.textContent};
      const custom=clean(p.names?.[k],22);
      setText(nav,custom||screens[k]);
      setText(title,custom||originalLabels[k].title);
      if(item&&item.lastChild?.nodeType===3&&item.lastChild.nodeValue!==name(k))item.lastChild.nodeValue=name(k);
    }
    document.title=p.brand||p.names?.[api.view]?brand()+' · '+name(api.view):baseTitle;
    arrange();
  }
  const slot=hour=>periods[hour<5||hour>=22?5:hour<9?0:hour<12?1:hour<15?2:hour<18?3:4][0];
  function banner(){
    const art=$('hArt');if(!art)return;
    const images=prefs().images||{},src=picture(images[slot(new Date().getHours())])||picture(images.banner);
    if(src!==art._personal){
      art._personal=src;art.classList.toggle('ownBanner',!!src);
      if(src)art.style.setProperty('--own-banner','url("'+src+'")');
      else art.style.removeProperty('--own-banner');
    }
    const quotes=lines('quotes'),d=api.day||api.today();
    let el=$('dayQuote');
    if(!el){el=document.createElement('div');el.id='dayQuote';art.append(el)}
    setText(el,quotes.length?quotes[Math.abs(dayIndex(d))%quotes.length]:'');
    el.hidden=!el.textContent;
  }
  function wallpaper(fallback){
    const images=prefs().images||{};
    return picture(images['wall_'+api.view])||picture(images['wall_time_'+slot(new Date().getHours())])||picture(window.arimaFinale.rankWallpaper())||fallback;
  }
  function refresh(){
    if(!api.state?.v54)return;
    identity();banner();api.wall(api.state.v54.backgroundData||'');
  }
  let lastMessage=-1;
  function message(){
    const pool=lines('cheers');
    if(!pool.length)return '';
    lastMessage=(lastMessage+1)%pool.length;
    return pool[lastMessage].slice(0,240);
  }
  // Натиск follows the visible list, including subtasks. Never change task priority.
  function next(done,following){
    const level=window.arimaFinale.impulse(done);
    const list=$('taskContent');
    if(!list)return;
    list.querySelector('.nextGlow')?.remove();
    if(!done)return;
    const open='[data-task-row]:not(.done,.editMode)';
    const row=(following&&list.querySelector(open+'[data-task-row="'+CSS.escape(following)+'"]'))||list.querySelector(open);
    if(!row)return;
    const glow=document.createElement('span');glow.className='nextGlow';glow.setAttribute('aria-hidden','true');row.append(glow);
    glow.style.setProperty("--impulse",String(.15+(level-1)*.095));glow.style.setProperty("--ember",String(.1+(level-1)*.07));
    if(api.motion())glow.animate?.([{opacity:0},{opacity:1,offset:.18},{opacity:.58}],{duration:540,easing:'ease-out'});
  }
  async function compress(file,kind){
    if(window.arimaFinale.gifType(file))return window.arimaFinale.gif(file);
    if(!file||file.size>32*1024*1024||!/^image\/(png|jpe?g|webp|avif|gif|heic|heif)$/i.test(file.type))throw Error('Выбери изображение до 32 МБ');
    const url=URL.createObjectURL(file),img=new Image();
    try{
      img.src=url;await img.decode();
      const logo=kind==='logo',wall=kind.startsWith('wall_'),limit=logo?240:wall?1680:1360;
      const ratio=Math.min(1,limit/Math.max(img.naturalWidth,img.naturalHeight));
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      for(const [scale,quality] of [[1,.82],[.86,.75],[.69,.67],[.52,.62],[.36,.54]]){
        canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio*scale));
        canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio*scale));
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        let src=canvas.toDataURL('image/webp',quality);
        if(!logo&&src.startsWith('data:image/png'))src=canvas.toDataURL('image/jpeg',quality);
        if(src.length<=(logo?40000:wall?205000:138000))return src;
      }
      throw Error('Выбери изображение меньшего размера');
    }catch(e){throw Error(e.name==='Error'?e.message:'Не удалось открыть фото. Попробуй JPEG, PNG или WebP.')}
    finally{URL.revokeObjectURL(url)}
  }
  function picker(key,title){
    return `<div class="ownPhoto" data-photo="${key}"><img alt="" hidden><label><span>${E(title)}</span><input type="file" accept="image/*" aria-label="${E(title)}"><b>Загрузить</b></label><button type="button" aria-label="Убрать изображение" hidden>×</button></div>`;
  }
  function bindPhoto(box,initial,change){
    const selector=box.querySelector('input'),remove=box.querySelector('button'),img=box.querySelector('img'),label=box.querySelector('b');
    let seq=0,owner=api.owner;
    function paint(src){
      box.imageValue=src;img.hidden=remove.hidden=!src;
      img.loading='lazy';img.decoding='async';if(src)img.src=src;else img.removeAttribute('src');
      label.textContent=src?'Заменить':'Загрузить';
    }
    paint(picture(initial));
    remove.onclick=()=>{seq++;box.busy=false;selector.value='';paint('');change('')};
    selector.onchange=async()=>{
      const file=selector.files[0];if(!file)return;
      const token=++seq;box.busy=true;label.textContent='Сжимаю…';
      try{
        const src=await compress(file,box.dataset.photo);
        if(token!==seq||!box.isConnected||owner!==api.owner)return;
        paint(src);change(src);
      }catch(e){if(token===seq){paint(box.imageValue);api.notify(e.message)}}
      finally{if(token===seq){box.busy=false;selector.value=''}}
    };
  }
  function rankEditor(root,rank){
    root.querySelector('#mRankGreeting').closest('.field').insertAdjacentHTML('afterend',
      '<div class="field"><label for="mRankLetter">Письмо из будущего</label><textarea id="mRankLetter" rows="4" maxlength="1600" placeholder="Откроется, когда получишь это звание">'+E(rank?.letter||'')+'</textarea></div><div class="field rankWall">'+picker('wall_rank','Обои звания')+'<small>Появятся при достижении звания, если нет обоев раздела или времени суток.</small></div>');
    bindPhoto(root.querySelector('.rankWall [data-photo]'),rank?.wallpaper,()=>{});
  }
  function opEditor(form,op){
    const input=form.querySelector('[data-so-operation-title]').closest('label');
    input.insertAdjacentHTML('afterend',picker('cover','Обложка похода'));
    const box=form.querySelector('[data-photo]');
    bindPhoto(box,op?.wallpaperData,()=>{box.changed=true});
  }
  function opCover(op){
    const src=picture(op.wallpaperData);
    return src?`<img class="ownCover" loading="lazy" decoding="async" alt="" src="${E(src)}">`:'';
  }
  function change(path,value){
    const v=api.state.v54,prev=prefs();
    const [k,field]=path.split('.');
    const update=field?{...(prev[k]||{}),[field]:value}:value;
    v.personal={...prev,[k]:update};
    if(field&&!value)delete v.personal[k][field];
    api.save();
    if(k==='brand')setText($('topic1'),'Моя '+brand());
    if(k==='cheers'||k==='notice')return;
    refresh();
  }
  function bindOrder(list,k){
    const paint=()=>{
      list.innerHTML=order(k).map((id,i)=>`<div class="ownMove" data-block="${id}"><button type="button" class="ownGrip" aria-label="Перетащить">⠿</button><span>${layouts[k][id]}</span><button type="button" data-shift="-1" aria-label="Выше" ${i?'':'disabled'}>↑</button><button type="button" data-shift="1" aria-label="Ниже" ${i===2?'disabled':''}>↓</button></div>`).join('');
    };
    paint();
    list.onclick=e=>{
      const b=e.target.closest('[data-shift]');if(!b)return;
      const ids=order(k).slice(),i=ids.indexOf(b.parentElement.dataset.block),j=i+Number(b.dataset.shift);
      if(j<0||j>=ids.length)return;
      [ids[i],ids[j]]=[ids[j],ids[i]];change(k,ids);paint();
      list.children[j].querySelector('.ownGrip').focus({preventScroll:true});
    };
    list.onpointerdown=e=>{
      const grip=e.target.closest('.ownGrip');if(!grip||e.button!==0||!e.isPrimary)return;
      e.preventDefault();
      const row=grip.parentElement;
      list.setPointerCapture(e.pointerId);row.classList.add('moving');
      list.onpointermove=ev=>{
        const target=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-block]');
        if(!target||target.parentElement!==list||target===row)return;
        const rect=target.getBoundingClientRect();
        const above=target.compareDocumentPosition(row)&Node.DOCUMENT_POSITION_FOLLOWING;
        if(above&&ev.clientY<rect.top+rect.height*.62)target.before(row);
        else if(!above&&ev.clientY>rect.top+rect.height*.38)target.after(row);
      };
      list.onlostpointercapture=()=>{list.onpointermove=null;list.onlostpointercapture=null;paint()};
      list.onpointerup=ev=>{
        if(ev.pointerId!==e.pointerId)return;
        change(k,Array.from(list.children,x=>x.dataset.block));
        list.onpointerup=null;
      };
    };
  }

  // Move existing controls intact, so the original editors and shortcuts keep working.
  function organize(root){
    const account=$('arima-account-settings');
    if(account&&!$('profileOptions')){
      const row=document.createElement('details');
      row.className='settingsGroup';row.id='profileOptions';
      row.innerHTML='<summary><span class="settingsGroupTitle"><b>Аккаунт</b></span></summary>';
      root.append(row);row.append(account);
    }
    const mealCard=$('massSettingsCard');
    if(mealCard&&mealCard.previousElementSibling)mealCard.parentElement.prepend(mealCard);
    const topics=[
      ['Мой день',[
        ['.planGroup','Планер','Расписание и повторяющиеся дела','M4 5h16v16H4zM4 10h16M8 3v4m8-4v4'],
        ['.dayGroup','Питание','Набор массы, приёмы пищи и начало арки','M5 3v5q0 4 3 4t3-4V3M8 3v18M19 3q-5 5-4 11h4m0-11v18'],
        ['.habitManagementGroup','Отказы','Привычки, правила и аватары','M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5'],
        ['#v68Group2','Напоминания','Время, уведомления и автокопии','M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 3 4 0']
      ]],
      ['Моя ARIMA',[
        ['#ownSettings','Персонализация','Пресеты, обои, баннеры, фразы и редкости','M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z'],
        ['.rankGroup','Звания и прогресс','Арки, портреты и награды','M4 11l8-6 8 6M4 18l8-6 8 6'],
        ['#lifeToolsGroup','Журнал и итоги','Записи, достижения и разбор недели','M5 4h14v16H5zM9 4v16m3-11h4m-4 4h3'],
        ['#arima-v70-advanced','Вид и поведение','Темы, общий фон, звук и анимации','M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0']
      ]],
      ['Система',[
        ['#stPreferences','Инструменты','Поиск, шаблоны и история изменений','M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],
        ['.dataGroup','Перенос данных','Экспорт и импорт файлов','M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5'],
        ['#profileOptions','Аккаунт','Синхронизация и выход','M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0'],
        ['#arima-help-settings','Обучение','Пройти интерактивный обзор','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 3q-1 .4-1 2M12 17v.1']
      ]]
    ];
    let i=0;
    topics.forEach(([label,rows],j)=>{
      let head=$('topic'+j);
      if(!head){head=document.createElement('h3');head.id='topic'+j;head.className='topicTitle';root.append(head)}
      head.textContent=j===1?'Моя '+brand():label;head.style.setProperty('order',++i,'important');
      for(const [selector,title,hint,path] of rows){
        i++;
        const row=root.querySelector(':scope > '+selector);if(!row||row.dataset.organized)continue;
        const summary=row.querySelector('summary');if(!summary)continue;
        row.dataset.organized='1';row.style.setProperty('order',i,'important');
        const front=document.createElement('span');front.className='topicLabel';
        front.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg><span><strong>${title}</strong><small>${hint}</small></span><i aria-hidden="true"></i>`;
        summary.append(front);
        summary.addEventListener('click',()=>{
          if(row.open)return;
          for(const other of root.querySelectorAll(':scope>details[open]'))if(other!==row)other.open=false;
          requestAnimationFrame(()=>{if(summary.getBoundingClientRect().top<document.querySelector('.topbar').getBoundingClientRect().bottom)summary.scrollIntoView({block:'start'})});
        });
      }
    });
  }
  let loaded,owner,arcKey,group;
  // The selected look lives in the normal editor fields. Only inactive looks
  // have snapshots. Do not copy progress, rules, reminders or rank metadata.
  const lookFields={
    base:['backgroundData','backgroundName','appStyle','compact','scenery','purposeGoal','purposeWhy'],
    personal:['images','brand','names','quotes','finishText','gallery'],
    dream:['title','why','banner'],
    theme:['theme','design','on'],
    layout:['density','wallpaperBlur','wallpaperFrame','sharpCorners','hideSecondary','dayLabelColor']
  };
  const pick=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj?.[k]!==undefined).map(k=>[k,obj[k]]));
  function captureLook(){
    const s=api.state,v=s.v54;
    return window.arimaCopyState({
      base:pick(v,lookFields.base),personal:pick(v.personal,lookFields.personal),
      dream:pick(v.journey,lookFields.dream),theme:pick(s.v68,lookFields.theme),layout:pick(s.v70,lookFields.layout)
    });
  }
  function applyFields(obj,src,keys,defaults={}){
    for(const k of keys){
      if(src?.[k]!==undefined)obj[k]=src[k];
      else if(k in defaults)obj[k]=defaults[k];
      else delete obj[k];
    }
  }
  function installLook(look){
    const s=api.state,v=s.v54;
    applyFields(v,look.base,lookFields.base,{backgroundData:'',backgroundName:'',appStyle:api.defaults.appStyle,compact:false,purposeGoal:'',purposeWhy:''});
    applyFields(v.personal??={},look.personal,lookFields.personal);
    applyFields(v.journey??={},look.dream,lookFields.dream);
    applyFields(s.v68??={},look.theme,lookFields.theme);
    applyFields(s.v70??={},look.layout,lookFields.layout);
  }
  function book(){
    const b=api.state.v54.looks;
    if(Array.isArray(b?.items)&&b.items.length&&b.items.every(x=>typeof x?.id==='string'&&typeof x.name==='string')&&b.items.some(x=>x.id===b.active))return b;
    return {active:'base',items:[{id:'base',name:'Основной'}],mode:'manual'};
  }
  const current=b=>b.items.find(x=>x.id===b.active);
  function restart(b){
    b.day=api.today();
    b.seed=Math.floor(Math.random()*2147483646)+1;
  }
  function selectLook(b,item){
    if(item.id===b.active)return;
    const previous=current(b);
    previous.look=captureLook();
    installLook(item.look||{});
    delete item.look;b.active=item.id;
  }
  function changed(b,swap=false,automatic=false){
    if(!automatic)restart(b);
    api.state.v54.looks=b;
    api.save();
    if(swap){
      loaded=null;lastMessage=-1;
      api.applyLook();
      if(api.view!=='settings'&&group)group.querySelector('.ownBody')?.replaceChildren();
    }else paintLooks();
  }
  const photoBusy=()=>Array.from(group?.querySelectorAll('[data-photo]')||[]).some(el=>el.busy);
  function rotate(){
    if(!api.owner||document.hidden||!api.state.v54.looks||!document.body.classList.contains('arima-auth-ready'))return;
    const b=book(),n=b.items.length;
    if(n<2||!['order','random'].includes(b.mode)||b.day===api.today()||photoBusy()||document.querySelector('dialog[open],#modalLayer.show'))return;
    const elapsed=dayIndex(api.today())-dayIndex(b.day);
    if(!(elapsed>0))return;
    let i=b.items.indexOf(current(b));
    if(b.mode==='order')i=(i+elapsed)%n;
    else{
      // Advance the same seed on every device. Exclude the current index.
      let seed=Number(b.seed)||1;
      for(let d=0;d<Math.min(elapsed,36525);d++){
        seed=seed*48271%2147483647;
        i=(i+1+Math.floor(seed/2147483647*(n-1)))%n;
      }
      b.seed=seed;
    }
    selectLook(b,b.items[i]);b.day=api.today();changed(b,true,true);
  }
  function paintLooks(){
    const host=group?.querySelector('#ownLooks .ownGrid');if(!host||owner!==api.owner)return;
    const b=book(),now=current(b),items=b.items;
    const act=(id,text,label=text)=>`<button type="button" data-look="${id}" aria-label="${E(label)}">${text}</button>`;
    host.innerHTML=`<div class="lookPanel wide">
      <div class="lookList"></div>
      <form class="lookForm"><input maxlength="36" placeholder="Название пресета" aria-label="Название пресета" autocomplete="off"><button type="submit">＋ Создать</button></form>
      <div class="lookModes">${[['manual','Вручную'],['order','По порядку'],['random','Случайно']].map(([m,t])=>`<button type="button" data-mode="${m}" aria-pressed="${m===b.mode}">${t}</button>`).join('')}</div>
      <small>${b.mode==='manual'?'Оформление меняется только по твоему выбору.':items.length===1?'Добавь второй пресет для ежедневной смены.':'Новый пресет каждый день с полуночи по местному времени.'}</small>
      <small>Новый пресет открывается с чистым оформлением. Изменения сохраняются в выбранном пресете. Дела, звания и отказы общие.</small>
    </div>`;
    const list=host.querySelector('.lookList'),form=host.querySelector('form'),input=form.querySelector('input');
    const ready=()=>{if(photoBusy()){api.notify('Дождись загрузки картинки');return false}return api.owner===owner&&host.isConnected};
    let editing=null;
    items.forEach((item,i)=>{
      const active=now===item,look=item.look,images=(active?prefs():look?.personal)?.images||{};
      const dream=active?api.state.v54.journey:look?.dream;
      const src=picture(images.banner)||picture(images[slot(new Date().getHours())])||picture(dream?.banner)||picture(images.wall_tasks)||picture(active?api.state.v54.backgroundData:look?.base?.backgroundData)||picture(Object.values(images).find(picture));
      const row=document.createElement('div');row.className='lookRow';row.classList.toggle('selected',active);
      row.innerHTML=`<button type="button" class="lookSelect" data-look="use" aria-pressed="${active}"><img alt="" loading="lazy" decoding="async"><span><b>${E(item.name)}</b><small>${active?'Выбран · ':''}${E(clean(dream?.title,50)||'Без мечты')}</small></span></button>
        ${i>0?act('up','↑','Выше · '+item.name):''}${i<items.length-1?act('down','↓','Ниже · '+item.name):''}${act('rename','✎','Переименовать · '+item.name)}${active?'':act('remove','×','Удалить · '+item.name)}`;
      row.querySelector('img').src=src||'arima-horizon.webp';
      row.onclick=e=>{
        const action=e.target.closest('button')?.dataset.look;if(!action||!ready())return;
        if(action==='rename'){
          editing=item;input.value=item.name;form.querySelector('button').textContent='Сохранить';
          if(!form.querySelector('[data-look]')){
            form.insertAdjacentHTML('beforeend',act('cancel','×','Отмена'));
            form.querySelector('[data-look]').onclick=paintLooks;
          }
          input.focus();input.select();return;
        }
        if(action==='use'){if(active)return;selectLook(b,item);changed(b,true);return}
        if(action==='remove'){
          if(active||!confirm('Удалить пресет «'+item.name+'» вместе с его оформлением и мечтой?'))return;
          items.splice(i,1);
        }else if(action==='up'||action==='down'){
          const j=i+(action==='up'?-1:1);[items[i],items[j]]=[items[j],items[i]];
        }
        changed(b);
      };
      list.append(row);
    });
    form.onsubmit=e=>{
      e.preventDefault();if(!ready())return;
      const name=clean(input.value,36);
      if(!name||items.some(x=>x!==editing&&x.name.toLowerCase()===name.toLowerCase())){input.focus();api.notify('Введи уникальное название');return}
      if(editing){editing.name=name;changed(b);return}
      const item={id:api.uid(),name};items.push(item);selectLook(b,item);changed(b,true);
      api.notify('Пресет создан. Настрой баннер, обои и мечту');
    };
    host.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>{if(ready()&&b.mode!==btn.dataset.mode){b.mode=btn.dataset.mode;changed(b)}});
  }

  function settings(){
    const root=document.querySelector('#view-settings .settingsGroups');if(!root||!api.owner)return;
    const p=prefs(),arcs=[...new Set([1,...api.state.ranks.map(r=>Number(r.arc)||1)])].sort((a,b)=>a-b);
    if(!group){
      group=document.createElement('details');group.id='ownSettings';group.className='settingsGroup';
      root.prepend(group);
    }
    if(owner===api.owner&&loaded===api.state&&arcKey===arcs.join()){organize(root);return}
    if(owner!==api.owner)group.open=false;
    const opened=new Set(owner===api.owner?[...group.querySelectorAll('details[open]')].map(d=>d.id):[]);
    loaded=api.state;owner=api.owner;arcKey=arcs.join();
    const section=(id,title,body)=>`<details id="${id}" ${opened.has(id)?'open':''}><summary>${title}</summary><div class="ownGrid">${body}</div></details>`;
    const field=(key,label,value,placeholder,n=22)=>`<label class="ownField">${E(label)}<input type="text" data-own="${key}" maxlength="${n}" value="${E(clean(value,n))}" placeholder="${E(placeholder)}"></label>`;
    const multi=(key,title,placeholder)=>`<label class="ownField wide">${title}<textarea data-own="${key}" rows="4" maxlength="8000" placeholder="${placeholder}">${E(clean(p[key],8000))}</textarea></label>`;
    group.innerHTML=`<summary><span class="settingsGroupIcon">✦</span><span class="settingsGroupTitle"><b>Персонализация</b><span>Обои, баннер, названия и свои фразы</span></span><span class="settingsGroupArrow">›</span></summary>
    <div class="ownBody">
    ${section('ownLooks','Пресеты оформления','')}
    ${section('ownIdentity','Название и разделы',field('brand','Название приложения',p.brand,'ARIMA',20)+picker('logo','Логотип')+
      Object.keys(screens).map(k=>field('names.'+k,screens[k],p.names?.[k],screens[k])).join(''))}
    ${section('ownTimeWalls','Обои по времени суток','<small class="wide">Фон всего экрана меняется по местному времени. Для пропущенных периодов используются общие обои.</small>'+periods.map(([k,label,t])=>picker('wall_time_'+k,label+' · '+t)).join(''))}
    ${section('ownWalls','Обои разделов',Object.keys(screens).map(k=>picker('wall_'+k,screens[k])).join('')+'<small class="wide">Свой фон раздела имеет приоритет. Убери его, чтобы обои менялись по времени суток.</small>')}
    ${section('ownArt','Баннер по времени суток',picker('banner','На весь день')+'<small>Выбери общий баннер или добавь свой для каждого времени суток. Время местное.</small>'+periods.map(([k,label,t])=>picker(k,label+' · '+t)).join(''))}
    ${section('ownFinal','Финал дня',picker('finish','Картинка или GIF')+field('finishText','Фраза в финале',p.finishText,'Сегодня ты сдержал слово.',160)+'<small class="wide">Сцена открывается один раз за идеальный день, если включена в настройках атмосферы.</small>')}
    ${section('ownSounds','Звуки','<small class="wide">Только на этом устройстве. До 1 МБ и 12 секунд. Для дела играют первые 2 секунды, для остальных событий — до 8.</small>')}
    ${section('ownWords','Цитаты, сообщения и уведомления',multi('quotes','Цитата на баннере · одна строка на день','Список будет повторяться по кругу')+
      multi('cheers','После выполнения дела · по одной фразе на строку','Пусто — стандартные сообщения')+
      field('notice','Заголовок уведомлений',p.notice,brand(),50)+'<button type="button" class="secondaryBtn" id="ownNotices">Тексты напоминаний →</button>')}
    ${section('ownRanks','Арки и редкости',arcs.map(n=>field('arcs.'+n,'Арка '+api.roman(n),p.arcs?.[n],'АРКА '+api.roman(n),38)).join('')+
      '<small class="wide">Задай цвет и название. Выбери редкость и напиши фразу повышения в редакторе звания.</small><div class="wide" id="ownTiers"></div><button class="secondaryBtn" type="button" id="ownAddTier">＋ Своя редкость</button>')}
    ${section('ownOrder','Порядок блоков в допусках',Object.keys(layouts).map(k=>`<div><b>Допуски</b><div class="ownList" data-order="${k}"></div></div>`).join('')+'<small class="wide">Перетащи за ⠿ или используй стрелки.</small>')}
    </div>`;
    paintLooks();
    $('ownLooks').ontoggle=()=>{if($('ownLooks')?.open&&!$('ownLooks').contains(document.activeElement))paintLooks()};
    window.arimaFinale.sounds(group.querySelector("#ownSounds .ownGrid"));
    delete group.dataset.organized;organize(root);
    group.querySelectorAll('[data-own]').forEach(input=>{
      input.oninput=()=>change(input.dataset.own,input.value);
    });
    group.querySelectorAll('[data-photo]').forEach(box=>{
      const key=box.dataset.photo;
      bindPhoto(box,p.images?.[key],src=>change('images.'+key,src));
    });
    group.querySelectorAll('[data-order]').forEach(list=>bindOrder(list,list.dataset.order));
    $('ownNotices').onclick=()=>{
      const el=$('v68Group2');
      const field=document.querySelector('#systemTools input');if(field){field.value='';field.dispatchEvent(new Event('input'))}
      if(!el)return;
      for(let d=el;d;d=d.parentElement)if(d.tagName==='DETAILS')d.open=true;
      el.scrollIntoView({block:'start'});el.querySelector('[data-r="txt"]')?.focus({preventScroll:true});
    };
    const tiers=()=>Array.isArray(prefs().rarities)?prefs().rarities:[];
    function paintTiers(){
      const host=$('ownTiers');
      host.innerHTML=rarities().map(t=>`<div class="ownTier" data-key="${E(t.key)}"><input type="color" aria-label="Цвет редкости" value="${t.color}"><input type="text" maxlength="28" aria-label="Название редкости" value="${E(t.name)}"><button type="button" aria-label="Убрать редкость">×</button></div>`).join('');
      for(const row of host.children){
        const id=row.dataset.key,[color,label]=row.querySelectorAll('input');
        const update=()=>{
          if(!label.value.trim()){label.value=tiers().find(t=>t.key===id).name;return}
          change('rarities',tiers().map(t=>t.key===id?{key:id,name:label.value.trim(),color:color.value}:t));
        };
        label.onchange=update;color.oninput=update;
        row.querySelector('button').onclick=()=>{
          if(api.state.ranks.some(r=>r.rarityOverride===id))return api.notify('Сначала замени эту редкость у званий');
          change('rarities',tiers().filter(t=>t.key!==id));paintTiers();
        };
      }
    }
    paintTiers();
    $('ownAddTier').onclick=()=>{
      change('rarities',[...tiers(),{key:'user-'+api.uid(),name:'Новая редкость',color:'#f36954'}]);paintTiers();
      $('ownTiers').lastElementChild?.querySelector('[type=text]')?.select();
    };
  }
  function quickEntry(){
    const form=$('hAdd'),input=form.querySelector('input'),panel=form.parentElement;
    const plus=panel.querySelector('.hPlus');
    plus.removeAttribute('data-modal');
    plus.onclick=()=>{
      if(api.day<api.earliest())return api.notify('За этот день осталась только статистика');
      panel.querySelector('.hSection').after(form);
      input.focus({preventScroll:true});form.scrollIntoView({block:'nearest'});
    };
    input.addEventListener('keydown',e=>{if(e.key==='Escape')input.blur()});
    form.addEventListener('focusout',()=>requestAnimationFrame(()=>{
      if(!form.contains(document.activeElement)&&form.nextElementSibling)panel.append(form);
    }));
  }
  quickEntry();
  let timeSlot=slot(new Date().getHours());
  function checkTime(){
    rotate();
    const now=slot(new Date().getHours());
    if(timeSlot!==now&&api.owner&&api.state?.v54){
      timeSlot=now;banner();api.wall(api.state.v54.backgroundData||'');
    }
  }
  setInterval(checkTime,60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkTime()});
  window.addEventListener('pageshow',checkTime);
  window.addEventListener('arima:account-ready',()=>{
    if(owner!==api.owner){loaded=null;owner=null;group?.remove();group=null;lastMessage=-1}
    refresh();queueMicrotask(rotate);
  });
  return {settings,refresh,banner,wallpaper,arc,rarities,message,next,brand,opEditor,opCover,rankEditor,
    notice:()=>clean(prefs().notice,50)||brand()};
};
