'use strict';
const el = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
const icons = {
  coffee:'M3 9h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 10h2a3 3 0 0 1 0 6h-2M6 5V3m4 2V2m4 3V3',
  book:'M12 6C9 4 5 4 2 5v14q5-2 10 0 5-2 10 0V5q-5-2-10 1v13',
  upload:'M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5',
  gallery:'M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M16.5 8.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z',
  dice:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM8 8h.4m3.4 4h.4m3.4 4h.4',
  close:'M6 6l12 12M6 18 18 6',undo:'M9 5 3 11l6 6M4 11h10q7 0 7 8',
  redo:'M15 5l6 6-6 6m5-6H10q-7 0-7 8',reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  move:'M3 12h18M12 3v18M9 6l3-3 3 3m0 12-3 3-3-3M6 9l-3 3 3 3m12 0 3-3-3-3',
  type:'M4 8V4h16v4m-8-3v15m-4 0h8',plus:'M12 4v16M4 12h16',
  spark:'m10 4 2.7 6.6L19 13l-6.3 2.5L10 22l-2.5-6.5L1 13l6.5-2.4ZM19 2v6m-3-3h6',
  trash:'M4 6h16m-11 0V3h6v3m-9 0 1 15h10l1-15m-8 5v5m4-5v5',
  copy:'M9 8h12v13H9ZM15 5V3H3v13h3',download:'M12 3v12M7 10l5 5 5-5M3 16v5h18v-5',
  lock:'M5 10h14v11H5Zm3 0V7a4 4 0 0 1 8 0v3m-4 5v2'
};
all('[data-i]').forEach(i => {
  i.outerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i.dataset.i]+'"/></svg>';
});
const canvas = el('canvas'), ctx = canvas.getContext('2d');
const items = new Map(CATS.map(t=>[t.id,{...t,src:'img/'+t.file}]));
const fonts = {
  sans:'"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif',
  serif:'"Songti TC","PMingLiU","Noto Serif TC",serif',
  kai:'"Kaiti TC","BiauKai","DFKai-SB","STKaiti","KaiTi",cursive',
  mono:'"Courier New","PingFang TC",monospace',
  impact:'Impact,"Arial Black","PingFang TC",sans-serif'
};
const makeLine = (text='',y=.87) => ({text,x:.5,y,font:'sans',size:118,width:12,fill:'#ffffff',stroke:'#141414',bold:true,italic:false,custom:false});
function initial(t) {
  return {key:t.id,ratio:t.local?0:1,fx:t.x,fy:t.y,active:0,lines:[makeLine(t.lines[0])]};
}
let state=initial(CATS[0]), category='全部', picture, currentKey='', revision=0, bounds=[], crop=null, drag=null, timer, loadFailed=false;
const target=()=>state.lines[state.active], item=()=>items.get(state.key);
function toast(message) {
  clearTimeout(timer);el('toast').hidden=false;el('toast').textContent=message;
  timer=setTimeout(()=>el('toast').hidden=true,2800);
}
const undo=[],redo=[];
let lastChange='',lastTime=0;
function updateHistory(){
  el('undo').disabled=!undo.length;el('redo').disabled=!redo.length;
}
function checkpoint(kind='') {
  const now=Date.now(),group=kind+':'+state.active;
  if(!kind || group!==lastChange || now-lastTime>650) {
    undo.push(JSON.stringify(state));if(undo.length>60)undo.shift();
  }
  lastChange=kind?group:'';lastTime=now;redo.length=0;updateHistory();
}
function restore(from,to){
  if(!from.length)return;
  to.push(JSON.stringify(state));state=JSON.parse(from.pop());lastChange='';
  sync();renderPicture();
}
el('undo').onclick=()=>restore(undo,redo);
el('redo').onclick=()=>restore(redo,undo);
el('reset').onclick=()=>{checkpoint();state=initial(item());sync();renderPicture();toast('已重設這張梗圖');};
function iconButton(text,action,parent){
  const btn=document.createElement('button');btn.textContent=text;btn.onclick=action;parent.append(btn);return btn;
}
function pressed(btn,value){btn.setAttribute('aria-pressed',String(value));}
function setFilter(value){
  category=value;
  all('#filters button').forEach(b=>pressed(b,b.textContent===value));
  const list=CATS.filter(t=>value==='全部'||t.group===value);
  el('count').textContent=list.length+' 張';
  el('grid').replaceChildren();
  list.forEach((t,index)=>{
    const b=iconButton('',()=>selectPicture(t.id),el('grid'));
    b.title=t.lines[0];b.className='thumb';b.dataset.key=t.id;b.setAttribute('aria-label',t.alt+'｜'+t.lines[0]);
    pressed(b,state.key===t.id);
    const img=new Image();img.alt=t.alt;img.decoding='async';img.loading=index<12?'eager':'lazy';
    img.src='thumb/'+t.thumb;img.style.objectPosition=t.x*100+'% '+t.y*100+'%';b.append(img);
  });
  el('grid').scrollTop=0;
}
for(const name of ['全部','傻眼','厭世','暴走','躺平','發瘋'])iconButton(name,()=>setFilter(name),el('filters'));
function selectPicture(key) {
  if(el('picker').open)el('picker').close();
  if(key===state.key&&!loadFailed)return;
  checkpoint();
  const cat=items.get(key);
  if(cat.local)state=initial(cat);
  else{
    const old=item();
    state.key=key;state.fx=cat.x;state.fy=cat.y;
    if(old.local)state.ratio=1;
    if(!state.lines[0].custom)state.lines[0].text=cat.lines[0];
  }
  sync();renderPicture();
}
el('shuffle').onclick=()=>{
  const list=CATS.filter(t=>t.id!==state.key && (category==='全部'||category===t.group));
  selectPicture(list[Math.floor(Math.random()*list.length)].id);
  el('grid').querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest'});
};
const mq=matchMedia('(max-width:1000px)');
el('showGallery').onclick=()=>{el('picker').append(el('gallery'));el('picker').showModal();};
el('closeGallery').onclick=()=>el('picker').close();
el('picker').onclose=()=>document.querySelector('main').prepend(el('gallery'));
mq.addEventListener('change',()=>{if(!mq.matches&&el('picker').open)el('picker').close();});
for(const d of all('dialog'))d.addEventListener('click',e=>{
  const r=d.getBoundingClientRect();
  if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close();
});
el('sources').onclick=()=>{
  const list=el('sourceList');list.replaceChildren();
  [...CATS].sort((a,b)=>Number(b.id===state.key)-Number(a.id===state.key)).forEach(t=>{
    const line=document.createElement('div'),img=new Image(),info=document.createElement('div'),a=document.createElement('a'),label=document.createElement('small');
    line.className='credit';img.src='thumb/'+t.thumb;img.alt='';img.loading='lazy';
    a.href=t.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=t.alt;
    label.textContent=t.author+' · '+(t.license==='CC0'?'CC0 1.0':'公眾領域（PD-self）');
    info.append(a,label);line.append(img,info);list.append(line);
  });
  el('credits').showModal();el('credits').scrollTop=0;
};
el('closeSource').onclick=()=>el('credits').close();

function outputReady(ready){el('save').disabled=el('copy').disabled=!ready;}
async function renderPicture(){
  const token=++revision, t=item();
  if(picture && currentKey===t.id){el('loadMsg').hidden=true;loadFailed=false;outputReady(true);draw();return;}
  outputReady(false);el('loadMsg').textContent='讀取圖片中…';el('loadMsg').hidden=false;
  try{
    const img=new Image();img.src=t.src;await img.decode();
    if(token!==revision)return;
    picture=img;currentKey=t.id;loadFailed=false;el('loadMsg').hidden=true;
    draw();outputReady(true);
  }catch{
    if(token!==revision)return;
    loadFailed=true;el('loadMsg').textContent='讀取失敗，請再選一次圖片';
  }
}
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh-Hant',{granularity:'grapheme'}):null;
function wrapText(text,max){
  const out=[];
  for(const para of text.split('\n')){
    let row='';
    const chars=segmenter?Array.from(segmenter.segment(para),g=>g.segment):Array.from(para);
    for(const c of chars){
      if(row&&ctx.measureText(row+c).width>max){out.push(row);row='';}
      row+=c;
    }
    out.push(row);
  }
  return out;
}
function layout(layer){
  const w=canvas.width,h=canvas.height,unit=Math.min(w,h)/1080;
  const pad=18*unit, edge=layer.width*unit;
  let size=layer.size*unit,rows;
  for(let i=0;i<=100;i++){
    ctx.font=(layer.italic?'italic ':'')+(layer.bold?'900 ':'400 ')+size+'px '+fonts[layer.font];
    rows=wrapText(layer.text,w-2*pad-edge-0.26*size);
    if(rows.length*size*1.2+edge<=h-2*pad)break;
    size*=.93;
  }
  const step=size*1.2, tw=Math.max(0,...rows.map(row=>ctx.measureText(row).width))+edge+size*.21;
  const th=step*rows.length+edge;
  return {rows,step,tw,th,edge,size,x:clamp(layer.x*w,tw/2+pad,w-tw/2-pad),y:clamp(layer.y*h,th/2+pad,h-th/2-pad)};
}
function draw(){
  if(!picture||currentKey!==state.key)return;
  const iw=picture.naturalWidth, ih=picture.naturalHeight;
  const ratio=state.ratio||iw/ih;
  const scale=Math.min(1080/Math.min(1,ratio),2560/Math.max(1,ratio));
  const w=Math.max(1,Math.round(scale*ratio)),h=Math.max(1,Math.round(scale));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const k=Math.max(w/iw,h/ih), sw=w/k,sh=h/k;
  const left=clamp(state.fx*iw-sw/2,0,iw-sw),top=clamp(state.fy*ih-sh/2,0,ih-sh);
  crop={sw,sh,iw,ih,left,top};
  ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
  ctx.imageSmoothingQuality='high';ctx.drawImage(picture,left,top,sw,sh,0,0,w,h);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineCap='round';
  bounds=state.lines.map(l=>{
    const box=layout(l),{rows,step,x,y,edge,size}=box;
    ctx.lineWidth=edge;ctx.strokeStyle=l.stroke;ctx.fillStyle=l.fill;
    rows.forEach((row,i)=>{
      const yy=y+(i-(rows.length-1)/2)*step;
      if(edge>0)ctx.strokeText(row,x,yy);
      if(l.bold){ctx.strokeStyle=l.fill;ctx.lineWidth=size*.024;ctx.strokeText(row,x,yy);ctx.lineWidth=edge;ctx.strokeStyle=l.stroke;}
      ctx.fillText(row,x,yy);
    });
    return box;
  });
  el('dims').textContent=w+' × '+h;
  canvas.setAttribute('aria-label',item().alt+'。'+state.lines.map(l=>l.text).join(' '));
}
function pointer(e){
  const r=canvas.getBoundingClientRect();
  return {x:(e.clientX-r.left)/r.width*canvas.width,y:(e.clientY-r.top)/r.height*canvas.height};
}
canvas.addEventListener('pointerdown',e=>{
  if(!crop || currentKey!==state.key||drag||e.button!==0)return;
  const {x,y}=pointer(e);let index=-1;
  for(let i=bounds.length-1;i>=0;i--){
    const b=bounds[i];if(state.lines[i].text && Math.abs(x-b.x)<b.tw/2+14 && Math.abs(y-b.y)<b.th/2+14){index=i;break;}
  }
  drag={index,x,y,crop,id:e.pointerId,box:bounds[index],moved:false};
  if(index>=0){state.active=index;sync();}
  canvas.setPointerCapture(e.pointerId);canvas.classList.add('moving');
});
canvas.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const q=pointer(e),dx=q.x-drag.x,dy=q.y-drag.y;
  if(!drag.moved){if(Math.hypot(dx,dy)<3)return;checkpoint();drag.moved=true;}
  if(drag.index>=0){
    const b=drag.box,l=state.lines[drag.index];
    l.x=clamp((b.x+dx)/canvas.width,0,1);l.y=clamp((b.y+dy)/canvas.height,0,1);
    if(Math.abs(l.x-.5)<.014)l.x=.5;
    updatePosition();
  }else{
    const {iw,ih,sw,sh,left,top}=drag.crop;
    state.fx=clamp((left+sw/2-dx*sw/canvas.width)/iw,sw/2/iw,1-sw/2/iw);
    state.fy=clamp((top+sh/2-dy*sh/canvas.height)/ih,sh/2/ih,1-sh/2/ih);
  }
  draw();
});
function release(){drag=null;canvas.classList.remove('moving');}
['pointerup','pointercancel','lostpointercapture'].forEach(name=>canvas.addEventListener(name,release));
canvas.onkeydown=e=>{
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(!delta||!bounds[state.active])return;
  e.preventDefault();checkpoint('nudge');
  const b=bounds[state.active],n=e.shiftKey?20:4;
  target().x=(b.x+delta[0]*n)/canvas.width;target().y=(b.y+delta[1]*n)/canvas.height;
  draw();updatePosition();
};
function updatePosition(){
  all('#position button').forEach(b=>pressed(b,Math.abs(target().y-Number(b.dataset.y))<.01&&Math.abs(target().x-.5)<.01));
}
function updateSliders(){
  for(const id of ['size','width']){
    const control=el(id);
    el(id+'V').textContent=control.value;
    control.style.setProperty('--v',100*(control.value-control.min)/(control.max-control.min)+'%');
  }
}
function sync(){
  const l=target();
  el('caption').value=l.text;
  for(const k of ['fill','stroke','width','size','font'])el(k).value=l[k];
  for(const k of ['bold','italic'])pressed(el(k),l[k]);
  el('layers').replaceChildren();
  state.lines.forEach((line,i)=>{
    const b=iconButton('字 '+(i+1),()=>{state.active=i;sync();el('caption').focus();},el('layers'));
    b.title=line.text;pressed(b,i===state.active);
  });
  el('add').disabled=state.lines.length>=5;
  el('remove').title=state.lines.length===1?'清空文字':'刪除這行';
  el('remove').setAttribute('aria-label',el('remove').title);
  all('.thumb').forEach(b=>pressed(b,b.dataset.key===state.key));
  all('[data-r]').forEach(b=>pressed(b,state.ratio===Number(b.dataset.r)));
  updateHistory();updatePosition();updateSliders();
}
el('caption').oninput=e=>{
  checkpoint('caption');target().text=e.target.value;target().custom=true;draw();
};
el('add').onclick=()=>{
  if(state.lines.length>=5)return;
  checkpoint();
  const options=[.13,.87,.5,.31,.69];
  const y=options.find(pos=>state.lines.every(l=>Math.abs(l.y-pos)>.09))??.5;
  state.lines.push({...target(),text:'輸入文字',x:.5,y,custom:true});
  state.active=state.lines.length-1;sync();draw();el('caption').select();
};
el('remove').onclick=()=>{
  checkpoint();
  if(state.lines.length===1){target().text='';target().custom=true;}
  else{state.lines.splice(state.active,1);state.active=Math.min(state.active,state.lines.length-1);}
  sync();draw();
};
el('suggest').onclick=()=>{
  checkpoint();const lines=item().local?['蛤？','你再說一次？','我沒事，我很好','今天就到這裡']:item().lines;
  target().text=lines[(lines.indexOf(target().text)+1)%lines.length];target().custom=false;
  sync();draw();
};
for(const id of ['size','width','fill','stroke','font'])el(id).oninput=e=>{
  checkpoint(id);target()[id]=['size','width'].includes(id)?Number(e.target.value):e.target.value;
  updateSliders();draw();
};
for(const id of ['bold','italic'])el(id).onclick=()=>{
  checkpoint();target()[id]=!target()[id];pressed(el(id),target()[id]);draw();
};
for(const [fg,bg,title] of [['#ffffff','#141414','白字黑邊'],['#ffda38','#141414','黃字黑邊'],['#191919','#ffffff','黑字白邊']]){
  const b=iconButton('A',()=>{checkpoint();target().fill=fg;target().stroke=bg;sync();draw();},el('swatches'));
  b.style.backgroundColor=bg;b.style.color=fg;b.title=title;b.setAttribute('aria-label',title);
}
for(const b of all('[data-r]'))b.onclick=()=>{
  checkpoint();state.ratio=Number(b.dataset.r);sync();draw();
};
for(const b of all('[data-y]'))b.onclick=()=>{
  checkpoint();target().x=.5;target().y=Number(b.dataset.y);updatePosition();draw();
};
document.addEventListener('keydown',e=>{
  if(!(e.metaKey||e.ctrlKey)||e.key.toLowerCase()!=='z'||e.target.matches('textarea,input')||document.querySelector('dialog[open]'))return;
  e.preventDefault();if(e.shiftKey)restore(redo,undo);else restore(undo,redo);
});
let fontCount=0;
el('importFont').onclick=()=>el('fontFile').click();
el('fontFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  if(!/\.(woff2?|otf|ttf)$/i.test(file.name)||file.size>30*1024*1024){toast('請選擇 30 MB 以內的 TTF、OTF、WOFF 或 WOFF2 字型');return;}
  try{
    const name='LocalFont'+(++fontCount);
    const face=new FontFace(name,await file.arrayBuffer());
    await face.load();document.fonts.add(face);
    fonts[name]=name+', '+fonts.sans;
    el('font').add(new Option(file.name.replace(/\.[^.]+$/,''),name));
    checkpoint();target().font=name;sync();draw();toast('已載入字型，僅本頁使用');
  }catch{toast('無法讀取字型，請改用其他檔案');}
};
let localCount=0,uploadSequence=0;
async function openLocal(file){
  if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>25*1024*1024){toast('請選擇 25 MB 以內的 PNG、JPG 或 WebP 靜態圖片');return;}
  const seq=++uploadSequence,url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    if(seq!==uploadSequence){URL.revokeObjectURL(url);return;}
    const ar=img.naturalWidth/img.naturalHeight;
    if(ar<.2||ar>5||img.naturalWidth*img.naturalHeight>60000000)throw Error('size');
    const id='user-'+(++localCount);
    items.set(id,{id,src:url,local:true,x:.5,y:.5,alt:'自選圖片',lines:['輸入文字']});
    selectPicture(id);
  }catch(err){URL.revokeObjectURL(url);toast(err.message==='size'?'請改用長寬比在 1:5 到 5:1 之間、六千萬畫素以內的圖片':'讀取失敗，請換一張圖片');}
}
el('upload').onclick=()=>el('imageFile').click();
el('imageFile').onchange=e=>{openLocal(e.target.files[0]);e.target.value='';};
window.addEventListener('paste',e=>{
  const file=e.clipboardData?.files[0];if(file?.type.startsWith('image/')){e.preventDefault();openLocal(file);}
});
window.addEventListener('dragover',e=>{
  if(e.dataTransfer.types.includes('Files')){e.preventDefault();el('stage').classList.add('over');}
});
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)el('stage').classList.remove('over');});
window.addEventListener('drop',e=>{
  e.preventDefault();el('stage').classList.remove('over');openLocal(e.dataTransfer.files[0]);
});
function blob(type){
  return new Promise((resolve,reject)=>canvas.toBlob(out=>out?resolve(out):reject(Error('blob')),type,.95));
}
el('save').onclick=async()=>{
  if(currentKey!==state.key)return;
  try{
    const jpg=el('format').value==='JPG';
    const name='貓梗-'+(item().local?'我的照片':state.key)+(jpg?'.jpg':'.png');
    const data=await blob(jpg?'image/jpeg':'image/png');
    const link=document.createElement('a');link.href=URL.createObjectURL(data);link.download=name;
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }catch{toast('匯出失敗，請再試一次');}
};
el('copy').onclick=async()=>{
  try{
    await navigator.clipboard.write([new ClipboardItem({'image/png':blob('image/png')})]);
    toast('已複製圖片，可以貼到聊天室了');
  }catch{toast('此瀏覽器無法複製圖片，請使用下載梗圖');}
};
setFilter('全部');sync();renderPicture();
