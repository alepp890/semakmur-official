/* SeMAKMUR Fi V4.5.0 — optional auto-provision first login. */

import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js';
import {getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithCredential,signInWithPopup,signOut,setPersistence,browserLocalPersistence} from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js';
import {getFirestore,doc,getDocFromServer} from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js';
const $=id=>document.getElementById(id), norm=s=>String(s||'').trim().toLowerCase();
// Tetapkan URL /exec daripada projek Apps Script FiAutoSync (Web App yang baharu).
// Ganti placeholder dengan URL Web App semasa pemasangan; login sedia ada tidak berubah.
const FI_PROVISION_WEBAPP_URL = String(window.SeMAKMURFiAPIConfig?.webAppExecUrl || '').trim();
function fiTrustedWebAppOrigin(origin){
  try{
    const url=new URL(origin), host=url.hostname.toLowerCase();
    return url.protocol==='https:' && !url.port &&
      (host==='script.google.com' || host==='script.googleusercontent.com' ||
       host.endsWith('.script.googleusercontent.com') ||
       host.endsWith('-script.googleusercontent.com'));
  }catch(_){return false;}
}
async function fiProvisionFirstLogin(u){
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(FI_PROVISION_WEBAPP_URL))
    throw new Error('URL Fi Login Provision belum ditetapkan oleh pentadbir.');
  const nonce=crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
  const token=await u.getIdToken(true);
  return new Promise((resolve,reject)=>{
    const frame=document.createElement('iframe');
    frame.hidden=true;frame.name='fi-login-'+nonce;frame.title='Fi Login Provision';
    frame.setAttribute('sandbox','allow-forms allow-scripts allow-same-origin');
    const form=document.createElement('form');
    form.hidden=true;form.method='POST';form.target=frame.name;form.action=FI_PROVISION_WEBAPP_URL;
    const field=document.createElement('input');field.type='hidden';field.name='payload';
    field.value=JSON.stringify({action:'fiLoginProvision',idToken:token,nonce});
    form.appendChild(field);
    let finished=false;
    function finish(error,data){
      if(finished)return;finished=true;
      clearTimeout(timer);window.removeEventListener('message',onMessage);
      form.remove();frame.remove();
      if(error)reject(error);else resolve(data);
    }
    function onMessage(event){
      if(!fiTrustedWebAppOrigin(event.origin))return;
      const data=event.data;
      if(!data || data.channel!=='semakmur-fi-doc-v1' || data.nonce!==nonce)return;
      if(data.ok && data.provisioned===true)finish(null,data);
      else finish(new Error(data.error||'Pendaftaran staf tidak disahkan.'));
    }
    const timer=setTimeout(()=>finish(new Error('Tiada respons daripada Web App. Semak URL /exec dan deployment Apps Script.')),60000);
    window.addEventListener('message',onMessage);
    document.body.append(frame,form);form.submit();
  });
}

// R4: public onboarding mode only controls the entry UI; it must never block
// Google Auth. A bounded check may return null (unknown), which offers a normal
// parent sign-in link, not an authorization to register or access pupil data.
window.P117_LOGIN_STARTED=true;
let app,auth,db,user=null,verified=false,busy=true,choicesReady=false,portalMode=null,authFailed=false,navigating=false;
const guest=$('parentGuest');
guest.onclick=()=>{if(choicesReady&&!busy&&!guest.hidden)location.assign(portalMode===true?'parent/index.html?guest=1':'parent/index.html');};
function status(s,error=false){$('loginWaitTitle').textContent=s;$('status').textContent=s;$('status').classList.toggle('error',error);}
function toggle(on){
 busy=on;
 const failed=authFailed,locked=busy||!choicesReady||failed||navigating;
 $('signin').disabled=locked;$('spinner').hidden=!busy;$('loginWait').hidden=!locked;
 document.querySelector('.shell').inert=locked;
 document.body.classList.toggle('login-pending',!choicesReady||authFailed);
 $('loginWheel').hidden=failed;$('loginRetry').hidden=!failed;
 $('loginWaitDetail').textContent=failed?'Pengesahan log masuk Google belum dapat dimulakan. Cuba semula.':'Sila tunggu sebentar.';
 if(failed)$('loginWaitTitle').textContent='Log masuk belum dapat dimuatkan';
 else if(!busy&&!choicesReady)$('loginWaitTitle').textContent='Menyediakan pilihan log masuk…';
}
function waitGoogle(timeout=3500){
 return new Promise(resolve=>{
   const end=Date.now()+timeout;
   function probe(){if(window.google?.accounts?.id)return resolve(true);if(Date.now()>=end)return resolve(false);setTimeout(probe,100);}
   probe();
 });
}
function readPublicMode(timeout=2500){
 return new Promise(resolve=>{
   let settled=false,timer;
   function finish(mode,reason){
     if(settled)return;settled=true;clearTimeout(timer);
     if(reason)console.warn('[SeMAKMUR Login] Public mode:',reason,'— normal Google/parent login available.');
     resolve(mode);
   }
   timer=setTimeout(()=>finish(null,'timeout'),timeout);
   Promise.resolve().then(()=>{
     if(typeof window.FiParentBridge?.publicMode!=='function'){finish(null,'bridge-unavailable');return;}
     return window.FiParentBridge.publicMode();
   }).then(result=>{
     if(settled)return;
     if(typeof result==='boolean')finish(result);else finish(null,'invalid-response');
   },()=>finish(null,'request-failed'));
 });
}
async function prepareChoices(){
 const [mode,googleReady]=await Promise.all([readPublicMode(),waitGoogle()]);
 if(authFailed)return;
 const rendered=googleReady&&renderGoogleButton();
 if(!rendered){
   $('gis').hidden=true;
   $('signin').textContent='Log masuk dengan Google';
   $('signin').classList.add('google-fallback');
 }
 // A late response cannot alter the visible choice. Known OFF hides the shortcut;
 // unknown mode allows navigation only to the ordinary Google-authenticated portal.
 portalMode=mode;
 guest.hidden=mode===false;
 choicesReady=true;
 toggle(busy);
}
async function check(u,auto=false){
 if(u&&u.emailVerified===true&&!norm(u.email).endsWith('@moe-dl.edu.my')){toggle(true);status('Membuka Portal Penjaga…');navigating=true;location.replace('parent/index.html');return;}
 if(!u){verified=false;user=null;$('actions').hidden=true;$('signin').hidden=false;status('Sila log masuk menggunakan akaun Google.');toggle(false);return;}
 toggle(true);status('Menyemak akses akaun…');
 try{
   // Every session must use a server-confirmed active staff document.
   let d;
   try { d=await getDocFromServer(doc(db,'semakmur_dashboard_fi',u.uid)); }
   catch(e){
     // Permission denied bukan bukti akaun baharu; backend akan sahkan token dan Master_Staf.
     if(e?.code!=='permission-denied')throw e;
     d=null;
   }
   if(!d || !d.exists() || d.data().active!==true || norm(d.data().ownerEmail)!==norm(u.email)){
     status('Menyediakan dashboard guru…');
     await fiProvisionFirstLogin(u);
     d=await getDocFromServer(doc(db,'semakmur_dashboard_fi',u.uid));
   }
   if(!d.exists()||d.data().active!==true||norm(d.data().ownerEmail)!==norm(u.email))
     throw new Error('Akaun belum didaftarkan sebagai staf aktif SeMAKMUR.');
   verified=true;user=u;
   $('signin').hidden=true;$('actions').hidden=false;status('Akaun sah: '+u.email);
   if(auto){navigating=true;location.replace('guru/Fi-DashboardGuru.html');}
 }catch(e){if(u?.emailVerified===true&&/Akaun tidak tersenarai sebagai staf AKTIF dalam Master_Staf/i.test(e?.message||'')){navigating=true;location.replace('parent/index.html');return;}verified=false;user=null;$('signin').hidden=false;$('actions').hidden=true;status('Akses Fi belum dibenarkan: '+(e.message||e),true);}
 finally{toggle(false);}
}
$('enter').onclick=()=>{if(verified&&user)location.replace('guru/Fi-DashboardGuru.html');};
$('logout').onclick=async()=>{if(auth)await signOut(auth);};
function renderGoogleButton(){
 if(!window.google?.accounts?.id)return false;
 try{
  google.accounts.id.initialize({
   client_id:'637460698521-djt73cs1emsa5n5m7p2q8s4feohmhnuh.apps.googleusercontent.com',
   callback:async response=>{
    if(!response?.credential||busy||!choicesReady||authFailed)return;
    toggle(true);status('Mengesahkan akaun Google…');
    try{const u=await signInWithCredential(auth,GoogleAuthProvider.credential(response.credential));await check(u.user,true);}
    catch(e){status('Pengesahan Google gagal: '+(e.code||e.message),true);toggle(false);}
   },
   auto_select:false
  });
  google.accounts.id.renderButton($('gis'),{theme:'outline',size:'large',shape:'pill',width:280,text:'signin_with'});return true;
 }catch(e){console.warn('Pilihan login Google belum tersedia',e);return false;}
}
$('signin').onclick=async()=>{
 if(busy||!choicesReady||authFailed)return;toggle(true);status('Membuka pilihan akaun Google…');
 try{
   const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
   const result=await signInWithPopup(auth,provider);
   await check(result.user,true);
 }catch(e){status('Login tidak berjaya: '+(e.code||e.message)+' — Jika menggunakan PWA, cuba Chrome telefon terlebih dahulu.',true);toggle(false);}
};
let authTimer;
try{
 if(window.P117_LOGIN_BOOT_TIMEOUT)throw Error('Startup timeout');
 toggle(true);status('Menyediakan log masuk…');
 authTimer=setTimeout(()=>{authFailed=true;toggle(false);},20000);
 void prepareChoices();
 const cfg=window.SeMAKMURFirebasePilotConfig;if(!cfg?.projectId)throw new Error('firebase-pilot-config.js tidak ditemui.');
 app=initializeApp(cfg,'semakmur-fi-dashboard');auth=getAuth(app);db=getFirestore(app);
 await setPersistence(auth,browserLocalPersistence);
 if(authFailed)throw Error('Startup timeout');
 let first=true;
 onAuthStateChanged(auth,u=>{
   if(authFailed)return;
   if(first){first=false;clearTimeout(authTimer);check(u,true);return;}
   if(!u){verified=false;user=null;$('actions').hidden=true;$('signin').hidden=false;status('Sila log masuk menggunakan akaun Google.');}
 },e=>{clearTimeout(authTimer);authFailed=true;toggle(false);});
}catch(e){clearTimeout(authTimer);authFailed=true;toggle(false);}
