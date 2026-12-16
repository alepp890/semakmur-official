/* BB0106-R6 Shared Operational Read CORE. No storage, no API writes, no new permissions. */
(function(root){'use strict';
 const classOK=id=>typeof id==='string'&&/^c_[a-f0-9]{32}$/.test(id);
 const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 const dateOK=x=>typeof x==='string'&&/^20\d\d-\d\d-\d\d$/.test(x);
 const dateMY=ms=>new Date(ms+28800000).toISOString().slice(0,10);
 function grant(g,{uid,email,date,id,now}){
  if(!g||!uid||!email||!Number.isFinite(now)||!dateOK(date)||dateMY(now)!==date||g.uid!==uid||g.email!==email||g.date!==date||!['UAT','READ_ONLY'].includes(g.mode)||!Array.isArray(g.classIds)||!Array.isArray(g.classes)||g.classIds.length<1||g.classIds.length>24||g.classes.length!==g.classIds.length||new Set(g.classIds).size!==g.classIds.length||!g.classes.every((c,i)=>classOK(c.docId)&&c.docId===g.classIds[i]&&typeof c.idKelas==='string'&&typeof c.namaKelas==='string'))return null;
  const stamp=x=>typeof x==='string'?Date.parse(x):x?.toMillis?.();const end=stamp(g.expiresAt),start=stamp(g.issuedAt);
  if(!Number.isFinite(end)||!Number.isFinite(start)||start>now||end<=now||end-start>120000||id&&!g.classIds.includes(id))return null;
  return {until:end,classes:g.classes,classIds:g.classIds,mode:g.mode};
 }
 function view(d,date,id,classId){
  if(!classOK(id)||!dateOK(date)||!exact(d,['date','classDocId','idKelas','roster','record'])||d.date!==date||d.classDocId!==id||typeof d.idKelas!=='string'||!d.idKelas||classId!==undefined&&d.idKelas!==classId)return null;
  const r=d.roster;if(!exact(r,['murid','revision'])||!Array.isArray(r.murid)||r.murid.length<1||r.murid.length>100||typeof r.revision!=='string'||!r.revision)return null;
  const ids=new Set();for(const m of r.murid){if(!exact(m,['idMurid','namaMurid'])||typeof m.idMurid!=='string'||!/^M[0-9]{1,10}$/i.test(m.idMurid)||ids.has(m.idMurid.toUpperCase())||typeof m.namaMurid!=='string'||!m.namaMurid.trim()||m.namaMurid.length>180||/\d|[\x00-\x1f<>]/.test(m.namaMurid))return null;ids.add(m.idMurid.toUpperCase());}
  const a=d.record;if(a!==null&&(!exact(a,['absentIds','total','present','version'])||!Number.isSafeInteger(a.version)||a.version<1||!Array.isArray(a.absentIds)||new Set(a.absentIds).size!==a.absentIds.length||a.absentIds.some(x=>!r.murid.some(m=>m.idMurid===x))||a.total!==r.murid.length||a.present!==a.total-a.absentIds.length))return null;
  return {roster:r,record:a};
 }
 function reflection(v,date,id){if(!v?.record)return null;return {pupils:v.roster.murid.map(m=>({id:m.idMurid,name:m.namaMurid})).sort((a,b)=>a.name.localeCompare(b.name,'ms')),absent:v.record.absentIds.slice(),attendance:'DISAHKAN',attendanceVersion:v.record.version,attendanceKey:date+'__'+id,source:'Shared Attendance R4 · semakan rasmi semasa simpan',testAttendance:false};}
 root.FiOperationalReadCore=Object.freeze({grant,view,reflection});
})(globalThis);
