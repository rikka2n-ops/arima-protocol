(()=>{"use strict";
const MAX_PANELS=16,MAX_IMAGE_BYTES=400*1024,MAX_TOTAL_IMAGE_BYTES=1200*1024;
const FONT_MAP={system:'system-ui,-apple-system,"Segoe UI",sans-serif',rounded:'"Arial Rounded MT Bold",system-ui,sans-serif',serif:'Georgia,"Times New Roman",serif',mono:'ui-monospace,SFMono-Regular,Consolas,monospace',condensed:'"Arial Narrow","Roboto Condensed",sans-serif'};
const FONT_LABELS={system:"Системный",rounded:"Округлый",serif:"С засечками",mono:"Моноширинный",condensed:"Узкий"};
const css=[
  "#view-ranks .rankCustomPanelSection{padding:0 16px 18px 18px}",
  ".rankCustomPanelToolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:2px 0 12px}",
  ".rankCustomPanelToolbar strong{font-size:10px;letter-spacing:.13em;color:#aab5ae;text-transform:uppercase}",
  ".rankCustomPanelToolbar small{display:block;margin-top:4px;color:#727d78;font-size:10px;letter-spacing:0}",
  ".rankCustomPanelButton,.rankCustomPanelAction,.rankCustomEditor button{font:650 11px/1.2 system-ui,sans-serif;color:#e7eee9;background:#171c1a;border:1px solid #39443d;border-radius:11px;min-height:36px;padding:0 13px;cursor:pointer;transition:background .16s ease,border-color .16s ease,transform .16s ease}",
  ".rankCustomPanelButton{white-space:nowrap;border-color:#41644c;background:linear-gradient(135deg,#203427,#131b16)}",
  ".rankCustomPanelButton:hover,.rankCustomPanelAction:hover,.rankCustomEditor button:hover{border-color:#7fac8a;background:#202923}",
  ".rankCustomPanelButton:active,.rankCustomPanelAction:active,.rankCustomEditor button:active{transform:scale(.97)}",
  ".rankCustomPanelList{display:flex;flex-direction:column;gap:12px}",
  ".rankCustomPanelEmpty{border:1px dashed #303a34;border-radius:16px;padding:20px 22px;color:#849087;font-size:12px;line-height:1.55;background:rgba(255,255,255,.015)}",
  ".rankCustomPanel{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;min-height:142px;padding:24px 26px;border:var(--panel-border-width,1px) solid var(--panel-border,#34443a);border-radius:18px;background:var(--panel-bg,#111713);box-shadow:0 10px 28px rgba(0,0,0,.22);transition:border-color .18s ease,transform .18s ease,box-shadow .18s ease}",
  ".rankCustomPanel:hover{transform:translateY(-1px);box-shadow:0 14px 32px rgba(0,0,0,.28)}",
  ".rankCustomPanelMedia{position:absolute;inset:0;z-index:-1;background-position:center;background-size:cover;background-repeat:no-repeat;opacity:var(--panel-image-opacity,.42);pointer-events:none}",
  ".rankCustomPanelShade{position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,rgba(0,0,0,.54),rgba(0,0,0,.12));pointer-events:none}",
  ".rankCustomPanelContent{position:relative;z-index:1;width:100%;padding-right:150px;overflow-wrap:anywhere}",
  ".rankCustomPanelContent h3{margin:0 0 8px;font-size:19px;line-height:1.25;font-weight:800;letter-spacing:.01em}",
  ".rankCustomPanelContent p{margin:0;font-size:15px;line-height:1.55;white-space:normal}",
  ".rankCustomPanelTools{position:absolute;right:13px;top:13px;z-index:2;display:flex;gap:5px}",
  ".rankCustomPanelAction{min-width:32px;min-height:32px;padding:0 8px;border-radius:9px;background:rgba(5,7,6,.76);font-size:12px}",
  ".rankCustomPanelAction:disabled{opacity:.42;cursor:default}",
  ".rankCustomPanelAction.delete{color:#e6b2b2}",
  ".rankCustomEditor{margin-top:12px;border:1px solid #303a34;border-radius:18px;background:linear-gradient(145deg,#111613,#0b0e0c);padding:18px}",
  ".rankCustomEditor[hidden]{display:none!important}",
  ".rankCustomEditor h3{margin:0 0 14px;font-size:13px;letter-spacing:.06em;color:#edf2ee;text-transform:uppercase}",
  ".rankCustomEditorGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px 13px}",
  ".rankCustomEditorField{display:flex;flex-direction:column;gap:6px;min-width:0}",
  ".rankCustomEditorField.full{grid-column:1/-1}",
  ".rankCustomEditorField label{font-size:10px;color:#9da9a0;letter-spacing:.06em;text-transform:uppercase}",
  ".rankCustomEditor input[type=text],.rankCustomEditor textarea,.rankCustomEditor select,.rankCustomEditor input[type=number]{box-sizing:border-box;width:100%;min-height:39px;border:1px solid #343d37;border-radius:10px;background:#090c0a;color:#edf2ee;padding:9px 11px;font:13px/1.4 system-ui,sans-serif;outline:none}",
  ".rankCustomEditor textarea{min-height:92px;resize:vertical}",
  ".rankCustomEditor input:focus,.rankCustomEditor textarea:focus,.rankCustomEditor select:focus{border-color:#72a67e;box-shadow:0 0 0 2px rgba(114,166,126,.13)}",
  ".rankCustomEditorColor{display:flex;align-items:center;gap:9px;min-height:39px}",
  ".rankCustomEditor input[type=color]{width:44px;height:36px;padding:3px;border:1px solid #343d37;border-radius:9px;background:#090c0a;cursor:pointer}",
  ".rankCustomEditor input[type=range]{width:100%;accent-color:#70a87c}",
  ".rankCustomEditorCheck{display:flex;align-items:center;gap:9px;min-height:39px;color:#cbd2cc;font-size:12px}",
  ".rankCustomEditorCheck input{accent-color:#70a87c;width:17px;height:17px}",
  ".rankCustomImageName{font-size:10px;color:#87938b;overflow-wrap:anywhere}",
  ".rankCustomPreview{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;min-height:110px;padding:19px 21px;border:1px solid #39443d;border-radius:16px;background:#121714}",
  ".rankCustomPreviewMedia{position:absolute;inset:0;z-index:-1;background-position:center;background-size:cover;opacity:.42}",
  ".rankCustomPreviewShade{position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,rgba(0,0,0,.5),rgba(0,0,0,.12))}",
  ".rankCustomPreviewContent{position:relative;z-index:1;overflow-wrap:anywhere}",
  ".rankCustomPreviewContent b{display:block;margin-bottom:6px;font-size:17px}",
  ".rankCustomPreviewContent span{font-size:14px;line-height:1.5;white-space:pre-wrap}",
  ".rankCustomEditorActions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}",
  ".rankCustomEditor button.primary{border-color:#54815d;background:linear-gradient(135deg,#285034,#1a2c20)}",
  ".rankCustomEditor button.subtle{background:transparent}",
  "@media(max-width:760px){#view-ranks .rankCustomPanelSection{padding:0 12px 16px}.rankCustomPanel{min-height:128px;padding:22px 18px;border-radius:17px}.rankCustomPanelContent{padding-right:0;padding-top:22px}.rankCustomPanelContent h3{font-size:17px}.rankCustomPanelContent p{font-size:14px}.rankCustomPanelTools{top:9px;right:9px}.rankCustomPanelAction{min-height:30px;min-width:30px}.rankCustomPanelToolbar{align-items:flex-start}.rankCustomPanelButton{min-height:34px;padding:0 10px;font-size:10px}.rankCustomEditor{padding:14px;border-radius:16px}.rankCustomEditorGrid{grid-template-columns:1fr 1fr;gap:10px}.rankCustomEditorField.full{grid-column:1/-1}}",
  "@media(prefers-reduced-motion:reduce){.rankCustomPanel,.rankCustomPanelButton,.rankCustomPanelAction,.rankCustomEditor button{transition:none!important}}"
].join("");
const style=document.createElement("style");style.id="arima-rank-custom-panels-style";style.textContent=css;document.head.appendChild(style);
const $=id=>document.getElementById(id);
let editingId=null,editingImage="";
const esc=value=>String(value==null?"":value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const validColor=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(String(value||""))?String(value):fallback;
const safeImage=value=>typeof value==="string"&&/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(value)&&value.length<MAX_IMAGE_BYTES*1.5;
const imageBytes=value=>safeImage(value)?Math.floor(value.length*.75):0;
const api=()=>window.arimaCloudBridge?.product;
const panels=()=>{try{const list=api()?.purposePanels?.();return Array.isArray(list)?list.filter(x=>x&&typeof x==="object"&&typeof x.id==="string").slice(0,MAX_PANELS):[]}catch{return[]}};
const fontKey=value=>Object.prototype.hasOwnProperty.call(FONT_MAP,value)?value:"system";
const safeAlign=value=>["left","center","right"].includes(value)?value:"left";
const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||min));
const fileNameFor=id=>{const el=$(id);return el?.files?.[0]?.name||""};
function notify(message){try{api()?.purposePanelNotify?.(message)}catch{}}
function setPanels(next){try{api()?.update?.(state=>{state.v54=state.v54||{};state.v54.purposePanels=next;return state},false);render()}catch(error){notify("Не удалось сохранить блок. Попробуй ещё раз.")}}
function imageStyle(image){return safeImage(image)?"background-image:url('"+image+"')":""}
function panelMarkup(panel,index,total){
  const image=safeImage(panel.image)?panel.image:"",title=String(panel.title||"").slice(0,80),body=String(panel.text||"").slice(0,900);
  const color=validColor(panel.color,"#edf1ee"),background=validColor(panel.background,"#111713"),border=validColor(panel.border,"#394a3e");
  const size=clamp(panel.size,12,34),weight=panel.bold===false?500:800,opacity=clamp(panel.imageOpacity,0,100)/100,bw=clamp(panel.borderWidth,1,4),font=FONT_MAP[fontKey(panel.font)];
  const styleText="font-family:"+font+";color:"+color+";font-size:"+size+"px;font-weight:"+weight+";text-align:"+safeAlign(panel.align);
  return '<article class="rankCustomPanel" style="--panel-bg:'+background+';--panel-border:'+border+';--panel-border-width:'+bw+'px;--panel-image-opacity:'+opacity+'">'+
    (image?'<div class="rankCustomPanelMedia" style="'+imageStyle(image)+'"></div><div class="rankCustomPanelShade"></div>':'')+
    '<div class="rankCustomPanelContent" style="'+esc(styleText)+'">'+(title?'<h3>'+esc(title)+'</h3>':'')+'<p>'+esc(body).replace(/\r?\n/g,"<br>")+'</p></div>'+
    '<div class="rankCustomPanelTools"><button type="button" class="rankCustomPanelAction" data-purpose-move="up" data-purpose-id="'+esc(panel.id)+'" aria-label="Переместить выше" title="Выше" '+(index===0?"disabled":"")+'>↑</button><button type="button" class="rankCustomPanelAction" data-purpose-move="down" data-purpose-id="'+esc(panel.id)+'" aria-label="Переместить ниже" title="Ниже" '+(index===total-1?"disabled":"")+'>↓</button><button type="button" class="rankCustomPanelAction" data-purpose-edit="'+esc(panel.id)+'" aria-label="Редактировать блок" title="Изменить">✎</button><button type="button" class="rankCustomPanelAction delete" data-purpose-delete="'+esc(panel.id)+'" aria-label="Удалить блок" title="Удалить">×</button></div></article>'
}
function render(){
  const list=$("rankCustomPanels");if(!list)return;
  const saved=panels();
  list.innerHTML=saved.length?saved.map((panel,index)=>panelMarkup(panel,index,saved.length)).join(''):'<div class="rankCustomPanelEmpty">Добавь здесь свои большие блоки: цель, напоминание, текст или заметку с собственным оформлением.</div>';
}
function fontOptions(selected){return Object.keys(FONT_LABELS).map(key=>'<option value="'+key+'" '+(key===selected?"selected":"")+'>'+FONT_LABELS[key]+'</option>').join("")}
function editorMarkup(panel){
  const p=panel||{},id=String(p.id||""),title=String(p.title||""),text=String(p.text||""),font=fontKey(p.font),size=clamp(p.size,12,34),color=validColor(p.color,"#edf1ee"),background=validColor(p.background,"#111713"),border=validColor(p.border,"#394a3e"),borderWidth=clamp(p.borderWidth,1,4),opacity=clamp(p.imageOpacity==null?42:p.imageOpacity,0,100),align=safeAlign(p.align),bold=p.bold!==false;
  return '<form id="rankCustomPanelForm" class="rankCustomEditorForm" autocomplete="off">'+
    '<h3>'+(id?"Настроить блок":"Новый блок")+'</h3><div class="rankCustomEditorGrid">'+
    '<div class="rankCustomEditorField full"><label for="rankCustomTitle">Заголовок</label><input id="rankCustomTitle" name="title" type="text" maxlength="80" placeholder="Например: Ради чего я это делаю" value="'+esc(title)+'"></div>'+
    '<div class="rankCustomEditorField full"><label for="rankCustomText">Текст</label><textarea id="rankCustomText" name="text" maxlength="900" placeholder="Напиши свой текст">'+esc(text)+'</textarea></div>'+
    '<div class="rankCustomEditorField"><label for="rankCustomFont">Шрифт</label><select id="rankCustomFont" name="font">'+fontOptions(font)+'</select></div>'+
    '<div class="rankCustomEditorField"><label for="rankCustomSize">Размер текста, px</label><input id="rankCustomSize" name="size" type="number" min="12" max="34" value="'+size+'"></div>'+
    '<div class="rankCustomEditorField"><label>Цвет текста</label><div class="rankCustomEditorColor"><input id="rankCustomTextColor" name="color" type="color" value="'+color+'"></div></div>'+
    '<div class="rankCustomEditorField"><label>Цвет блока</label><div class="rankCustomEditorColor"><input id="rankCustomBackground" name="background" type="color" value="'+background+'"></div></div>'+
    '<div class="rankCustomEditorField"><label>Цвет рамки</label><div class="rankCustomEditorColor"><input id="rankCustomBorder" name="border" type="color" value="'+border+'"></div></div>'+
    '<div class="rankCustomEditorField"><label for="rankCustomBorderWidth">Толщина рамки</label><input id="rankCustomBorderWidth" name="borderWidth" type="number" min="1" max="4" value="'+borderWidth+'"></div>'+
    '<div class="rankCustomEditorField"><label for="rankCustomAlign">Выравнивание</label><select id="rankCustomAlign" name="align"><option value="left" '+(align==="left"?"selected":"")+'>Слева</option><option value="center" '+(align==="center"?"selected":"")+'>По центру</option><option value="right" '+(align==="right"?"selected":"")+'>Справа</option></select></div>'+
    '<div class="rankCustomEditorField"><label for="rankCustomImageOpacity">Видимость изображения</label><input id="rankCustomImageOpacity" name="imageOpacity" type="range" min="0" max="100" value="'+opacity+'"></div>'+
    '<label class="rankCustomEditorCheck"><input id="rankCustomBold" name="bold" type="checkbox" '+(bold?"checked":"")+'> Жирный текст</label>'+
    '<div class="rankCustomEditorField full"><label for="rankCustomImage">Изображение на фоне · GIF поддерживается</label><input id="rankCustomImage" name="image" type="file" accept="image/png,image/jpeg,image/webp,image/gif"><span class="rankCustomImageName" id="rankCustomImageName">'+(editingImage?"Фон загружен":"Файл не выбран")+'</span><button type="button" class="subtle" data-purpose-clear-image>Убрать изображение</button></div>'+
    '<div class="rankCustomEditorField full"><label>Предпросмотр</label><div class="rankCustomPreview" id="rankCustomPreview"><div class="rankCustomPreviewMedia" id="rankCustomPreviewMedia"></div><div class="rankCustomPreviewShade"></div><div class="rankCustomPreviewContent" id="rankCustomPreviewContent"></div></div></div>'+
    '</div><div class="rankCustomEditorActions"><button type="button" class="subtle" data-purpose-cancel>Отмена</button><button type="submit" class="primary">Сохранить блок</button></div></form>'
}
function preview(){
  const form=$("rankCustomPanelForm"),box=$("rankCustomPreview"),media=$("rankCustomPreviewMedia"),content=$("rankCustomPreviewContent");if(!form||!box||!media||!content)return;
  const d=new FormData(form),font=fontKey(d.get("font"));box.style.backgroundColor=validColor(d.get("background"),"#111713");box.style.borderColor=validColor(d.get("border"),"#394a3e");box.style.borderWidth=clamp(d.get("borderWidth"),1,4)+"px";media.style.backgroundImage=editingImage?"url('"+editingImage+"')":"none";media.style.opacity=String(clamp(d.get("imageOpacity"),0,100)/100);
  content.style.fontFamily=FONT_MAP[font];content.style.color=validColor(d.get("color"),"#edf1ee");content.style.fontSize=clamp(d.get("size"),12,34)+"px";content.style.fontWeight=d.get("bold")?"800":"500";content.style.textAlign=safeAlign(d.get("align"));
  const title=String(d.get("title")||"").trim(),body=String(d.get("text")||"").trim();content.innerHTML=(title?'<b>'+esc(title)+'</b>':'')+'<span>'+esc(body||"Текст блока будет выглядеть так").replace(/\r?\n/g,"<br>")+'</span>';
}
function openEditor(panel){
  const editor=$("rankCustomEditor");if(!editor)return;
  editingId=panel?.id||null;editingImage=safeImage(panel?.image)?panel.image:"";editor.innerHTML=editorMarkup(panel);editor.hidden=false;preview();
}
function closeEditor(){const editor=$("rankCustomEditor");if(editor){editor.hidden=true;editor.innerHTML=""}editingId=null;editingImage=""}
function makeId(){return"purpose-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8)}
function formValue(form,name){return form.elements.namedItem(name)}
function saveEditor(event){
  event.preventDefault();const form=event.target,d=new FormData(form),title=String(d.get("title")||"").trim().slice(0,80),text=String(d.get("text")||"").trim().slice(0,900);
  if(!title&&!text){notify("Добавь заголовок или текст");return}
  const current=panels();if(!editingId&&current.length>=MAX_PANELS){notify("Можно создать не больше "+MAX_PANELS+" блоков");return}
  const panel={id:editingId||makeId(),title,text,font:fontKey(d.get("font")),size:clamp(d.get("size"),12,34),color:validColor(d.get("color"),"#edf1ee"),background:validColor(d.get("background"),"#111713"),border:validColor(d.get("border"),"#394a3e"),borderWidth:clamp(d.get("borderWidth"),1,4),imageOpacity:clamp(d.get("imageOpacity"),0,100),align:safeAlign(d.get("align")),bold:!!d.get("bold"),image:editingImage};
  const idx=current.findIndex(x=>x.id===panel.id);if(idx>=0)current[idx]=panel;else current.push(panel);
  const total=current.reduce((sum,x)=>sum+imageBytes(x.image),0);if(total>MAX_TOTAL_IMAGE_BYTES){notify("Фоны блоков вместе должны занимать не больше 1,2 МБ");return}
  closeEditor();setPanels(current);notify(idx>=0?"Блок обновлён":"Блок добавлен")
}
function fileToData(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||""));reader.onerror=()=>reject(reader.error||new Error("Не удалось прочитать изображение"));reader.readAsDataURL(file)})}
function blobToData(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||""));reader.onerror=()=>reject(reader.error||new Error("Не удалось обработать изображение"));reader.readAsDataURL(blob)})}
async function optimizeImage(file){
  const type=String(file.type||"").toLowerCase();if(type==="image/gif"){if(file.size>MAX_IMAGE_BYTES)throw Error("GIF должен занимать не больше 400 КБ");return fileToData(file)}
  if(!["image/png","image/jpeg","image/webp"].includes(type))throw Error("Выбери PNG, JPEG, WebP или GIF");
  if(!window.createImageBitmap)throw Error("Этот формат изображения не поддерживается браузером");
  const bitmap=await createImageBitmap(file);
  try{
    for(const edge of [1100,850,650]){const scale=Math.min(1,edge/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const context=canvas.getContext("2d");if(!context)throw Error("Не удалось обработать изображение");context.drawImage(bitmap,0,0,canvas.width,canvas.height);
      for(const quality of [.82,.7,.58]){const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",quality));if(blob&&blob.type==="image/webp"&&blob.size<=MAX_IMAGE_BYTES)return blobToData(blob)}
    }
  }finally{bitmap.close?.()}
  throw Error("После сжатия изображение всё ещё больше 400 КБ")
}
async function changeImage(input){
  const file=input.files?.[0];if(!file)return;
  try{const data=await optimizeImage(file),used=panels().filter(x=>x.id!==editingId).reduce((sum,x)=>sum+imageBytes(x.image),0);
    if(used+imageBytes(data)>MAX_TOTAL_IMAGE_BYTES)throw Error("Фоны блоков вместе должны занимать не больше 1,2 МБ");
    editingImage=data;const label=$("rankCustomImageName");if(label)label.textContent=file.name+" · фон готов";preview()
  }catch(error){notify(error.message||"Не удалось загрузить изображение");input.value=""}
}
function movePanel(id,direction){
  const list=panels(),index=list.findIndex(x=>x.id===id),next=index+(direction==="up"?-1:1);if(index<0||next<0||next>=list.length)return;
  const [item]=list.splice(index,1);list.splice(next,0,item);setPanels(list)
}
document.addEventListener("click",event=>{
  const button=event.target.closest("button");if(!button)return;
  if(button.hasAttribute("data-purpose-add")){openEditor(null);return}
  if(button.hasAttribute("data-purpose-cancel")){closeEditor();return}
  if(button.hasAttribute("data-purpose-clear-image")){editingImage="";const input=$("rankCustomImage"),label=$("rankCustomImageName");if(input)input.value="";if(label)label.textContent="Фон удалён";preview();return}
  if(button.dataset.purposeEdit){const panel=panels().find(x=>x.id===button.dataset.purposeEdit);if(panel)openEditor(panel);return}
  if(button.dataset.purposeDelete){if(!window.confirm("Удалить этот блок?"))return;setPanels(panels().filter(x=>x.id!==button.dataset.purposeDelete));return}
  if(button.dataset.purposeMove){movePanel(button.dataset.purposeId,button.dataset.purposeMove);return}
});
document.addEventListener("input",event=>{if(event.target.closest("#rankCustomPanelForm"))preview()});
document.addEventListener("change",event=>{if(event.target.id==="rankCustomImage")changeImage(event.target);else if(event.target.closest("#rankCustomPanelForm"))preview()});
document.addEventListener("submit",event=>{if(event.target.id==="rankCustomPanelForm")saveEditor(event)});
window.arimaPurposePanelRender=render;
window.addEventListener("arima:account-ready",render);
render();
})();
