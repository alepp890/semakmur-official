/* SeMAKMUR Dialog CORE — R4.3. Reusable, fail-closed, no native alert/confirm. */
(function(root){
 'use strict';
 let current=null;
 function settle(answer){
  const item=current;if(!item)return false;current=null;
  try{if(item.dialog.open)item.dialog.close();item.dialog.remove();item.focus?.focus?.();}catch(_){}
  item.resolve(answer===true);return true;
 }
 function confirmAction(message,opts={}){
  if(current||!document.body||typeof document.createElement!=='function')return Promise.resolve(false);
  return new Promise(resolve=>{
   const d=document.createElement('dialog');d.className='fi-dialog-core';d.setAttribute('aria-labelledby','fi-dialog-core-title');d.setAttribute('aria-describedby','fi-dialog-core-message');
   d.innerHTML='<div class="fi-dialog-inner"><div class="fi-dialog-icon" aria-hidden="true">!</div><h2 id="fi-dialog-core-title"></h2><p id="fi-dialog-core-message"></p><div class="fi-dialog-buttons"><button type="button" data-choice="cancel" autofocus>Batal</button><button type="button" data-choice="confirm">Sahkan</button></div></div>';
   d.querySelector('h2').textContent=String(opts.title||'Perlu perhatian');
   d.querySelector('p').textContent=String(message||'Sahkan tindakan ini.');
   if(opts.kind){d.dataset.kind=opts.kind;d.querySelector('.fi-dialog-icon').textContent=opts.kind==='success'?'✓':'!';d.querySelector('[data-choice="cancel"]').hidden=true;d.querySelector('[data-choice="confirm"]').autofocus=true;}
   d.querySelector('[data-choice="confirm"]').textContent=String(opts.confirmLabel||'Sahkan');
   const focus=document.activeElement;
   current={dialog:d,resolve,focus};document.body.appendChild(d);
   d.addEventListener('click',e=>{e.stopPropagation();const choice=e.target.closest?.('[data-choice]')?.dataset.choice;if(choice)settle(choice==='confirm');});
   d.addEventListener('cancel',e=>{e.preventDefault();settle(false);});
   d.addEventListener('close',()=>{if(current?.dialog===d)settle(false);});
   try{d.showModal();}catch(_){settle(false);}
  });
 }
 const style=document.createElement('style');style.textContent='.fi-dialog-core{box-sizing:border-box;width:min(420px,calc(100vw - 32px));max-width:420px;margin:auto;padding:0;border:1px solid #dce5ed;border-radius:20px;background:#fff;color:#122b3b;font:500 13px/1.6 "Plus Jakarta Sans",Arial,sans-serif;box-shadow:0 20px 65px #071b2b38}.fi-dialog-core::backdrop{background:#071b2b70;backdrop-filter:blur(3px)}.fi-dialog-inner{padding:24px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px}.fi-dialog-inner h2{font-size:18px;margin:0}.fi-dialog-inner p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}.fi-dialog-icon{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:#fff2d8;color:#9a6815;font-weight:800;font-size:24px}.fi-dialog-buttons{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;margin-top:6px}.fi-dialog-buttons button{min-height:44px;padding:9px;border:1px solid #d8e2e5;border-radius:8px;background:#fff;color:#122b3b;font:700 13px "Plus Jakarta Sans",Arial,sans-serif;cursor:pointer}.fi-dialog-buttons button[data-choice=confirm]{background:#167d8d;border-color:#167d8d;color:white}';
 document.head.appendChild(style);
 // BB0122-R4: optional non-modal process card. Each caller owns a handle.
 let progressItem=null;
 function progress(message){
  if(progressItem)progressItem.close();
  const el=document.createElement('aside');el.className='fi-dialog-progress';el.setAttribute('role','status');el.setAttribute('aria-live','polite');
  el.innerHTML='<span class="fi-dialog-spinner" aria-hidden="true"></span><div><strong>Sedang diproses</strong><p></p><small></small></div>';document.body.appendChild(el);
  const start=Date.now(),p=el.querySelector('p'),clock=el.querySelector('small');p.textContent=String(message||'Sila tunggu sebentar.');
  const tick=()=>{clock.textContent=Math.floor((Date.now()-start)/1000)+' saat';};tick();const timer=setInterval(tick,1000);
  let closed=false;const item={update(v){if(!closed)p.textContent=String(v);},close(){if(closed)return;closed=true;clearInterval(timer);el.remove();if(progressItem===item)progressItem=null;}};
  progressItem=item;return item;
 }
 style.textContent+='\n.fi-dialog-progress{position:fixed;z-index:2147483000;right:16px;bottom:16px;width:min(340px,calc(100vw - 32px));box-sizing:border-box;display:flex;align-items:flex-start;gap:12px;background:#fff;color:#122b3b;border:1px solid #aebccc;border-radius:12px;padding:14px 16px;box-shadow:0 8px 28px #122b3b30;font:500 13px/1.5 "Plus Jakarta Sans",Arial,sans-serif}.fi-dialog-progress p{margin:4px 0;overflow-wrap:anywhere}.fi-dialog-progress small{color:#526675}.fi-dialog-spinner{flex:0 0 22px;width:22px;height:22px;border:3px solid #dce5ed;border-top-color:#315a85;border-radius:50%;animation:fi-dialog-spin .8s linear infinite}@keyframes fi-dialog-spin{to{transform:rotate(360deg)}}.fi-dialog-core[data-kind] .fi-dialog-buttons{grid-template-columns:1fr}.fi-dialog-core[data-kind] [data-choice=cancel]{display:none}.fi-dialog-core[data-kind=success] .fi-dialog-icon{background:#e2f3e9;color:#176444} .fi-dialog-core[data-kind=error] .fi-dialog-icon{background:#fde9e9;color:#982a2a}.fi-dialog-core [hidden]{display:none!important}@media print{.fi-dialog-progress,.fi-dialog-core{display:none!important}}';
 let toastItem=null,toastTimer=null;
 function clearToast(){clearTimeout(toastTimer);toastItem?.remove();toastItem=null;}
 function toast(message){clearToast();if(!document.body)return;const el=document.createElement('div');el.className='fi-dialog-toast';el.setAttribute('role','status');el.textContent=String(message||'');document.body.append(el);toastItem=el;toastTimer=setTimeout(clearToast,3200);}
 style.textContent+='\n.fi-dialog-core{max-height:calc(100dvh - 32px);overflow:auto}.fi-dialog-inner{box-sizing:border-box}.fi-dialog-toast{position:fixed;z-index:2147483000;bottom:calc(84px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);max-width:calc(100vw - 32px);width:max-content;box-sizing:border-box;background:#142d63;color:#fff;border-radius:10px;padding:10px 16px;font:500 13px/1.5 "Plus Jakarta Sans",Arial,sans-serif;overflow-wrap:anywhere;box-shadow:0 6px 24px #122b3b38}@media(max-width:360px){.fi-dialog-inner{padding:14px}.fi-dialog-buttons{grid-template-columns:1fr}}@media(prefers-reduced-motion:reduce){.fi-dialog-spinner{animation:none}}';
 root.FiDialogCore=Object.freeze({toast,clearToast,confirm:confirmAction,cancel:()=>settle(false),active:()=>!!current,progress,result:(kind,title,message)=>confirmAction(message,{kind,title,confirmLabel:'Tutup'})});
 root.addEventListener('pagehide',()=>{settle(false);progressItem?.close();clearToast();});
})(window);
