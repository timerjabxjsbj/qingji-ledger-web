'use strict';
let scanToken=0,worker=null,timeoutId,workerUrl;
function stopScan(){
  scanToken++;clearTimeout(timeoutId);
  if(worker)worker.terminate();worker=null;
  if(workerUrl)URL.revokeObjectURL(workerUrl);workerUrl='';
}
function scanMenu(){
  modal('扫描记账',`<div class="scan-options">
    ${btn('camera',ico('Camera',30)+'拍摄小票','soft')}
    ${btn('album',ico('Images',30)+'从相册选择','soft')}
    </div><p class="hint">选取一张付款截图或小票，自动填写账单。请保持画面清晰、文字朝上。</p>
    <div class="local-note">${ico('ShieldCheck',18)}在本机识别，确认后保存图片</div>`,'source');
}
function jpegCanvas(img,w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
  ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,w,h);
  return c;
}
function forRecognition(img,width){
  const scale=Math.min(width/img.naturalWidth,1920/img.naturalHeight,2);
  const w=Math.max(1,Math.round(scale*img.naturalWidth)),h=Math.max(1,Math.round(scale*img.naturalHeight));
  const c=jpegCanvas(img,w,h),ctx=c.getContext('2d'),frame=ctx.getImageData(0,0,w,h),p=frame.data;
  let sum=0;
  for(let i=0;i<p.length;i+=4){p[i]=0.299*p[i]+0.587*p[i+1]+0.114*p[i+2];sum+=p[i]}
  const dark=sum/(w*h)<108;
  for(let i=0;i<p.length;i+=4){const v=dark?255-p[i]:p[i];p[i]=p[i+1]=p[i+2]=(v-125)*1.12+125}
  ctx.putImageData(frame,0,0);
  return new Promise((res,rej)=>c.toBlob(b=>b?b.arrayBuffer().then(res,rej):rej(Error('image')),'image/png'));
}
function reportScan(msg,warning=false){
  if(!draft)return;
  $('#scan-status').textContent=msg;
  $('#scan-status').className=warning?'warn':'hint';
}
async function useImage(file){
  if(!file)return;
  if(file.size>32*1024*1024){toast('图片大于 32 MB，请选择较小的图片');return}
  if(!draft)openEntry(null,'',null,true);
  if(draft.image&&!confirm('要替换这笔账单的原图吗？'))return;
  stopScan();
  const token=scanToken;
  draft.decoding=true;
  $('#save').disabled=true;
  const url=URL.createObjectURL(file);
  const img=new Image();
  const status=()=>token===scanToken&&draft;
  try{
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url});
    if(!status())return;
    const scale=Math.min(1,1880/Math.max(img.naturalWidth,img.naturalHeight));
    draft.image=jpegCanvas(img,Math.max(1,Math.round(img.naturalWidth*scale)),Math.max(1,Math.round(img.naturalHeight*scale))).toDataURL('image/jpeg',.84);
    draft.decoding=false;$('#save').disabled=false;
    draft.ocr='';draft.dirty=true;draft.scanning=true;
    receiptPanel();
    reportScan('正在本机识别…');
    $('#sheet .sheet-body').scrollTop=0;
    const png=await forRecognition(img,768);
    if(!status())return;
    const embedded=$('#local-engine');
    if(embedded)workerUrl=URL.createObjectURL(new Blob([embedded.textContent],{type:'text/javascript'}));
    worker=new Worker(workerUrl||'engine.js');
    const problem=()=>{
      if(!status())return;
      stopScan();draft.scanning=false;
      reportScan('暂时无法识别，已附上图片，请手动填写。',true);
    };
    worker.onerror=problem;
    timeoutId=setTimeout(problem,65000);
    worker.onmessage=e=>{
      if(!status())return;
      if(!e.data.text?.trim()){problem();return}
      draft.ocr=e.data.text.slice(0,12000);
      const parsed=L.parse(draft.ocr);
      const fill=(id,value)=>{if(value&&!draft.touched.has(id)&&(id==='when'||!$('#'+id).value))$('#'+id).value=value};
      fill('amount',parsed.cents?(parsed.cents/100).toFixed(2):'');
      fill('item',parsed.item);fill('shop',parsed.shop);
      if(!draft.row&&!draft.dateChosen)fill('when',parsed.when);
      fill('via',parsed.via);if(biz)fill('order',parsed.order);
      if(!draft.touched.has('cat')&&!draft.fixedCat&&!draft.row){
        draft.kind=parsed.kind;draft.cat=parsed.cat;updateCats();
      }
      stopScan();draft.scanning=false;
      reportScan((parsed.cents?'请核对金额':'没读到金额，请手动填写')+(parsed.when?'和交易时间。':'，未识别到日期，请核对时间。'),true);
    };
    worker.postMessage(png,[png]);
  }catch(e){
    if(!status())return;
    stopScan();draft.scanning=false;draft.decoding=false;$('#save').disabled=false;
    if(draft.image)reportScan('已附图，请手动核对并填写账单。',true);
    else toast('无法打开图片，请换用 JPG、PNG 或截图',3500);
  }finally{URL.revokeObjectURL(url)}
}
for(const id of ['album','camera']){
  $('#'+id).addEventListener('change',e=>{const file=e.target.files[0];e.target.value='';if(file)useImage(file)});
}
document.addEventListener('paste',e=>{
  const file=e.clipboardData?.files?.[0];
  if(file?.type.startsWith('image/')&&($('#layer').hidden||draft)&&!pending){e.preventDefault();useImage(file)}
});
document.addEventListener('dragover',e=>e.preventDefault());
document.addEventListener('drop',e=>{
  e.preventDefault();const f=e.dataTransfer?.files[0];
  if(f?.type.startsWith('image/')&&($('#layer').hidden||draft)&&!pending)useImage(f);
});
function closePhoto(){$('#viewer').hidden=true;$('#viewer').replaceChildren()}

