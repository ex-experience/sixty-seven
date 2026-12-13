
'use strict';
(()=>{
const $=id=>document.getElementById(id),cfg=window.CORE67_CONFIG,base=cfg.url;
const pro=location.pathname.includes('/pro/'), region={north:'شمال جدة',central:'وسط جدة',west:'غرب جدة',east:'شرق جدة',south:'جنوب جدة'},status={pending:'قيد الطلب',approved:'معتمد',rejected:'مرفوض',confirmed:'مؤكد',completed:'مكتمل',cancelled:'ملغى'};
let session=null,timer=null, catalog={salons:[],barbers:[],services:[]},own=[],busy=false;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>Number(n||0).toFixed(2)+' ر.س',opt=(v,t)=>'<option value="'+esc(v)+'">'+esc(t)+'</option>';
const date=v=>new Intl.DateTimeFormat('ar-SA',{calendar:'gregory',dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Riyadh'}).format(new Date(v));
function note(t){$('core-message').textContent=t;const n=$('core-toast');if(n){n.textContent=t;n.classList.add('show');clearTimeout(window.coreNoticeTimer);window.coreNoticeTimer=setTimeout(()=>n.classList.remove('show'),5000);}}
async function req(path,opts={}){
 const headers={apikey:cfg.publishableKey,...opts.headers};if(session)headers.Authorization='Bearer '+session.access_token;if(opts.body)headers['Content-Type']='application/json';
 const r=await fetch(base+path,{...opts,headers,cache:'no-store'}),text=await r.text();let x;try{x=JSON.parse(text)}catch{x=null}
 if(!r.ok){if(r.status===401&&session){reset();}throw Error(x?.message||x?.msg||x?.error_description||('HTTP '+r.status));}return x;
}
const get=(t,q='select=*')=>req('/rest/v1/'+t+'?'+q);
const insert=(t,x)=>req('/rest/v1/'+t,{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify(x)});
const update=(t,id,x)=>req('/rest/v1/'+t+'?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(x)});
function reset(){session=null;clearTimeout(timer);own=[];$('core-private').hidden=true;$('core-login').hidden=false;$('core-logout').hidden=true;$('core-password').value='';for(const id of ['core-records','core-applications','core-inventory','core-stats','core-own-salon'])$(id)?.replaceChildren();$('core-private').querySelectorAll('form').forEach(f=>f.reset());if(!pro)fillChoices();}
function requireSession(){if(!session){$('account').scrollIntoView({behavior:'smooth'});throw Error('سجل الدخول أولًا.');}}
async function loadCatalog(){
 const [salons,barbers,services]=await Promise.all([get('salons','select=id,name,region,description&approved=eq.true&order=name'),get('barbers','select=id,salon_id,name,specialty&active=eq.true&order=name'),get('services','select=id,salon_id,name,price&active=eq.true&order=name')]);
 catalog={salons,barbers,services};if(pro)return;
 const sel=$('core-salon');sel.innerHTML=salons.length?salons.map(s=>opt(s.id,s.name+' — '+region[s.region])).join(''):opt('','لا توجد صالونات معتمدة بعد');
 $('core-catalog').innerHTML=salons.length?salons.map(s=>'<article class="card pad"><span class="tag">'+esc(region[s.region])+'</span><h3>'+esc(s.name)+'</h3><p>'+esc(s.description)+'</p><button data-salon="'+esc(s.id)+'">اختيار الصالون</button></article>').join(''):'<p class="card pad wide">سيتم عرض الصالونات والحلاقين هنا بعد اعتماد الشركاء. لا توجد ملفات افتراضية في هذه القائمة.</p>';
 fillChoices();
}
function fillChoices(){if(pro)return;const id=$('core-salon').value,barbers=catalog.barbers.filter(x=>x.salon_id===id),services=catalog.services.filter(x=>x.salon_id===id);$('core-barber').innerHTML=barbers.map(x=>opt(x.id,x.name+' — '+x.specialty)).join('');$('core-service').innerHTML=services.map(x=>opt(x.id,x.name+' · '+money(x.price))).join('');$('core-submit').disabled=!session||!barbers.length||!services.length;$('core-price').textContent=services.length?'السعر النهائي يحدده الخادم.':'لا توجد خدمات أو حلاقون معتمدون لهذا الصالون.';}
function card(name,detail,extra=''){return '<article class="card pad"><h3>'+esc(name)+'</h3><p>'+esc(detail)+'</p>'+extra+'</article>'}
async function loadPrivate(){requireSession();const uid=session.user.id;
 if(!pro){const b=await get('bookings','select=*&customer_id=eq.'+encodeURIComponent(uid)+'&order=starts_at.desc');$('core-records').innerHTML=b.map(x=>card(catalog.services.find(s=>s.id===x.service_id)?.name||'حجز',date(x.starts_at)+' · '+money(x.price)+' · '+status[x.status])).join('')||'<p>لا توجد حجوزات مسجلة.</p>';fillChoices();return;}
 const [apps,salons]=await Promise.all([get('partner_applications','select=*&applicant_id=eq.'+encodeURIComponent(uid)+'&order=created_at.desc'),get('salons','select=*&owner_id=eq.'+encodeURIComponent(uid))]);own=salons;
 $('core-applications').innerHTML=apps.map(x=>card(x.salon_name,region[x.region]+' · '+status[x.status])).join('')||'<p>لا توجد طلبات.</p>';
 $('core-own-salon').innerHTML=own.filter(x=>x.approved).map(x=>opt(x.id,x.name)).join('');$('core-drafts').hidden=!own.some(x=>x.approved);
 const ids=own.map(x=>x.id);let b=[],barbers=[],services=[];if(ids.length){const filter='salon_id=in.('+ids.join(',')+')';[b,barbers,services]=await Promise.all([get('bookings','select=*&'+filter+'&order=starts_at.desc'),get('barbers','select=*&'+filter),get('services','select=*&'+filter)]);}
 const done=b.filter(x=>x.status==='completed'),total=done.reduce((s,x)=>s+Number(x.price),0),commission=done.reduce((s,x)=>s+Number(x.commission),0);
 $('core-stats').innerHTML=[['الحجوزات',b.length],['قيمة الخدمات المكتملة',money(total)],['عمولات محتسبة',money(commission)],['حصة الشريك المحتسبة',money(total-commission)]].map(([k,v])=>'<div class="stat"><b>'+esc(v)+'</b>'+esc(k)+'</div>').join('');
 $('core-inventory').innerHTML=[...barbers.map(x=>card(x.name,x.active?'حلاق معتمد':'حلاق بانتظار الاعتماد')),...services.map(x=>card(x.name,money(x.price)+' · '+(x.active?'خدمة معتمدة':'بانتظار الاعتماد')))].join('');
 $('core-records').innerHTML=b.map(x=>card(services.find(s=>s.id===x.service_id)?.name||'حجز',date(x.starts_at)+' · '+money(x.price)+' · '+status[x.status],(x.status==='pending'?'<button data-book="'+esc(x.id)+'" data-state="confirmed">تأكيد</button> <button data-book="'+esc(x.id)+'" data-state="cancelled">إلغاء</button>':x.status==='confirmed'?'<button data-book="'+esc(x.id)+'" data-state="completed">إكمال</button> <button data-book="'+esc(x.id)+'" data-state="cancelled">إلغاء</button>':''))).join('')||'<p>لا توجد حجوزات.</p>';
}
async function run(fn){if(busy)return;busy=true;try{await fn()}catch(e){note('تعذر تنفيذ العملية: '+e.message)}finally{busy=false}}
$('core-login').onsubmit=e=>{e.preventDefault();run(async()=>{const email=$('core-email').value.trim(),password=$('core-password').value;const r=await req('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})});if(!r?.access_token||!r?.user?.id)throw Error('لم يتم إنشاء جلسة.');session=r;$('core-password').value='';$('core-login').hidden=true;$('core-private').hidden=false;$('core-logout').hidden=false;timer=setTimeout(()=>{reset();note('انتهت الجلسة؛ سجل الدخول مجددًا.')},Math.max(1,(r.expires_in||3600)-20)*1000);await loadCatalog();await loadPrivate();note('متصل بقاعدة 67 CORE.');});};
$('core-register').onclick=()=>run(async()=>{const email=$('core-email').value.trim(),password=$('core-password').value;if(!$('core-email').checkValidity()||password.length<12)throw Error('بريد صحيح وكلمة مرور من 12 حرفًا على الأقل.');await req('/auth/v1/signup',{method:'POST',body:JSON.stringify({email,password})});$('core-password').value='';note('تم إرسال طلب التسجيل. تحقق من بريدك لتأكيد الحساب، ثم سجل الدخول. إذا لم يصلك البريد تواصل مع الإدارة.');});
$('core-logout').onclick=()=>run(async()=>{try{await req('/auth/v1/logout',{method:'POST'})}finally{reset();note('تم تسجيل الخروج.');if(!pro)fillChoices();}});
$('core-refresh').onclick=()=>run(async()=>{await loadCatalog();if(session)await loadPrivate();note('تم تحديث السجلات.');});
$('core-profile').onsubmit=e=>{e.preventDefault();run(async()=>{requireSession();const id=session.user.id,display_name=$('core-name').value.trim();const exists=await get('profiles','select=id&id=eq.'+encodeURIComponent(id));if(exists.length)await update('profiles',id,{display_name});else await insert('profiles',{id,display_name});note('تم حفظ الملف في قاعدة البيانات.');});};
if(pro){
 $('core-region').innerHTML=Object.entries(region).map(([v,t])=>opt(v,t)).join('');
 $('core-application').onsubmit=e=>{e.preventDefault();run(async()=>{requireSession();await insert('partner_applications',{salon_name:$('core-salon-name').value.trim(),region:$('core-region').value,contact:$('core-contact').value.trim(),notes:$('core-notes').value.trim()});e.target.reset();await loadPrivate();note('تم تسجيل طلب الشراكة.');});};
 $('core-barber-form').onsubmit=e=>{e.preventDefault();run(async()=>{requireSession();await insert('barbers',{salon_id:$('core-own-salon').value,name:$('core-barber-name').value.trim(),specialty:$('core-specialty').value.trim()});e.target.reset();await loadPrivate();note('تم إرسال الحلاق للاعتماد.');});};
 $('core-service-form').onsubmit=e=>{e.preventDefault();run(async()=>{requireSession();await insert('services',{salon_id:$('core-own-salon').value,name:$('core-service-name').value.trim(),price:Number($('core-service-price').value)});e.target.reset();await loadPrivate();note('تم إرسال الخدمة للاعتماد.');});};
 $('core-records').onclick=e=>{const b=e.target.closest('[data-book]');if(b)run(async()=>{requireSession();if(!confirm('تأكيد تغيير حالة الحجز؟'))return;const x=await update('bookings',b.dataset.book,{status:b.dataset.state});if(!x?.length)throw Error('لا توجد صلاحية لتعديل السجل.');await loadPrivate();note('تم تحديث حالة الحجز.');});};
}else{
 $('core-salon').onchange=fillChoices;$('core-catalog').onclick=e=>{const b=e.target.closest('[data-salon]');if(b){$('core-salon').value=b.dataset.salon;fillChoices();if(!session){$('account').scrollIntoView({behavior:'smooth'});note('سجل الدخول أولًا لحجز موعد.');}else $('booking').scrollIntoView({behavior:'smooth'});}};
 const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'});const parts=fmt.formatToParts(new Date());const v=k=>parts.find(x=>x.type===k).value;$('core-date').min=v('year')+'-'+v('month')+'-'+v('day');$('core-date').value=$('core-date').min;$('core-time').innerHTML=Array.from({length:12},(_,i)=>opt(String(i+10).padStart(2,'0')+':00',String(i+10).padStart(2,'0')+':00')).join('');
 $('core-booking').onsubmit=e=>{e.preventDefault();run(async()=>{requireSession();const starts_at=new Date($('core-date').value+'T'+$('core-time').value+':00+03:00').toISOString();if(new Date(starts_at)<=new Date())throw Error('اختر موعدًا مستقبليًا.');await insert('bookings',{salon_id:$('core-salon').value,barber_id:$('core-barber').value,service_id:$('core-service').value,starts_at});await loadPrivate();note('تم تسجيل الحجز في قاعدة البيانات، بانتظار التأكيد.');});};
}
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a||session)return;const hash=a.getAttribute('href');if(['#my','#booking','#profile','#bookings'].includes(hash)){e.preventDefault();$('account').scrollIntoView({behavior:'smooth'});note('سجل الدخول لعرض هذا القسم.');}});reset();run(async()=>{try{await loadCatalog();note('متصل بقاعدة 67 CORE؛ تسجيل الدخول مطلوب للعمليات الخاصة.');}catch(e){if(!pro)$('core-catalog').textContent='تعذر تحميل الشبكة. حاول تحديث البيانات.';throw e;}});
})();
