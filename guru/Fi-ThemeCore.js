/* BB0114 PFM — device-local display preferences only. No auth, API, grants or personal data. */
(function(root){
 'use strict';
 const KEY='SEMAKMUR_PFM_VIEW_V1',THEMES=['light','dark','system'],LAYOUTS=['visual','classic','standard','compact'];
 const defaults=Object.freeze({theme:'light',layout:'visual'});
 const normalize=v=>({theme:THEMES.includes(v?.theme)?v.theme:defaults.theme,layout:LAYOUTS.includes(v?.layout)?v.layout:defaults.layout});
 let prefs=normalize(null),persisted=true;
 function read(){
  try{prefs=normalize(JSON.parse(root.localStorage.getItem(KEY)||'null'));persisted=true;}
  catch(e){prefs=normalize(null);persisted=false;}
  return get();
 }
 function get(){return {...prefs};}
 function set(patch){
  prefs=normalize({...prefs,...patch});
  try{root.localStorage.setItem(KEY,JSON.stringify(prefs));persisted=true;}catch(e){persisted=false;}
  emit();return {preferences:get(),persisted};
 }
 function ownDesktop(){return root.matchMedia('(min-width:768px)').matches;}
 function desktop(){
  // Embedded modules follow the dashboard viewport. No messages across origins.
  try{if(root.parent!==root && root.parent.document.documentElement.hasAttribute('data-fi-pfm-dashboard'))return root.parent.matchMedia('(min-width:768px)').matches;}catch(e){}
  return ownDesktop();
 }
 function effectiveTheme(){return prefs.theme==='system'?(root.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):prefs.theme;}
 const modules=['hem','koku','erph','opr','efail','profil','jejak','jadual','kehadiran','keberadaan','relief','tugasan'];
 function ensureDarkAdapter(html){
  const id=html.getAttribute('data-fi-pfm-module');
  if(!modules.includes(id)||!root.document.head||root.document.getElementById('fi-pfm-legacy-dark'))return;
  const link=root.document.createElement('link');link.id='fi-pfm-legacy-dark';link.rel='stylesheet';link.href='../Fi-PFMLegacyDark-'+id+'.css?v=BB0114';link.media='screen';root.document.head.appendChild(link);
 }
 function apply(){
  const html=root.document.documentElement;
  if(!html.hasAttribute('data-fi-pfm-module'))return;
  if(desktop()){html.setAttribute('data-fi-pfm-active','');html.setAttribute('data-fi-pfm-theme',effectiveTheme());if(effectiveTheme()==='dark')ensureDarkAdapter(html);}
  else{html.removeAttribute('data-fi-pfm-active');html.removeAttribute('data-fi-pfm-theme');}
 }
 function emit(){apply();root.dispatchEvent(new root.CustomEvent('fi-pfm-preferences',{detail:get()}));}
 function listenMedia(win,query,fn){
  try{const m=win.matchMedia(query);if(m.addEventListener)m.addEventListener('change',fn);else m.addListener?.(fn);}catch(e){}
 }
 read();
 // If storage is denied, an embedded module can still use its same-origin parent's in-memory preferences.
 try{if(root.parent!==root&&root.parent.document.documentElement.hasAttribute('data-fi-pfm-dashboard')&&root.parent.FiThemeCore){
  prefs=normalize(root.parent.FiThemeCore.get());
  const sync=()=>{prefs=normalize(root.parent.FiThemeCore.get());apply();};
  root.parent.addEventListener('fi-pfm-preferences',sync);
  const cleanParent=()=>root.parent.removeEventListener('fi-pfm-preferences',sync);
  root.addEventListener('pagehide',e=>{if(!e.persisted)cleanParent();});
  // Parent resize listener is cleaned up when its child navigates.
  const parentMql=root.parent.matchMedia('(min-width:768px)');
  if(parentMql.addEventListener){parentMql.addEventListener('change',apply);root.addEventListener('pagehide',e=>{if(!e.persisted)parentMql.removeEventListener('change',apply);});}
 }}catch(e){}
 root.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){read();emit();}});
 listenMedia(root,'(min-width:768px)',apply);
 listenMedia(root,'(prefers-color-scheme: dark)',apply);
 root.addEventListener('pageshow',()=>{read();try{if(root.parent!==root&&root.parent.document.documentElement.hasAttribute('data-fi-pfm-dashboard')&&root.parent.FiThemeCore)prefs=normalize(root.parent.FiThemeCore.get());}catch(e){}emit();});
 root.FiThemeCore=Object.freeze({KEY,get,set,normalize,desktop,effectiveTheme,apply,defaults});
 apply();
})(window);
