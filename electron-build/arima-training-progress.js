(()=>{'use strict';
const WEEKDAYS=['Воскресенье','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота'];
const hostId='trainingProgressionHost';
let draft=null,dirty=false,openPhase=0;
const clone=value=>JSON.parse(JSON.stringify(value));
const localDay=()=>{const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)};
const validDay=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||''))&&!Number.isNaN(new Date(`${value}T00:00:00`).getTime());
const id=()=>`training-phase-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;
const blankDays=()=>Object.fromEntries(WEEKDAYS.map((_,day)=>[day,{morning:'',gym:''}]));
const blankPhase=(index=0)=>({id:id(),title:`Этап ${index+1}`,days:blankDays()});
const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||min));
function normalize(raw){
 const phases=(Array.isArray(raw?.phases)?raw.phases:[]).map((phase,index)=>{
  const days=blankDays();
  WEEKDAYS.forEach((_,day)=>{const entry=phase?.days?.[day]||{};days[day]={morning:String(entry.morning||''),gym:String(entry.gym||'')}});
  return{id:String(phase?.id||`training-phase-${index+1}`),title:String(phase?.title||`Этап ${index+1}`).trim().slice(0,48)||`Этап ${index+1}`,days};
 }).filter(Boolean);
 return{enabled:!!raw?.enabled,startDate:validDay(raw?.startDate)?String(raw.startDate):localDay(),intervalDays:clamp(Math.round(Number(raw?.intervalDays)||14),1,3650),phases:phases.length?phases:[blankPhase(0)]};
}
function product(){return window.arimaCloudBridge?.product}
function readStored(){try{return normalize(product()?.read?.()?.v54?.trainingProgression)}catch{return normalize(null)}}
function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
function readForm(){
 const host=document.getElementById(hostId);if(!host)return normalize(draft||readStored());
 const cfg=clone(draft||readStored());
 cfg.enabled=!!host.querySelector('#trainingProgressionEnabled')?.checked;
 const date=host.querySelector('#trainingProgressionStart')?.value;cfg.startDate=validDay(date)?date:cfg.startDate;
 cfg.intervalDays=clamp(Math.round(Number(host.querySelector('#trainingProgressionInterval')?.value)||cfg.intervalDays),1,3650);
 cfg.phases=cfg.phases.map((phase,index)=>{
  const title=host.querySelector(`#trainingP${index}Title`)?.value;
  const days={};WEEKDAYS.forEach((_,day)=>{days[day]={morning:host.querySelector(`#trainingP${index}D${day}Morning`)?.value??phase.days[day]?.morning??'',gym:host.querySelector(`#trainingP${index}D${day}Gym`)?.value??phase.days[day]?.gym??''}});
  return{id:phase.id,title:String(title??phase.title).trim().slice(0,48)||`Этап ${index+1}`,days};
 });
 return normalize(cfg);
}
function phaseSummary(cfg){
 const today=localDay(),elapsed=Math.floor((Date.parse(`${today}T00:00:00Z`)-Date.parse(`${cfg.startDate}T00:00:00Z`))/86400000);
 if(elapsed<0)return`Старт через ${Math.abs(elapsed)} дн.`;
 const index=Math.min(cfg.phases.length-1,Math.floor(elapsed/cfg.intervalDays));
 const until=cfg.intervalDays-(elapsed%cfg.intervalDays);
 const current=cfg.phases[index]?.title||`Этап ${index+1}`;return index===cfg.phases.length-1?`Сейчас: ${current} · последний настроенный этап`:`Сейчас: ${current} · следующий через ${until} дн.`;
}
function phaseMarkup(phase,index,cfg){
 const active=index===openPhase;
 const dayMarkup=WEEKDAYS.map((name,day)=>`<details class="tpDay" ${day===1?'open':''}><summary>${name}</summary><div class="tpFields"><label>Утренняя тренировка<textarea id="trainingP${index}D${day}Morning" rows="3" placeholder="Один пункт на строку" maxlength="4000">${escapeHtml(phase.days[day]?.morning||'')}</textarea></label><label>Тренажёрный зал<textarea id="trainingP${index}D${day}Gym" rows="3" placeholder="Один пункт на строку" maxlength="4000">${escapeHtml(phase.days[day]?.gym||'')}</textarea></label></div></details>`).join('');
 return`<section class="tpPhase"><div class="tpPhaseHead"><button type="button" class="tpPhaseToggle" data-training-phase-toggle="${index}" aria-expanded="${active}"><span class="tpPhaseIndex">${String(index+1).padStart(2,'0')}</span><span><b>${escapeHtml(phase.title||`Этап ${index+1}`)}</b><small>Дни ${index*cfg.intervalDays+1}–${(index+1)*cfg.intervalDays}</small></span><i>${active?'−':'+'}</i></button>${cfg.phases.length>1?`<button type="button" class="tpRemove" data-training-phase-remove="${index}" aria-label="Удалить этап ${index+1}" title="Удалить этап">×</button>`:''}</div><div class="tpPhaseBody" ${active?'':'hidden'}><label class="tpTitleField">Название этапа<input id="trainingP${index}Title" maxlength="48" value="${escapeHtml(phase.title||`Этап ${index+1}`)}"></label><div class="tpDayList">${dayMarkup}</div></div></section>`;
}
function render(){
 const host=document.getElementById(hostId);if(!host)return;
 if(!draft||!dirty)draft=readStored();
 const cfg=normalize(draft);draft=cfg;openPhase=Math.max(0,Math.min(openPhase,cfg.phases.length-1));
 host.innerHTML=`<div class="settingsHead">Прогрессия тренировок</div><div class="tpBody"><p class="tpIntro">Задай план для каждого дня недели. Этап автоматически меняется через выбранное число календарных дней, считая от даты старта; последний этап остаётся активным, пока ты не добавишь следующий.</p><div class="tpTop"><label class="tpSwitch"><input id="trainingProgressionEnabled" type="checkbox" ${cfg.enabled?'checked':''}><span></span><b>Включить автоматическую прогрессию</b></label><span class="tpStatus">${escapeHtml(phaseSummary(cfg))}</span></div><div class="tpControls"><label>Дата старта<input id="trainingProgressionStart" type="date" value="${cfg.startDate}"></label><label>Менять этап каждые, дней<input id="trainingProgressionInterval" type="number" min="1" max="3650" value="${cfg.intervalDays}"></label></div><div class="tpPhaseList">${cfg.phases.map((phase,index)=>phaseMarkup(phase,index,cfg)).join('')}</div><div class="tpActions"><button type="button" class="secondaryBtn" id="trainingPhaseAdd">＋ Добавить этап</button><button type="button" class="primaryBtn" id="trainingProgressionSave">Сохранить прогрессию</button></div><p class="tpFoot">Пункты из активного этапа появятся как обычный блок задач с чек-листом. Уже созданные дела за прошлые даты сохраняются. Если те же упражнения есть в недельных шаблонах, удали один из повторяющихся наборов.</p></div>`;
 host.dataset.trainingRendered='true';
}
function markDraft(){draft=readForm();dirty=true}
function save(){
 const cfg=readForm();if(!validDay(document.getElementById('trainingProgressionStart')?.value)){product()?.trainingProgressionNotify?.('Укажи корректную дату начала прогрессии');return}
 draft=cfg;dirty=false;
 const api=product();if(typeof api?.update!=='function'){dirty=true;api?.trainingProgressionNotify?.('Сохранение сейчас недоступно');return}
 try{const saved=api.update(state=>{state.v54=state.v54||{};state.v54.trainingProgression=cfg;return state},true);if(saved?.v54?.trainingProgression)draft=normalize(saved.v54.trainingProgression);render();product()?.trainingProgressionNotify?.('Прогрессия тренировок сохранена')}catch(error){dirty=true;product()?.trainingProgressionNotify?.('Не удалось сохранить прогрессию')}
}
function onClick(event){
 const add=event.target.closest('#trainingPhaseAdd');if(add){markDraft();draft.phases.push(blankPhase(draft.phases.length));openPhase=draft.phases.length-1;render();return}
 const remove=event.target.closest('[data-training-phase-remove]');if(remove){markDraft();const index=Number(remove.dataset.trainingPhaseRemove);if(draft.phases.length>1){draft.phases.splice(index,1);if(openPhase>=draft.phases.length)openPhase=draft.phases.length-1;else if(index<openPhase)openPhase--;render()}return}
 const toggle=event.target.closest('[data-training-phase-toggle]');if(toggle){markDraft();openPhase=Number(toggle.dataset.trainingPhaseToggle);render();return}
 if(event.target.closest('#trainingProgressionSave'))save();
}
function onInput(event){if(event.target.closest(`#${hostId}`)){draft=readForm();dirty=true}}
function mount(){
 const host=document.getElementById(hostId);if(!host)return;
 if(!host.dataset.trainingBound){host.addEventListener('click',onClick);host.addEventListener('input',onInput);host.dataset.trainingBound='true'}
 if(!host.dataset.trainingRendered||!dirty)render();
}
const style=document.createElement('style');style.textContent=`#${hostId}{overflow:hidden}.tpBody{display:grid;gap:14px;padding:16px 18px 18px}.tpIntro,.tpFoot{margin:0;color:var(--muted,#92949b);font-size:12px;line-height:1.55}.tpTop{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.tpSwitch{display:flex;align-items:center;gap:10px;cursor:pointer;color:var(--text,#ececf0);font-size:12px;font-weight:750}.tpSwitch input{position:absolute;opacity:0;width:1px;height:1px}.tpSwitch span{position:relative;width:38px;height:22px;border:1px solid var(--line,#34363c);border-radius:99px;background:#141519;transition:background .14s ease,border-color .14s ease}.tpSwitch span:after{content:'';position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:50%;background:#a2a3a8;transition:transform .14s ease,background .14s ease}.tpSwitch input:checked+span{background:rgba(129,170,247,.14);border-color:var(--acc,#81aaf7)}.tpSwitch input:checked+span:after{transform:translateX(16px);background:var(--acc,#81aaf7)}.tpSwitch input:focus-visible+span{outline:2px solid var(--acc,#81aaf7);outline-offset:2px}.tpStatus{color:var(--acc,#9bbcff);font-size:11px;font-weight:750}.tpControls{display:grid;grid-template-columns:repeat(2,minmax(160px,1fr));gap:10px}.tpControls label,.tpTitleField,.tpFields label{display:grid;gap:6px;color:var(--muted,#a0a1a7);font-size:10px;font-weight:750}.tpControls input,.tpTitleField input,.tpFields textarea{width:100%;box-sizing:border-box;border:1px solid var(--line,#303238);border-radius:11px;background:rgba(7,8,10,.82);color:var(--text,#f0f0f3);padding:10px 11px;font:inherit;font-size:12px;outline:none;transition:border-color .14s ease,background-color .14s ease}.tpControls input:focus,.tpTitleField input:focus,.tpFields textarea:focus{border-color:var(--acc,#81aaf7);background:#101115}.tpPhaseList{display:grid;gap:8px}.tpPhase{border:1px solid var(--line,#303238);border-radius:13px;background:rgba(12,13,16,.76);overflow:hidden}.tpPhaseHead{display:flex;align-items:center;gap:7px;padding:6px}.tpPhaseToggle{display:flex;align-items:center;gap:10px;flex:1;min-width:0;padding:7px 8px;border:0;border-radius:9px;background:transparent;color:var(--text,#ececf0);text-align:left;cursor:pointer;transition:background .14s ease}.tpPhaseToggle:hover{background:rgba(255,255,255,.035)}.tpPhaseIndex{display:grid;place-items:center;width:30px;height:30px;flex:0 0 30px;border-radius:9px;background:rgba(128,163,240,.12);color:var(--acc,#a9c2ff);font-size:10px;font-weight:850}.tpPhaseToggle span:nth-child(2){display:grid;gap:3px}.tpPhaseToggle b{font-size:12px}.tpPhaseToggle small{color:var(--muted,#898b93);font-size:10px}.tpPhaseToggle i{margin-left:auto;color:var(--muted,#92949b);font-style:normal}.tpRemove{width:32px;height:32px;border:1px solid var(--line,#34363c);border-radius:9px;background:#111216;color:#b1b2b8;font-size:18px;cursor:pointer}.tpRemove:hover{border-color:#a95860;color:#f0a3a7}.tpPhaseBody{display:grid;gap:10px;padding:2px 12px 12px}.tpPhaseBody[hidden]{display:none}.tpTitleField input{max-width:360px}.tpDayList{display:grid;gap:6px}.tpDay{border:1px solid rgba(255,255,255,.075);border-radius:10px;background:rgba(255,255,255,.018);overflow:hidden}.tpDay summary{padding:10px 12px;color:#d9d9df;font-size:11px;font-weight:750;cursor:pointer}.tpFields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;padding:0 10px 10px}.tpFields textarea{min-height:74px;resize:vertical;line-height:1.45;font-weight:500}.tpActions{display:flex;justify-content:space-between;align-items:center;gap:9px;flex-wrap:wrap}.tpActions button{min-height:40px;border-radius:10px}.tpFoot{font-size:10px}.tpPhaseToggle:active,.tpRemove:active,.tpActions button:active{transform:scale(.99)}body.no-motion #${hostId} *{transition:none!important;animation:none!important}@media(prefers-reduced-motion:reduce){#${hostId} *{transition:none!important;animation:none!important}}@media(max-width:640px){.tpBody{padding:13px 12px 14px;gap:12px}.tpControls,.tpFields{grid-template-columns:1fr}.tpActions{display:grid;grid-template-columns:1fr}.tpActions button{width:100%}.tpStatus{width:100%}}`;
document.head.appendChild(style);
window.arimaTrainingProgressionRender=mount;
window.addEventListener('arima:account-ready',()=>{draft=readStored();dirty=false;openPhase=0;const host=document.getElementById(hostId);if(host)host.dataset.trainingRendered='';mount()});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
