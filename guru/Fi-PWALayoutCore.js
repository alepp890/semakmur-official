/* BB0114 — one DOM; opt-in PWA layouts. Visual is the untouched legacy cascade. */
(function(root){
 'use strict';
 const html=root.document.documentElement;
 if(!html.hasAttribute('data-fi-pfm-dashboard')||!root.FiThemeCore)return;
 const media=root.matchMedia('(max-width:767px)');
 function apply(){
  const layout=root.FiThemeCore.get().layout;
  if(media.matches&&['classic','standard','compact'].includes(layout))html.setAttribute('data-fi-pwa-layout',layout);
  else html.removeAttribute('data-fi-pwa-layout');
 }
 if(media.addEventListener)media.addEventListener('change',apply);else media.addListener?.(apply);
 root.addEventListener('fi-pfm-preferences',apply);
 root.addEventListener('pageshow',apply);
 apply();
})(window);
