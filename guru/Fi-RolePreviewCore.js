/* BB0111 R3 — reusable, session-memory visual preview; NEVER grants access.
 * Integrations must supply synthetic fixtures and route ALL module API calls via request().
 * Verified actor comes from authenticated backend boot. The server still authorizes live requests.
 */
(()=>{'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const roles=Object.freeze(['ADMIN_SISTEM','GPK_KO','GURU','PENYELARAS','GB']);
window.FiRolePreviewCore=Object.freeze({roles,create({readOps,fixtureFactory}){
 const reads=new Set(readOps);let state=null;
 return Object.freeze({
  start({actor,uid,role,context}){
   if(actor?.admin!==true||typeof uid!=='string'||!uid||!roles.includes(role))throw Error('Pratonton hanya untuk Admin Sistem.');
   const fixture=fixtureFactory(role,clone(context||{}));if(typeof fixture!=='function')throw Error('Data contoh tidak tersedia.');
   state={uid,role,fixture};return role;
  },
  active(){return !!state;},role(){return state?.role||'';},
  stop(){state=null;},
  async request(uid,operation,payload){
   if(!state||state.uid!==uid)throw Error('Sesi pratonton tamat.');
   if(!reads.has(operation))throw Error('Mod pratonton: rekod sebenar tidak boleh disimpan, dihantar atau disahkan.');
   const s=state,out=await s.fixture(operation,clone(payload||{}));
   if(state!==s)throw Error('Sesi pratonton berubah.');return clone(out);
  }
 });
}});
})();
