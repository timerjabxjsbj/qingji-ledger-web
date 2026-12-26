'use strict';
const nativeLedger=location.hostname==='appassets.androidplatform.net'&&!!window.QingjiFiles;
const shareURL=nativeLedger?'https://timerjabxjsbj.github.io/qingji-ledger-web/':new URL('./',location.href).href;
const quarkBrowser=/Quark/i.test(navigator.userAgent);
const oppoBrowser=/OppoBrowser|HeyTapBrowser|OPPO|ColorOS/i.test(navigator.userAgent);
const release='1.5.9';
let checkWeb=null,webStatus='联网后自动检查';
function updateLabel(text){
  webStatus=text;
  const label=$('#web-version small');
  if(label)label.textContent=text;
}
const apkURL=new URL('qingji.apk?v='+release,shareURL).href;
let installEvent=null,installedHere=false;
const chatBrowser=/MicroMessenger|\bQQ\//i.test(navigator.userAgent);
const huaweiBrowser=/HuaweiBrowser|HUAWEI|HarmonyOS|OpenHarmony/i.test(navigator.userAgent);
let installResult='';
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
window.addEventListener('beforeinstallprompt',event=>{
  if(nativeLedger||chatBrowser||huaweiBrowser||installResult||installedHere)return;
  event.preventDefault();
  installEvent=event;
  const button=$('#install-now');
  if(button)button.hidden=false;
});
window.addEventListener('appinstalled',()=>{
  installedHere=true;installEvent=null;
  if($('#install-guide'))showInstall();
  toast('安装已完成，请在应用列表或桌面查找轻记账本');
});
function refreshUpdateInfo(){
  if(!nativeLedger)return;
  const controls=$('#update-buttons');
  if(!controls)return;
  $('#update-status').textContent=QingjiFiles.status();
  controls.innerHTML=QingjiFiles.needsApk()?btn('update-apk','打开浏览器下载新版 APK','primary wide'):
    QingjiFiles.staged()?btn('update-apply','立即使用新版','primary wide'):
    btn('update-check','检查更新','primary wide');
}
function showInstall(){
  if(nativeLedger){
    modal('应用更新',`<div class="stack share-card"><h3>轻记账本 · ${release}</h3>
      <div id="update-status" class="note" role="status"></div><div id="update-buttons"></div>
      <p class="hint">联网时自动获取功能更新，离线也能记账。账单和图片留在本机。需要更新安装包时会提示你，先备份再覆盖安装，请勿卸载。</p>
      <textarea readonly id="share-url" rows="2">${E(shareURL)}</textarea>${btn('copy-url','复制官网地址','soft wide')}</div>`);
    refreshUpdateInfo();return;
  }
  const huawei='<h3>鸿蒙 · 华为浏览器</h3><p>点浏览器的四点菜单「∷」。鸿蒙 5 及以上选「添加至桌面」并点 ✓。较早版本选「添加至 → 桌面」。</p>';
  const android='<h3>安卓 · Chrome</h3><p>点地址栏旁的「⋮」→「安装并创建快捷方式」或「添加到主屏幕」。选择「创建快捷方式」或「安装」，再确认。</p>';
  const apkGuide=`<h3>${quarkBrowser?'夸克':oppoBrowser?'OPPO 浏览器':'安卓手机'}</h3><p>点上方按钮下载 qingji.apk，完成后打开浏览器的「下载」或「下载管理」，点文件并按系统提示安装。</p>`;
  const guide=chatBrowser?
    '<h3>先用系统浏览器打开 ↗</h3><p>点屏幕右上角「···」，选择「在浏览器打开」。没有这个选项时，复制下方网址，粘贴到手机浏览器地址栏。</p>':
    /iPhone|iPad/i.test(navigator.userAgent)?'<h3>Safari</h3><p>点分享 → 添加到主屏幕 → 添加。</p>':
    huaweiBrowser?huawei:apkGuide;
  const other=chatBrowser?'<p>用夸克或 OPPO 浏览器打开后，进入「我的 → 下载安卓版」即可下载 APK。</p>'+android+huawei:huaweiBrowser?android:android+huawei;
  modal('下载与添加到桌面',`<div class="stack share-card" id="install-guide">
    <div style="display:flex;align-items:center;gap:12px"><img style="width:54px;margin:0;border-radius:13px" src="icon192.png" alt=""><div><h3>轻记账本 · ${release}</h3><p class="hint">APK 适用于安卓 10 及以上</p></div></div>
    <a id="apk-download" class="primary wide" href="${E(apkURL)}" download="qingji.apk">${ico('Download',20)}下载安卓版 APK</a>
    ${standalone()||installedHere?'<p class="hint">已安装轻记账本网页版。安卓应用与网页版分别保存账单。</p>':''}
    <p class="hint">从网页转到应用，请先备份再导入。已装安卓版请覆盖安装，不要卸载。</p>
    <div id="install-result" role="status" class="note" ${installResult?'':'hidden'}>${E(installResult)}</div>
    <button type="button" class="soft wide" id="install-now" data-a="install-now" ${installEvent?'':'hidden'}>${ico('Smartphone',18)} 仅添加网页版到桌面</button>
    <article>${guide}</article>
    ${btn('copy-url',ico('BookMarked',17)+'复制账本网址',chatBrowser?'primary wide':'soft wide')}
    <textarea id="share-url" aria-label="账本网址" rows="2" readonly>${E(shareURL)}</textarea>
    <details><summary>${chatBrowser?'打开后如何添加到桌面？':'其他浏览器 · 安卓与鸿蒙'}</summary><article style="margin-top:12px">${other}<p>浏览器菜单没有桌面选项时，可先收藏本页。</p></article></details>
    <p class="hint">换浏览器前，请在「我的」中核对个人和商家账本的备份状态。</p>
  </div>`);
}
function sharingCode(){
  const qr=qrcode(0,'Q');qr.addData(shareURL,'Byte');qr.make();
  const size=qr.getModuleCount(),margin=6,scale=20,canvas=document.createElement('canvas');
  canvas.width=canvas.height=(size+2*margin)*scale;
  const g=canvas.getContext('2d');
  g.fillStyle='#fff';g.fillRect(0,0,canvas.width,canvas.height);
  g.fillStyle='#000';
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(qr.isDark(y,x))g.fillRect((x+margin)*scale,(y+margin)*scale,scale,scale);
  return canvas.toDataURL('image/png');
}
const autoModes={off:'未开启',daily:'每天首次改账后',each:'每次改账后'};
const autoKey=()=>'qingji.auto.'+book+(account?'.'+account.id:'');
function backupPlan(){
  try{
    const plan=JSON.parse(localStorage.getItem(autoKey()));
    if(['daily','each'].includes(plan?.mode))return plan;
  }catch(_){}
  return {mode:'off'};
}
async function autoBackup(force=false){
  if(!force)void syncCloud();
  const plan=backupPlan();
  if(plan.mode==='off'||!rows.length||(!force&&plan.mode==='daily'&&plan.day===today()))return;
  try{
    const stamp=now().slice(0,16).replace('T',' ');
    const file='轻记-'+bookName()+'-自动-'+stamp.replace(':','')+'-'+Date.now()+'.json';
    const data=await Books.backup(rows);
    if(backupPlan().mode!==plan.mode)return;
    download(data,file,'application/json');
    localStorage.setItem(autoKey(),JSON.stringify({mode:plan.mode,day:force?'':today(),stamp}));
    toast(nativeLedger?'备份已保存到 Download/轻记账本':'已请求下载备份，请在下载记录确认',4200);
  }catch(_){toast('自动备份未完成，请到「我的」手动备份',5000)}
}
function backupSettings(){
  const plan=backupPlan();
  modal('自动备份',`<div class="stack">
    <h3>${bookName()} · ${autoModes[plan.mode]}</h3>
    <p class="hint">改账后自动下载一份完整 JSON，包含账单和图片，未加密。每次都会新增文件，请妥善保管并留意手机空间。</p>
    <p class="note">${plan.stamp?'上次请求下载 '+E(plan.stamp)+'。':''}浏览器可能拦截下载或要求确认。请到「文件管理 → 下载」核对，清除网站数据后需重新开启。</p>
    ${['each','daily','off'].map(key=>btn('auto-set',(plan.mode===key?'✓ ':'')+(key==='off'?'关闭自动备份':autoModes[key]+'下载'),key===plan.mode?'primary wide':'soft wide','',key)).join('')}
    <p class="hint">开启时有账单会先下载一份。每天一次只包含首次改账时的数据。个人、商家需分别开启。本地文件请用「导入备份」恢复。</p>
  </div>`);
}
async function backupBoth(){
  if(!confirm('将个人、商家账本的账单、图片和资料保存为一个未加密 JSON 文件。请妥善保管，继续吗？'))return;
  pending=true;
  try{
    const books={};
    for(const key of ['personal','shop']){
      const db=databases[key];
      books[key]=JSON.parse(await db.backup(await db.all()));
      books[key].profile=await db.get('profile')||null;
    }
    const data=JSON.stringify({app:'qingji',v:2,books});
    download(data,'轻记-双账本-'+today()+'-'+Date.now()+'.json','application/json');
  }catch(_){toast('双账本备份未完成，请分别备份并核对文件',5000)}
  finally{pending=false}
}
async function restoreBoth(data){
  const sets=[];
  for(const key of ['personal','shop']){
    const part=data.books?.[key],db=databases[key];
    if(part?.book!==key)throw Error('bad-book');
    const entries=db.unpack(JSON.stringify(part)),profile=part.profile;
    if(profile!==null&&!['name','phone','store'].every(k=>typeof profile?.[k]==='string'&&profile[k].length<=64))throw Error('bad-profile');
    sets.push({db,entries,profile});
  }
  if(!confirm('个人 '+sets[0].entries.length+' 笔，商家 '+sets[1].entries.length+' 笔。保留已有资料和同编号账单，确认合并两个账本吗？'+(account?'将同步到当前账号。':'')))return;
  let added=0;
  try{
    for(const {db,entries,profile} of sets){
      added+=await db.merge(entries);
      if(profile&&!await db.get('profile'))await db.set('profile',{name:profile.name,phone:profile.phone,store:profile.store});
    }
    await boot();
    if(rows.length)month=rows[0].when.slice(0,7);
    clearFilters();go('home');void syncCloud();
    toast('双账本新增 '+added+' 笔，跳过 '+(sets[0].entries.length+sets[1].entries.length-added)+' 笔',4500);
  }catch(_){await boot();toast('未全部导入，请保留备份并检查剩余空间。再次导入会跳过已有记录。',6000)}
}
function manage(){
  const menu=(a,img,title,sub)=>btn(a,`<span class="badge mint">${ico(img,20)}</span><span class="grow"><b>${title}</b><small>${sub}</small></span>${ico('ChevronRight',18)}`,'menu-row');
  return `<div class="profile">${cloudPanel()}${!nativeLedger?`<section class="box">${menu('install','Download','下载安卓版',release+' · APK · 支持自动更新')}</section>`:''}<section class="box"><h2>${biz?E(shopName||'商家账本'):'个人账本'}</h2>
    ${menu('profile','UserRound',E(person),biz?'默认经手人 · 编辑店铺信息':'默认记账人员 · 编辑个人信息')}
    <div class="note">${ico('HardDrive',19)}<span>${bookName()}共 ${rows.length} 笔账单、${rows.filter(r=>r.photo).length} 张图片。${account?'清理数据前请确认已同步，建议另存本地备份。':nativeLedger?'数据保存在应用内，清除应用数据或卸载前请备份。':'数据保存在当前浏览器。网站更新会保留账单，清除网站数据前请先备份。'}</span></div>
    </section><section class="box"><h2>数据管理</h2>
    ${!account?'<p class="hint">账单仅存本机。清理数据或换机前，请备份并确认文件已保存。</p>':''}
    ${menu('backup-both','Download','一键备份两个账本','个人与商家 · 含账单、图片和资料')}
    ${menu('backup','Download','备份当前账本',bookName()+' · 含账单和图片')}
    ${menu('auto-backup','RefreshCw','自动备份',autoModes[backupPlan().mode]+' · 保存到下载文件夹')}
    ${menu('restore','Upload','导入备份','支持双账本和旧版 JSON，跳过已有记录')}
    ${menu('csv','FileSpreadsheet','导出表格','用 Excel 或 WPS 打开全部账单，不含图片')}
    </section>
    <section class="box">${nativeLedger?menu('install','Smartphone','应用更新',E(QingjiFiles.status())):''}${menu('share-app','Share2','分享轻记账本','分享二维码或网址，朋友独立记账')}${menu('help','CircleHelp','使用帮助','记账、图片识别和数据保存')}</section>
    ${checkWeb?`<section class="box" id="web-version">${menu('web-check','RefreshCw','检查更新',E(webStatus))}</section>`:''}
    <p class="footnote">轻记账本 · ${release} · 自动更新</p></div>`;
}
function download(body,name,type){
  if(nativeLedger){
    if(!QingjiFiles.save(body,name.split('.').pop()))throw Error('保存失败');
    toast('已保存到 Download/轻记账本');return;
  }
  const url=URL.createObjectURL(new Blob([body],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),90000);
  toast('已请求下载，请到浏览器下载记录中查看');
}
async function manageAction(a,v){
  if(a.startsWith('cloud-'))return cloudAction(a);
  switch(a){
    case 'backup-both':await backupBoth();break;
    case 'web-check':if(checkWeb)await checkWeb(true);break;
    case 'auto-backup':backupSettings();break;
    case 'auto-set':{
      if(!['off','each','daily'].includes(v))break;
      if(v===backupPlan().mode){hideSheet();break}
      pending=true;
      try{
        localStorage.setItem(autoKey(),JSON.stringify({mode:v}));
        hideSheet();render();
        toast(v==='off'?'已关闭自动备份':'已开启自动备份');
        if(v!=='off')await autoBackup(true);
      }catch(_){toast('无法保存设置，请检查浏览器存储权限')}
      finally{pending=false}
      break;
    }
    case 'install':showInstall();break;
    case 'update-check':if(nativeLedger){$('#update-status').textContent='正在检查更新…';QingjiFiles.check()}break;
    case 'update-apply':if(nativeLedger&&!pending&&!draft)QingjiFiles.apply();break;
    case 'update-apk':if(nativeLedger)QingjiFiles.download();break;
    case 'install-now':{
      const promptEvent=installEvent;
      if(!promptEvent){showInstall();break}
      installEvent=null;
      const status=$('#install-result');
      $('#install-now').hidden=true;
      const report=msg=>{
        if(installedHere)return;
        installEvent=null;installResult=msg;
        if(status.isConnected){status.hidden=false;status.textContent=msg;$('#install-now').hidden=true}
      };
      const fallback='浏览器未确认添加。请展开下方说明，或直接下载安卓版。';
      const timer=setTimeout(()=>report(fallback),12000);
      try{
        const choice=await promptEvent.prompt()||await promptEvent.userChoice;
        report(choice?.outcome==='accepted'?'浏览器已接受请求，请查看桌面或应用列表。':fallback);
      }catch(_){report(fallback)}finally{clearTimeout(timer)}
      break;
    }
    case 'share-app':
      if(!/^https?:/.test(shareURL)){toast('请在已发布的网站上分享');break}
      const imageURL=sharingCode();
      modal('分享轻记账本',`<div class="stack share-card">
        <img src="${imageURL}" alt="轻记账本公开访问二维码">
        <p class="hint">请用手机浏览器扫码打开。朋友在自己的设备上记账，分享时不会带上你的账单和照片。</p>
        <textarea id="share-url" aria-label="分享链接" rows="3" readonly>${E(shareURL)}</textarea>
        <div class="pair">${btn('copy-url',ico('BookMarked',17)+'复制链接','soft')}${nativeLedger?btn('save-code','保存二维码','soft'):`<a class="soft" download="轻记账本-分享码.png" href="${imageURL}">${ico('Download',17)}保存二维码</a>`}</div>
        ${nativeLedger?'':btn('install',ico('Smartphone',18)+'下载与添加到桌面','soft wide')}
        ${navigator.share?btn('send-url',ico('Share2',18)+'系统分享','primary wide'):''}
        </div>`);break;
    case 'save-code':if(nativeLedger)download(sharingCode().split(',')[1],'qr.png','image/png');break;
    case 'copy-url':
      try{await navigator.clipboard.writeText(shareURL);toast('链接已复制')}
      catch(_){const field=$('#share-url');field.focus();field.select();field.setSelectionRange(0,field.value.length);toast('请长按选中的链接复制')}
      break;
    case 'send-url':
      try{await navigator.share({title:'轻记账本',url:shareURL})}
      catch(e){if(e.name!=='AbortError')toast('请复制链接或长按二维码分享')}
      break;
    case 'profile':
      modal(biz?'店铺信息':'个人信息',`<form class="stack" id="profile">${biz?`<label>店铺名称<input id="shop-name" maxlength="32" value="${E(shopName)}" placeholder="选填"></label>`:''}<label>${biz?'默认经手人':'默认姓名或称呼'}<input id="name" maxlength="32" required value="${E(person)}"></label><label ${biz?'hidden':''}>联系方式<input id="mobile" inputmode="tel" maxlength="48" value="${E(profilePhone)}" placeholder="选填"></label><p class="hint">填写新账单时自动带入，可逐笔修改。历史账单保持原样。</p><button class="primary">保存信息</button></form>`);
      $('#profile').onsubmit=async e=>{
        e.preventDefault();
        const value={store:biz?$('#shop-name').value.trim():'',name:$('#name').value.trim(),phone:$('#mobile').value.trim()};
        if(!value.name){toast('请填写姓名或称呼');return}
        try{
          await Books.set('profile',value);person=value.name;profilePhone=value.phone;shopName=value.store;hideSheet();render();toast(biz?'已保存店铺信息':'已保存个人信息');
          void syncCloud();
        }catch(err){fail(err)}
      };break;
    case 'csv':case 'backup':{
      if(!rows.length){toast('还没有可导出的账单');return}
      const json=a==='backup';
      if(!confirm('导出文件包含个人信息'+(json?'和账单图片':'')+'，请妥善保管。继续导出吗？'))return;
      pending=true;toast('正在准备文件…');
      try{download(json?await Books.backup(rows):L.csv(rows),'轻记-'+bookName()+'-'+today()+(json?'.json':'.csv'),json?'application/json':'text/csv;charset=utf-8')}finally{pending=false}
      break;
    }
    case 'restore':$('#restore').click();break;
    case 'help':
      modal('使用帮助',`<article><h3>切换账本</h3><p>顶部可切换个人与商家账本。两个账本分开存储、统计和备份。商家净收支按当月实际收入减去支出计算。</p><h3>快速录入</h3><p>点首页分类，输入金额后保存。点“记一笔”可切换收入或支出。点击已有账单可以编辑或删除。</p>
      <h3>拍照或上传</h3><p>点“扫描”，拍一张小票或导入一张付款截图。拍摄时让票据尽量占满画面。识别完成后请核实金额、日期和商家。识别失败仍能手动填写并保留图片。</p>
      <h3>找到账单</h3><p>点首页放大镜可以跨月搜索。用空格分开多个关键词，还能指定起止日期。点日历查看某一天的账单。</p>
      <h3>换机和备份</h3><p>请用固定的浏览器打开同一地址，避免使用无痕模式。${cloud?'登录后会自动备份账号下的账单和图片。游客数据需先导入。':''}换手机前下载 JSON 备份，到另一台设备导入。CSV 表格只用于查看。</p>
      <h3>添加到桌面</h3><p>在线版可在系统浏览器菜单中查找“添加到桌面”或“安装应用”。个别浏览器不提供该入口，可直接收藏链接。</p></article>`);break;
  }
}
$('#restore').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  if(pending||!ready)return;
  pending=true;
  try{
    let entries;
    try{
      const text=await f.text(),data=JSON.parse(text);
      if(data.app==='qingji'&&data.v===2)return await restoreBoth(data);
      entries=Books.unpack(text);
    }catch(err){toast(err.message==='wrong-book'?'该备份属于另一个账本，请先切换到'+(biz?'个人':'商家')+'账本':'无法读取备份，请选择轻记账本导出的 JSON 文件',4000);return}
    if(!confirm('备份中有 '+entries.length+' 笔账单，导入时会跳过同编号账单。确认导入吗？'))return;
    const added=await Books.merge(entries);await reload();
    if(added)month=rows[0].when.slice(0,7);
    clearFilters();go('home');toast('已导入 '+added+' 笔，跳过 '+(entries.length-added)+' 笔');
    if(added)await autoBackup();
  }catch(err){fail(err)}finally{pending=false}
};
async function switchBook(key){
  pending=true;ready=false;
  biz=key==='shop';book=biz?'shop':'personal';Books=databases[book];L.setMode(biz);
  month=current();clearFilters();page='home';person=biz?'店主':'本人';profilePhone='';mask=false;shopName='';
  rows=[];statKind=biz?'in':'out';statGroup='cat';
  try{localStorage.setItem('qingji.mode',book)}catch(_){}
  $('#notice').hidden=true;
  try{await boot();window.scrollTo(0,0)}finally{pending=false}
}
async function boot(){
  try{
    const [pref,hidden]=await Promise.all([Books.get('profile'),Books.get('mask'),reload()]);
    if(pref){person=pref.name;profilePhone=pref.phone;shopName=pref.store||''}
    mask=!!hidden;ready=true;
  }catch(e){
    $('#notice').hidden=false;$('#notice').textContent='当前浏览器不允许本地保存。请用系统浏览器的普通模式打开，或改用在线版，再开始记账。';
  }
  render();
}
document.addEventListener('visibilitychange',async()=>{
  if(document.hidden||!ready||pending||!$('#layer').hidden)return;
  try{
    await reload();
    if(!$('#layer').hidden)return;
    if(page==='search')refreshSearch();else render();
  }catch(e){fail(e)}
});
const repairing=window.qingjiRepair===true;
let repairState='正在检查原网址…',repairCounts='';
function showRepair(state){
  if(!repairing)return;
  if(state)repairState=state;
  const box=$('#repair-info');
  box.hidden=false;
  box.textContent='轻记账本 '+release+' · '+repairState+repairCounts;
}
if(!nativeLedger&&!document.getElementById('local-engine')){
  const build=document.querySelector('meta[name="qingji-build"]')?.content;
  let target='',timer=0,busy=false,registration=null,installedBuild='';
  let sw;
  try{sw=navigator.serviceWorker}catch(_){}
  if(repairing){
    history.replaceState(null,'',shareURL);
    showRepair();
  }
  function applyUpdate(){
    if(!target||!ready||pending||draft||document.hidden||!$('#layer').hidden||!$('#viewer').hidden||
       document.activeElement?.matches('input,textarea,select,[contenteditable]')||
       cloudStatus==='正在同步…')return;
    clearInterval(timer);
    if(installedBuild===target){location.reload();return}
    location.replace('./repair.html?build='+target);
  }
  function offer(version){
    if(!build||!version||version===build||!/^[0-9a-f]{16}$/.test(version))return;
    target=version;
    updateLabel('已发现新版，结束编辑后自动更新');
    if(!timer)timer=setInterval(applyUpdate,600);
    applyUpdate();
  }
  function inspectWorker(){
    const controller=sw?.controller;
    if(!controller)return;
    const channel=new MessageChannel();
    channel.port1.onmessage=e=>{
      if(controller===sw.controller&&e.data!==build){
        installedBuild=e.data;
        offer(e.data);
      }
      channel.port1.close();
    };
    controller.postMessage('qingji:build',[channel.port2]);
    setTimeout(()=>channel.port1.close(),5000);
  }
  checkWeb=checkUpdate;
  function reportCheck(message,manual){
    updateLabel(message);
    if(manual===true)toast(message,4000);
  }
  async function checkUpdate(manual=false){
    if(document.hidden)return;
    if(!navigator.onLine)return reportCheck('当前离线，联网后自动重试',manual);
    if(busy){if(manual===true)toast('正在检查更新…');return}
    busy=true;
    updateLabel('正在检查更新…');
    try{
      if(registration&&!registration.installing&&!registration.waiting&&registration.active?.state==='activated'){
        registration.update().catch(()=>{});
      }
      const abort=new AbortController();
      const timeout=setTimeout(()=>abort.abort(),15000);
      try{
        const res=await fetch('./web-release.json?t='+Date.now(),{cache:'no-store',signal:abort.signal});
        if(res.ok&&!res.redirected){
          const info=await res.json();
          if(!/^\d+\.\d+\.\d+$/.test(info.version)||!/^[0-9a-f]{16}$/.test(info.build))throw Error('metadata');
          if(info.version.localeCompare(release,'en',{numeric:true})>0)offer(info.build);
          if(!target)reportCheck(info.build===build?'已是最新版 · '+release:'版本信息尚未一致，将自动重试',manual);
        }else throw Error('version');
      }finally{clearTimeout(timeout)}
    }catch(_){if(!target)reportCheck('未能检查更新，稍后自动重试',manual)}
    finally{busy=false}
  }
  const current=new URL(location.href);
  if(current.searchParams.has('qj_update')||current.searchParams.has('v')){
    current.searchParams.delete('v');
    current.searchParams.delete('qj_update');
    history.replaceState(history.state,'',current.href);
  }
  async function verifyRepair(){
    if(!repairing)return;
    try{
      const res=await fetch(shareURL,{cache:'no-store'});
      if(res.ok&&(await res.text()).includes('name="qingji-build" content="'+build+'"')){
        showRepair('原网址已验证');
        return;
      }
    }catch(_){}
    showRepair('当前已打开新版，尚未确认原网址更新。请保留数据并备份。');
  }
  if(sw&&window.isSecureContext){
    sw.addEventListener('controllerchange',inspectWorker);
    sw.addEventListener('message',event=>{
      if(event.source===sw.controller&&event.data?.type==='qingji:ready'){
        installedBuild=event.data.build;
        offer(installedBuild);
      }
    });
    if(repairing)sw.addEventListener('controllerchange',verifyRepair);
    checkUpdate();
    const useRepairWorker=repairing||sw.controller?.scriptURL.includes('/ledger-worker.js');
    sw.register(useRepairWorker?'./ledger-worker.js':'./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
      registration=reg;
      // A worker can take control while the page scripts are still loading.
      if(reg.active?.state==='activated'&&!reg.installing&&!reg.waiting&&sw.controller){
        const controller=sw.controller,channel=new MessageChannel();
        channel.port1.onmessage=({data})=>{
          if(controller===sw.controller&&/^\d+\.\d+\.\d+$/.test(data?.version)&&
             data.version.localeCompare(release,'en',{numeric:true})>0){
            installedBuild=data.build;offer(data.build);
          }
          channel.port1.close();
        };
        controller.postMessage('qingji:version',[channel.port2]);
        setTimeout(()=>channel.port1.close(),5000);
      }
      // register() already schedules the first check.
      if(repairing&&!reg.installing&&!reg.waiting)verifyRepair();
      sw.ready.then(()=>fetch('./engine.js',{cache:'no-store'})).catch(()=>{});
    }).catch(verifyRepair);
    if(repairing)setTimeout(verifyRepair,15000);
  }else {checkUpdate();verifyRepair()}
  window.addEventListener('online',checkUpdate);
  window.addEventListener('offline',()=>updateLabel('当前离线，联网后自动重试'));
  window.addEventListener('pageshow',e=>{if(e.persisted)checkUpdate()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){applyUpdate();checkUpdate()}});
  setInterval(checkUpdate,300000);
}

let initialBook='personal';try{initialBook=localStorage.getItem('qingji.mode')||initialBook}catch(_){}
const requestedBook=new URLSearchParams(location.search).get('book');
if(['personal','shop'].includes(requestedBook))initialBook=requestedBook;
startLedger(initialBook).then(async()=>{
  if(!repairing||!ready)return;
  try{
    const [personal,shop]=await Promise.all([databases.personal.count(),databases.shop.count()]);
    repairCounts=personal+shop?'。本机个人账 '+personal+' 笔，商家账 '+shop+' 笔。':'。这里未查到账单，请确认正在使用原来记账的浏览器。';
    showRepair();
  }catch(_){showRepair('无法统计本机账单，请检查存储权限')}
});

