// encrypted signalling over MQTT, and the WebRTC publisher / viewer used by camera, control and program pages
const rid=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(b=>b.toString(16).padStart(2,'0')).join('');
function channel(id,topic,onMsg,onUp){
 const [room,k]=id.split('.'),key=crypto.subtle.importKey('raw',new Uint8Array(k.match(/../g).map(x=>parseInt(x,16))),'AES-GCM',false,['encrypt','decrypt']);
 const c=mqtt.connect('wss://broker.emqx.io:8084/mqtt'),path=`sd/${room}/${topic}`;let chain=Promise.resolve();
 c.on('connect',()=>{c.subscribe(path);onUp&&onUp(true)});c.on('offline',()=>onUp&&onUp(false));
 c.on('message',(t,p)=>{chain=chain.then(async()=>{const b=Uint8Array.from(atob(p.toString()),x=>x.charCodeAt(0));onMsg(JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},await key,b.slice(12)))))}).catch(()=>{})});
 return {async send(o){const iv=crypto.getRandomValues(new Uint8Array(12)),x=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await key,new TextEncoder().encode(JSON.stringify(o))));c.publish(path,btoa(Array.from([...iv,...x],n=>String.fromCharCode(n)).join('')))},end:()=>c.end()}
}
const iceFrom=t=>({iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']},...(t&&t.u?[{urls:t.u,username:t.n,credential:t.p}]:[])]});
const gathered=pc=>new Promise(ok=>{if(pc.iceGatheringState==='complete')return ok();pc.addEventListener('icegatheringstatechange',()=>pc.iceGatheringState==='complete'&&ok());setTimeout(ok,2500)});
function publisher(cam,stream,name,ice,me,onInfo){
 const peers=new Map();
 // the preview gets a small picture, the program output gets the full one
 async function tune(pc){for(const s of pc.getSenders()){if(s.track?.kind!=='video')continue;const p=s.getParameters();if(!p.encodings?.length)continue;const hi=pc.q==='hi';p.encodings[0].maxBitrate=hi?3500000:250000;p.encodings[0].scaleResolutionDownBy=hi?1:4;p.degradationPreference='maintain-framerate';await s.setParameters(p).catch(()=>{})}}
 const ch=channel(cam,'sig',async m=>{
  if(m.type==='tally')return onInfo({live:m.live===me});
  if(m.to!==me)return;
  if(m.type==='hello'){peers.get(m.from)?.close();const pc=new RTCPeerConnection(ice);pc.q=m.q;peers.set(m.from,pc);stream.getTracks().forEach(t=>pc.addTrack(t,stream));
   pc.onconnectionstatechange=()=>{if(['failed','closed'].includes(pc.connectionState)&&peers.get(m.from)===pc)peers.delete(m.from);onInfo({viewers:[...peers.values()].filter(x=>x.connectionState==='connected').length})};
   await pc.setLocalDescription(await pc.createOffer());await gathered(pc);ch.send({type:'offer',to:m.from,from:me,sdp:pc.localDescription.sdp})}
  if(m.type==='answer'){const pc=peers.get(m.from);if(pc){await pc.setRemoteDescription({type:'answer',sdp:m.sdp});tune(pc)}}
 },up=>onInfo({online:up}));
 const beat=setInterval(()=>ch.send({type:'here',from:me,name}),2000);
 return {swap(track){stream.getTracks().filter(t=>t.kind===track.kind).forEach(t=>{stream.removeTrack(t);t.stop()});stream.addTrack(track);peers.forEach(pc=>pc.getSenders().find(s=>s.track?.kind===track.kind||s.track===null)?.replaceTrack(track))},
  stop(){clearInterval(beat);ch.send({type:'bye',from:me});peers.forEach(p=>p.close());stream.getTracks().forEach(t=>t.stop());setTimeout(ch.end,500)}}
}
function viewer(cam,q,getIce,onChange){
 const me=rid(6),list=new Map();
 const drop=id=>{list.get(id)?.pc?.close();list.delete(id);onChange(list)};
 const ch=channel(cam,'sig',async m=>{
  if(m.type==='bye')return drop(m.from);
  if(m.type==='here'){let s=list.get(m.from);if(!s){list.set(m.from,s={id:m.from,name:m.name,asked:0})}s.seen=Date.now();s.name=m.name;
   const st=s.pc?.connectionState;if(st!=='connected'&&(st==='failed'||Date.now()-s.asked>9000)){s.asked=Date.now();ch.send({type:'hello',to:m.from,from:me,q})}return}
  if(m.to!==me||m.type!=='offer')return;const s=list.get(m.from);if(!s)return;s.pc?.close();const pc=s.pc=new RTCPeerConnection(getIce());
  pc.ontrack=e=>{if('jitterBufferTarget' in e.receiver)e.receiver.jitterBufferTarget=0;s.stream=e.streams[0];onChange(list)};
  pc.onconnectionstatechange=()=>onChange(list);
  await pc.setRemoteDescription({type:'offer',sdp:m.sdp});await pc.setLocalDescription(await pc.createAnswer());await gathered(pc);ch.send({type:'answer',to:m.from,from:me,sdp:pc.localDescription.sdp})
 });
 setInterval(()=>list.forEach(s=>{if(Date.now()-s.seen>8000&&s.pc?.connectionState!=='connected')drop(s.id)}),3000);
 return {list,tally:live=>ch.send({type:'tally',live})}
}
