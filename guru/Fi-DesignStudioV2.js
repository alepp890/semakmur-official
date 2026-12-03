/* SeMAKMUR Visual Studio V2.0 — design only, no module API/write. */
(function(root){
'use strict';
const DS=root.FiDesignSystem||(typeof require==='function'?require('./Fi-DesignSystem.js'):null);
const VS=root.FiVisualStudio||(typeof require==='function'?require('./Fi-VisualStudio.js'):null);
const PALETTES=root.FiStudioPalettes||(typeof require==='function'?require('./Fi-StudioPalettes.js'):[]);
const ICONS=root.FiStudioIcons||(typeof require==='function'?require('./Fi-StudioIcons.js'):{});
const SCHEMA=3,DEFAULT_PALETTE=['#071B2B','#167D8D','#B9E4E8','#EEEEEE'],OLIVE=['#587529','#71951E','#EDDA5E','#EDDA5E'];
const WIDGETS=['hero','quicklinks','summary','timetable','announcements','keberadaan','calendar'];
const NAVS=['left','right','top','tabs','dock'];
// Each template has an independent composition, navigation, typography density,
// card treatment and default layout. All use the original seven widgets.
const TEMPLATES=[
 ['executive','Executive','Korporat · menu kiri','left',4,'mix','soft',16,122,'hero,quicklinks,summary,timetable,keberadaan,announcements,calendar',[12,12,12,6,6,6,6],true,3],
 ['aqua','Aqua Executive','Kad terang & gelap · menu kiri','left',5,'alternate','compact',15,104,'hero,quicklinks,summary,timetable,keberadaan,announcements,calendar',[12,12,12,6,6,6,6],true,3],
 ['right','Right Navigator','Menu berlabel di kanan','right',4,'tint','wide',18,122,'summary,quicklinks,timetable,keberadaan,calendar,announcements,hero',[12,12,12,6,6,6,6],false,3],
 ['top','Top Navigation','Menu mendatar · kad berwarna','top',5,'dark','compact',12,110,'quicklinks,summary,timetable,keberadaan,announcements,calendar,hero',[12,12,12,6,6,6,6],false,3],
 ['dock','Floating Dock','Navigasi bawah terapung','dock',4,'glass','soft',22,124,'hero,quicklinks,summary,keberadaan,timetable,calendar,announcements',[12,12,12,6,6,6,6],true,3],
 ['bento','Bento Grid','Kad berselang dan panel 8/4','left',3,'bento','soft',20,130,'hero,summary,quicklinks,timetable,keberadaan,calendar,announcements',[12,8,4,8,6,4,6],true,2],
 ['minimal','Minimalist','Putih, rata, ruang lapang','top',4,'white','flat',6,100,'quicklinks,timetable,keberadaan,summary,announcements,calendar,hero',[12,12,12,6,6,6,6],false,3],
 ['glass','Glass Premium','Permukaan kaca & cahaya lembut','right',4,'glass','soft',24,138,'hero,quicklinks,summary,calendar,announcements,timetable,keberadaan',[12,12,12,6,6,6,6],true,3],
 ['command','Command Center','Statistik dan jadual di hadapan','left',6,'dark','dense',8,96,'keberadaan,timetable,summary,quicklinks,calendar,announcements,hero',[12,12,12,8,6,4,6],false,4],
 ['workspace','Workspace','Navigasi tab · modul sebagai fokus','tabs',4,'white','flat',10,112,'quicklinks,summary,announcements,calendar,timetable,keberadaan,hero',[12,12,12,6,6,6,6],false,3],
 ['ribbon','Modern Ribbon','Banner besar dan kad aksen','top',4,'accent','soft',16,125,'hero,quicklinks,summary,calendar,announcements,timetable,keberadaan',[12,12,12,6,6,6,6],true,3],
 ['material','Material','Kad putih berlapis · rail ikon','left',4,'white','elevated',14,124,'quicklinks,summary,hero,timetable,keberadaan,announcements,calendar',[12,12,12,6,6,6,6],true,3],
 ['split','Split Screen','Modul kiri, ringkasan kanan','right',3,'alternate','compact',12,105,'quicklinks,summary,timetable,keberadaan,announcements,calendar,hero',[12,8,4,6,6,6,6],false,2],
 ['compact','Compact Office','Ruang maksimum dan kad rendah','left',6,'tint','dense',8,85,'quicklinks,summary,timetable,keberadaan,calendar,announcements,hero',[12,12,12,6,6,6,6],false,4],
 ['soft','Soft Modern','Tona pastel dan bucu lembut','right',5,'tint','soft',26,128,'hero,summary,quicklinks,calendar,timetable,keberadaan,announcements',[12,12,12,6,6,6,6],true,3],
 ['mono','Monochrome','Satu tona utama dan aksen halus','tabs',4,'mono','flat',5,110,'quicklinks,timetable,summary,keberadaan,announcements,calendar,hero',[12,12,12,12,6,6,6],false,3],
 ['dynamic','Dynamic Grid','Grid fleksibel, ringkasan di awal','dock',5,'bento','compact',14,105,'summary,quicklinks,keberadaan,timetable,calendar,announcements,hero',[12,12,12,6,6,6,6],false,4],
 ['dark','Dark Premium','Dashboard malam yang elegan','left',4,'dark','soft',18,130,'hero,quicklinks,summary,keberadaan,timetable,announcements,calendar',[12,12,12,6,6,6,6],true,3],
 ['editorial','Editorial','Portal informasi · fokus pengumuman','top',4,'white','flat',4,110,'hero,announcements,calendar,quicklinks,summary,timetable,keberadaan',[12,12,12,6,8,6,4],true,3],
 ['pro','Dashboard Pro','Menu kiri berlabel · grid 5 kolum','left',5,'accent','wide',12,110,'hero,summary,timetable,keberadaan,quicklinks,announcements,calendar',[12,12,12,8,6,4,6],true,3]
].map(([id,name,description,nav,columns,card,density,radius,height,order,widths,hero,pwaColumns])=>({id,name,description,nav,columns,card,density,radius,height,order:order.split(','),widths:Object.fromEntries(WIDGETS.map((k,i)=>[k,widths[i]])),hero,pwaColumns}));
const TM=Object.fromEntries(TEMPLATES.map(t=>[t.id,t]));
const MODULES=['kehadiran','erph','keberadaan','bertugas','jadual','epbd','eopr','eminit','manual','jejak','relief'];
const ML=['Kehadiran','e-RPH','e-Keberadaan','Tugasan Mingguan','Jadual Waktu','PBD','Smart e-OPR','Surat','Pengurusan','Smart e-Jejak','e-Relief'];
const TARGETS={};
function target(id,label,selector,icon){TARGETS[id]={id,label,selector,icon};}
MODULES.forEach((id,i)=>target('module_'+id,'Modul · '+ML[i], '#home-modules .shortcut-card[data-module="'+id+'"] .shortcut-icon, #fi-v15-mobile-category .shortcut-card[data-module="'+id+'"] .shortcut-icon, #fi-v6-app-grid .fi-v6-app-button[data-module="'+id+'"] > i'+(id==='jadual'?', #fi-v6-app-grid .fi-v6-app-button[onclick="fiV6OpenSchedule()"] > i':''),['users','book-open','files','clipboard-list','calendar-days','chart-no-axes-column','file-text','mail','settings','calendar-check','user-round-check'][i]));
[['laman_utama','Laman Utama','house'],['pentadbiran','Pentadbiran','building'],['kurikulum','Kurikulum','book-open'],['hem','Hal Ehwal Murid','users'],['kokurikulum','Kokurikulum','trophy'],['lain_lain','Lain-lain','grid-2x2']].forEach(([id,label,icon])=>target('nav_'+id,'Menu · '+label,'#desktop-nav .nav-link[data-page="'+id+'"]',icon));
target('nav_design','Menu · Reka Bentuk','#fi-office-settings-link','palette');
target('section_quick','Panel · Pautan Pantas','#home-quicklinks .quick-head-icon','zap');
target('section_summary','Panel · Ringkasan Harian','#summary-section .right-head-icon','chart-no-axes-column');
target('section_timetable','Panel · Jadual Waktu','#right-timetable .right-head-icon','calendar-days');
target('section_stats','Panel · Statistik','#right-keberadaan-stats .right-head-icon','clipboard-list');
target('section_news','Panel · Pengumuman','#right-announcements .right-head-icon','bell');
target('section_calendar','Panel · Takwim','#right-calendar-panel .right-head-icon','calendar-days');
['Kelas Sekarang','Relief Hari Ini','Tugasan','Tindakan Saya'].forEach((l,i)=>target('summary_'+(i+1),'Ringkasan · '+l,'#home-summary .summary-widget:nth-child('+(i+1)+') .summary-icon',['calendar-check','calendar-clock','users','file-text'][i]));
['Permohonan','Perlu Tindakan','Perlu Dokumen','Relief Direkod'].forEach((l,i)=>target('stat_'+(i+1),'Statistik · '+l,'#right-keberadaan-stats .kb-dashboard-widget-grid>div:nth-child('+(i+1)+') i',['file-text','bell','file-warning','clipboard-check'][i]));
const SIZE_ROLES=VS.ROLES.filter(r=>r.flags.includes('bg')&&!['page','sidebar','header','footer','navActive'].includes(r.id)).map(r=>r.id);
const byIcon=Object.fromEntries(Object.values(ICONS).flatMap(i=>[i.id,...i.aliases].map(k=>[k,i.id])));
const iconId=s=>typeof s==='string'&&has(byIcon,s)?byIcon[s]:null;
const has=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const int=(x,min,max,d)=>Number.isInteger(x)&&x>=min&&x<=max?x:d;
const clone=x=>JSON.parse(JSON.stringify(x));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function palette(values){return Array.from({length:4},(_,i)=>DS.inputHex(values?.[i])||DEFAULT_PALETTE[i]);}
function studio(raw){
 if(!raw||raw.schema!==SCHEMA||!has(TM,raw.template))return null;
 const t=TM[raw.template],icons={},dims={};
 for(const k of Object.keys(TARGETS)){const item=raw.icons?.[k];const id=iconId(item?.id);if(id)icons[k]={id,size:int(item.size,12,40,22),stroke:int(item.stroke,1,4,2),color:DS.inputHex(item.color)||'inherit'};}
 for(const k of SIZE_ROLES){const x=raw.dims?.[k];if(x&&typeof x==='object'){const h=int(x.h,0,420,0),w=int(x.w,0,360,0),p=int(x.p,0,40,0);if(h||w||p)dims[k]={h,w,p};}}
 return {schema:SCHEMA,template:t.id,nav:NAVS.includes(raw.nav)?raw.nav:t.nav,columns:int(raw.columns,2,6,t.columns),pwaColumns:int(raw.pwaColumns,2,4,t.pwaColumns),cardHeight:int(raw.cardHeight,80,240,t.height),icons,dims};
}
const luma=c=>DS.contrast(c,'#000000');
function tokens(colors,t){
 const p=palette(colors),sorted=[...p].sort((a,b)=>luma(a)-luma(b)),d=sorted[0],hi=sorted[3];
 const primary=DS.contrast(d,'#FFFFFF')<4.5?DS.mix(d,'#000000',.62):d;
 const accent=[...p].sort((a,b)=>{const c=x=>{const v=[1,3,5].map(i=>parseInt(x.slice(i,i+2),16));return Math.max(...v)-Math.min(...v);};return (c(b)+Math.min(DS.contrast(b,hi),6)*9)-(c(a)+Math.min(DS.contrast(a,hi),6)*9)})[0];
 const button=DS.contrast(accent,'#FFFFFF')>=4.5?accent:DS.mix(accent,'#000000',.34);
 const dark=t?.id==='dark', surface=dark?DS.mix(primary,'#FFFFFF',.12):DS.mix(hi,'#FFFFFF',.90);
 const page=dark?DS.mix(primary,'#000000',.14):DS.mix(hi,'#FFFFFF',.68);
 const ink=dark?'#FFFFFF':DS.contrast(primary,surface)>=4.5?primary:'#17212D';
 const tint=dark?DS.mix(primary,sorted[2],.22):DS.mix(sorted[2],'#FFFFFF',.53);
 const border=dark?DS.mix(primary,'#FFFFFF',.23):DS.mix(sorted[2],'#FFFFFF',.70);
 return {primary,accent,button,surface,page,ink,tint,border,highlight:sorted[2],other:sorted[1],p,dark};
}
function templateVisual(template,colors,loader='orbit'){
 const t=TM[template]||TM.aqua,z=tokens(colors,t),p=[...z.p,z.surface],o={};
 const add=(k,x)=>{if(VS.BYID[k])o[k]=x;},bg=(c,extra={})=>({bg:c,mode:'solid',radius:t.radius,...extra}),fg=(color,size,weight)=>({fg:color,...(size?{size}:{}),...(weight?{weight}:{})});
 const white='#FFFFFF',dark=z.primary,button=z.button,ink=z.ink;
 const on=c=>DS.on(c);
 add('sidebar',bg(dark,{shadow:'none',border:z.border}));add('navActive',bg(button,{fg:on(button),radius:Math.min(t.radius,15)}));add('navIcon',fg(on(dark),22));add('navLabel',fg(on(dark),13,600));
 add('header',bg(z.surface,{shadow:'none',border:z.border}));['brand','greeting','teacherName','headerMeta'].forEach(k=>add(k,fg(ink,k==='teacherName'?18:14,700)));
 add('brandMark',bg(button,{fg:on(button),radius:Math.min(t.radius,15)}));add('headerAvatar',bg(button,{fg:on(button)}));add('headerCalendar',bg(z.tint,{fg:on(z.tint)}));
 add('page',bg(z.page));add('breadcrumb',fg(ink,13,600));add('panels',bg(z.surface,{border:z.border,shadow:t.density==='flat'?'none':t.density==='elevated'?'medium':'soft'}));add('panelHeading',fg(ink,t.density==='dense'?15:17,700));add('panelIcon',bg(z.tint,{fg:on(z.tint),radius:Math.min(t.radius,12),shadow:'none'}));add('panelDivider',{border:z.border});
 add('hero',bg(dark,{mode:'gradient',end:DS.contrast(button,on(dark))>=4.5?button:dark,angle:112,shadow:'none'}));add('heroTitle',fg(on(dark),24,800));add('heroCaption',fg(on(dark),13,500));add('heroBadge',bg(z.tint,{fg:on(z.tint),radius:12}));
 const cardStyles={mix:[dark,button,z.tint,z.surface],alternate:[dark,z.surface,button,z.surface],tint:[z.tint,z.surface,DS.mix(z.accent,'#FFFFFF',.73),z.surface],dark:[dark,button,dark,button],glass:[z.surface,z.tint,z.surface,z.tint],bento:[button,z.tint,z.surface,dark],white:[z.surface,z.surface,z.surface,z.surface],accent:[button,z.tint,z.surface,z.other],mono:[z.tint,z.tint,z.tint,z.tint]}[t.card];
 const gradient=t.card==='dark'||t.card==='accent'||t.card==='mix';
 const baseBg=cardStyles[0];add('quickBase',bg(baseBg,{border:z.border,shadow:t.density==='flat'?'none':'soft',pattern:'none'}));add('quickTitle',fg(on(baseBg),15,700));add('quickDesc',fg(on(baseBg),13,500));add('quickArrow',bg(z.highlight,{fg:on(z.highlight),radius:20,shadow:'none'}));add('quickIcon',bg(z.tint,{fg:on(z.tint),radius:Math.min(t.radius,12),size:22}));
 MODULES.forEach((id,i)=>{if(!VS.BYID['q_'+id])return;const c=cardStyles[i%cardStyles.length],inactive=false,base=inactive?DS.mix(z.surface,z.border,.5):c;let end=DS.mix(base,button,.24);const text=DS.on(base);if(DS.contrast(end,text)<4.5)end=base;
 add('q_'+id,bg(base,{border:z.border,shadow:t.density==='flat'?'none':'soft',mode:gradient&&!inactive?'gradient':'solid',end:gradient&&!inactive?end:'inherit',angle:i%2?145:110,pattern:'none'}));
 add('q_'+id+'_title',fg(text,15,700));add('q_'+id+'_desc',fg(text,13,500));add('q_'+id+'_icon',bg(inactive?z.border:z.tint,{fg:on(inactive?z.border:z.tint),radius:Math.min(t.radius,12),shadow:'none'}));});
 add('quickInactive',bg(DS.mix(z.surface,z.border,.50),{shadow:'none',border:z.border,pattern:'none'}));
 add('summaryCard',bg(z.surface,{border:z.border,shadow:t.density==='flat'?'none':'soft'}));add('summaryIcon',bg(button,{fg:on(button),radius:Math.min(t.radius,12)}));add('infoCard',bg(z.surface,{border:z.border,shadow:'none'}));
 for(let i=1;i<=4;i++){let b=(t.id==='aqua'||t.card==='tint'||t.card==='bento')&&i%2?z.tint:z.surface;add('summary'+i,bg(b,{border:z.border,shadow:t.density==='flat'?'none':'soft'}));add('summary'+i+'Title',fg(on(b),15,700));}
 add('statCard',bg(z.surface,{border:z.border,shadow:'none'}));add('statLabel',fg(ink,13,700));add('bodyText',fg(ink,13,500));add('mutedText',fg(ink,13,400));add('action',bg(button,{fg:on(button),size:13,weight:700,radius:Math.min(t.radius,13),shadow:'none',border:button}));add('footer',bg(dark,{fg:on(dark),border:z.border}));add('pwaHero',bg(dark,{mode:'gradient',end:button,angle:110}));return VS.normalize({schema:2,palette:p,overrides:o,loader});
}
function colorsFor(v,template){let c=tokens(v,TM[template]);return DS.familyColors([c.primary,c.accent,c.ink,c.border,c.page]);}
function selectTemplate(cfg,id,colors,keepLayout=false){
 if(!has(TM,id))throw Error('Template tidak dikenali.');const t=TM[id];
 const p=palette(colors||cfg?.visual?.palette||DEFAULT_PALETTE),old=studio(cfg.studio),load=cfg.visual?.loader||'orbit';
 cfg.studio=studio({schema:3,template:id,...(keepLayout&&old?{nav:old.nav,columns:old.columns,pwaColumns:old.pwaColumns,cardHeight:old.cardHeight}:{}),icons:old?.icons||{},dims:{}});
 cfg.theme=DS.FAMILY;cfg.style='solid';cfg.colors=colorsFor(p,id);cfg.visual=templateVisual(id,p,load);cfg.fontSizes={body:13,heading:17,metric:26,button:13};
 if(!keepLayout){cfg.order=[...t.order];cfg.widths={...t.widths};cfg.hidden=t.hero?[]:['hero'];}
 return cfg;
}
function repalette(cfg,colors){
 const p=palette(colors),st=studio(cfg.studio);
 if(!st)return selectTemplate(cfg,'aqua',p);
 const old=templateVisual(st.template,cfg.visual?.palette),actual=VS.normalize(cfg.visual),next=templateVisual(st.template,p,actual.loader);
 // Preserve fields explicitly edited after template selection, including HEX
 // and family references; unchanged template defaults are recolored.
 for(const r of VS.ROLES){const prev=VS.normalizeOverride(old.overrides[r.id],r),curr=VS.normalizeOverride(actual.overrides[r.id],r),fresh=VS.normalizeOverride(next.overrides[r.id],r);
  for(const k of Object.keys(VS.DEFAULT))if(curr[k]!==prev[k])fresh[k]=curr[k];
  next.overrides[r.id]=fresh;
 }
 cfg.visual=VS.normalize(next);cfg.colors=colorsFor(p,st.template);return cfg;
}
function applyTypography(cfg,group,value){
 if(!cfg?.studio)return;
 const roles={body:['bodyText','mutedText','breadcrumb','headerMeta','heroCaption','quickDesc','statLabel','navLabel','footer','heroBadge',...MODULES.map(m=>'q_'+m+'_desc')],heading:['panelHeading','greeting','teacherName','brand','heroTitle','quickTitle',...MODULES.map(m=>'q_'+m+'_title'),...Array.from({length:4},(_,i)=>'summary'+(i+1)+'Title')],metric:Array.from({length:4},(_,i)=>'stat'+(i+1)+'Value'),button:['action']};
 if(!has(roles,group))return;
 for(const id of roles[group]){const r=VS.BYID[id];if(r)cfg.visual.overrides[id]=VS.normalizeOverride({...cfg.visual.overrides[id],size:value},r);}
}
function resetElement(cfg,id){
 if(!cfg?.studio)return false;const v=templateVisual(cfg.studio.template,cfg.visual.palette,cfg.visual.loader);if(v.overrides[id])cfg.visual.overrides[id]=clone(v.overrides[id]);else delete cfg.visual.overrides[id];delete cfg.studio.dims[id];const groups={quickBase:'',quickTitle:'_title',quickDesc:'_desc',quickIcon:'_icon'};if(has(groups,id))for(const m of MODULES){const k='q_'+m+groups[id];if(v.overrides[k])cfg.visual.overrides[k]=clone(v.overrides[k]);else delete cfg.visual.overrides[k];delete cfg.studio.dims[k];}return true;
}
function propagate(cfg,id,key,value){
 if(!cfg?.studio)return;const all={quickBase:'q_',quickTitle:'_title',quickDesc:'_desc',quickIcon:'_icon'};if(!has(all,id))return;
 for(const m of MODULES){const k=id==='quickBase'?'q_'+m:'q_'+m+all[id],r=VS.BYID[k];if(r)cfg.visual.overrides[k]=VS.normalizeOverride({...cfg.visual.overrides[k],[key]:value},r);}
}
function svgMarkup(id,stroke=2){const item=ICONS[iconId(id)];if(!item)return '';const tags=item.nodes.map(([tag,attr])=>'<'+tag+' '+Object.entries(attr).filter(([k])=>/^(d|x|y|x1|x2|y1|y2|cx|cy|r|rx|ry|width|height|points|transform|stroke-dasharray|fill)$/.test(k)).map(([k,v])=>k+'="'+esc(v)+'"').join(' ')+'/>').join('');return '<svg class="fi-v2-custom-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+int(stroke,1,4,2)+'" stroke-linecap="round" stroke-linejoin="round">'+tags+'</svg>';}
let liveIcons={},observer=null,scheduled=false;
function renderIcons(doc,icons){if(!doc?.querySelectorAll)return;
 for(const [id,t] of Object.entries(TARGETS)){const val=icons[id];for(const el of doc.querySelectorAll(t.selector)){
   const prev=el.querySelector(':scope > svg.fi-v2-custom-icon'),key=val?JSON.stringify(val):'';
   if(!val){if(prev)prev.remove();el.removeAttribute('data-fi-v2-icon');el.style.removeProperty('--fi-v2-glyph-size');el.style.removeProperty('--fi-v2-glyph-color');continue;}
   if(prev&&el.dataset.fiV2Icon===key)continue;if(prev)prev.remove();
   const tmp=doc.createElement('template');tmp.innerHTML=svgMarkup(val.id,val.stroke);const svg=tmp.content.firstElementChild;if(!svg)continue;
   el.prepend(svg);el.dataset.fiV2Icon=key;el.style.setProperty('--fi-v2-glyph-size',val.size+'px');if(val.color!=='inherit')el.style.setProperty('--fi-v2-glyph-color',val.color);else el.style.removeProperty('--fi-v2-glyph-color');
 }}
}
function apply(doc,cfg){
 const html=doc.documentElement,st=studio(cfg?.studio),styleId='fi-v2-sizing';let style=doc.getElementById(styleId);
 if(!st){delete html.dataset.fiStudio;delete html.dataset.fiStudioNav;delete html.dataset.fiStudioDensity;delete html.dataset.fiStudioCard;delete html.dataset.fiStudioDark;if(style)style.textContent='';liveIcons={};renderIcons(doc,{});return;}
 const t=TM[st.template],z=tokens(cfg.visual?.palette,t);
 Object.assign(html.dataset,{fiStudio:st.template,fiStudioNav:st.nav,fiStudioDensity:t.density,fiStudioCard:t.card,fiStudioDark:String(z.dark)});
 for(const [k,v] of Object.entries({...z,cols:st.columns,pwaCols:st.pwaColumns,cardH:st.cardHeight+'px',radius:t.radius+'px'})){if(typeof v==='string'||typeof v==='number')html.style.setProperty('--sv-'+k,v);}
 if(!style){style=doc.createElement('style');style.id=styleId;doc.head.appendChild(style);}
 const rules=[];for(const [id,s] of Object.entries(st.dims)){
  const role=VS.BYID[id];if(!role)continue;const sel=role.selector.split('||').map(x=>'html[data-fi-studio][data-fi-studio][data-fi-studio][data-fi-visual] body.dashboard-v7.dashboard-v7 '+x.trim()).join(',');let d='';if(s.h)d+='min-height:'+s.h+'px!important;';if(s.w)d+='width:min(100%,'+s.w+'px)!important;';if(s.p)d+='padding:'+s.p+'px!important;';if(d)rules.push(sel+'{'+d+'}');}
 style.textContent=rules.join('\n');
 liveIcons=st.icons;renderIcons(doc,liveIcons);
 if(!observer&&root.MutationObserver&&doc.body){observer=new root.MutationObserver(()=>{if(scheduled)return;scheduled=true;(root.requestAnimationFrame||root.setTimeout)(()=>{scheduled=false;renderIcons(doc,liveIcons);});});observer.observe(doc.body,{childList:true,subtree:true});}
}
const iconGroups=[
 ['Pendidikan','sekolah guru murid kelas belajar pendidikan','school|book|notebook|graduation|library|pencil|presentation|backpack|calculator|ruler|pen-tool'],
 ['Navigasi','menu arah halaman rumah','arrow|chevron|menu|house|home|compass|navigation|panel|layout|grid|map-pin|route'],
 ['Pengguna','guru murid staf orang profil keluarga','user|person|contact|group|baby|accessibility|id-card|fingerprint|handshake'],
 ['Dokumen','surat laporan fail folder rekod borang','file|folder|clipboard|paperclip|stamp|receipt|printer|notepad|scroll|archive|signature'],
 ['Masa & Kehadiran','hari tarikh masa jadual waktu hadir imbas','calendar|clock|timer|alarm|hourglass|scan|qr-code|check|history'],
 ['Statistik','graf carta analisis data trend markah','chart|graph|activity|trending|sigma|percent|calculator|database|table|list'],
 ['Kokurikulum','sukan permainan kelab pertandingan hadiah muzik','trophy|medal|award|flag|football|ball|bike|dumbbell|target|music|guitar|drum|tent|swim|gamepad|person-standing'],
 ['Komunikasi','mesej e-mel telefon notifikasi pengumuman','message|mail|bell|megaphone|send|phone|inbox|contact|radio|mic'],
 ['Media & Kreatif','gambar video foto seni warna reka bentuk','camera|video|image|film|music|palette|paint|brush|wand|sparkles|pen|shapes|aperture'],
 ['Teknologi & Sistem','komputer peranti tetapan keselamatan internet','settings|shield|lock|key|database|cloud|wifi|monitor|laptop|smartphone|server|code|terminal|cpu|bug|plug|power|network|router'],
 ['Alam & Cuaca','matahari bulan hujan pokok haiwan','sun|moon|cloud|rain|snow|wind|leaf|tree|flower|mountain|bird|dog|cat|fish|bug|earth'],
 ['Pengangkutan','kenderaan bas kereta perjalanan','car|bus|truck|train|plane|ship|bike|traffic|fuel|sailboat|tram'],
 ['Tindakan','tambah padam edit cari muat turun simpan','plus|minus|trash|edit|pencil|search|download|upload|save|copy|share|refresh|check|x|undo|redo|filter'],
 ['Kewangan','duit wang bayaran bank','wallet|Banknote|banknote|coins|credit-card|receipt|badge-dollar|dollar|landmark|piggy-bank']
].map(([label,words,pattern])=>({label,words,re:new RegExp(pattern,'i')}));
const iconList=Object.values(ICONS).map(x=>{const names=[x.id,...x.aliases].join(' '),groups=iconGroups.filter(g=>g.re.test(names));return {id:x.id,names,groups:groups.map(g=>g.label),search:(names+' '+groups.map(g=>g.label+' '+g.words).join(' ')).toLowerCase()};});
function searchIcons(query='',category='Semua'){const q=query.trim().toLowerCase().split(/\s+/).filter(Boolean);return iconList.filter(x=>(category==='Semua'||(category==='Lain-lain'?x.groups.length===0:x.groups.includes(category)))&&q.every(k=>x.search.includes(k)));}
function miniature(t,p){
 const z=tokens(p,t),nav=t.nav,side=nav==='left'||nav==='right',dark=z.primary,cols=Math.min(6,t.columns),w=side?150:180,cards=Array.from({length:10},(_,i)=>{const color=t.card==='white'?z.surface:t.card==='dark'?(i%2?z.button:z.primary):t.card==='tint'||t.card==='mono'?z.tint:i%3===0?z.primary:i%3===1?z.surface:z.button;return '<i style="background:'+color+';border-radius:'+Math.min(6,t.radius/3)+'px"><b style="background:'+DS.on(color)+'"></b></i>'}).join('');
 return '<div class="fi-v2-thumb" style="background:'+z.page+';--th-nav:'+dark+';--th-cols:'+cols+';--th-surface:'+z.surface+';--th-accent:'+z.button+';--th-tint:'+z.tint+'" data-nav="'+nav+'"><div class="fi-v2-thumb-nav">'+Array.from({length:5},()=>'<i></i>').join('')+'</div><div class="fi-v2-thumb-main"><div class="fi-v2-thumb-header"></div>'+(t.hero?'<div class="fi-v2-thumb-hero"></div>':'')+'<div class="fi-v2-thumb-grid">'+cards+'</div><div class="fi-v2-thumb-panels">'+(t.id==='split'?'<i style="flex:2"></i><i></i>':'<i></i><i></i><i></i>')+'</div></div></div>';
}
function rolePreview(doc,host,r,cfg){
 if(!host||!r||!cfg?.visual)return;host.querySelector('[data-v2-preview]')?.remove();const v=cfg.visual,o=VS.normalizeOverride(v.overrides[r.id],r),c=tokens(v.palette,TM[cfg.studio?.template]),f=VS.resolve(o.fg,v.palette,o.fgTone),b=VS.resolve(o.bg,v.palette,o.bgTone),end=VS.resolve(o.end,v.palette,o.endTone),border=VS.resolve(o.border,v.palette,o.borderTone),dims=cfg.studio?.dims?.[r.id]||{};
 const wrap=doc.createElement('div');wrap.dataset.v2Preview='1';wrap.className='fi-v2-role-preview';
 const lab=doc.createElement('small');lab.textContent='Pratonton elemen sebenar · '+r.label;wrap.append(lab);
 const stage=doc.createElement('div');stage.className='fi-v2-role-stage';const box=doc.createElement('div');box.className='fi-v2-role-sample';const isIcon=/icon|mark/i.test(r.id);
 const isButton=r.id==='action'||r.id==='quickArrow'||r.id==='navActive', label=r.id==='action'?'Buka Takwim →':r.id==='quickArrow'?'→':r.id==='teacherName'?'ALIFF BIN OMAR':r.id==='page'?'Latar halaman':r.id==='navActive'?'Laman Utama':r.label.split('·')[0].trim();
 if(isIcon)box.innerHTML=svgMarkup(r.id.includes('stat')?'chart-pie':'calendar-days');else box.textContent=label;
 box.style.background=o.mode==='outline'?'transparent':b?(o.mode==='gradient'&&end?'linear-gradient('+o.angle+'deg,'+b+','+end+' '+o.stop+'%)':b):isButton?c.button:c.surface;box.style.color=f||DS.on(b|| (isButton?c.button:c.surface));box.style.border='1px solid '+(border||b||c.border);if(o.radius>=0)box.style.borderRadius=o.radius+'px';if(o.size)box.style.fontSize=o.size+'px';if(o.weight)box.style.fontWeight=o.weight;
 if(dims.h)box.style.minHeight=Math.min(dims.h,200)+'px';if(dims.w)box.style.width=Math.min(dims.w,360)+'px';if(dims.p)box.style.padding=dims.p+'px';if(o.shadow!=='inherit'&&o.shadow!=='none')box.style.boxShadow='0 5px 15px #0003';
 stage.append(box);wrap.append(stage);
 if(cfg.studio&&SIZE_ROLES.includes(r.id)){const sizes=doc.createElement('div');sizes.className='fi-v2-dimensions';sizes.innerHTML=[['h','Tinggi minimum',420],['w','Lebar',360],['p','Padding',40]].map(([k,l,max])=>'<label>'+l+' <output>'+ (dims[k]||0)+' px</output><input type="range" min="0" max="'+max+'" step="1" value="'+(dims[k]||0)+'" data-v2-dim="'+k+'"></label>').join('');wrap.append(sizes);}
 host.insertBefore(wrap,host.children[1]||null);
}
function updateDimension(cfg,id,k,value){if(!cfg?.studio||!SIZE_ROLES.includes(id)||!['h','w','p'].includes(k))return;const d={h:0,w:0,p:0,...cfg.studio.dims[id]};d[k]=int(value,0,k==='h'?420:k==='w'?360:40,0);cfg.studio.dims[id]=d;}
function localKey(uid){return 'SEMAKMUR_STUDIO_V2_ADMIN_'+uid;}
function readLocal(storage,uid){try{let d=JSON.parse(storage.getItem(localKey(uid))||'null');return {draft:d?.draft||null,history:Array.isArray(d?.history)?d.history.slice(0,8):[],presets:Array.isArray(d?.presets)?d.presets.slice(0,12):[],favorites:Array.isArray(d?.favorites)?d.favorites.map(iconId).filter(Boolean).slice(0,80):[],recent:Array.isArray(d?.recent)?d.recent.map(iconId).filter(Boolean).slice(0,25):[]};}catch(e){return {draft:null,history:[],presets:[],favorites:[],recent:[]};}}
function writeLocal(storage,uid,data){try{storage.setItem(localKey(uid),JSON.stringify(data));return true;}catch(e){return false;}}
function remember(storage,uid,prior){const m=readLocal(storage,uid);m.history.unshift({date:new Date().toISOString(),config:clone(prior)});m.history=m.history.slice(0,8);m.draft=null;return writeLocal(storage,uid,m);}
function bindUI(doc,{getDraft,getPublished,getUid,changed,replace,status,normalizeConfig}){
 const $=id=>doc.getElementById(id),shell=$('fi-office-editor');if(!shell)return null;
 let cat='Semua',query='',page=0,targetId='module_kehadiran',selected='users',iconSettings={size:22,stroke:2,color:'inherit'},iconMode='all';
 const list=()=>readLocal(root.localStorage,getUid()||'local'),store=m=>writeLocal(root.localStorage,getUid()||'local',m);
 const active=()=>getDraft(),st=()=>active()?.studio,pal=()=>palette(active()?.visual?.palette||DEFAULT_PALETTE);
 const announce=(m,err=false)=>status(m,err);
 function update(){changed();refresh();}
 function ensure(){const d=active();if(!d)return false;if(!d.studio){selectTemplate(d,'aqua',pal());}return true;}
 function renderTemplates(){const d=active(),host=$('fi-v2-templates');if(!d||!host)return;host.innerHTML=TEMPLATES.map((t,i)=>'<button type="button" class="fi-v2-template '+(st()?.template===t.id?'selected':'')+'" data-v2-template="'+t.id+'">'+miniature(t,pal())+'<strong>'+String(i+1).padStart(2,'0')+' · '+esc(t.name)+'</strong><small>'+esc(t.description)+'</small></button>').join('');}
 function renderPalettes(){let host=$('fi-v2-family');if(!active()||!host)return;const current=pal();
 const sw=(p)=>p.map(c=>'<i style="background:'+c+'"></i>').join('');
 host.innerHTML='<div class="fi-v2-custom-family"><h3>Family warna (4 HEX)</h3><p>Empat warna sahaja. Sistem memilih kedudukan warna dan kontras mengikut template.</p>'+current.map((c,i)=>'<label><span>Warna '+(i+1)+'</span><input aria-label="Pilih warna '+(i+1)+'" data-v2-colorpicker="'+i+'" type="color" value="'+c+'"><input aria-label="HEX warna '+(i+1)+'" data-v2-hex="'+i+'" maxlength="7" value="'+c+'"></label>').join('')+'<button type="button" data-v2-familyapply>Guna family ini</button></div><h3>Family SeMAKMUR</h3><div class="fi-v2-palette-grid"><button type="button" data-v2-pal="aqua"><span>'+sw(DEFAULT_PALETTE)+'</span><strong>Deep Ocean & Aqua</strong></button><button type="button" data-v2-pal="olive"><span>'+sw(OLIVE)+'</span><strong>Olive Gold</strong></button></div><h3>50 koleksi popular</h3><p class="fi-vs-hint">Koleksi mengikut snapshot kategori popular 19 Apr 2026 (anggaran like); bukan ranking langsung.</p><div class="fi-v2-palette-grid">'+PALETTES.map(p=>'<button type="button" data-v2-pal="'+p.id+'" class="'+(p.colors.join()===current.join()?'selected':'')+'"><span>'+sw(p.colors)+'</span><strong>'+esc(p.name)+'</strong><small>♥ '+Math.round(p.likes/100)/10+'k · snapshot</small></button>').join('')+'</div>';
 }
 function renderLayout(){const host=$('fi-v2-layout'),s=st();if(!host)return;host.innerHTML=!s?'<p>Pilih template V2 untuk menetapkan navigasi dan grid.</p>':'<div class="fi-v2-layout-grid"><label>Menu<select data-v2-layout="nav">'+NAVS.map(n=>'<option value="'+n+'" '+(s.nav===n?'selected':'')+'>'+({left:'Sidebar kiri',right:'Sidebar kanan',top:'Menu atas',tabs:'Tab mendatar',dock:'Dock bawah'})[n]+'</option>').join('')+'</select></label><label>Kolum desktop<select data-v2-layout="columns">'+[2,3,4,5,6].map(n=>'<option '+(s.columns===n?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label>Kolum PWA<select data-v2-layout="pwaColumns">'+[2,3,4].map(n=>'<option '+(s.pwaColumns===n?'selected':'')+'>'+n+'</option>').join('')+'</select></label><label>Tinggi minimum kad <output>'+s.cardHeight+' px</output><input type="range" min="80" max="240" value="'+s.cardHeight+'" data-v2-layout="cardHeight"></label></div>';}
 function renderIconPreview(){const host=$('fi-v2-icon-preview');if(!host)return;host.innerHTML='<div class="fi-v2-icon-stage" style="color:'+(iconSettings.color==='inherit'?'#167D8D':iconSettings.color)+'">'+svgMarkup(selected,iconSettings.stroke)+'<span>'+esc(selected)+'</span></div><div class="fi-v2-layout-grid"><label>Saiz <output>'+iconSettings.size+' px</output><input type="range" min="12" max="40" value="'+iconSettings.size+'" data-v2-icon-setting="size"></label><label>Garisan <output>'+iconSettings.stroke+'</output><input type="range" min="1" max="4" value="'+iconSettings.stroke+'" data-v2-icon-setting="stroke"></label><label>Warna <select data-v2-icon-color><option value="inherit">Ikut warna elemen</option>'+pal().map(c=>'<option value="'+c+'" '+(iconSettings.color===c?'selected':'')+'>'+c+'</option>').join('')+'<option value="custom" '+(iconSettings.color!=='inherit'&&!pal().includes(iconSettings.color)?'selected':'')+'>HEX sendiri</option></select></label><label>HEX <input type="color" data-v2-icon-hex value="'+(iconSettings.color==='inherit'?'#167D8D':iconSettings.color)+'"></label></div><div class="fi-v2-icon-actions"><button type="button" data-v2-icon-apply>Guna ikon pada elemen</button><button type="button" data-v2-icon-fav>☆ Kegemaran</button><button type="button" data-v2-icon-reset>Pulih ikon asal</button></div>';host.querySelector('svg')?.style.setProperty('width',iconSettings.size+'px');host.querySelector('svg')?.style.setProperty('height',iconSettings.size+'px');}
 function renderIconsList(){const host=$('fi-v2-icon-results');if(!host)return;const loc=list();let all=searchIcons(query,cat);if(iconMode==='fav')all=all.filter(x=>loc.favorites.includes(x.id));if(iconMode==='recent')all=all.filter(x=>loc.recent.includes(x.id));const pages=Math.max(1,Math.ceil(all.length/72));page=Math.min(page,pages-1);host.innerHTML='<p class="fi-vs-hint">'+all.length+' ikon · halaman '+(page+1)+' / '+pages+'</p><div class="fi-v2-icon-grid">'+all.slice(page*72,page*72+72).map(x=>'<button type="button" title="'+esc(x.id)+'" aria-label="'+esc(x.id)+'" data-v2-icon="'+x.id+'" class="'+(selected===x.id?'selected':'')+'">'+svgMarkup(x.id)+'<small>'+esc(x.id)+'</small></button>').join('')+'</div><div class="fi-v2-pagination"><button type="button" data-v2-page="-1" '+(!page?'disabled':'')+'>← Sebelum</button><button type="button" data-v2-page="1" '+(page>=pages-1?'disabled':'')+'>Seterusnya →</button></div>';}
 function loadTarget(){const x=st()?.icons?.[targetId],d=TARGETS[targetId];selected=iconId(x?.id)||iconId(d.icon)||'house';iconSettings=x?{size:x.size,stroke:x.stroke,color:x.color}:{size:22,stroke:2,color:'inherit'};renderIconPreview();renderIconsList();}
 function renderHistory(){const host=$('fi-v2-history');if(!host||!getUid())return;const loc=list(),label=x=>TM[x.config?.studio?.template]?.name||'Reka bentuk legasi';host.innerHTML='<p>Sejarah, draf dan template sendiri disimpan pada pelayar ini mengikut akaun ADMIN SISTEM. Terbitan rasmi kekal di Firestore.</p><div class="fi-v2-history-buttons"><button type="button" data-v2-load-draft '+(!loc.draft?'disabled':'')+'>Panggil draf</button><button type="button" data-v2-export>Eksport JSON</button><label class="fi-v2-import">Import JSON<input type="file" accept=".json,application/json" data-v2-import></label></div><h3>Template tersuai</h3><div class="fi-v2-history-buttons"><input id="fi-v2-preset-name" maxlength="60" placeholder="Nama template"><button type="button" data-v2-preset-save>Simpan template</button></div>'+loc.presets.map((x,i)=>'<div class="fi-v2-history-row"><strong>'+esc(x.name)+'</strong><button data-v2-preset="'+i+'" type="button">Panggil</button><button data-v2-preset-delete="'+i+'" type="button">Buang</button></div>').join('')+'<h3>8 versi sebelum penerbitan</h3>'+ (loc.history.length?loc.history.map((x,i)=>'<div class="fi-v2-history-row"><span><strong>'+esc(label(x))+'</strong><small>'+esc(new Date(x.date).toLocaleString('ms-MY'))+'</small></span><button type="button" data-v2-history="'+i+'">Pulih ke draf</button></div>').join(''):'<p>Belum ada sejarah dalam pelayar ini.</p>');}
 function refresh(){if(!active())return;renderTemplates();renderPalettes();renderLayout();renderHistory();}
 function saveDraft(){const d=active();if(!d||!getUid())return;const loc=list();loc.draft=normalizeConfig(d);const ok=store(loc);announce(ok?'Draf disimpan dalam pelayar ini. Reka bentuk rasmi tidak berubah.':'Draf gagal disimpan — storan penuh.',!ok);renderHistory();}
 function restore(cfg){if(!cfg)return;replace(normalizeConfig(cfg));refresh();loadTarget();announce('Dipanggil sebagai draf. Belum diterbitkan.');}
 $('fi-v2-icon-target').innerHTML=Object.values(TARGETS).map(t=>'<option value="'+t.id+'">'+esc(t.label)+'</option>').join('');
 $('fi-v2-icon-category').innerHTML=['Semua',...iconGroups.map(g=>g.label),'Lain-lain'].map(c=>'<option>'+esc(c)+'</option>').join('');
 $('fi-v2-icon-target').addEventListener('change',e=>{targetId=e.target.value;loadTarget();});
 $('fi-v2-icon-category').addEventListener('change',e=>{cat=e.target.value;page=0;renderIconsList();});
 $('fi-v2-icon-search').addEventListener('input',e=>{query=e.target.value;page=0;renderIconsList();});
 $('fi-v2-icon-mode').addEventListener('change',e=>{iconMode=e.target.value;page=0;renderIconsList();});
 shell.addEventListener('click',e=>{if(!active())return;const b=e.target.closest('button');if(!b)return;const ds=b.dataset,d=active();
  if(ds.v2Template){const p=st()?pal():DEFAULT_PALETTE;selectTemplate(d,ds.v2Template,p);update();loadTarget();announce('Template dipratonton. Tetapan elemen & susun atur kembali kepada template; ikon pilihan dikekalkan.');}
  else if(ds.v2Pal){const p=ds.v2Pal==='aqua'?DEFAULT_PALETTE:ds.v2Pal==='olive'?OLIVE:PALETTES.find(x=>x.id===ds.v2Pal)?.colors;if(p){repalette(d,p);update();announce('Family warna dipratonton.');}}
  else if(has(ds,'v2Familyapply')){const fields=[...$('fi-v2-family').querySelectorAll('[data-v2-hex]')];if(fields.some(x=>!DS.inputHex(x.value))){fields.forEach(x=>x.setAttribute('aria-invalid',String(!DS.inputHex(x.value))));announce('Lengkapkan empat kod HEX.',true);return;}repalette(d,fields.map(x=>DS.inputHex(x.value)));update();announce('Family tersuai dipratonton.');}
  else if(ds.v2Icon){selected=ds.v2Icon;renderIconPreview();renderIconsList();}
  else if(ds.v2Page){page=Math.max(0,page+Number(ds.v2Page));renderIconsList();}
  else if(has(ds,'v2IconApply')){if(!ensure()||!iconId(selected))return;d.studio.icons[targetId]={id:iconId(selected),...iconSettings};const loc=list();loc.recent=[selected,...loc.recent.filter(x=>x!==selected)].slice(0,25);store(loc);update();renderIconsList();announce('Ikon dipratonton pada '+TARGETS[targetId].label+'.');}
  else if(has(ds,'v2IconReset')){if(st()){delete d.studio.icons[targetId];update();loadTarget();announce('Ikon asal dipulihkan.');}}
  else if(has(ds,'v2IconFav')){const loc=list();loc.favorites=loc.favorites.includes(selected)?loc.favorites.filter(x=>x!==selected):[selected,...loc.favorites].slice(0,80);store(loc);renderIconsList();announce('Senarai kegemaran dikemas kini.');}
  else if(has(ds,'v2LoadDraft'))restore(list().draft);
  else if(ds.v2History!==undefined)restore(list().history[Number(ds.v2History)]?.config);
  else if(ds.v2Preset!==undefined)restore(list().presets[Number(ds.v2Preset)]?.config);
  else if(ds.v2PresetDelete!==undefined){const loc=list();loc.presets.splice(Number(ds.v2PresetDelete),1);store(loc);renderHistory();}
  else if(has(ds,'v2PresetSave')){let loc=list();const name=$('fi-v2-preset-name').value.trim();if(!name){announce('Masukkan nama template tersuai.',true);return;}loc.presets=[{name,config:normalizeConfig(d)},...loc.presets.filter(x=>x.name!==name)].slice(0,12);announce(store(loc)?'Template tersuai disimpan.':'Storan penuh.',false);renderHistory();}
  else if(has(ds,'v2Export')){const blob=new Blob([JSON.stringify(normalizeConfig(d),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='SeMAKMUR_Design_Draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),500);}
 });
 shell.addEventListener('input',e=>{const a=e.target,ds=a.dataset;
  if(ds.v2Colorpicker!==undefined){const x=$('fi-v2-family').querySelector('[data-v2-hex="'+ds.v2Colorpicker+'"]');x.value=a.value;x.removeAttribute('aria-invalid');}
  if(ds.v2Hex!==undefined){const val=DS.inputHex(a.value);a.setAttribute('aria-invalid',String(!val));if(val)$('fi-v2-family').querySelector('[data-v2-colorpicker="'+ds.v2Hex+'"]').value=val;}
  if(ds.v2Layout==='cardHeight'&&st()){active().studio.cardHeight=Number(a.value);a.parentElement.querySelector('output').textContent=a.value+' px';changed(false);}
  if(ds.v2IconSetting){iconSettings[ds.v2IconSetting]=Number(a.value);a.parentElement.querySelector('output').textContent=a.value+(ds.v2IconSetting==='size'?' px':'');const svg=$('fi-v2-icon-preview').querySelector('svg');svg.setAttribute('stroke-width',iconSettings.stroke);svg.style.width=iconSettings.size+'px';svg.style.height=iconSettings.size+'px';}
  if(has(ds,'v2IconHex')){iconSettings.color=a.value.toUpperCase();$('fi-v2-icon-preview').querySelector('.fi-v2-icon-stage').style.color=iconSettings.color;}
 });
 shell.addEventListener('change',async e=>{const a=e.target,ds=a.dataset;
  if(ds.v2Layout&&ds.v2Layout!=='cardHeight'&&st()){active().studio[ds.v2Layout]=ds.v2Layout==='nav'?a.value:Number(a.value);update();announce('Susun atur dipratonton.');}
  if(has(ds,'v2IconColor')){iconSettings.color=a.value==='custom'?'#167D8D':a.value;renderIconPreview();}
  if(has(ds,'v2Import')){try{const f=a.files?.[0];if(!f||f.size>750000)throw Error('Fail terlalu besar atau kosong.');const x=JSON.parse(await f.text());if(!x||typeof x!=='object'||!Array.isArray(x.order)||!x.colors)throw Error('Bukan konfigurasi reka bentuk.');restore(x);}catch(err){announce('Import gagal: '+err.message,true);}}
 });
 $('fi-v2-save-draft').addEventListener('click',saveDraft);
 renderIconsList();renderIconPreview();
 return {refresh,loadTarget,saveDraft};
}
const api={SCHEMA,DEFAULT_PALETTE,OLIVE,PALETTES,TEMPLATES,TM,NAVS,WIDGETS,TARGETS,SIZE_ROLES,iconCount:Object.keys(ICONS).length,iconId,searchIcons,svgMarkup,studio,palette,tokens,templateVisual,colorsFor,selectTemplate,repalette,applyTypography,resetElement,propagate,apply,miniature,rolePreview,updateDimension,readLocal,writeLocal,remember,bindUI};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FiStudioV2=Object.freeze(api);
})(typeof window!=='undefined'?window:globalThis);
