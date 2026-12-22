'use strict';
const $=s=>document.querySelector(s), L=Ledger, now=()=>L.local(), today=()=>now().slice(0,10), current=()=>now().slice(0,7);
let rows=[],page='home',month=current(),mask=false,filters={},limit=40,person='本人',profilePhone='',draft=null,preview='',pending=false,statKind='out',statGroup='cat',ready=false;
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const ico=(name,w=22)=>`<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]||''}</svg>`;
const btn=(a,body,cls='',label='',v='')=>`<button type="button" class="${cls}" data-a="${a}" data-v="${E(v)}"${label?' aria-label="'+E(label)+'" title="'+E(label)+'"':''}>${body}</button>`;
let biz=false,book='personal',shopName='';
const bookName=()=>biz?'商家账本':'个人账本';
const viaOptions=['微信','支付宝','现金','银行卡','转账','其他'];
const operator=()=>biz?'经手人':'人员';
const ib=(a,name,label,v='',w=22)=>btn(a,ico(name,w),'ib',label,v);
const mon=m=>m.slice(0,4)+'年'+Number(m.slice(5,7))+'月';
const display=n=>mask?'••••':L.money(n);
const types={out:'支出',in:'收入'};
const inMonth=()=>rows.filter(r=>r.when.startsWith(month));
const people=()=>[...new Set([person,...rows.map(r=>r.person)])];
function badge(name,kind='out',size=21){
  const [img,tone]=(L.groups[kind][name]||['Ellipsis','grey']);
  return `<span class="badge ${tone}">${ico(img,size)}</span>`;
}
function toast(t,ms=2400){
  const el=$('#toast');el.textContent=t;el.classList.add('on');
  clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('on'),ms);
}
function fail(e){
  console.warn(e);
  toast(e.name==='QuotaExceededError'?'存储空间不足，请先备份并释放手机空间':'操作未完成，请检查浏览器存储权限并重试',4000);
}
function modal(title,body,cls='',end=''){
  $('#toast').classList.remove('on');
  const s=$('#sheet');s.className='sheet '+cls;
  s.innerHTML=`<header class="sheet-h"><h2 id="sheet-title">${title}</h2>${end}${ib('close','X','关闭')}</header><div class="sheet-body">${body}</div>`;
  $('#layer').hidden=false;document.body.classList.add('locked');
  try{if(!history.state?.qingji)history.pushState({qingji:true},'')}catch(_){}
}
function hideSheet(back=true){
  stopScan();draft=null;$('#sheet').replaceChildren();$('#layer').hidden=true;
  document.body.classList.remove('locked');
  if(back&&history.state?.qingji)history.back();
}
function attemptClose(back=true){
  if(pending)return false;
  if(draft?.dirty&&!confirm('放弃这次未保存的修改？'))return false;
  hideSheet(back);return true;
}
window.addEventListener('popstate',()=>{
  if(!$('#viewer').hidden){closePhoto();history.pushState({qingji:true},'');return}
  if(!$('#layer').hidden&&!attemptClose(false))history.pushState({qingji:true},'');
});
function titlebar(){
  document.body.classList.toggle('shop-mode',biz);
  $('#modes').innerHTML=btn('mode','个人',biz?'':'chosen','个人账本','personal')+btn('mode','商家',biz?'chosen':'','商家账本','shop');
  $('#tools').innerHTML=page==='home'?ib('search','Search','搜索账单')+ib('calendar','CalendarDays','账单日历')+ib('share-app','Share2','分享轻记账本','',20):btn('home',ico('BookOpen',19)+'账单','back');
  const tab=(key,name,label)=>btn(key,ico(name,23)+'<span>'+label+'</span>',(page===key?'active':'')+' navitem');
  $('#nav').innerHTML=tab('home','ReceiptText','明细')+tab('stats','ChartPie','统计')+
    btn('new','<span class="plus">'+ico('Plus',30)+'</span><span>记一笔</span>','add navitem')+
    tab('scan','ScanLine','扫描')+tab('me','UserRound','我的');
}
function summary(){
  const t=L.totals(inMonth());
  const amount=display(biz?t.in:t.out),balance=display(t.in-t.out);
  return `<section class="summary">
    <div class="hero-label">${btn('month',mon(month)+ico('ChevronDown',16),'pick-month')}<i></i>${biz?'收入':'支出'}（元）${ib('mask',mask?'EyeOff':'Eye',mask?'显示金额':'隐藏金额','',17)}</div>
    <strong class="major ${amount.length>12?'smaller':amount.length>9?'small':''}">${amount}</strong>
    <div class="minor ${Math.max(balance.length,display(t.in).length)>9?'small':''}"><div>${biz?'支出':'收入'}（元）<b>${display(biz?t.out:t.in)}</b></div><i></i><div>${biz?'净收支':'结余'}（元）<b>${balance}</b></div></div>
  </section>`;
}
function quick(){
  const items=biz?['销售','服务','进货','房租','更多']:['餐饮','交通','购物','话费','更多'];
  return `<section class="quick box"><div class="line"><h2>${biz?'经营记账':'快捷记账'}</h2><div class="quick-links">${nativeLedger?'':btn('install',ico('Download',17)+'下载','link')}${btn('scan',ico('ScanLine',18)+'扫描识别','link')}</div></div><div class="quick-grid">${items.map(c=>btn('new',badge(c,biz&&L.groups.in[c]?'in':'out',23)+'<span>'+c+'</span>','quick-btn','记录'+c,c==='更多'?'':c)).join('')}</div></section>`;
}
function clearFilters(){filters={};limit=40}
function home(){
  const d=!!Object.values(filters).filter(Boolean).length;
  const group=inMonth().filter(r=>L.match(r,filters));
  return `<div class="dashboard"><div class="side">${summary()}${quick()}<div class="desktop-calendar box">${calendarGrid(month)}</div></div>
    <section class="box list-wrap"><div class="line section-title"><h2>账单明细 <small>${group.length} 笔</small></h2>
    <div class="actions">${d?btn('reset','清除','link'):''}${btn('filter',ico('SlidersHorizontal',16)+'筛选','filter-btn '+(d?'chosen':''))}</div></div>
    ${d?`<div class="tags">${[types[filters.kind],filters.cat,filters.person,filters.via,filters.from].filter(Boolean).map(x=>'<span>'+E(x)+'</span>').join('')}</div>`:''}
    ${group.length?list(group):empty(d?'没有符合条件的账单':(month===current()?'本月还没有账单':mon(month)+'还没有账单'),d?btn('reset','清除筛选','soft'):btn('new',ico('Plus',18)+'手动记账','soft')+btn('scan',ico('Camera',18)+'拍照记账','soft'))}
    </section></div>`;
}
function empty(title,action=''){
  return `<div class="empty"><div class="paper">${ico('NotebookPen',47)}</div><h3>${title}</h3><div class="empty-actions">${action}</div></div>`;
}
function dateTitle(date){
  const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);
  const prefix=date===today()?'今天':date===L.local(yesterday).slice(0,10)?'昨天':'周'+'日一二三四五六'[new Date(date+'T12:00').getDay()];
  return (date.slice(0,4)===today().slice(0,4)?'':date.slice(0,4)+'年')+Number(date.slice(5,7))+'月'+Number(date.slice(8,10))+'日　'+prefix;
}
function list(data){
  const groups=new Map();
  for(const r of data){const k=r.when.slice(0,10);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
  let html='',cnt=0;
  for(const [date,bills] of groups){
    if(cnt>=limit)break;
    const t=L.totals(bills);
    html+=`<div class="day"><span>${dateTitle(date)}</span><span>${t.out?'支 '+display(t.out):''}${t.in?'　收 '+display(t.in):''}</span></div>`;
    for(const r of bills){
      if(cnt++>=limit)break;
      const desc=[r.when.slice(11),r.person,r.cat!==r.item?r.cat:'',r.shop!==r.item?r.shop:'',biz?r.via:''].filter(Boolean).join(' · ');
      html+=btn('edit',`${badge(r.cat,r.kind)}<span class="bill-copy"><b>${E(r.item)} ${r.photo?ico('Image',14):''}</b><small>${E(desc)}</small></span><strong class="${r.kind}">${r.kind==='in'?'+':'−'}${display(r.cents)}</strong>`,'bill','',r.id);
    }
  }
  return html+(data.length>limit?btn('more','加载更多','load'):'');
}
function render(){
  titlebar();
  $('#main').innerHTML=page==='home'?home():page==='stats'?stats():page==='me'?manage():searchPage();
  if(page==='search')refreshSearch();
}
function go(next){
  page=next;limit=40;render();window.scrollTo(0,0);
}
async function reload(){
  const db=Books, fresh=await db.all();if(Books!==db)return;rows=fresh;
  rows.sort((a,b)=>b.when.localeCompare(a.when)||b.id.localeCompare(a.id));
}
function option(v,text,sel){return `<option value="${E(v)}" ${v===sel?'selected':''}>${E(text)}</option>`}
function select(id,values,sel,placeholder){
  return `<select id="${id}">${option('',placeholder,sel)}${values.map(v=>option(v,v,sel)).join('')}</select>`;
}
function filterSheet(){
  const cats=[...new Set(Object.values(L.groups).flatMap(g=>Object.keys(g)))];
  modal('筛选账单',`<form id="filter-form" class="stack">
    <label>收支类型<select id="fk">${option('','全部收支',filters.kind)+option('out','支出',filters.kind)+option('in','收入',filters.kind)}</select></label>
    <label>分类${select('fc',cats,filters.cat,'全部分类')}</label><label>${operator()}${select('fp',people(),filters.person,'全部'+operator())}</label><label>支付方式${select('fv',[...viaOptions,'未填写'],filters.via,'全部方式')}</label>
    <div class="pair"><button type="button" data-a="clear-filter" class="soft">重置</button><button class="primary">查看账单</button></div></form>`);
  $('#filter-form').onsubmit=e=>{e.preventDefault();filters={...filters,kind:$('#fk').value,cat:$('#fc').value,person:$('#fp').value,via:$('#fv').value};limit=40;hideSheet();render()};
}
function searchPage(){
  return `<section class="box find"><div class="query">${ico('Search',20)}<input type="search" id="q" placeholder="${biz?'搜索客户、供应商、商品或订单号':'搜索项目、商家、人员、备注或金额'}" aria-label="搜索关键词"></div>
    <div class="range"><label>从<input type="date" id="from" aria-label="开始日期"></label><label>到<input type="date" id="to" aria-label="结束日期"></label>${btn('clear-search','清空','link')}</div>
    <div id="results"></div></section>`;
}
function refreshSearch(){
  const f={q:$('#q').value,from:$('#from').value,to:$('#to').value};
  const results=rows.filter(r=>L.match(r,f)),t=L.totals(results);
  $('#results').innerHTML=f.from&&f.to&&f.from>f.to?'<p class="warn">结束日期需要晚于或等于开始日期</p>':
    `<div class="line search-count"><b>${f.from||f.to?'所选时段':'全部月份'} · ${results.length} 笔</b><span>支 ${display(t.out)}　收 ${display(t.in)}</span></div>`+(results.length?list(results):empty('没有找到相关账单'));
}
function shift(m,n){return L.local(new Date(+m.slice(0,4),Number(m.slice(5))-1+n,1)).slice(0,7)}
let viewing=month;
function calendarGrid(m){
  const d=new Date(m+'-01T12:00'),weekday=(d.getDay()+6)%7,last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  const dates=new Set(rows.map(r=>r.when.slice(0,10)));
  let grid=Array.from('一二三四五六日').map(n=>'<span>'+n+'</span>').join('')+'<span></span>'.repeat(weekday);
  for(let i=1;i<=last;i++){
    const date=m+'-'+L.pad(i);
    grid+=btn('day',i,'date'+(dates.has(date)?' dot':'')+(date===today()?' today':'')+(filters.from===date?' selected':''),date,date);
  }
  return `<div class="line cal-title">${ib('prev','ChevronLeft','上个月')}${btn('month',mon(m)+ico('ChevronDown',15),'pick-month')}${ib('next','ChevronRight','下个月')}</div>
   <div class="cal-grid">${grid}</div>${btn('usemonth','查看整月账单','link wide','',m)}`;
}
function showCalendar(m){viewing=m;modal('账单日历',calendarGrid(m),'calendar')}
function pickMonth(year){
  const m=!$('#layer').hidden&&$('#sheet').classList.contains('calendar')?viewing:month;
  const y=year||Number(m.slice(0,4));
  const cells=Array.from({length:12},(_,i)=>{
    const date=y+'-'+L.pad(i+1);
    return btn('usemonth',(i+1)+' 月',month===date?'chosen':'','',date);
  });
  modal('选择月份',`<div class="line year">${ib('year','ChevronLeft','上一年',y-1)}<strong>${y} 年</strong>${ib('year','ChevronRight','下一年',y+1)}</div><div class="months">${cells.join('')}</div>${btn('usemonth','回到本月','soft wide','',current())}`);
}
function setDate(m,day){
  if(!$('#layer').hidden)hideSheet();
  month=m;clearFilters();
  if(day)filters={from:day,to:day};
  go(page==='stats'&&!day?'stats':'home');
}
function stats(){
  const data=inMonth().filter(r=>r.kind===statKind),total=L.totals(data)[statKind],by=new Map();
  for(const r of data)by.set(r[statGroup]||'未填写',(by.get(r[statGroup]||'未填写')||0)+r.cents);
  const parts=[...by].sort((a,b)=>b[1]-a[1]);
  const part=(key,txt,active)=>btn('stat-switch',txt,active?'chosen':'','',key);
  const bars=parts.map(([name,n])=>btn('stat-detail',`${statGroup==='cat'?badge(name,statKind):'<span class="badge mint">'+ico('UserRound',19)+'</span>'}<div class="breakdown"><div class="line"><b>${E(name)}</b><span>${display(n)} <small>${(n/total*100).toFixed(1)}%</small></span></div><div class="track"><i style="width:${100*n/total}%"></i></div></div>`,'share','',name)).join('');
  return `<div class="dashboard"><div class="side">${summary()}<div class="box trend"><h2>近 6 个月${types[statKind]}</h2>${trend()}</div></div><section class="box breakdown-box">
    <div class="line"><h2>${types[statKind]}分布</h2><div class="switch">${part('out','支出',statKind==='out')}${part('in','收入',statKind==='in')}</div></div>
    <div class="line stat-head"><div class="switch">${part('cat','按分类',statGroup==='cat')}${part('person','按'+operator(),statGroup==='person')+ (biz?part('via','支付方式',statGroup==='via'):'')}</div><small>共 ${data.length} 笔</small></div>${bars||empty('本月还没有'+types[statKind]+'记录',btn('new','记一笔','soft'))}</section></div>`;
}
function trend(){
  const points=Array.from({length:6},(_,i)=>{const m=shift(month,i-5);return [m,L.totals(rows.filter(r=>r.when.startsWith(m)))[statKind]]});
  const peak=Math.max(...points.map(p=>p[1]),1);
  return '<div class="columns">'+points.map(([m,n])=>btn('usemonth',`<span class="pillar"><i style="height:${n/peak*100}%"></i></span>${Number(m.slice(5))}月`,month===m?'focus':'',mon(m)+' '+display(n),m)).join('')+'</div>';
}
async function act(a,v){
  switch(a){
    case 'mode':if(v!==book)await switchBook(v);break;
    case 'home':case 'me':case 'stats':go(a);break;
    case 'search':go('search');$('#q').focus();break;
    case 'clear-search':go('search');break;
    case 'new':openEntry(null,v);break;
    case 'scan':scanMenu();break;
    case 'edit':{
      const r=rows.find(x=>x.id===v);
      if(r)openEntry(r,'',r.photo?await Books.picture(v):null);
      break;
    }
    case 'calendar':showCalendar(month);break;
    case 'month':pickMonth();break;
    case 'year':if(+v>=1900&&+v<=2199)pickMonth(+v);break;
    case 'prev':case 'next':{
      const next=shift($('#layer').hidden?month:viewing,a==='prev'?-1:1);
      if(next<'1900-01'||next>'2199-12')break;
      if($('#layer').hidden)setDate(next);else showCalendar(next);break;
    }
    case 'day':setDate(v.slice(0,7),v);break;
    case 'usemonth':setDate(v);break;
    case 'filter':filterSheet();break;
    case 'clear-filter':hideSheet();clearFilters();render();break;
    case 'reset':clearFilters();render();break;
    case 'more':limit+=40;if(page==='search')refreshSearch();else render();break;
    case 'mask':mask=!mask;render();await Books.set('mask',mask);break;
    case 'stat-switch':if(v==='cat'||v==='person'||v==='via')statGroup=v;else statKind=v;render();break;
    case 'stat-detail':filters={kind:statKind,[statGroup]:v};go('home');break;
    case 'close':attemptClose();break;
    default:if(!entryAction(a,v))await manageAction(a,v);
  }
}
document.addEventListener('click',e=>{
  if(!$('#viewer').hidden){closePhoto();return}
  if(e.target===$('#layer')){attemptClose();return}
  const b=e.target.closest('[data-a]');if(!b||pending)return;
  act(b.dataset.a,b.dataset.v||'').catch(fail);
});
document.addEventListener('input',e=>{
  if(['q','from','to'].includes(e.target.id)){limit=40;refreshSearch()}
  if(draft&&e.target.closest('#entry'))draft.dirty=true;
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(!$('#viewer').hidden)closePhoto();else if(!$('#layer').hidden)attemptClose();else if(page!=='home')go('home');
  }
  if((e.metaKey||e.ctrlKey)&&e.key==='Enter'&&$('#entry'))$('#entry').requestSubmit();
});

