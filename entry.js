'use strict';
function receiptPanel(){
  $('#receipt').innerHTML=draft.image?`<div class="receipt strip">
    ${btn('view','<img alt="查看票据" src="'+draft.image+'">','thumb')}
    <div class="grow"><b>账单图片</b><div id="scan-status" class="hint">点缩略图查看大图</div></div>
    ${ib('detach','X','移除图片','',18)}</div>`:'';
  $('#attach').hidden=!!draft.image;
}
function updateCats(){
  $('#kinds').innerHTML=Object.keys(types).map(k=>btn('kind',types[k],draft.kind===k?'chosen':'','',k)).join('');
  $('#cats').innerHTML=Object.keys(L.groups[draft.kind]).map(c=>btn('cat',badge(c,draft.kind,20)+c,draft.cat===c?'chosen':'','',c)).join('');
  $('#item-label').textContent=biz?'商品或服务':draft.kind==='out'?'消费项目':'收入项目';
  $('#item').placeholder=biz?(draft.kind==='in'?'如 商品销售、理发':'如 进货、房租'):draft.kind==='out'?'如 午餐、话费充值':'如 工资、退款';
}
function openEntry(row=null,cat='',image=null,photoFirst=false){
  const initial=filters.from&&page==='home'?filters.from+now().slice(10):now();
  draft={row,kind:row?.kind||(biz&&(!cat||L.groups.in[cat])?'in':'out'),cat:row?.cat||cat||'',fixedCat:!!(row||cat),image,ocr:row?.ocr||'',dirty:false,touched:new Set()};
  draft.dateChosen=!!(filters.from&&page==='home');
  const choices=people();
  modal(row?'编辑账单':(biz?'商家记账':'个人记账'),`<form id="entry" autocomplete="off">
    <div id="receipt"></div>
    <div id="kinds" class="switch"></div>
    <label class="amount"><span>¥</span><input required inputmode="decimal" maxlength="15" id="amount" aria-label="金额（元）" placeholder="0.00" value="${row?(row.cents/100).toFixed(2):''}"></label>
    <div class="entry-line"><label for="item" id="item-label">消费项目</label><input id="item" maxlength="80" value="${E(row?.item)}"></div>
    <div id="cats" class="category-grid"></div>
    <div class="entry-line"><label for="shop">${biz?'客户或供应商':'商家或服务'}</label><input id="shop" placeholder="${biz?'选填，姓名或单位':'选填，如 中国移动'}" list="counterparties" maxlength="80" value="${E(row?.shop)}"><datalist id="counterparties">${[...new Set(rows.map(r=>r.shop).filter(Boolean))].slice(0,100).map(p=>option(p,p,'')).join('')}</datalist></div>
    <div class="entry-line"><label for="via">支付方式</label>${select('via',viaOptions,row?.via||'','未填写')}</div>
    ${biz?`<div class="entry-line"><label for="order">订单号</label><input id="order" maxlength="80" value="${E(row?.order)}" placeholder="选填"></div>`:''}
    <div class="entry-line"><label for="when">交易时间</label><input type="datetime-local" id="when" value="${row?.when||initial}" required min="1900-01-01T00:00" max="2199-12-31T23:59"></div>
    <div class="entry-line"><label for="who">${biz?'经手人':'记账人员'}</label><input id="who" maxlength="32" list="people" placeholder="姓名或称呼" value="${E(row?.person||person)}"><datalist id="people">${choices.map(p=>option(p,p,'')).join('')}</datalist>${ib('people','Users','选择人员','',19)}</div>
    <div class="chips" id="who-list" hidden>${choices.map(p=>btn('person',E(p),'soft','',p)).join('')}</div>
    <div class="entry-line"><label for="phone">${biz?'对方电话':'联系方式'}</label><input inputmode="tel" id="phone" placeholder="选填，如 手机号" maxlength="48" value="${E(row?row.phone:biz?'':profilePhone)}"></div>
    <div class="entry-line"><label for="note">备注</label><input id="note" placeholder="选填，方便查找" maxlength="300" value="${E(row?.note)}"></div>
    <div class="pair" id="attach">${btn('camera',ico('Camera',18)+'拍照识别','soft')}${btn('album',ico('ImagePlus',18)+'相册导入','soft')}</div>
    </form>`,'editor',row?ib('delete','Trash2','删除账单','',20):'');
  $('#sheet').insertAdjacentHTML('beforeend',`<footer class="save-line"><button class="primary wide" form="entry" type="submit" id="save">${row?'保存修改':'保存账单'}</button></footer>`);
  updateCats();receiptPanel();
  const form=$('#entry');
  form.onsubmit=saveEntry;
  form.oninput=e=>{
    const id=e.target.id;draft.touched.add(id);
    if(id==='item'&&!draft.fixedCat){
      const g=L.guess(e.target.value,draft.kind);
      draft.cat=g==='其他'?'':g;updateCats();
    }
    if(id==='who'&&!draft.touched.has('phone'))syncPhone();
    if(id==='shop'&&biz&&!draft.touched.has('phone'))$('#phone').value=rows.find(r=>r.shop&&r.shop===e.target.value)?.phone||'';
  };
  $('#who').onfocus=e=>e.target.select();
  if(!row&&!photoFirst)$('#amount').focus({preventScroll:true});
}
function syncPhone(){
  if(biz)return;
  const who=$('#who').value.trim();
  $('#phone').value=who===person?profilePhone:rows.find(r=>r.person===who)?.phone||'';
}
function entryAction(a,v){
  switch(a){
    case 'camera':case 'album':$('#'+a).click();break;
    case 'kind':
      if(v!==draft.kind){
        draft.kind=v;draft.cat='';draft.dirty=true;draft.fixedCat=false;draft.touched.add('cat');updateCats();
      }break;
    case 'cat':draft.dirty=true;draft.cat=v;draft.fixedCat=true;draft.touched.add('cat');updateCats();break;
    case 'people':$('#who-list').hidden=!$('#who-list').hidden;break;
    case 'person':$('#who').value=v;syncPhone();$('#who-list').hidden=true;draft.dirty=true;break;
    case 'view':
      $('#viewer').innerHTML='<img alt="票据大图" src="'+draft.image+'">'+ib('dismiss','X','关闭图片');$('#viewer').hidden=false;break;
    case 'detach':
      stopScan();draft.image=null;draft.ocr='';draft.scanning=false;draft.decoding=false;$('#save').disabled=false;draft.dirty=true;receiptPanel();break;
    case 'delete':deleteEntry();break;
    default:return false;
  }return true;
}
async function deleteEntry(){
  if(!draft?.row||!confirm('删除这笔账单和附图？删除后无法撤销。'))return;
  pending=true;
  try{
    await Books.remove(draft.row.id);await reload();hideSheet();
    if(page==='search')refreshSearch();else render();
    toast('已删除账单');
    await autoBackup();
  }catch(e){fail(e)}finally{pending=false}
}
const newId=()=>Date.now().toString(36)+'_'+Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('');
async function saveEntry(e){
  e.preventDefault();
  if(!draft||pending)return;
  if(draft.decoding){toast('正在载入图片，请稍候');return}
  const val=id=>$('#'+id).value.trim();
  const cents=L.cents(val('amount'));
  if(!cents){toast('请输入大于 0 的金额，最多保留两位小数');$('#amount').focus();return}
  if(!L.validTime(val('when'))){toast('请检查交易时间');return}
  if(draft.scanning&&!confirm('正在识别图片，直接保存当前填写的内容？'))return;
  const kind=draft.kind,item=val('item'),shop=val('shop');
  const cat=draft.cat||L.guess(item+' '+shop,kind);
  const r={book,order:biz?val('order'):'',via:val('via'),id:draft.row?.id||newId(),cents,kind,cat,item:item||shop||cat,shop,when:val('when'),person:val('who')||person,phone:val('phone'),note:val('note'),ocr:draft.ocr,photo:!!draft.image};
  if(biz&&r.order&&rows.some(x=>x.id!==r.id&&x.order===r.order)&&!confirm('已有相同订单号的记录，仍要保存吗？'))return;
  if(!draft.row&&rows.some(x=>x.cents===cents&&x.when===r.when&&x.kind===kind&&x.person===r.person)&&!confirm('同一时间已有一笔相同金额的账单，仍要记一笔吗？'))return;
  const editing=!!draft.row;
  stopScan();pending=true;$('#save').disabled=true;
  try{
    await Books.save(r,draft.image);
    await reload();hideSheet();
    if(editing&&page==='search')refreshSearch();
    else {clearFilters();month=r.when.slice(0,7);go('home')}
    toast(editing?'修改已保存':'已记入'+mon(r.when)+' · '+types[kind]+' '+display(cents));
    if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
    await autoBackup();
  }catch(err){fail(err);if($('#save'))$('#save').disabled=false}
  finally{pending=false}
}

