'use strict';
// Only publishable client configuration belongs here.
const cloudURL='https://obuuycrzwkyfurjgycaw.supabase.co',cloudKey='sb_publishable_GgFPQqP923TP2rBt-Ccliw_EJOxt_3O';
const cloud=cloudURL&&cloudKey&&location.hostname!=='appassets.androidplatform.net'&&window.supabase?supabase.createClient(cloudURL,cloudKey,{
  global:{fetch:(url,init={})=>{
    const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),20000);
    return fetch(url,{...init,signal:init.signal||abort.signal}).finally(()=>clearTimeout(timer));
  }},
  auth:{persistSession:true,autoRefreshToken:true,storageKey:'qingji.auth.v1',flowType:'pkce'}
}):null;
let account=null,cloudStatus='游客模式 · 账单只保存在本机';
let cloudQueue=Promise.resolve(),cloudReady=false;
const cloudTable='qingji_items';
function cloudNote(message){
  cloudStatus=message;
  const el=$('#cloud-status');
  if(el)el.textContent=message;
}
function cloudPanel(){
  if(!cloud)return '';
  return `<section class="box"><h2>${account?E(account.email):'账号与云备份'}</h2>
  <p id="cloud-status" class="hint" role="status">${E(cloudStatus)}</p>
  <p class="hint">${account?'个人和商家账本会自动同步。旧账仍在游客模式，首次使用可点下方导入。':'可直接在本机记账。换手机前请登录并导入游客账单，确认已同步。'}</p>
  <div class="stack" style="margin-top:12px">${account?
    btn('cloud-sync','立即同步两个账本','primary wide')+
    btn('cloud-import','导入本机游客账单','soft wide')+
    btn('cloud-out','退出登录','soft wide'):
    btn('cloud-login','邮箱登录','primary wide')+btn('cloud-register','注册账号','soft wide')}
  </div></section>`;
}
function authForm(mode){
  const reset=mode==='reset',recover=mode==='recover',register=mode==='register';
  const title={login:'邮箱登录',register:'注册账号',reset:'设置新密码',recover:'找回密码'}[mode];
  modal(title,`<form id="account-form" class="stack">
    ${register||recover?'<p class="note">目前验证邮件仅支持项目成员邮箱。请在当前浏览器中打开验证链接。其他用户请先用游客模式并备份。</p>':''}
    ${reset?'':'<label>邮箱<input name="email" type="email" autocomplete="email" required placeholder="name@example.com"></label>'}
    ${recover?'':`<label>密码<input name="password" type="password" autocomplete="${mode==='login'?'current-password':'new-password'}" minlength="${mode==='login'?1:8}" required placeholder="至少 8 位"></label>`}
    <p class="hint">${recover?'请在本浏览器打开邮件里的重置链接。':'登录后将保持登录。账号内的账单、图片和个人或店铺信息会自动上传至 Supabase。游客账单需另行导入。请勿在公用设备上保持登录。'}</p>
    <p role="alert" id="auth-error"></p>
    <button class="primary" type="submit">${recover?'发送重置邮件':title}</button>
    ${mode==='login'?btn('cloud-recover','忘记密码','soft'):''}
  </form>`);
  $('#account-form').onsubmit=async event=>{
    event.preventDefault();if(pending)return;
    const form=event.currentTarget,values=Object.fromEntries(new FormData(form));
    pending=true;
    try{
      const auth=cloud.auth;
      const {data,error}=reset?await auth.updateUser({password:values.password}):
        recover?await auth.resetPasswordForEmail(values.email,{redirectTo:shareURL+'?recovery=1'}):
        register?await auth.signUp({...values,options:{emailRedirectTo:shareURL}}):await auth.signInWithPassword(values);
      if(error)throw error;
      hideSheet();
      if(recover||register&&!data.session){
        toast('请检查邮箱，并在此浏览器中打开邮件链接',6000);return;
      }
      await enterAccount(data.user);
    }catch(err){
      const field=$('#auth-error');
      if(field)field.textContent=err.status===429?'邮件或登录请求过于频繁，请稍后重试':
        /email_address_not_authorized|unexpected_failure/.test(err.code||'')?'验证邮件暂时无法发送，请先用游客模式记账并备份。':
        mode==='login'?'登录未成功，请核对邮箱、密码、邮箱验证及网络。':'操作未成功，请检查网络、邮箱及密码要求。';
    }finally{pending=false}
  };
}
function items(uid,key){
  return cloud.from(cloudTable).select('item_id,revision,payload').eq('owner_id',uid).eq('book',key);
}
async function sendChanges(uid,key,db){
  let conflicts=0;
  for(const dirtyKey of await db.dirty()){
    const id=dirtyKey.slice(6);
    const {row,image,profile,base,rev}=await db.outgoing(id);
    if(!rev)continue;
    const value={revision:rev,payload:id==='@profile'?{profile}:row?{row,image:image||null}:null};
    const table=cloud.from(cloudTable);
    const query=base?table.update(value).eq('owner_id',uid).eq('book',key).eq('item_id',id).eq('revision',base):
      table.insert({...value,owner_id:uid,book:key,item_id:id});
    const {data,error}=await query.select('revision');
    if(error&&error.code!=='23505')throw error;
    if(!data?.length){
      const current=await items(uid,key).eq('item_id',id).maybeSingle();
      if(current.error)throw current.error;
      if(current.data?.revision!==rev){conflicts++;continue}
    }
    await db.ack(id,rev);
  }
  return conflicts;
}
async function pullBook(uid,key,db){
  let last='';
  for(;;){
    const {data,error}=await items(uid,key).gt('item_id',last).order('item_id').limit(10);
    if(error)throw error;
    if(!data.length)return;
    await db.receive(data);
    last=data.at(-1).item_id;
  }
}
function syncCloud(pull=false){
  if(!account)return Promise.resolve();
  const uid=account.id,stores=databases;
  cloudNote('正在同步…');
  cloudQueue=cloudQueue.then(async()=>{
    let conflicts=0;
    try{
      const {data,error}=await cloud.auth.getUser();
      if(error||data.user?.id!==uid)throw Error('session');
      for(const key of ['personal','shop']){
        conflicts+=await sendChanges(uid,key,stores[key]);
        if(pull)await pullBook(uid,key,stores[key]);
      }
      if(uid!==account?.id)return;
      const dirty=(await stores.personal.dirty()).length+(await stores.shop.dirty()).length;
      cloudNote(conflicts?'同一笔账单有不同版本，已保留本机修改。请先导出备份，再核对另一台设备。':
        dirty?'仍有待上传的账单':'已同步 · '+now().replace('T',' '));
      if(conflicts)toast(cloudStatus,6000);
    }catch(_){
      if(uid===account?.id){
        cloudNote('同步未完成 · 请检查网络和登录状态，重试前勿清除网站数据');
        toast(cloudStatus,5000);
      }
    }
  });
  return cloudQueue;
}
async function enterAccount(user){
  account=user;
  databases={personal:openBook('personal',user.id),shop:openBook('shop',user.id)};
  await syncCloud(true);
  await switchBook(book);
  if(rows.length){month=rows[0].when.slice(0,7);render()}
  if(page==='home'&&!rows.length&&cloudStatus.startsWith('已同步')&&
     (await guestBooks.personal.count()||await guestBooks.shop.count())){
    go('me');toast('原账单仍在游客账本，点「导入本机游客账单」可合并',6000);
  }else toast(cloudStatus,4000);
}
async function cloudAction(a){
  if(!cloud)return;
  if(['cloud-login','cloud-register','cloud-recover'].includes(a)){authForm(a.slice(6));return}
  if(!account)return;
  pending=true;
  try{
    if(a==='cloud-out'){
      await cloudQueue;
      const unsynced=(await databases.personal.dirty()).length+(await databases.shop.dirty()).length;
      if(unsynced&&!confirm('还有未同步的修改。请勿清除浏览器数据。仍要退出吗？'))return;
      const {error}=await cloud.auth.signOut({scope:'local'});
      if(error){toast('退出失败，请联网后重试');return}
      location.replace(shareURL);return;
    }
    if(a==='cloud-import'){
      if(!confirm('将本浏览器的个人和商家游客账单、图片及缺少的资料合并到 '+account.email+' 并上传？原游客记录会保留。'))return;
      for(const k of ['personal','shop']){
        const guest=guestBooks[k];
        const text=await guest.backup(await guest.all());
        await databases[k].merge(databases[k].unpack(text));
        const profile=await guest.get('profile');
        if(profile&&!await databases[k].get('profile'))await databases[k].set('profile',profile);
      }
    }
    await syncCloud(true);await boot();
  }finally{pending=false}
}
async function startLedger(key){
  if(!cloud)return switchBook(key);
  pending=true;book=key;
  try{
    const {data}=await cloud.auth.getSession();
    const session=data.session;
    if(session){
      const result=await cloud.auth.getUser();
      if(result.data.user){
        await enterAccount(result.data.user);
        if(new URL(location.href).searchParams.get('recovery')==='1'){
          history.replaceState(null,'',shareURL);authForm('reset');
        }
        return;
      }
      cloudNote('当前为游客模式，请联网后刷新以恢复账号');
    }
  }catch(_){cloudNote('无法连接云端，当前为游客模式')}
  finally{pending=false;cloudReady=true}
  await switchBook(key);
}
if(cloud){
  cloud.auth.onAuthStateChange((event,session)=>{
    if(cloudReady&&account&&(!session||session.user.id!==account.id))location.replace(shareURL);
  });
  async function refreshAccount(){
    if(!account||!ready||pending||draft||document.hidden||!navigator.onLine||
       !$('#layer').hidden||!$('#viewer').hidden||cloudStatus==='正在同步…')return;
    const current=account.id;
    await syncCloud(true);
    if(account?.id!==current||pending||draft||!$('#layer').hidden||document.hidden||
       document.activeElement?.matches('input,textarea,select'))return;
    pending=true;
    try{await boot()}finally{pending=false}
  }
  window.addEventListener('online',refreshAccount);
  document.addEventListener('visibilitychange',refreshAccount);
  setInterval(()=>{if(cloudStatus.startsWith('同步未完成')||cloudStatus.startsWith('仍有待上传'))refreshAccount()},60000);
}
