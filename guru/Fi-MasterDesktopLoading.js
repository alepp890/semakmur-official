/* MASTER Desktop Loading CORE — HEM pilot. No network or authority changes. */
(()=>{'use strict';
const desktop=()=>window.matchMedia('(min-width:768px)').matches;
const logo=new URL('../assets/branding/symbol-semakmur.png',document.currentScript.src).href;
const active=new WeakMap();
function show(host,mode,message){if(!desktop()||!host)return ()=>{};let state=active.get(host);if(!state){const el=document.createElement('div');el.className='fi-master-load';el.setAttribute('role','status');el.setAttribute('aria-live','polite');el.innerHTML='<div class="fi-master-load-card"><div class="fi-master-load-mark"><img alt=""><i></i></div><strong></strong><small>Sila tunggu sebentar</small></div>';el.querySelector('img').src=logo;host.append(el);state={el,refs:0};active.set(host,state);}state.refs++;state.el.dataset.mode=mode;state.el.querySelector('strong').textContent=message;let done=false;return ()=>{if(done)return;done=true;if(--state.refs===0){state.el.remove();active.delete(host);}};}
window.FiMasterDesktopLoading=Object.freeze({show});
})();
