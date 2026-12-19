'use strict';
function openBook(book){
  let db;
  function connect(){
    if(db)return Promise.resolve(db);
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('qingji-ledger-'+book,1);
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
    await run(['bills','images'],true,(b,i)=>{
      b.put(row);if(image)i.put(image,row.id);else i.delete(row.id);
    });
  }
  const remove=id=>run(['bills','images'],true,(b,i)=>{b.delete(id);i.delete(id)});
  const all=()=>run(['bills'],false,b=>b.getAll());
  const picture=id=>run(['images'],false,i=>i.get(id));
  const set=(k,v)=>run(['prefs'],true,p=>p.put(v,k));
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
      if(!Ledger.validate(r)||(r.photo?typeof image!=='string'||!/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(image):image!==null))throw Error('备份已损坏');
      entries.set(r.id,{row:r,image});
    }
    return Array.from(entries.values());
  }
  async function merge(entries){
    let added=0;
    await run(['bills','images'],true,(b,i)=>{
      for(const {row,image} of entries){
        const has=b.getKey(row.id);
        has.onsuccess=()=>{if(has.result===undefined){b.add(row);if(image)i.put(image,row.id);added++}};
      }
    });
    return added;
  }
  return {save,remove,all,picture,set,get,merge,backup,unpack};
}
const databases={personal:openBook('personal'),shop:openBook('shop')};
let Books=databases.personal;
if(typeof module!=='undefined')module.exports=databases;
