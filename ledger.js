'use strict';
const Ledger=(()=>{
  const personal={
    out:{
      餐饮:['Utensils','orange',/餐|饭|外卖|午膳|咖啡|小吃|面馆|麦当劳|肯德基|奶茶|火锅|饿了么|早餐|午餐|晚餐|汉堡|烧烤|面包/],
      交通:['CarFront','blue',/地铁|公交|高铁|打车|滴滴|汽油|加油|停车|出租车|机票|车票|出行|单车|火车/],
      购物:['ShoppingBag','rose',/超市|百货|商场|商店|购物|便利店|服饰|商贸|京东|淘宝|拼多多|文具|水果|零食/],
      话费:['Smartphone','mint',/话费|流量包|电信|联通|移动通信|中国移动|通信费|手机充值/],
      居家:['House','yellow',/水费|电费|房租|物业|宽带|燃气|家具|家政|维修|日用/],
      娱乐:['Gamepad2','purple',/游戏|娱乐|会员|演出|电影|视频|音乐|旅游/],
      医疗:['Hospital','rose',/医院|药|诊所|就医|门诊|体检|挂号/],
      教育:['GraduationCap','blue',/培训|学费|教材|教育|图书|课程|学习/],
      人情:['Gift','orange',/红包|礼物|礼金|随礼|孝敬/],
      服务:['HandHelping','mint',/服务|理发|洗衣|快递|美容|洗车/],
      运动:['Dumbbell','purple',/运动|健身|球馆|游泳|瑜伽/],
      其他:['Shapes','grey',/$^/]
    },
    in:{
      工资:['Wallet','mint',/工资|薪资|薪水|薪酬/],
      奖金:['Trophy','yellow',/奖金|年终奖|提成/],
      兼职:['BriefcaseBusiness','blue',/兼职|稿费|劳务/],
      红包:['Gift','rose',/红包|礼金/],
      退款:['RotateCcw','orange',/退[款货]|退回|返还/],
      其他:['Shapes','grey',/$^/]
    }
  };
  const commercial={
    in:{
      销售:['ShoppingBag','mint',/销售|售出|货款|零售|收款|到账|订单收款/],
      服务:['HandHelping','blue',/服务|咨询|维修|劳务|安装/],
      订金:['Wallet','yellow',/订金|定金|预付/],
      尾款:['ReceiptText','purple',/尾款|结清/],
      返利:['Gift','rose',/返利|补贴/],
      其他:['Shapes','grey',/$^/]
    },
    out:{
      进货:['ShoppingBasket','orange',/进货|采购|批发|原材|供应|货款/],
      房租:['House','purple',/房租|租金|租赁/],
      工资:['Users','mint',/工资|薪|奖金/],
      水电:['House','blue',/水费|电费|燃气|水电/],
      物流:['CarFront','blue',/物流|快递|运费|配送/],
      推广:['Trophy','yellow',/推广|广告|宣传|营销/],
      退款:['RotateCcw','rose',/退款|退货/],
      话费:['Smartphone','mint',/话费|流量|通信|中国移动|电信|联通/],
      设备:['Settings2','grey',/设备|打印机|电脑|机器/],
      办公:['BriefcaseBusiness','blue',/办公|文具|耗材/],
      手续费:['ReceiptText','rose',/手续费|服务费/],
      其他:['Shapes','grey',/$^/]
    }
  };
  let groups=personal;
  function setMode(biz){groups=biz?commercial:personal}
  const pad=n=>String(n).padStart(2,'0');
  const local=(d=new Date())=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
  const validTime=s=>typeof s==='string' && /^(19|20|21)\d\d-\d\d-\d\dT\d\d:\d\d$/.test(s)&&!isNaN(Date.parse(s))&&local(new Date(s))===s;
  function cents(s){
    const normalized=String(s).trim().replace(/[。．]/g,'.').replace(/，/g,',');
    if(normalized.includes(',')&&!/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(normalized))return 0;
    const v=normalized.replace(/,/g,'');
    if(!/^(?:\d{1,9}(?:\.\d{0,2})?|\.\d{1,2})$/.test(v))return 0;
    const a=v.split('.');return Number(a[0])*100+Number((a[1]||'').padEnd(2,'0'));
  }
  function money(n){return (n/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})}
  function guess(s,kind='out'){return Object.keys(groups[kind]).find(k=>groups[kind][k][2].test(s))||'其他'}
  function totals(rows){return rows.reduce((t,r)=>{t[r.kind]+=r.cents;return t},{in:0,out:0})}
  function match(r,f){
    if(f.month&&!r.when.startsWith(f.month)||f.from&&r.when.slice(0,10)<f.from||f.to&&r.when.slice(0,10)>f.to||f.person&&r.person!==f.person||f.kind&&r.kind!==f.kind||f.cat&&r.cat!==f.cat)return false;
    if(f.via&&f.via!==(r.via||'未填写'))return false;
    if(!f.q)return true;
    const corpus=[r.item,r.shop,r.person,r.phone,r.note,r.cat,r.when,r.ocr,r.via,r.order,r.kind==='in'?'收入':'支出',r.cents/100,money(r.cents), (r.cents/100).toFixed(2)].join(' ').toLowerCase();
    return f.q.trim().toLowerCase().split(/\s+/).every(t=>corpus.includes(t));
  }
  function parse(text,now=local()){
    const lines=text.normalize('NFKC').replace(/[￥羊¥]/g,'¥').replace(/。(?=\d{2}(?!\d))/g,'.').replace(/[—−–]/g,'-').split(/\r?\n/).map(l=>l.replace(/\s/g,'')).filter(Boolean);
    const full=lines.join('\n');
    let kind=/退款成功|已收款|收款到账|收入金额|收款成功|转账收款|工资入账|^\+¥?\d/m.test(full)?'in':'out';
    if(groups===commercial&&/销售单|销售金额|实收|商家收款|收款通知/.test(full))kind='in';
    if(groups===commercial&&/退款给|已退款给|退还买家/.test(full))kind='out';
    const amountLabel=/(?:实付(?:金额|款)?|实收|实际支付|支付金额|交易金额|付款金额|收款金额|到账金额|应付金额|合计金额|合计|总[计额价]|本次支付|消费金额|金额|支付成功|付款成功|已支付|退款金额)[:¥]*$/;
    let best=-1,amount=0;
    lines.forEach((line,i)=>{
      if(/订单号|订单编号|支付单号|流水号|商户单号|交易单号|手机号码|联系电话|优惠|折扣|立减|找零|原价|余额|积分|单价|服务费|手续费/.test(line)&&!/(实付|合计)/.test(line))return;
      const fixed=line.replace(/([¥:.\d])([oO])(?=[\doO.]|$)/g,'$10').replace(/([¥:.\d])([oO])(?=[\doO.]|$)/g,'$10');
      for(const m of fixed.matchAll(/([+-]?¥?[+-]?)(\d{1,3}(?:,\d{3})+|\d{1,9})(\.\d{1,2})?(元|圆|CNY)?/gi)){
        const before=fixed.slice(0,m.index),after=fixed.slice(m.index+m[0].length);
        if(/[\d.:年月日/-]$/.test(before)&&!amountLabel.test(before)&&!m[1].includes('¥')||/^(?:\d|[:/年月日-]|\.\d|%)/.test(after))continue;
        const label=amountLabel.test(before)||(!before&&amountLabel.test(lines[i-1]||''));
        const value=cents(m[2]+(m[3]||''));if(!value)continue;
        let score=(label?(/实付|实际支付|付款金额|支付金额/.test(before||lines[i-1])?110:70):0)+(m[1].includes('¥')?34:0)+(m[1].includes('-')||m[1].includes('+')?18:0)+(m[4]?21:0)+(m[3]?18:0)+(!before&&!after?8:0)-i/100;
        if(score>=15&&score>best){best=score;amount=value}
      }
    });
    const ordered=lines.slice().sort((a,b)=>Number(/支付时间|付款时间|交易时间/.test(b))-Number(/支付时间|付款时间|交易时间/.test(a)));
    let when='';
    for(const l of ordered){
      const m=l.match(/(20\d{2})[年./-](\d{1,2})[月./-](\d{2}|\d)日?T?(\d{1,2}):(\d{2})/i)||l.match(/(20\d{2})[年./-](\d{1,2})[月./-](\d{1,2})/);
      if(!m)continue;
      const t=m[4]?[0,m[4],m[5]]:full.match(/(?:^|\D)(\d{1,2}):(\d{2})/);
      let candidate=m[1]+'-'+pad(m[2])+'-'+pad(m[3])+'T'+(t?pad(t[1])+':'+t[2]:now.slice(11));
      if(validTime(candidate)){when=candidate;break}
    }
    const pick=re=>{
      for(let i=0;i<lines.length;i++){
        const m=lines[i].match(re);
        if(m){let v=(m[1]||lines[i+1]||'').replace(/^[:：]/,'');
          if(v&&!/^(?:支付|交易|付款|订单|商品|商户)(?:时间|金额|单号|名称|说明|方式)/.test(v))return v.slice(0,60)}
      }return '';
    };
    const shop=pick(/^(?:商户全称|商户名称|商家名称|商户简称|收款方|收款商户|交易对方|收款单位|商家|商户|付款给|付给|客户名称|供应商名称|付款方)[:：]?(.*)/)||lines.slice(0,7).find(l=>/店$|公司$|超市$|餐厅$|便利店$|^中国(移动|联通|电信)$|饭馆$|面馆$/.test(l)&&l.length<=36)||'';
    const item=pick(/^(?:商品说明|商品名称|商品详情|项目名称|交易内容|商品|服务名称|消费项目|付款说明)[:：]?(.*)/);
    let cat=guess([item,shop].join(' '),kind);
    if(cat==='其他')cat=guess(full.replace(/支付服务|服务通知|商户服务|服务费|服务商/g,''),kind);
    if(groups===commercial&&cat==='其他'&&kind==='in'&&item)cat='销售';
    const via=full.includes('微信')?'微信':full.includes('支付宝')?'支付宝':full.includes('现金')?'现金':full.includes('银行卡')?'银行卡':'';
    const order=pick(/^(?:订单号|交易单号|商户单号|订单编号)[:：]?([A-Za-z0-9-]{5,})$/);
    return {kind,cat,item:item||(cat==='话费'?'话费充值':shop),shop,when,cents:amount,via,order};
  }
  function validate(r,groups=Ledger.groups){
    return r&&typeof r.id==='string'&&/^[a-zA-Z0-9_-]{6,90}$/.test(r.id)&&validTime(r.when)&&r.book===(groups===commercial?'shop':'personal')&&
      ['out','in'].includes(r.kind)&&Object.prototype.hasOwnProperty.call(groups[r.kind],r.cat)&&
      Number.isSafeInteger(r.cents)&&r.cents>0&&r.cents<100000000000&&
      ['item','person','shop','phone','note','ocr','via','order'].every(k=>typeof r[k]==='string'&&r[k].length<=(k==='ocr'?12000:500))&&
      r.item.trim()&&r.person.trim()&&typeof r.photo==='boolean';
  }
  function csv(rows){
    const cell=s=>'"'+(/^[\s]*[=+\-@]/.test(s)?"'":'')+String(s).replace(/"/g,'""')+'"';
    const biz=groups===commercial;
    return '\uFEFF'+[['时间','收支','金额（元）','分类',biz?'商品或服务':'项目',biz?'客户或供应商':'商家或服务',biz?'经手人':'人员',biz?'对方联系方式':'联系方式','支付方式',...(biz?['订单号']:[]),'备注','附有图片'],...rows.map(r=>[r.when.replace('T',' '),r.kind==='in'?'收入':'支出',(r.cents/100).toFixed(2),r.cat,r.item,r.shop,r.person,r.phone,r.via,...(biz?['\t'+r.order]:[]),r.note,r.photo?'有':'无'])].map(a=>a.map(cell).join(',')).join('\r\n');
  }
  return {get groups(){return groups},personal,commercial,setMode,pad,local,cents,validTime,money,guess,totals,match,parse,validate,csv};
})();
if(typeof module!=='undefined')module.exports=Ledger;
