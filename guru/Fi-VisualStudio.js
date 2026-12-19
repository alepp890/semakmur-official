/* SeMAKMUR Published Visual Renderer V1.1. Declarative, bounded design tokens only. */
(function(root){
'use strict';
const DS=root.FiDesignSystem||(typeof require==='function'?require('./Fi-DesignSystem.js'):null);
const ALL='html[data-fi-visual][data-fi-visual] body.dashboard-v7.dashboard-v7';
const PAGE='#page-scroll',QUICK=PAGE+' #home-quicklinks #home-modules';
const A=(selector)=>selector.split('||').map(s=>(s.includes('#fi-v6-app-grid')?ALL.replace(' body',':not([data-fi-pwa-layout]) body'):ALL)+' '+s.trim()).join(',');
const ROLES=[];
function role(id,label,group,selector,edit,flags='bg,fg,border,radius,shadow',extra={}){
 ROLES.push({id,label,group,selector,edit:edit||selector.split('||')[0],flags:flags.split(','),...extra});
}
role('sidebar','Sidebar · latar','Navigasi','#sidebar-container.side-bg','#sidebar-container','bg,border,shadow');
role('navActive','Menu aktif','Navigasi','#sidebar-container #desktop-nav .nav-link.active || #mobile-bottom-nav .bottom-btn.active','#desktop-nav .nav-link.active','bg,fg,border,radius,shadow');
role('navIcon','Ikon navigasi','Navigasi','#sidebar-container #desktop-nav .nav-link :is(svg,i) || #mobile-bottom-nav .bottom-btn :is(i,span)','#desktop-nav .nav-link svg','fg,size');
role('header','Sticky header · latar','Header','.dashboard-main-header || #v4-mobile-head','.dashboard-main-header','bg,border,shadow');
role('brand','SeMAKMUR / Digital Dashboard','Header','.dashboard-main-header .fi-office-header-brand :is(strong,small)','#fi-office-brand','fg,size,weight');
role('brandMark','Logo / inisial S','Header','.dashboard-main-header .fi-office-brand-mark','.fi-office-brand-mark','bg,fg,border,radius,shadow');
role('greeting','Selamat Datang','Header','.dashboard-main-header #greeting-text','#greeting-text','fg,size,weight');
role('teacherName','Nama guru','Header','.dashboard-main-header #header-user-name','#header-user-name','fg,size,weight');
role('headerMeta','Tarikh, masa dan profil','Header','.dashboard-main-header :is(.header-clock strong,.header-clock span,.fi-office-user-name strong,.fi-office-user-name small,.header-icon-button,.fi-office-user) || #v4-mobile-head :is(#v4-header-title,.v4-head-actions button,#v4-back)','.header-clock','fg,size,weight');
role('page','Latar halaman','Halaman','#page-scroll','#page-scroll','bg');
role('breadcrumb','Breadcrumb','Halaman',PAGE+' .bread-label || '+PAGE+' #header-status','.bread-label','fg,size,weight');
role('panels','Panel utama','Panel',PAGE+' #fi-office-grid :is(.right-card,#summary-section) || '+PAGE+' .fi-v6-home-section','#summary-section','bg,border,radius,shadow');
role('panelHeading','Tajuk panel','Panel',PAGE+' :is(.quicklinks-topline h2,.home-summary-title h2,.right-card-head h2,.soft-title,.fi-v6-home-section h2)', '#home-modules-title','fg,size,weight');
role('panelIcon','Ikon tajuk panel','Panel',PAGE+' :is(.right-head-icon,.quick-head-icon)', '.quick-head-icon','bg,fg,border,radius,shadow');
role('panelDivider','Garisan pemisah panel','Panel',PAGE+' :is(.right-card-head,.home-summary-title)', '#summary-section .right-card-head','border');
role('quickBase','Kad pautan aktif · semua','Pautan Pantas',QUICK+' .shortcut-card:not(.shortcut-inactive) || #fi-v6-app-grid .fi-v6-app-button', '#home-modules','bg,border,radius,shadow,pattern');
role('quickInactive','Kad pautan tidak aktif','Pautan Pantas',QUICK+' .shortcut-card.shortcut-inactive', '#home-modules .shortcut-card.shortcut-inactive','bg,border,radius,shadow,pattern',{each:true});
const MODULES=[['kehadiran','Kehadiran'],['erph','e-RPH'],['keberadaan','e-Keberadaan'],['bertugas','Tugasan Mingguan'],['jadual','Jadual Waktu'],['epbd','PBD'],['eopr','Smart e-OPR'],['eminit','Surat'],['manual','Pengurusan'],['jejak','Smart e-Jejak']];
for(const [id,label] of MODULES){
 const card=QUICK+' .shortcut-card[data-module="'+id+'"]',mobile=id==='jadual'?'#fi-v6-app-grid .fi-v6-app-button[onclick="fiV6OpenSchedule()"]':'#fi-v6-app-grid .fi-v6-app-button[data-module="'+id+'"]';
 role('q_'+id,'Kad '+label,'Kad individu',card+' || '+mobile,card,'bg,border,radius,shadow,pattern');
}
role('quickTitle','Tajuk kad pautan','Pautan Pantas',QUICK+' .shortcut-card .shortcut-title || #fi-v6-app-grid .fi-v6-app-button span', '#home-modules .shortcut-title','fg,size,weight');
role('quickDesc','Penerangan kad pautan','Pautan Pantas',QUICK+' .shortcut-card .shortcut-description', '#home-modules .shortcut-description','fg,size,weight');
role('quickIcon','Ikon kad pautan','Pautan Pantas',QUICK+' .shortcut-card .shortcut-icon || #fi-v6-app-grid .fi-v6-app-button i', '#home-modules .shortcut-icon','bg,fg,border,radius,shadow');
role('quickArrow','Butang anak panah','Pautan Pantas',QUICK+' .shortcut-card .shortcut-arrow','#home-modules .shortcut-arrow','bg,fg,border,radius,shadow');
for(const [id,label] of MODULES){
 const card=QUICK+' .shortcut-card[data-module="'+id+'"]',mobile=id==='jadual'?'#fi-v6-app-grid .fi-v6-app-button[onclick="fiV6OpenSchedule()"]':'#fi-v6-app-grid .fi-v6-app-button[data-module="'+id+'"]';
 role('q_'+id+'_title',label+' · tajuk','Tulisan kad individu',card+' .shortcut-title || '+mobile+' span',card+' .shortcut-title','fg,size,weight');
 role('q_'+id+'_desc',label+' · penerangan','Tulisan kad individu',card+' .shortcut-description',card+' .shortcut-description','fg,size,weight');
 role('q_'+id+'_icon',label+' · ikon','Ikon kad individu',card+' .shortcut-icon || '+mobile+' i',card+' .shortcut-icon','bg,fg,border,radius,shadow');
}
role('summaryCard','Kad ringkasan harian','Panel',PAGE+' #home-summary .summary-widget || '+PAGE+' .fi-v6-info-card','#home-summary .summary-widget','bg,border,radius,shadow',{each:true});
role('summaryIcon','Ikon ringkasan harian','Panel',PAGE+' #home-summary .summary-widget .summary-icon','#home-summary .summary-icon','bg,fg,border,radius,shadow');
role('infoCard','Kad maklumat / slot jadual','Panel',PAGE+' #home-summary .class-mini || '+PAGE+' #right-timetable .daily-schedule-card || '+PAGE+' #right-calendar-list .notice-item','.class-mini','bg,border,radius,shadow');
role('statCard','Kad statistik e-Keberadaan','Statistik',PAGE+' #right-keberadaan-stats .kb-dashboard-widget-grid>div','#right-keberadaan-stats .kb-dashboard-widget-grid>div','bg,border,radius,shadow',{each:true});
for(const [i,label] of [[1,'Permohonan'],[2,'Perlu Tindakan'],[3,'Perlu Dokumen'],[4,'Relief Direkod']]){
 const stat=PAGE+' #right-keberadaan-stats .kb-dashboard-widget-grid>div:nth-child('+i+')';
 role('stat'+i,'Ikon · '+label,'Statistik',stat+' i',stat+' i','fg,size');
 role('stat'+i+'Value','Angka · '+label,'Statistik',stat+' strong',stat+' strong','fg,size,weight');
}
role('bodyText','Tulisan kandungan','Tulisan',PAGE+' :is(.status-copy,.summary-content,.schedule-subject,.right-card-body,.fi-v6-info-card,.summary-widget .summary-head h3)', '#home-summary .status-copy','fg,size,weight');
role('mutedText','Tulisan sekunder','Tulisan',PAGE+' :is(.muted-caption,.info-placeholder,.schedule-context,.kb-dash-caption,.schedule-subject span)', '#kb-dash-caption','fg,size,weight');
role('action','Butang tindakan utama','Butang',PAGE+' :is(.fi-office-section-action,.kb-dash-open,.fi-v6-view-link)', '#page-scroll .fi-office-section-action','bg,fg,border,size,weight,radius,shadow',{each:true});
role('footer','Footer / navigasi bawah','Halaman','.app-footer || #mobile-bottom-nav','.app-footer','bg,fg,border,size');

// V2: additional stable visual targets; no new operational elements.
role('navLabel','Label navigasi','Navigasi','#sidebar-container #desktop-nav .nav-link:not(.active) span','#desktop-nav .nav-link:not(.active) span','fg,size,weight');
role('headerAvatar','Avatar pengguna','Header','.fi-office-user-initial || #v4-profile','.fi-office-user-initial','bg,fg,border,radius,shadow,size');
role('headerCalendar','Ikon kalendar header','Header','.dashboard-main-header #bestari-calendar-trigger','#bestari-calendar-trigger','bg,fg,border,radius,shadow,size');
role('hero','Banner selamat datang','Banner','#fi-office-hero','#fi-office-hero','bg,border,radius,shadow');
role('heroTitle','Tajuk banner','Banner','#fi-office-hero h2 || #fi-office-hero h2 em','#fi-office-hero h2','fg,size,weight');
role('heroCaption','Kandungan banner','Banner','#fi-office-hero :is(p,.fi-office-eyebrow)','#fi-office-hero p','fg,size,weight');
role('heroBadge','Badge banner','Banner','#fi-office-hero .fi-office-hero-badges span','#fi-office-hero .fi-office-hero-badges span','bg,fg,border,radius,shadow,size');
role('pwaHero','Banner PWA','PWA','#fi-v6-mobile-home .fi-v6-hero','#fi-v6-mobile-home .fi-v6-hero','bg,border,radius,shadow');
role('statLabel','Label statistik','Statistik',PAGE+' #right-keberadaan-stats .kb-dashboard-widget-grid>div span', '#right-keberadaan-stats .kb-dashboard-widget-grid>div span','fg,size,weight');
for(const [i,label] of [[1,'Kelas Sekarang'],[2,'Relief Hari Ini'],[3,'Tugasan'],[4,'Tindakan Saya']]){
 const x=PAGE+' #home-summary .summary-widget:nth-child('+i+')';
 role('summary'+i,'Kad · '+label,'Ringkasan individu',x,x,'bg,border,radius,shadow');
 role('summary'+i+'Title','Tajuk · '+label,'Ringkasan individu',x+' .summary-head h3',x+' .summary-head h3','fg,size,weight');
}
const BYID=Object.fromEntries(ROLES.map(r=>[r.id,r]));
const LOADERS=[
 ['orbit','Orbit','Cincin beredar'],
 ['wave','Wave','Gelombang lima batang'],
 ['pulse','Pulse','Denyutan berlapis'],
 ['radar','Radar','Sapuan radar'],
 ['halo','Halo','Cincin cahaya berganda'],
 ['matrix','Matrix','Grid blok berirama'],
 ['comet','Comet','Jejak cahaya'],
 ['ribbon','Ribbon','Jalur animasi'],
 ['bubbles','Bubbles','Titik berturutan'],
 ['shimmer','Shimmer','Kilauan premium']
];
const LOADER_IDS=LOADERS.map(x=>x[0]);
const DEFAULT_PALETTE=['#132B3E','#205777','#172E40','#D9E0E7','#F7F5F8'];
const DEFAULT={bg:'inherit',fg:'inherit',border:'inherit',end:'inherit',bgTone:0,fgTone:0,borderTone:0,endTone:0,mode:'inherit',angle:135,stop:100,scroll:0,size:0,weight:0,radius:-1,shadow:'inherit',pattern:'inherit'};
const num=(x,lo,hi,d)=>typeof x==='number'&&Number.isInteger(x)&&x>=lo&&x<=hi?x:d;
const enumValue=(x,a,d)=>a.includes(x)?x:d;
const ref=x=>x==='inherit'||/^f[1-5]$/.test(typeof x==='string'?x:'')?x:DS.inputHex(x)||'inherit';
function normalizeOverride(x,r){
 x=x&&typeof x==='object'?x:{};
 const o={...DEFAULT};
 for(const k of ['bg','fg','border','end'])o[k]=ref(x[k]);
 for(const k of ['bgTone','fgTone','borderTone','endTone'])o[k]=num(x[k],-100,100,0);
 o.mode=enumValue(x.mode,['inherit','solid','gradient','outline'],'inherit');
 o.angle=num(x.angle,0,360,135);o.stop=num(x.stop,0,100,100);o.scroll=num(x.scroll,0,80,0);
 o.size=num(x.size,0,42,0);if(o.size>0&&o.size<10)o.size=10;o.weight=enumValue(x.weight,[0,400,500,600,700,800],0);
 o.radius=num(x.radius,-1,40,-1);
 o.shadow=enumValue(x.shadow,['inherit','none','soft','medium','strong'],'inherit');
 o.pattern=enumValue(x.pattern,['inherit','none','diagonal'],'inherit');
 // Restrict properties by role. Unknown keys, selectors or CSS are ignored.
 if(!r.flags.includes('bg')){Object.assign(o,{bg:'inherit',end:'inherit',bgTone:0,endTone:0,mode:'inherit',angle:135,stop:100,scroll:0});}
 if(!r.flags.includes('fg'))Object.assign(o,{fg:'inherit',fgTone:0});
 if(!r.flags.includes('border'))Object.assign(o,{border:'inherit',borderTone:0});
 for(const k of ['size','weight','radius','shadow','pattern'])if(!r.flags.includes(k))o[k]=DEFAULT[k];
 return o;
}
function hasOverride(o){return Object.keys(DEFAULT).some(k=>o[k]!==DEFAULT[k]);}
function normalize(raw,seed=DEFAULT_PALETTE){
 const d=raw&&typeof raw==='object'?raw:{};
 const palette=Array.from({length:5},(_,i)=>DS.inputHex(d.palette?.[i])||DS.inputHex(seed?.[i])||DEFAULT_PALETTE[i]);
 const overrides={};for(const r of ROLES){const o=normalizeOverride(d.overrides?.[r.id],r);if(hasOverride(o))overrides[r.id]=o;}
 return {schema:2,palette,overrides,loader:enumValue(d.loader,LOADER_IDS,'orbit')};
}
function resolve(color,palette,tone=0){
 if(color==='inherit')return null;
 const value=/^f[1-5]$/.test(color)?palette[+color.slice(1)-1]:DS.inputHex(color);
 return value?DS.mix(value,tone>=0?'#FFFFFF':'#000000',Math.abs(tone)/100):null;
}
function scrollColor(c,n){return n?('color-mix(in srgb,'+c+',white calc('+n+'% * var(--fi-scroll-progress,0)))'):c;}
const shadows={none:'none',soft:'0 3px 10px #17212D14',medium:'0 7px 20px #17212D26',strong:'0 12px 30px #17212D40'};
function styleRules(raw){
 const v=normalize(raw),out=[];
 for(const r of ROLES){
  const o=v.overrides[r.id];if(!o)continue;
  const s=A(r.selector),decl=[],fg=resolve(o.fg,v.palette,o.fgTone),bg=resolve(o.bg,v.palette,o.bgTone),end=resolve(o.end,v.palette,o.endTone),border=resolve(o.border,v.palette,o.borderTone);
  const b=bg&&scrollColor(bg,o.scroll),e=end&&scrollColor(end,o.scroll);
  if(b){if(o.mode==='outline'){decl.push('background:transparent','border:1px solid '+(border||bg));}
   else if(o.mode==='gradient'&&e)decl.push('background:linear-gradient('+o.angle+'deg,'+b+' 0%,'+e+' '+o.stop+'%)');
   else decl.push('background:'+b);
  }
  if(fg)decl.push('color:'+fg);
  if(border)decl.push('border-color:'+border);
  if(o.size){decl.push('font-size:'+o.size+'px');if(r.id==='navIcon')decl.push('width:'+o.size+'px','height:'+o.size+'px');}
  if(o.weight)decl.push('font-weight:'+o.weight);
  if(o.radius>=0)decl.push('border-radius:'+o.radius+'px');
  if(o.shadow!=='inherit')decl.push('box-shadow:'+shadows[o.shadow]);
  if(decl.length)out.push(s+'{'+decl.map(x=>x+'!important;').join('')+'}');
  // Icon SVGs inherit the selected foreground; never redefine their glyph.
  if(fg&&(['navIcon','panelIcon','quickIcon','summaryIcon','stat1','stat2','stat3','stat4','headerMeta'].includes(r.id)||r.id.endsWith('_icon'))){
   const child=r.selector.split('||').map(x=>x.trim()+' :is(svg,i)').join('||');
   out.push(A(child)+'{color:'+fg+'!important;stroke:currentColor!important;}');
  }
  if(r.flags.includes('pattern')&&o.pattern!=='inherit'){
   const sels=r.selector.split('||').map(x=>x.trim()+'::before').join('||');
   out.push(A(sels)+(o.pattern==='none'?'{display:none!important;}':'{display:block!important;content:""!important;position:absolute!important;pointer-events:none!important;top:0!important;right:0!important;width:42%!important;height:76%!important;opacity:.3!important;background:repeating-linear-gradient(135deg,transparent 0 15px,rgba(255,255,255,.35) 16px,transparent 17px)!important;clip-path:polygon(55% 0,100% 0,100% 100%,0 0)!important;}'));
  }
 }
 return out.join('\n');
}
function apply(doc,raw){
 const html=doc.documentElement;
 let style=doc.getElementById('fi-visual-rules');
 if(!style){style=doc.createElement('style');style.id='fi-visual-rules';doc.head.appendChild(style);}
 if(!raw){html.removeAttribute('data-fi-visual');html.dataset.fiLoader='orbit';style.textContent='';return;}
 const v=normalize(raw);html.dataset.fiVisual='1';html.dataset.fiLoader=v.loader;style.textContent=styleRules(v);
}
function art(){return '<div class="fi-load-art" aria-hidden="true">'+Array.from({length:9},(_,i)=>'<span style="--n:'+i+'"></span>').join('')+'</div>';}
function loaderMarkup(id,mini=false){const l=LOADERS.find(x=>x[0]===id)||LOADERS[0];return '<div class="fi-load-stage" data-loader-sample="'+l[0]+'">'+art()+(mini?'':'<strong>SeMAKMUR</strong><small>Menyediakan ruang kerja…</small>')+'</div>';}
function bindPublishedScroll(doc){
 const el=doc.getElementById('page-scroll');if(!el)return;let scheduled=false;const update=()=>{scheduled=false;const d=el.scrollHeight-el.clientHeight;doc.documentElement.style.setProperty('--fi-scroll-progress',String(d>0?Math.min(1,Math.max(0,el.scrollTop/d)):0));};
 const schedule=()=>{if(!scheduled){scheduled=true;requestAnimationFrame(update);}};el.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);update();
}
const api={bindPublishedScroll,ROLES,BYID,LOADERS,LOADER_IDS,DEFAULT,DEFAULT_PALETTE,normalize,normalizeOverride,resolve,styleRules,apply,art,loaderMarkup};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FiVisualStudio=Object.freeze(api);
})(typeof window!=='undefined'?window:globalThis);
