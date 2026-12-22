'use strict';
function openBook(book,owner=''){
  const categories=book==='shop'?Ledger.commercial:Ledger.personal;
  let db;
  function connect(){
    if(db)return Promise.resolve(db);
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('qingji-ledger-'+book+(owner?'-'+owner:''),1);
      req.onupgradeneeded=()=>{
        req.result.createObjectStore('bills',{keyPath:'id'});
        req.result.createObjectStore('images');
        req.result.createObjectStore('prefs');
      };
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{db=req.result;db.onversionchange=()=>{db.close();db=null};resolve(db)};
    });
  }
  async function run(names,write,action){
    const conn=await connect();
    return new Promise((resolve,reject)=>{
      const tx=conn.transaction(names,write?'readwrite':'readonly');
      let req;
      tx.oncomplete=()=>resolve(req&&req.result);
      tx.onabort=()=>reject(tx.error||new Error('数据未能保存'));
      try{req=action(...names.map(n=>tx.objectStore(n)))}catch(e){tx.abort();reject(e)}
    });
  }
  async function save(row,image){
    if(!Ledger.validate(row)||row.photo!==!!image)throw Error('账单内容有误，请检查后再保存');
    await run(['bills','images','prefs'],true,(b,i,p)=>{
      b.put(row);if(image)i.put(image,row.id);else i.delete(row.id);
      mark(p,row.id);
    });
  }
  function mark(p,id){
    if(owner)p.put(crypto.randomUUID(),'dirty:'+id);
  }
  const remove=id=>run(['bills','images','prefs'],true,(b,i,p)=>{b.delete(id);i.delete(id);mark(p,id)});
  const all=()=>run(['bills'],false,b=>b.getAll());
  const count=()=>run(['bills'],false,b=>b.count());
  const picture=id=>run(['images'],false,i=>i.get(id));
  const set=(k,v)=>run(['prefs'],true,p=>{
    if(k==='profile')mark(p,'@profile');
    return p.put(v,k);
  });
  const get=k=>run(['prefs'],false,p=>p.get(k));
  async function backup(rows){
    const entries=[];
    for(const row of rows){
      let image=row.photo?await picture(row.id):null;
      if(row.photo&&!image)throw Error('未找到原图，请刷新后重试');
      entries.push({row,image});
    }
    return JSON.stringify({app:'qingji',v:1,book,entries});
  }
  function unpack(text){
    const parsed=JSON.parse(text);
    if(parsed.app!=='qingji'||parsed.v!==1||!Array.isArray(parsed.entries))throw Error('无效的备份');
    if(parsed.book!==book)throw Error('wrong-book');
    const entries=new Map();
    for(const {row:r,image} of parsed.entries){
      if(!Ledger.validate(r,categories)||(r.photo?typeof image!=='string'||!/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(image):image!==null))throw Error('备份已损坏');
      entries.set(r.id,{row:r,image});
    }
    return Array.from(entries.values());
  }
  async function merge(entries){
    let added=0;
    await run(['bills','images','prefs'],true,(b,i,p)=>{
      for(const {row,image} of entries){
        const has=b.getKey(row.id);
        has.onsuccess=()=>{if(has.result===undefined){b.add(row);if(image)i.put(image,row.id);mark(p,row.id);added++}};
      }
    });
    return added;
  }
  const dirty=()=>run(['prefs'],false,p=>p.getAllKeys(IDBKeyRange.bound('dirty:','dirty;')));
  async function outgoing(id){
    const data={};
    await run(['bills','images','prefs'],false,(b,i,p)=>{
      for(const [field,req] of Object.entries({row:b.get(id),image:i.get(id),profile:p.get('profile'),base:p.get('rev:'+id),rev:p.get('dirty:'+id)}))
        req.onsuccess=()=>{data[field]=req.result};
    });
    if(data.row?.photo&&!data.image)throw Error('missing image');
    return data;
  }
  function ack(id,rev){
    return run(['prefs'],true,p=>{
      const req=p.get('dirty:'+id);
      req.onsuccess=()=>{p.put(rev,'rev:'+id);if(req.result===rev)p.delete('dirty:'+id)};
    });
  }
  async function receive(items){
    for(const {item_id,payload} of items)if(payload){
      if(item_id==='@profile'){
        if(!['name','phone','store'].every(k=>typeof payload.profile?.[k]==='string'&&payload.profile[k].length<=64))throw Error('invalid profile');
        continue;
      }
      if(payload.row?.id!==item_id)throw Error('wrong id');
      unpack(JSON.stringify({app:'qingji',v:1,book,entries:[payload]}));
    }
    await run(['bills','images','prefs'],true,(b,i,p)=>{
      for(const {item_id:id,payload,revision} of items){
        const req=p.get('dirty:'+id);
        req.onsuccess=()=>{
          if(req.result)return;
          if(id==='@profile'){
            if(payload)p.put(payload.profile,'profile');
            p.put(revision,'rev:'+id);return;
          }
          if(payload)b.put(payload.row);else b.delete(id);
          if(payload?.image)i.put(payload.image,id);else i.delete(id);
          p.put(revision,'rev:'+id);
        };
      }
    });
  }
  return {save,remove,all,count,picture,set,get,merge,backup,unpack,dirty,outgoing,ack,receive};
}
const guestBooks={personal:openBook('personal'),shop:openBook('shop')};
let databases=guestBooks;
let Books=databases.personal;
if(typeof module!=='undefined')module.exports=databases;
