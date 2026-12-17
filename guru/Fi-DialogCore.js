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
 root.FiDialogCore=Object.freeze({confirm:confirmAction,cancel:()=>settle(false),active:()=>!!current});
 root.addEventListener('pagehide',()=>settle(false));
})(window);
