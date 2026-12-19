/* BB0114 — preferences dialog; isolated from the existing profile form and backend. */
(function(root){
 'use strict';
 const doc=root.document,core=root.FiThemeCore;
 const dialog=doc.getElementById('fi-display-dialog');
 if(!core||!dialog)return;
 const theme=doc.getElementById('fi-display-theme'),layout=doc.getElementById('fi-display-layout'),note=doc.getElementById('fi-display-status');
 let opener=null;
 function sync(){const p=core.get();theme.value=p.theme;layout.value=p.layout;}
 function save(patch){const r=core.set(patch);sync();note.textContent=r.persisted?'Pilihan disimpan pada pelayar ini.':'Pilihan sementara. Pelayar tidak membenarkan simpanan lokal.';}
 doc.getElementById('fi-display-open').addEventListener('click',e=>{
  opener=e.currentTarget;sync();note.textContent='';
  if(!dialog.open)dialog.showModal();
 });
 theme.addEventListener('change',()=>save({theme:theme.value}));
 layout.addEventListener('change',()=>save({layout:layout.value}));
 doc.getElementById('fi-display-reset').addEventListener('click',()=>save(core.defaults));
 doc.getElementById('fi-display-close').addEventListener('click',()=>dialog.close());
 // Do not let the dashboard's existing Escape listener close unrelated workspaces.
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation();});
 dialog.addEventListener('close',()=>{if(opener?.isConnected)opener.focus();opener=null;});
 root.addEventListener('fi-pfm-preferences',sync);
 sync();
})(window);
