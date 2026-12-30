/* P02 — existing H01 exact-origin selector and BB0117 response contract.
 * No token in URL/storage/logs; one form submit; session-scoped cancellation.
 * Only the server authorizes local UIDs and the parent/child relationship.
 */
(()=>{'use strict';
const LIVE='https://alepp890.github.io',LOOPBACK=['http://localhost:5500','http://127.0.0.1:5500'],ORIGIN_KEY='fiV5H01ReplyOrigin';
const OPS=['parentBoot','parentSchedule','parentPosters','parentAttendanceRead','parentAttendanceSave','parentUnlock','parentRegister','parentAccept','parentChoice'];
function target(){const o=window.location.origin;if(o!==LIVE&&!LOOPBACK.includes(o))throw Error('Origin portal tidak dibenarkan.');return o;}
function url(){const u=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'');if(!/^https:\/\/script\.google\.com\/(?:macros|a\/macros\/moe-dl\.edu\.my)\/s\/[\w-]+\/exec$/.test(u))throw Error('Portal belum dikonfigurasi. Hubungi sekolah.');return u;}
function trusted(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.port&&(u.hostname==='script.google.com'||u.hostname==='script.googleusercontent.com'||u.hostname.endsWith('.script.googleusercontent.com')||u.hostname.endsWith('-script.googleusercontent.com'));}catch(_){return false;}}
function from(source,frame){try{let w=source;for(let i=0;w&&i<8;i++){if(w===frame.contentWindow)return true;const p=w.parent;if(p===w)break;w=p;}}catch(_){}return false;}
const cancelled=()=>Error('Sesi berubah. Sila log masuk semula.');
function withDeadline(promise,ms,message,signal){return new Promise((resolve,reject)=>{
 let done=false,timer;
 function finish(error,v){if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);error?reject(error):resolve(v);}
 function abort(){finish(cancelled());}
 Promise.resolve(promise).then(v=>finish(null,v),()=>finish(Error(message)));
 if(signal?.aborted){abort();return;}
 signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>finish(Error(message)),ms);
});}
function bridge(payload,publicMode=false,signal){
 const origin=target(),endpoint=url(),local=origin!==LIVE;
 return new Promise((resolve,reject)=>{
 const nonce=crypto.randomUUID(),frame=document.createElement('iframe'),form=document.createElement('form'),field=document.createElement('input');let done=false,timer;
 frame.name='p117-'+nonce;frame.hidden=true;frame.title='SeMAKMUR';frame.setAttribute('sandbox','allow-forms allow-scripts allow-same-origin');form.hidden=true;form.target=frame.name;form.method='POST';form.action=endpoint;field.type='hidden';field.name='payload';
 function finish(error,value){if(done)return;done=true;clearTimeout(timer);window.removeEventListener('message',receive);signal?.removeEventListener('abort',abort);field.value='';form.remove();frame.remove();error?reject(error):resolve(value);}
 function abort(){finish(cancelled());}
 function receive(e){
  if(!trusted(e.origin)||!from(e.source,frame)||e.data?.channel!=='semakmur-fi-doc-v1'||e.data.nonce!==nonce)return;
  if(e.data.ok!==true)return finish(Error(typeof e.data.error==='string'?e.data.error:'Permintaan belum disahkan.'));
  // Old LIVE V243 responses remain accepted. Local must prove the updated route.
  if(local&&e.data.parentTransport!=='P02')return finish(Error('Deployment UAT belum menggunakan Parent P02.'));
  if(publicMode){if(typeof e.data.parentPublic?.onboarding!=='boolean')return finish(Error('Respons tetapan portal tidak sah.'));return finish(null,e.data.parentPublic.onboarding);}
  const r=e.data.parent;if(r?.build!=='BB0117-PARENT'||r.operation!==payload.operation||!r.result||typeof r.result!=='object'||Array.isArray(r.result))return finish(Error('Respons operasi portal tidak sah. Hubungi sekolah.'));
  finish(null,r.result);
 }
 if(signal?.aborted){abort();return;}
 signal?.addEventListener('abort',abort,{once:true});
 timer=setTimeout(()=>finish(Error(publicMode?'Tetapan portal belum dapat dimuatkan.':'Respons mengambil masa terlalu lama. Semak status sebelum menghantar semula.')),publicMode?15000:60000);
 window.addEventListener('message',receive);
 try{
  if(publicMode){const q=new URLSearchParams({parentPublic:'1',nonce});if(local)q.set(ORIGIN_KEY,origin);frame.src=endpoint+'?'+q.toString();document.body.append(frame);}
  else{field.value=JSON.stringify({...payload,action:'fiParent117',nonce});form.append(field);if(local){const o=document.createElement('input');o.type='hidden';o.name=ORIGIN_KEY;o.value=origin;form.append(o);}document.body.append(frame);document.body.append(form);form.submit();}
 }catch(_){finish(Error('Permintaan gagal dihantar.'));}
 });
}
window.FiParentBridge=Object.freeze({
 publicMode:async()=>bridge({},true),
 withDeadline,
 request:async(user,operation,extra={},options={})=>{
  target();url();
  if(!user?.uid||typeof user.getIdToken!=='function')throw Error('Sila log masuk menggunakan Google.');
  if(!OPS.includes(operation)||!extra||typeof extra!=='object'||Array.isArray(extra)||Object.keys(extra).some(k=>!['data','requestId'].includes(k)))throw Error('Operasi penjaga tidak sah.');
  const signal=options.signal,uid=user.uid;
  if(signal?.aborted)throw cancelled();
  const idToken=await withDeadline(Promise.resolve().then(()=>user.getIdToken()),15000,'Sesi Google belum dapat disahkan. Sila log masuk semula.',signal);
  if(signal?.aborted||user.uid!==uid)throw cancelled();
  if(typeof idToken!=='string'||!idToken)throw Error('Sesi Google tidak sah.');
  return bridge({operation,idToken,...extra},false,signal);
 }
});
})();
