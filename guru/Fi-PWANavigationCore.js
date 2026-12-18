/* BB0111 R5 — reusable, pure presentation. No API, role, storage or session authority. */
(()=>{'use strict';
 const paths={
  dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  file:'<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4M13 3v6h6M13 3l6 6M11 16l7-7 3 3-7 7-4 1z"/>',
  folder:'<path d="M3 7V5a2 2 0 0 1 2-2h4l3 3h7a2 2 0 0 1 2 2v2M3 7v12a2 2 0 0 0 2 2h13l4-10H7l-4 8"/>',
  check:'<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m9 14 2 2 4-4"/>'
 };
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function render(items,active,act){
  if(!Array.isArray(items)||!items.length||items.length>4||!['tab','mainTab'].includes(act))throw Error('Navigasi tidak sah.');
  return '<nav class="fi-pwa-square-nav no-print" aria-label="Navigasi modul">'+items.map(x=>{
   if(!Object.hasOwn(paths,x.icon))throw Error('Ikon tidak sah.');
   const label=escape(x.label),value=escape(x.value);
   return '<button type="button" class="fi-pwa-square '+(active===x.value?'on':'')+'" data-act="'+act+'" data-value="'+value+'" aria-label="'+value+'" '+(active===x.value?'aria-current="page"':'')+'><svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[x.icon]+'</svg><span>'+label+'</span></button>';
  }).join('')+'</nav>';
 }
 window.FiPWANavigationCore=Object.freeze({render});
})();
