// Personal dream banner and task marker.
window.createArimaChronicle = function(api) {
  'use strict';
  const E = x => api.esc(String(x ?? ''));
  const $ = id => document.getElementById(id);
  const make = (tag, id, cls) => {
    const el = document.createElement(tag);
    el.id = id;
    el.className = cls;
    return el;
  };
  const banner = make('section','dreamHero','dreamHero');
  const dialog = make('dialog','cqDialog','cqDialog');
  dialog.setAttribute('aria-labelledby','cqDialogTitle');
  banner.hidden=true;
  banner.innerHTML='<button type="button" class="dreamOpen" data-cq="dream"><img alt="" decoding="async" hidden><span>МЕЧТА</span><strong></strong></button>';
  $('view-ranks').prepend(banner);
  document.body.append(dialog);
  const forge = '<svg class="cqForgeArt" viewBox="0 0 100 160" aria-hidden="true"><defs><linearGradient id="cqSteel" x1="0" x2="1" y1="0" y2="0"><stop stop-color="#6b7783"/><stop offset=".48" stop-color="#f0f3f5"/><stop offset=".5" stop-color="#929da8"/><stop offset="1" stop-color="#4f5963"/></linearGradient></defs><path d="M50 4 64 37 56 113 44 113 36 37Z" fill="url(#cqSteel)" stroke="#dce4e9" stroke-width="1"/><path d="M50 8v105" stroke="#fff" opacity=".65"/><path class="cqHeat" d="M37 40 44 110 50 110 50 14Z" fill="#fb713c"/><path d="M29 115 50 110 71 115 68 120 50 117 32 120Z" fill="#9ca7b1"/><path d="M45 121h10l-2 25h-6Z" fill="#64717c"/><path d="m44 148 6-4 6 4-6 8Z" fill="#b9c3cb"/></svg>';
  let owner;
  const stages = ['Странник', 'Наёмник', 'Охотник', 'Одержимый'];
  const stage = i => stages[Math.min(3, Math.max(0, Math.floor(i * 4 / Math.max(1, api.state.ranks.length))))];
  const data = () => {
    const v = api.state.v54;
    if (!v.chronicle || typeof v.chronicle !== 'object') v.chronicle = {};
    return v.chronicle;
  };
  const roots=d=>api.rawTasks(api.state.tasksByDay[d]||{});
  const button = (action, label, cls = '') => '<button type="button" class="' + cls + '" data-cq="' + action + '">' + label + '</button>';
  const dream = () => {
    const j = api.state.v54.journey || {};
    return j.title || (api.state.v54.purposeGoal !== api.defaults.purposeGoal ? api.state.v54.purposeGoal : '') || '';
  };
  const entry=()=>api.state.v54.journey||{};
  const cover=()=>/^data:image\/(?:webp|jpeg|png|gif);base64,/i.test(entry().banner||'')?entry().banner:'';
  const description=()=>entry().why??(api.state.v54.purposeWhy!==api.defaults.purposeWhy?api.state.v54.purposeWhy:'');
  let editing=0;
  function displayImage(img,src){
    if(src){if(img.getAttribute('src')!==src)img.src=src;}
    else img.removeAttribute('src');
    img.hidden=!src;
  }

  const cashLine=make('small','dreamSaved','dreamSaved');
  banner.querySelector('button').append(cashLine);
  const fundKey=()=>dream().trim().replace(/\s+/g,' ').toLowerCase();
  const funds=()=>Array.isArray(data().funds)?data().funds:[];
  const fund=()=>funds().find(f=>f?.key===fundKey()&&Number.isSafeInteger(f.target)&&f.target>0&&Number.isSafeInteger(f.saved)&&f.saved>=0);
  const number=x=>x.toLocaleString('ru-RU',{maximumFractionDigits:2});
  const percent=f=>Math.min(100,Math.floor(f.saved/f.target*100));
  function cents(input){
    const value=input.value.trim().replace(/[\s\u00a0]/g,'').replace(',','.');
    if(!/^\d{1,12}(\.\d{1,2})?$/.test(value))return null;
    return Math.round(Number(value)*100);
  }
  function showFund(edit=false){
    const container=dialog.querySelector('.dreamFund');
    if(!dream()){container.hidden=true;return}
    const f=fund(),key=fundKey(),user=api.owner;
    const field=(id,label,value='')=>`<label class="cqField">${label}<input required maxlength="18" id="${id}" inputmode="decimal" placeholder="0" value="${value}"></label>`;
    const btn=(name,label)=>`<button type="button" class="${name}">${label}</button>`;
    const money=x=>number(x/100)+' '+E(f.currency);
    let html='<b>Цена мечты</b>';
    if(edit){
      html+=field('fundTarget','Нужно',f?f.target/100:'')+field('fundSaved','Уже накоплено',f?f.saved/100:0)
        +'<label class="cqField">Валюта<select id="fundCurrency">'+['₽','$','€','¥','₸','₴'].map(c=>`<option ${f?.currency===c?'selected':''}>${c}</option>`).join('')+'</select></label>'
        +'<div class="dreamActions"><button type="submit" class="cqPrimary">Сохранить</button>'+btn('cancelFund','Отмена')+'</div>';
    }else if(f){
      html+='<div>'+money(f.saved)+' из '+money(f.target)+' · '+percent(f)+'%</div><progress max="'+f.target+'" value="'+f.saved+'"></progress>'
        +'<div class="small">'+(f.saved>=f.target?'Сумма собрана':'Осталось '+money(f.target-f.saved))+'</div>'
        +field('fundAdd','Сколько отложил')+'<div class="dreamActions"><button type="submit" class="cqPrimary">+ Добавить</button>'+btn('editFund','Изменить сумму')+'</div>';
    }else html+=btn('editFund','Задать сумму');
    container.innerHTML=html+'<div role="status"></div>';
    const on=(cls,action)=>{const b=container.querySelector(cls);if(b)b.onclick=action};
    on('.editFund',()=>showFund(true));
    on('.cancelFund',()=>showFund());
    container.onsubmit=e=>{
      e.preventDefault();
      if(user!==api.owner||key!==fundKey()||!user||!dialog.open)return;
      const amount=edit?0:cents($('fundAdd'));
      const target=edit?cents($('fundTarget')):f.target;
      const saved=edit?cents($('fundSaved')):f.saved+amount;
      if(!target||saved===null||saved>99999999999999||(!edit&&!amount)){
        container.querySelector('[role=status]').textContent='Проверь суммы. Цель и пополнение должны быть больше нуля. Допустимы две цифры после запятой.';
        return;
      }
      const currency=edit?$('fundCurrency').value:f.currency;
      data().funds=[...funds().filter(item=>item?.key!==key),{key,target,saved,currency}];
      api.save();bannerPaint();showFund();
    };
  }
  const rival=make('details','weeklyRival','weeklyRival');
  function paintRival(){
    const overview=api.state.ranks.length&&$('rankOverview');
    const anchor=overview||banner;
    if(anchor.nextElementSibling!==rival)anchor.after(rival);
    const today=api.today(),start=api.start();
    const short=d=>d.slice(8)+'.'+d.slice(5,7);
    function period(offset){
      const values=[0,0,0];
      let days=0;
      for(let i=offset;i<offset+7;i++){
        const d=api.shift(today,-i);
        if(d<start)continue;
        const s=api.status(d);
        if(!s.eligible)continue;
        days++;
        values[0]+=s.tasks.doneCount;
        values[1]+=Number(s.habitCredit);
        values[2]+=s.units;
      }
      return {days,values,label:short(api.shift(today,-offset-6))+'–'+short(api.shift(today,-offset))};
    }
    const last=period(1),before=period(8),ready=before.days===7&&last.days===7;
    const row=(label,i)=>{
      const scale=i===2?10:1,delta=(last.values[i]-before.values[i])/scale;
      const change=ready?(delta>0?'+':'')+number(delta):'—';
      return `<tr><th scope="row">${label}</th><td>${before.days?number(before.values[i]/scale):'—'}</td><td>${last.days?number(last.values[i]/scale):'—'}</td><td class="${ready&&delta>0?'gain':''}">${change}</td></tr>`;
    };
    rival.innerHTML='<summary>Личный соперник</summary><table><thead><tr><th>7 дней</th><th>'+before.label+'</th><th>'+last.label+'</th><th>Разница</th></tr></thead><tbody>'
      +row('Дела',0)+row('Дни без срывов',1)+row('Баллы',2)+'</tbody></table><p>Учитываются завершённые дни. '+(ready?'Сравнение с предыдущими семью днями.':'Разница появится после 14 дней протокола.')+'</p>';
  }
  function bannerPaint(){
    const name=dream()||'Добавить мечту',label=banner.querySelector('strong');
    if(label.textContent!==name)label.textContent=name;
    displayImage(banner.querySelector('img'),cover());
    const f=fund();
    cashLine.hidden=!f;
    cashLine.textContent=f?'Накоплено · '+percent(f)+'%':'';
    banner.classList.toggle('hasFund',!!f);
  }
  function dreamPanel(){
    shell(dream()||'Мечта','<img class="dreamPreview" alt="" hidden><p class="dreamDescription"></p><form class="dreamFund"></form><div class="dreamActions">'+button('edit-dream','Изменить','cqPrimary')+button('close','Закрыть')+'</div>');
    showFund();
    displayImage(dialog.querySelector('img'),cover()||'arima-dawn.webp');
    dialog.querySelector('.dreamDescription').textContent=description()||'Здесь можно написать, о чём ты мечтаешь и почему это важно.';
  }
  async function compress(file){
    if(window.arimaFinale.gifType(file))return window.arimaFinale.gif(file);
    if(!/^image\/(?:jpeg|png|webp|avif|gif|heic|heif)$/i.test(file.type)||file.size>32*1024*1024)throw Error('Выбери фотографию до 32 МБ.');
    const url=URL.createObjectURL(file), img=new Image();
    try{
      img.src=url;await img.decode();
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
      const scale=Math.min(1,1440/img.naturalWidth,960/img.naturalHeight);
      for(const [factor,quality] of [[1,.82],[.86,.75],[.68,.7],[.52,.62]]){
        canvas.width=Math.max(1,Math.round(img.naturalWidth*scale*factor));
        canvas.height=Math.max(1,Math.round(img.naturalHeight*scale*factor));
        ctx.fillStyle='#101116';ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
        if(blob&&blob.size<=165*1024){
          return await new Promise((resolve,reject)=>{
            const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob);
          });
        }
      }
      throw Error('Выбери картинку меньшего размера.');
    } finally {URL.revokeObjectURL(url);}
  }
  function editDream(){
    const account=api.owner, ticket=++editing;
    let src=cover();
    shell('Моя мечта','<form id="dreamEditor"><img alt="" class="dreamPreview" hidden><label class="cqField">Картинка<input type="file" id="dreamFile" accept="image/*"></label><button type="button" id="dreamClear">Убрать картинку</button><label class="cqField">Название<input id="dreamName" required maxlength="160" placeholder="ЯПОНИЯ"></label><label class="cqField">Описание<textarea id="dreamText" rows="6" placeholder="Что это за мечта и почему она важна для тебя?"></textarea></label><p role="status"></p><div class="dreamActions"><button class="cqPrimary" type="submit">Сохранить</button>'+button('dream','Отмена')+'</div></form>');
    const form=$('dreamEditor'),img=form.querySelector('img'),file=$('dreamFile'),note=form.querySelector('[role=status]'),save=form.querySelector('[type=submit]'),clear=$('dreamClear');
    const active=()=>ticket===editing&&account===api.owner&&api.owner&&form.isConnected&&dialog.open;
    $('dreamName').value=dream();$('dreamText').value=description()||'';
    const preview=()=>{displayImage(img,src);clear.hidden=!src;};
    preview();
    clear.onclick=()=>{src='';file.value='';note.textContent='';preview();};
    file.onchange=async()=>{
      if(!file.files[0])return;
      file.disabled=clear.disabled=save.disabled=true;note.textContent='Сжимаю картинку…';
      try{
        const image=await compress(file.files[0]);if(!active())return;
        src=image;preview();note.textContent='Готово · '+Math.ceil(src.length*.75/1024)+' КБ';
      }catch(err){note.textContent=err.name==='EncodingError'?'Не удалось открыть фото. Попробуй JPEG или PNG.':err.message;file.value='';}
      finally{file.disabled=clear.disabled=save.disabled=false;}
    };
    form.onsubmit=e=>{
      e.preventDefault();if(!active()||save.disabled)return;
      const title=$('dreamName').value.trim();
      if(!title){note.textContent='Введи название мечты.';return;}
      api.state.v54.journey={...entry(),title,why:$('dreamText').value,banner:src};
      api.save();bannerPaint();dreamPanel();
    };
  }
  function dayPaint(m){
    const d=api.day, list=roots(d), choice=data().boss?.[d];
    const boss=list.find(t=>!api.done(t)&&String(t.id)===String(choice))||list.find(t=>!api.done(t)&&t.recurringMain)||list.find(t=>!api.done(t)&&/^ворк$/i.test(t.title.trim()))||list.find(t=>!api.done(t));
    const old=$('taskContent')?.querySelector('.cqBoss');
    const row=boss&&$('taskContent')?.querySelector('[data-task-row="'+CSS.escape(String(boss.id))+'"]');
    if(old!==row){old?.classList.remove('cqBoss');old?.removeAttribute('title');}
    if(row){row.classList.add('cqBoss');row.title=api.mainForDay(list,d)===boss?'Главное дело дня':'Следующее дело';}
  }
  function shell(title, html) {
    dialog.innerHTML = '<div class="cqDialogHead"><div><small>ARIMA · путь</small><h2 id="cqDialogTitle">' +
      E(title) + '</h2></div>' + '<button type="button" aria-label="Закрыть окно" class="cqClose" data-cq="close">×</button>' + '</div><div class="cqDialogBody">' + html + '</div>';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  function decoratePromotion(layer, rank) {
    const art = layer.querySelector('.rankPromotionArt');
    if (art && !art.querySelector('.cqForgeArt')) {
      art.insertAdjacentHTML('beforeend', forge);
      art.classList.add('cqForge');
    }
    const body = layer.querySelector('.rankPromotionBody');
    if (body && !body.querySelector('.cqRankLabel')) {
      const idx = api.state.ranks.findIndex(r => r.id === rank.id);
      const title = stage(idx);
      body.querySelector('.rankPromotionKicker')?.insertAdjacentHTML('afterend', '<small class="cqRankLabel">Ковка · ' + E(title) + '</small>');
    }
  }
  function render(m){
    if(!m)return;
    if(owner!==api.owner){rival.remove();rival.replaceChildren();rival.open=false;owner=api.owner;if(dialog.open)dialog.close();banner.querySelector('img').removeAttribute('src');banner.querySelector('strong').textContent='';dialog.replaceChildren();}
    banner.hidden=!api.owner;
    if(api.owner){bannerPaint();if(api.view==='tasks')dayPaint(m);if(api.view==='ranks')paintRival();}
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-cq]');
    if(!b||!api.owner)return;
    if(b.dataset.cq==='close')dialog.close();
    else if(b.dataset.cq==='dream')dreamPanel();
    else if(b.dataset.cq==='edit-dream')editDream();
  });
  return {refresh:render,decoratePromotion};
};
