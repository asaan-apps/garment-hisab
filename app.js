
const DB='GARMENT_HISAB';
let database;

const $=id=>document.getElementById(id);
const today=()=>new Date().toISOString().slice(0,10);
const money=n=>'Rs '+Number(n||0).toLocaleString('en-PK',{maximumFractionDigits:2});

function openDB(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB,1);
  request.onupgradeneeded=()=>{
   const d=request.result;
   ['production','payments','expenses','settings'].forEach(s=>{
    if(!d.objectStoreNames.contains(s))
     d.createObjectStore(s,{keyPath:'id',autoIncrement:true});
   });
  };
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
}

function getAll(store){
 return new Promise((resolve,reject)=>{
  const r=database.transaction(store).objectStore(store).getAll();
  r.onsuccess=()=>resolve(r.result);
  r.onerror=()=>reject(r.error);
 });
}

function save(store,data){
 return new Promise((resolve,reject)=>{
  const tx=database.transaction(store,'readwrite');
  tx.objectStore(store).put(data);
  tx.oncomplete=resolve;
  tx.onerror=()=>reject(tx.error);
 });
}

function remove(store,id){
 return new Promise((resolve,reject)=>{
  const tx=database.transaction(store,'readwrite');
  tx.objectStore(store).delete(Number(id));
  tx.oncomplete=resolve;
  tx.onerror=()=>reject(tx.error);
 });
}

function show(page){
 document.querySelectorAll('.screen').forEach(s=>{
  s.classList.toggle('active',s.id===page);
 });
 render();
 window.scrollTo(0,0);
}

document.querySelectorAll('[data-page]').forEach(b=>{
 b.onclick=()=>show(b.dataset.page);
});

function totalProduction(){
 const q=Number($('productionForm').elements.qty.value||0);
 const r=Number($('productionForm').elements.rate.value||0);
 $('total').textContent=money(q*r);
}
$('productionForm').elements.qty.oninput=totalProduction;
$('productionForm').elements.rate.oninput=totalProduction;

function attachPhoto(form){
 const f=form.elements.image.files[0];
 return f||null;
}

$('productionForm').onsubmit=async e=>{
 e.preventDefault();
 const f=e.target;
 const qty=Number(f.elements.qty.value);
 const rate=Number(f.elements.rate.value);
 await save('production',{
  item:f.elements.item.value,
  qty,rate,total:qty*rate,
  date:f.elements.date.value,
  note:f.elements.note.value,
  image:attachPhoto(f)
 });
 f.reset();
 f.elements.date.value=today();
 totalProduction();
 render();
 alert('Production saved');
};

$('paymentForm').onsubmit=async e=>{
 e.preventDefault();
 const f=e.target;
 await save('payments',{
  amount:Number(f.elements.amount.value),
  date:f.elements.date.value,
  note:f.elements.note.value,
  image:attachPhoto(f)
 });
 f.reset();
 f.elements.date.value=today();
 render();
 alert('Payment saved');
};

$('expenseForm').onsubmit=async e=>{
 e.preventDefault();
 const f=e.target;
 await save('expenses',{
  amount:Number(f.elements.amount.value),
  date:f.elements.date.value,
  note:f.elements.note.value,
  image:attachPhoto(f)
 });
 f.reset();
 f.elements.date.value=today();
 render();
 alert('Expense saved');
};

function sum(list,key){
 return list.reduce((a,x)=>a+Number(x[key]||0),0);
}

function periodMatch(date,period){
 if(period==='all')return true;
 if(period==='today')return date===today();
 const d=new Date(date+'T00:00:00');
 const now=new Date();
 if(period==='month')
  return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();
 const start=new Date(now);
 start.setDate(now.getDate()-((now.getDay()+6)%7));
 start.setHours(0,0,0,0);
 return d>=start&&d<=now;
}

function addRecords(id,list,store){
 const el=$(id);
 el.innerHTML='';
 if(!list.length){el.textContent='No records yet';return}
 list.sort((a,b)=>b.id-a.id).forEach(x=>{
  const div=document.createElement('div');
  div.className='record';
  const left=document.createElement('div');
  const title=document.createElement('b');
  title.textContent=store==='production'
   ?x.item+' — '+x.qty+' pcs':money(x.amount);
  const small=document.createElement('small');
  small.textContent=store==='production'
   ?x.date+' • '+money(x.total)
   :x.date+' • '+(x.note||'');
  left.append(title,small);
  if(x.image){
   const img=document.createElement('img');
   img.src=URL.createObjectURL(x.image);
   img.alt='Attached photo';
   left.append(img);
  }
  const del=document.createElement('button');
  del.textContent='Delete';
  del.onclick=async()=>{
   if(confirm('Delete this record and its photo?')){
    await remove(store,x.id);
    render();
   }
  };
  div.append(left,del);
  el.append(div);
 });
}

async function render(){
 if(!database)return;
 const [pays,prods,exps]=await Promise.all([
  getAll('payments'),getAll('production'),getAll('expenses')
 ]);

 $('todayPieces').textContent=sum(
  prods.filter(x=>x.date===today()),'qty'
 );

 const work=sum(prods,'total');
 const paid=sum(pays,'amount');

 $('workAmount').textContent=money(work);
 $('receivedAmount').textContent=money(paid);
 $('pendingAmount').textContent=money(Math.max(0,work-paid));

 addRecords('productionList',prods,'production');
 addRecords('paymentList',pays,'payments');
 addRecords('expenseList',exps,'expenses');

 const p=$('period').value;
 const rp=prods.filter(x=>periodMatch(x.date,p));
 const rm=pays.filter(x=>periodMatch(x.date,p));
 const re=exps.filter(x=>periodMatch(x.date,p));

 const rw=sum(rp,'total');
 const rpaid=sum(rm,'amount');

 $('rPieces').textContent=sum(rp,'qty');
 $('rWork').textContent=money(rw);
 $('rPaid').textContent=money(rpaid);
 $('rPending').textContent=money(Math.max(0,rw-rpaid));
 $('rExpenses').textContent=money(sum(re,'amount'));
}

$('period').onchange=render;

$('saveProfile').onclick=async()=>{
 await save('settings',{id:'profile',name:$('profileName').value});
 alert('Profile saved');
};

$('backupBtn').onclick=async()=>{
 const data={app:'GARMENT HISAB',version:1,
  production:await getAll('production'),
  payments:await getAll('payments'),
  expenses:await getAll('expenses'),
  settings:await getAll('settings')
 };
 const blob=new Blob([JSON.stringify(data)],{type:'application/json'});
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');
 a.href=url;
 a.download='garment-hisab-backup.json';
 a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
};

$('restoreInput').onchange=async e=>{
 const file=e.target.files[0];
 if(!file)return;
 try{
  const d=JSON.parse(await file.text());
  if(d.app!=='GARMENT HISAB'||!Array.isArray(d.production)||
   !Array.isArray(d.payments)||!Array.isArray(d.expenses))
   throw Error('Invalid backup');

  if(!confirm('Replace existing records with this backup?'))return;

  for(const store of ['production','payments','expenses','settings']){
   await new Promise((resolve,reject)=>{
    const tx=database.transaction(store,'readwrite');
    tx.objectStore(store).clear();
    tx.oncomplete=resolve;
    tx.onerror=()=>reject(tx.error);
   });
   for(const item of d[store]||[])await save(store,item);
  }
  alert('Backup restored');
  render();
 }catch(err){
  alert('Invalid backup file');
 }
 e.target.value='';
};

$('clearBtn').onclick=async()=>{
 if(!confirm('Delete ALL records and photos permanently?'))return;
 for(const s of ['production','payments','expenses','settings']){
  await new Promise(resolve=>{
   const tx=database.transaction(s,'readwrite');
   tx.objectStore(s).clear();
   tx.oncomplete=resolve;
  });
 }
 $('profileName').value='';
 render();
 alert('All data deleted');
};

async function init(){
 database=await openDB();
 document.querySelectorAll('form').forEach(f=>{
  if(f.elements.date)f.elements.date.value=today();
 });
 const settings=await getAll('settings');
 const profile=settings.find(x=>x.id==='profile');
 if(profile)$('profileName').value=profile.name||'';
 if('serviceWorker' in navigator &&
  location.protocol.startsWith('http')){
  navigator.serviceWorker.register('./sw.js').catch(console.error);
 }
 render();
}
init().catch(err=>{
 console.error(err);
 alert('App storage could not start. Please use a modern browser.');
});
