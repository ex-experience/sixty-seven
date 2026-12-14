
'use strict';
(()=> {
const $=id=>document.getElementById(id);
const cfg=window.CORE67_CONFIG||{};
const regionNames={north:'شمال جدة',central:'وسط جدة',west:'غرب جدة',east:'شرق جدة',south:'جنوب جدة'};
const states={pending:'قيد الطلب',approved:'معتمد',rejected:'مرفوض',confirmed:'مؤكد',completed:'مكتمل',cancelled:'ملغى',true:'نشط',false:'غير نشط'};
const titles={applications:'طلبات الشراكة',salons:'الصالونات',barbers:'الحلاقون',services:'الخدمات والأسعار',portfolio:'الأعمال والموافقات',profiles:'ملفات الحسابات',bookings:'الحجوزات والعمولات'};
const tables={applications:'partner_applications',salons:'salons',barbers:'barbers',services:'services',portfolio:'portfolio',profiles:'profiles',bookings:'bookings'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>Number(v||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' ر.س';
const date=v=>v?new Intl.DateTimeFormat('ar-SA',{calendar:'gregory',dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Riyadh'}).format(new Date(v)):'—';
let token=null,owner=null,data={},tab='overview',busy=false,sessionTimer,loadSequence=0;
function msg(t,err=false){$('message').textContent=t;$('message').classList.toggle('error',err);}
function status(t,err=false){$('updated').textContent=t;$('updated').classList.toggle('error',err);}
function clearSession(){loadSequence++;token=null;owner=null;data={};clearTimeout(sessionTimer);$('workspace').hidden=true;$('logout').hidden=true;$('gate').hidden=false;$('connection').textContent='غير متصل';$('password').value='';$('recordList').replaceChildren();$('metrics').replaceChildren();$('regions').replaceChildren();$('states').replaceChildren();}
const configured=typeof cfg.url==='string'&&/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(cfg.url)&&typeof cfg.publishableKey==='string'&&(cfg.publishableKey.startsWith('sb_publishable_')||cfg.publishableKey.startsWith('eyJ'));
if(!configured){$('connection').textContent='بانتظار إعداد CORE';msg('هذه واجهة إدارية جاهزة للربط. لا يمكن الدخول أو عرض أي بيانات حتى إنشاء مشروع 67 وتفعيل حساب المالك.');return;}
const base=cfg.url.replace(/\/$/,'');
$('connection').textContent='المصادقة مطلوبة';$('gateNote').textContent='أدخل بيانات حساب المالك المسجل في Supabase Auth.';
['email','password','loginBtn'].forEach(id=>$(id).disabled=false);
async function request(path,opts={}){
 const headers={apikey:cfg.publishableKey,...opts.headers};
 if(token)headers.Authorization='Bearer '+token;
 if(opts.body)headers['Content-Type']='application/json';
 const r=await fetch(base+path,{...opts,headers,cache:'no-store'});
 const raw=await r.text();let json;try{json=raw?JSON.parse(raw):null;}catch{json=null;}
 if(!r.ok){if(r.status===401&&token){clearSession();msg('انتهت الجلسة. سجل الدخول من جديد.',true);}throw new Error(json?.message||json?.msg||('HTTP '+r.status));}return json;
}
async function rows(table){
 const list=[];let offset=0;
 for(let i=0;i<100;i++){const part=await request('/rest/v1/'+table+'?select=*&order=created_at.desc,id.desc&limit=500&offset='+offset);if(!Array.isArray(part))throw Error('Invalid API response');list.push(...part);if(part.length===0)return list;offset+=part.length;}
 throw Error('السجل أكبر من حد التحميل. يلزم إضافة تقارير خادمية.');
}
async function checkOwner(){const x=await request('/rest/v1/admin_members?select=user_id&user_id=eq.'+encodeURIComponent(owner));if(!Array.isArray(x)||x.length!==1)throw Error('هذا الحساب لا يملك صلاحية الإدارة.');}
$('loginForm').addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;busy=true;$('loginBtn').disabled=true;msg('جاري التحقق من الصلاحية...');
 try{
 const result=await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:$('email').value.trim(),password:$('password').value})});
 $('password').value='';if(!result?.access_token||!result?.user?.id)throw Error('تعذر إنشاء الجلسة');
 token=result.access_token;owner=result.user.id;await checkOwner();
 $('gate').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;$('connection').textContent='جلسة المالك';msg('');
 sessionTimer=setTimeout(()=>{clearSession();msg('انتهت الجلسة. سجل الدخول مرة أخرى.');},Math.max(1,Number(result.expires_in||3600)-20)*1000);
 await load();
 }catch(err){clearSession();msg(err.message,true);}finally{busy=false;$('loginBtn').disabled=false;}
});
$('logout').onclick=async()=>{try{await request('/auth/v1/logout',{method:'POST'});}catch{}finally{clearSession();msg('تم تسجيل الخروج.');}};
function bars(el,items){const max=Math.max(1,...items.map(x=>x[1]));$(el).innerHTML=items.map(([label,n])=>'<div><span>'+esc(label)+'</span><div class="track"><div class="fill" style="width:'+Math.round(n/max*100)+'%"></div></div><b>'+n+'</b></div>').join('');}
function dashboard(){
 const booked=data.bookings||[],done=booked.filter(x=>x.status==='completed'),sales=done.reduce((s,b)=>s+Number(b.price),0),commission=done.reduce((s,b)=>s+Number(b.commission),0);
 const metrics=[['الصالونات المعتمدة',(data.salons||[]).filter(x=>x.approved).length],['الحلاقون النشطون',(data.barbers||[]).filter(x=>x.active).length],['ملفات الحسابات',(data.profiles||[]).length],['الحجوزات',booked.length],['الحجوزات المكتملة',done.length],['إجمالي الخدمات المكتملة',money(sales)],['عمولات 67 المحتسبة',money(commission)],['طلبات شراكة معلقة',(data.applications||[]).filter(x=>x.status==='pending').length],['حصة الشركاء المحتسبة',money(sales-commission)]];
 $('metrics').innerHTML=metrics.map(([k,v])=>'<div class="metric"><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>').join('');
 bars('regions',Object.entries(regionNames).map(([k,v])=>[v,(data.salons||[]).filter(x=>x.region===k&&x.approved).length]));
 bars('states',['pending','confirmed','completed','cancelled'].map(k=>[states[k],booked.filter(x=>x.status===k).length]));
}
const getName=(key,id)=>data[key]?.find(x=>x.id===id)?.name||String(id||'—').slice(0,8);
function describe(x){
 switch(tab){
 case 'applications':return [x.salon_name,regionNames[x.region]+' · '+x.contact,x.status,x.notes];
 case 'salons':return [x.name,regionNames[x.region],String(x.approved),x.description];
 case 'barbers':return [x.name,getName('salons',x.salon_id),String(x.active),x.specialty];
 case 'services':return [x.name,getName('salons',x.salon_id)+' · '+money(x.price),String(x.active),''];
 case 'portfolio':return [x.title,getName('barbers',x.barber_id),String(x.approved),'مرجع الصورة: '+x.image_path];
 case 'profiles':return [x.display_name,x.id,'',date(x.created_at)];
 case 'bookings':return [getName('services',x.service_id),getName('salons',x.salon_id)+' · '+getName('barbers',x.barber_id),x.status,date(x.starts_at)+' · '+money(x.price)+' · عمولة محتسبة '+money(x.commission)];
 }
 return [];
}
function action(x){
 const b=(field,value,label)=>'<button data-id="'+esc(x.id)+'" data-field="'+field+'" data-value="'+value+'">'+esc(label)+'</button>';
 if(tab==='applications'&&x.status==='pending')return b('status','approved','اعتماد')+b('status','rejected','رفض');
 if(tab==='salons'||tab==='portfolio')return b('approved',String(!x.approved),x.approved?'إلغاء الاعتماد':'اعتماد');
 if(tab==='barbers'||tab==='services')return b('active',String(!x.active),x.active?'إيقاف':'تفعيل');
 if(tab==='bookings'){if(x.status==='pending')return b('status','confirmed','تأكيد')+b('status','cancelled','إلغاء');if(x.status==='confirmed')return (new Date(x.starts_at)<=new Date()?b('status','completed','إكمال'):'')+b('status','cancelled','إلغاء');}
 return '';
}
function render(){
 $('overview').hidden=tab!=='overview';$('records').hidden=tab==='overview';if(tab==='overview')return;
 $('recordTitle').textContent=titles[tab];const q=$('search').value.trim().toLowerCase(),f=$('filterState').value;
 const all=data[tab]||[];
 $('recordList').innerHTML=all.filter(x=>{const d=describe(x);return (!f||d[2]===f)&&(!q||d.join(' ').toLowerCase().includes(q));}).map(x=>{
 const [name,sub,st,more]=describe(x);
 return '<article class="itemrow"><div><b>'+esc(name)+'</b><small>'+esc(sub)+'</small><small>'+esc(more)+'</small></div><div>'+(st?'<span class="pill67">'+esc(states[st]||st)+'</span>':'')+'</div><div class="actions">'+action(x)+'</div></article>';
 }).join('')||'<div class="empty">لا توجد سجلات مطابقة.</div>';
}
async function load(){
 if(!token)return;const seq=++loadSequence,activeToken=token;status('جاري تحميل البيانات...');
 try{await checkOwner();const results=await Promise.all(Object.entries(tables).map(async([k,t])=>[k,await rows(t)]));if(seq!==loadSequence||token!==activeToken)return;data=Object.fromEntries(results);dashboard();render();status('آخر تحديث: '+date(new Date().toISOString()));}
 catch(e){if(seq!==loadSequence||token!==activeToken)return;data={};$('metrics').replaceChildren();$('regions').replaceChildren();$('states').replaceChildren();$('recordList').replaceChildren();status('تعذر تحميل البيانات: '+e.message,true);}
}
$('refresh').onclick=()=>{if(!busy)load();};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;document.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$('search').value='';$('filterState').replaceChildren(new Option('كل الحالات',''));const opts=tab==='applications'?['pending','approved','rejected']:tab==='bookings'?['pending','confirmed','completed','cancelled']:['salons','barbers','services','portfolio'].includes(tab)?['true','false']:[];opts.forEach(k=>$('filterState').append(new Option(states[k],k)));render();});
$('search').oninput=render;$('filterState').onchange=render;
$('recordList').onclick=async e=>{const b=e.target.closest('button[data-id]');if(!b||busy)return;if(!confirm('تأكيد تعديل حالة السجل؟'))return;const targetTable=tables[tab],activeToken=token;busy=true;b.disabled=true;try{await checkOwner();if(!token||token!==activeToken)throw Error('انتهت الجلسة.');let val=b.dataset.value;if(val==='true'||val==='false')val=val==='true';const changed=await request('/rest/v1/'+targetTable+'?id=eq.'+encodeURIComponent(b.dataset.id),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({[b.dataset.field]:val})});if(!changed?.length)throw Error('لم يتم تعديل السجل');if(token===activeToken)await load();}catch(err){if(token===activeToken)status(err.message,true);}finally{busy=false;b.disabled=false;}};
function csvCell(x){let s=String(x??'');if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
$('export').onclick=()=>{const list=data.bookings||[];const cells=[['id','salon_id','barber_id','service_id','starts_at','price','status','commission'],...list.map(x=>[x.id,x.salon_id,x.barber_id,x.service_id,x.starts_at,x.price,x.status,x.commission])];const url=URL.createObjectURL(new Blob(['\uFEFF'+cells.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='67-bookings.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
})();
