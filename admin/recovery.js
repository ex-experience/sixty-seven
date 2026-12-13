'use strict';
(()=>{const $=id=>document.getElementById(id),cfg=window.CORE67_CONFIG,redirect='https://ex-experience.github.io/sixty-seven/admin/recovery.html';
const h=new URLSearchParams(location.hash.slice(1)),q=new URLSearchParams(location.search);let token=h.get('type')==='recovery'?h.get('access_token'):null;
const error=h.has('error')||q.has('error')||h.has('error_code')||q.has('error_code')||q.has('code');history.replaceState(null,'',location.pathname);
const note=t=>$('status').textContent=t;
async function req(path,opts={}){const headers={apikey:cfg.publishableKey,...opts.headers};if(opts.body)headers['Content-Type']='application/json';if(token)headers.Authorization='Bearer '+token;const r=await fetch(cfg.url+'/auth/v1/'+path,{...opts,headers,cache:'no-store',referrerPolicy:'no-referrer'});if(!r.ok)throw new Error('Request failed');return r;}
function lock(form,fn){return async e=>{e.preventDefault();const b=form.querySelector('button');if(b.disabled)return;b.disabled=true;try{await fn()}finally{b.disabled=false}}}
$('request').onsubmit=lock($('request'),async()=>{try{await req('recover?redirect_to='+encodeURIComponent(redirect),{method:'POST',body:JSON.stringify({email:$('email').value.trim()})});note('إذا كان البريد مسجلًا، ستصلك رسالة استعادة جديدة. افتح أحدث رابط فقط.');}catch{note('تعذر إرسال الطلب. تحقق من إعداد عنوان الاستعادة أو حاول لاحقًا.')}});
$('change').onsubmit=lock($('change'),async()=>{const password=$('pw').value;if(password!==$('again').value){note('كلمتا المرور غير متطابقتين.');return;}if(!token||password.length<12)return;try{await req('user',{method:'PUT',body:JSON.stringify({password})});try{await req('logout?scope=global',{method:'POST'})}catch{}token=null;$('change').reset();$('change').hidden=true;note('تم تغيير كلمة المرور. يمكنك العودة لتسجيل الدخول الآن.');}catch{note('تعذر تغيير كلمة المرور. اطلب رابطًا جديدًا إذا انتهت صلاحيته.');$('change').reset();$('request').hidden=false;token=null;$('change').hidden=true;}});
if(error)note('رابط الاستعادة غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا.');
if(token){$('request').hidden=true;note('جاري التحقق من الرابط…');req('user').then(()=>{$('change').hidden=false;note('');}).catch(()=>{token=null;$('request').hidden=false;note('رابط الاستعادة غير صالح. اطلب رابطًا جديدًا.')});}
})();
