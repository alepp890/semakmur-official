/* BB0114 R2 — accessible per-device preferences, no profile/role/backend coupling. */
(function(root){
 'use strict';
 const doc=root.document,core=root.FiThemeCore;
 const dialog=doc.getElementById('fi-display-dialog');
 if(!core||!dialog)return;
 const theme=[...dialog.querySelectorAll('input[name="fi-theme"]')],layout=[...dialog.querySelectorAll('input[name="fi-layout"]')],note=doc.getElementById('fi-display-status');
 let opener=null;
 function sync(){const p=core.get();theme.forEach(el=>el.checked=el.value===p.theme);layout.forEach(el=>el.checked=el.value===p.layout);}
 function save(patch){const r=core.set(patch);sync();note.textContent=r.persisted?'Pilihan disimpan pada pelayar ini.':'Pilihan sementara. Pelayar tidak membenarkan simpanan lokal.';}
 // Both launchers are independent of the profile screen, admin role and published theme.
 for(const button of doc.querySelectorAll('[data-fi-display-open]'))button.addEventListener('click',e=>{
  if(dialog.open)return;
  opener=e.currentTarget;sync();note.textContent='';
  dialog.showModal();
 });
 for(const el of theme)el.addEventListener('change',()=>{if(el.checked)save({theme:el.value});});
 for(const el of layout)el.addEventListener('change',()=>{if(el.checked)save({layout:el.value});});
 doc.getElementById('fi-display-reset').addEventListener('click',()=>save(core.defaults));
 for(const id of ['fi-display-close','fi-display-x'])doc.getElementById(id).addEventListener('click',()=>dialog.close());
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation();});
 dialog.addEventListener('close',()=>{if(opener?.isConnected){const visible=opener.getClientRects().length?opener:[...doc.querySelectorAll('[data-fi-display-open]')].find(b=>b.getClientRects().length);visible?.focus();}opener=null;});
 root.addEventListener('fi-pfm-preferences',sync);
 sync();
})(window);
