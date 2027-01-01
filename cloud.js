// login, and a copy of each user's settings (every "sd-" key) in Supabase. The publishable key is safe in a browser; row level security protects the rows.
(()=>{
 if(location.hash.startsWith('#o=')||!window.supabase)return;
 const db=window.supabase.createClient('https://voprcakavzmgviiniliw.supabase.co','sb_publishable_vrt9emQoGvkJKP3OU89KOA_0WUNMgQ6');
 const put=Storage.prototype.setItem,mine=k=>k.startsWith('sd-')&&!['sd-pass','sd-uid','sd-no'].includes(k),keys=()=>Object.keys(localStorage).filter(mine);
 let uid=null,timer;const dirty=new Set(JSON.parse(localStorage.getItem('sb_dirty')||'[]')),note=()=>put.call(localStorage,'sb_dirty',JSON.stringify([...dirty]));
 const stable=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).sort()):x);
 async function flush(){if(!uid||!dirty.size)return true;const sent=[...dirty],rows=sent.filter(k=>localStorage.getItem(k)!==null).map(k=>({user_id:uid,key:k,value:JSON.parse(localStorage.getItem(k)),updated_at:new Date().toISOString()}));
  const {error}=await db.from('user_data').upsert(rows);if(error){warn('ডেটা সংরক্ষণ হয়নি: '+error.message);return false}sent.forEach(k=>dirty.delete(k));note();return true}
 Storage.prototype.setItem=function(k,v){const changed=this===localStorage&&mine(k)&&this.getItem(k)!==String(v);put.call(this,k,v);if(changed){dirty.add(k);note();clearTimeout(timer);timer=setTimeout(flush,1200)}};
 const h=(tag,props,...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
 function warn(m){let w=document.getElementById('cloudmsg');if(!w){w=h('div',{id:'cloudmsg'});w.style.cssText='position:fixed;left:10px;right:10px;bottom:10px;z-index:99;background:#7a0c1e;color:#fff;padding:10px 14px;border-radius:10px';w.onclick=()=>w.remove();document.body.append(w)}w.textContent=m}
 async function start(user){
  const last=localStorage.getItem('sd-uid');if(last&&last!==user.id){keys().forEach(k=>localStorage.removeItem(k));dirty.clear();note()}
  uid=user.id;if(!(await flush()))return;
  const {data,error}=await db.from('user_data').select('key,value');if(error)return warn('ডেটা আনা যায়নি: '+error.message+' (supabase.sql চালানো হয়েছে কি?)');
  let changed=false;for(const r of data){const now=localStorage.getItem(r.key);if(now===null||stable(JSON.parse(now))!==stable(r.value)){put.call(localStorage,r.key,JSON.stringify(r.value));changed=true}}
  // settings already on this device move into a new account
  keys().filter(k=>!data.some(r=>r.key===k)).forEach(k=>dirty.add(k));note();put.call(localStorage,'sd-uid',user.id);await flush();
  if(changed)return location.reload();
  const out=h('button',{textContent:'লগআউট',title:user.email,onclick:async()=>{if(!(await flush())&&!confirm('কিছু পরিবর্তন সংরক্ষণ হয়নি। তবু লগআউট করবেন?'))return;uid=null;await db.auth.signOut();keys().forEach(k=>localStorage.removeItem(k));localStorage.removeItem('sd-uid');localStorage.removeItem('sb_dirty');location.reload()}});
  document.getElementById('top')?.append(out);
 }
 function gate(){
  const email=h('input',{type:'email',placeholder:'ইমেইল',autocomplete:'email'}),pass=h('input',{type:'password',placeholder:'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)',autocomplete:'current-password'}),msg=h('p',{});
  const go=up=>async()=>{msg.textContent='অপেক্ষা করুন…';const a={email:email.value.trim(),password:pass.value};const {data,error}=up?await db.auth.signUp({...a,options:{emailRedirectTo:location.origin+location.pathname}}):await db.auth.signInWithPassword(a);
   if(error)return msg.textContent=error.message;if(!data.session)return msg.textContent='ইমেইলে পাঠানো লিংকে ক্লিক করে অ্যাকাউন্ট নিশ্চিত করুন।';box.remove();start(data.session.user)};
  const box=h('div',{id:'gate'},h('div',{},h('h2',{textContent:'সম্প্রচার ডেস্ক'}),email,pass,h('button',{className:'go',textContent:'লগইন',onclick:go(false)}),h('button',{textContent:'নতুন অ্যাকাউন্ট',onclick:go(true)}),msg));document.body.append(box)}
 addEventListener('load',async()=>{const {data}=await db.auth.getSession();data.session?start(data.session.user):gate()});
 addEventListener('online',flush);
})();
