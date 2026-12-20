/* BB0117. Same existing Apps Script response channel; origin, nonce, source chain checked.
 * No token in URLs, storage, logs, or GET query. */
(()=>{'use strict';
function url(){const u=String(window.SeMAKMURFiAPIConfig?.webAppExecUrl||'');if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u))throw Error('Portal belum dikonfigurasi. Hubungi sekolah.');return u;}
function trusted(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.port&&(u.hostname==='script.google.com'||u.hostname==='script.googleusercontent.com'||u.hostname.endsWith('.script.googleusercontent.com')||u.hostname.endsWith('-script.googleusercontent.com'));}catch(_){return false;}}
function from(source,frame){try{let w=source;for(let i=0;w&&i<8;i++){if(w===frame.contentWindow)return true;const p=w.parent;if(p===w)break;w=p;}}catch(_){}return false;}
function bridge(payload,publicMode=false){return new Promise((resolve,reject)=>{
 const nonce=crypto.randomUUID(),frame=document.createElement('iframe'),form=document.createElement('form'),field=document.createElement('input');let done=false,timer;
 frame.name='p117-'+nonce;frame.hidden=true;frame.title='SeMAKMUR';frame.setAttribute('sandbox','allow-forms allow-scripts allow-same-origin');form.hidden=true;form.target=frame.name;form.method='POST';form.action=url();field.type='hidden';field.name='payload';
 function finish(error,value){if(done)return;done=true;clearTimeout(timer);window.removeEventListener('message',receive);field.value='';form.remove();frame.remove();error?reject(error):resolve(value);}
 function receive(e){if(!trusted(e.origin)||!from(e.source,frame)||e.data?.channel!=='semakmur-fi-doc-v1'||e.data.nonce!==nonce)return;if(e.data.ok!==true)return finish(Error(e.data.error||'Permintaan belum disahkan.'));if(publicMode)return finish(null,e.data.parentPublic?.onboarding===true);const r=e.data.parent;if(r?.build!=='BB0117-PARENT'||r.operation!==payload.operation)return finish(Error('Portal belum dikemas kini oleh sekolah.'));finish(null,r.result);}
 timer=setTimeout(()=>finish(Error(publicMode?'Tetapan portal belum dapat dimuatkan.':'Respons mengambil masa terlalu lama. Semak status sebelum menghantar semula.')),publicMode?15000:100000);
 window.addEventListener('message',receive);document.body.append(frame);
 if(publicMode){frame.src=url()+'?parentPublic=1&nonce='+encodeURIComponent(nonce);}
 else{field.value=JSON.stringify({...payload,action:'fiParent117',nonce});form.append(field);document.body.append(form);try{form.submit()}catch(e){finish(Error('Permintaan gagal dihantar.'));}}
});}
window.FiParentBridge=Object.freeze({publicMode:()=>bridge({},true),request:async(user,operation,extra={})=>{if(!user?.uid)throw Error('Sila log masuk menggunakan Google.');const idToken=await user.getIdToken();return bridge({operation,idToken,...extra});}});
})();
