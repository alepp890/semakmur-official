/* P04 NEXT R2 — RAM-only cache, opt-in; never an authorization grant. */
(function(root){'use strict';
 function create(opts={}){
  const now=opts.now||Date.now,mono=opts.mono||(()=>performance.now()),ttl=opts.ttl||90000;
  let entry=null,revision=0,pending=null;
  const clear=()=>{entry=null;pending=null;revision++;};
  const valid=(key,until)=>typeof key==='string'&&!!key&&Number.isFinite(until)&&until>now();
  const clone=v=>JSON.parse(JSON.stringify(v));
  function get(key,until){if(!valid(key,until)||!entry||entry.key!==key||now()<entry.at||mono()<entry.mono||now()>=Math.min(entry.expires,until)||mono()-entry.mono>=ttl){entry=null;return null;}return clone(entry.value);}
  function set(key,until,value){if(!valid(key,until))return false;entry={key,at:now(),mono:mono(),expires:Math.min(until,now()+ttl),value:clone(value)};return true;}
  async function read(key,until,fetch,scope,force=false,requestScope=''){
   if(!scope()||!valid(key,until))throw Error('Sesi berubah.');
   if(!force){const hit=get(key,until);if(hit!==null)return {value:hit,source:'VERIFIED_RAM'};}
   if(pending&&pending.key===key&&pending.generation===requestScope&&!force){
    const task=pending,v=await task.promise;
    if(!scope()||!valid(key,until)||task.revision!==revision)throw Error('Sesi berubah.');
    return {value:clone(v),source:'INFLIGHT'};
   }
   // Starting another scoped read supersedes an older in-flight response.
   if(force||pending)clear();
   const gen=revision;
   const request=Promise.resolve().then(()=>{if(!scope()||!valid(key,until)||gen!==revision)throw Error('Sesi berubah.');return fetch();}).then(v=>{
    if(!scope()||!valid(key,until)||gen!==revision)throw Error('Sesi berubah.');
    set(key,until,v);return v;
   });
   const task={key,generation:requestScope,revision:gen,promise:request};pending=task;
   try{const value=await request;if(!scope()||!valid(key,until)||gen!==revision)throw Error('Sesi berubah.');return {value:clone(value),source:'BACKEND'};}finally{if(pending===task)pending=null;}
  }
  function update(key,until,fn){const v=get(key,until);clear();if(v)set(key,until,fn(v));}
  return Object.freeze({get,set,read,clear,update});
 }
 root.FiModuleCacheCore=Object.freeze({create});
})(window);
