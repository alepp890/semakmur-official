/* SeMAKMUR shared design foundation V1.0. No identity or module data in cache. */
(function(root){
 'use strict';
 const KEY='SEMAKMUR_DESIGN_PUBLISHED_V1',FAMILY='family-custom';
 const HEX=/^#[0-9a-f]{6}$/i;
 const isHex=v=>typeof v==='string'&&HEX.test(v);
 const hex=v=>isHex(v)?v.toUpperCase():null;
 const inputHex=v=>typeof v==='string'?hex(v.trim().replace(/^([0-9a-f]{6})$/i,'#$1')):null;
 const channels=v=>[1,3,5].map(i=>parseInt(v.slice(i,i+2),16));
 function mix(a,b,amount){const aa=channels(a),bb=channels(b);return '#'+aa.map((x,i)=>Math.round(x*(1-amount)+bb[i]*amount).toString(16).padStart(2,'0')).join('').toUpperCase();}
 function lum(v){return channels(v).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0);}
 function contrast(a,b){let x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
 function on(bg){return contrast(bg,'#FFFFFF')>=contrast(bg,'#000000')?'#FFFFFF':'#000000';}
 // Primary, accent, text/button, border, surface. No independent hidden palette.
 function familyColors(values){
  if(!Array.isArray(values)||values.length!==5||!values.every(v=>inputHex(v)))throw Error('Masukkan lima kod HEX lengkap, contoh #173B64.');
  const [a,b,c,d,e]=values.map(inputHex);
  return {sidebar:a,accent:b,text:c,border:d,page:e,heading:c,button:c,surface:mix(e,'#FFFFFF',.88),hero:mix(e,b,.09),onDark:on(a)};
 }
 function familyValues(colors){return ['sidebar','accent','text','border','page'].map(k=>colors[k]);}
 function familyPalette(r){return {main:r.sidebar,secondary:r.accent,soft:mix(r.accent,r.page,.75),accent:r.accent,page:r.page,ink:r.text};}
 function safeGradient(base,target,mode){
  if(mode==='solid')return base;
  const end=mix(base,target,.24),text=on(base);
  return contrast(end,text)>=4.5?'linear-gradient(127deg,'+base+','+end+')':base;
 }
 function familyVars(r){
  const [a,b,c,d,e]=familyValues(r),q=[a,b,c,mix(a,b,.48)];
  const surface=r.surface,ink=contrast(c,surface)>=4.5?c:on(surface);
  const vars={'--fi-color-1':a,'--fi-color-2':b,'--fi-color-3':c,'--fi-color-4':d,'--fi-color-5':e,'--fi-surface':surface,'--fi-ink':ink,'--fi-on-1':on(a),'--fi-on-2':on(b),'--fi-on-3':on(c),'--fi-on-surface':on(surface),'--fi-muted':mix(ink,surface,.25),'--fi-accent-soft':mix(b,surface,.88),'--fi-primary-soft':mix(a,surface,.9)};
  q.forEach((v,i)=>{vars['--fi-card-'+(i+1)]=v;vars['--fi-on-card-'+(i+1)]=on(v);});
  return vars;
 }
 function readCache(storage){
  try{const env=JSON.parse(storage.getItem(KEY)||'null');if(env?.schema!==1||!env.config||typeof env.config!=='object'||!isHex(env.config.colors?.sidebar)||!Array.isArray(env.config.order))return null;return env.config;}catch(e){return null;}
 }
 function saveCache(storage,config){try{storage.setItem(KEY,JSON.stringify({schema:1,config}));return true;}catch(e){return false;}}
 function applyFamily(doc,config){
  const html=doc.documentElement,enabled=config.theme===FAMILY;
  if(!enabled){delete html.dataset.fiFamily;return;}
  html.dataset.fiFamily='1';
  Object.entries(familyVars(config.colors)).forEach(([k,v])=>html.style.setProperty(k,v));
  const fs=config.fontSizes||{};
  for(const [k,def] of Object.entries({body:13,heading:16,metric:26,button:12}))html.style.setProperty('--fi-size-'+k,(Number.isInteger(fs[k])?fs[k]:def)+'px');
 }
 function startup(cache,base,normalize){
  // Ignore stale SDK cache while a confirmed local publication exists; only a
  // server snapshot may replace it. First device can fall back after deadline.
  let current=normalize(cache||base),confirmed=!!cache,pending=!cache,candidate=null;
  return {
   current:()=>current,pending:()=>pending,
   snapshot(raw,fromCache){
    if(fromCache){if(!confirmed&&raw)candidate=normalize(raw);return {apply:false,confirmed:false};}
    current=normalize(raw||base);confirmed=true;pending=false;candidate=null;return {apply:true,confirmed:true,config:current};
   },
   fallback(){if(!pending)return {apply:false};pending=false;if(candidate)current=candidate;candidate=null;return {apply:true,config:current,confirmed:false};},
   publish(raw){current=normalize(raw);confirmed=true;pending=false;candidate=null;return current;}
  };
 }
 const api={KEY,FAMILY,isHex,inputHex,mix,contrast,on,familyColors,familyValues,familyPalette,familyVars,safeGradient,readCache,saveCache,applyFamily,startup};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.FiDesignSystem=Object.freeze(api);
})(typeof window!=='undefined'?window:globalThis);
