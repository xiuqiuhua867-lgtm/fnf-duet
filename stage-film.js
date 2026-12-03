window.createStageFilm=function(formats,cacheName,width,height){
  'use strict';
  const type=f=>'video/mp4; codecs="'+f.codec+'"';
  const probe=document.createElement('video');
  const playable=formats.filter(f=>probe.canPlayType(type(f)));
  const routes=window.FNFMediaRoutes;
  const publish=()=>window.dispatchEvent(new Event('track-resource-progress'));
  let format=playable[0]||formats[formats.length-1];
  let blocks=[],complete=null,active=null;
  const partial=new Map();
  const state={size:format.bytes,received:0,verified:0,seconds:0,ready:false};
  function select(f){
    if(format===f)return;
    format=f;blocks=[];partial.clear();complete=null;
    Object.assign(state,{size:f.bytes,received:0,verified:0,seconds:0,ready:false});publish();
  }
  const selection=(async()=>{
    if(playable.length<2||!navigator.mediaCapabilities?.decodingInfo)return;
    const info=await navigator.mediaCapabilities.decodingInfo({type:'file',video:{
      contentType:type(format),width,height,bitrate:Math.ceil(format.bytes*8/format.duration),framerate:30}});
    if(!info.supported||!info.smooth||(!info.powerEfficient&&matchMedia('(pointer: coarse)').matches))select(playable[1]);
  })().catch(()=>{});
  const cacheTask=window.caches?caches.open(cacheName).catch(()=>null):Promise.resolve(null);
  const keyFor=(f,i)=>new URL(f.file,location.href).href+'?part='+i;
  const firstByte=(f,i)=>i?f.parts[i-1][0]:0;
  const canceled=()=>new DOMException('视频下载已暂停','AbortError');
  function check(session){if(active!==session||session.ctrl.signal.aborted)throw canceled();}
  const rangeFor=(start,end,total)=>({header:'bytes='+start+'-'+(end-1),expected:'bytes '+start+'-'+(end-1)+'/'+total});
  function entireFile(session,f){
    if(!session.whole){
      const ctrl=new AbortController(),stop=()=>ctrl.abort();
      session.stopWhole=stop;session.ctrl.signal.addEventListener('abort',stop,{once:true});
      session.whole=routes.read(f.file,f.bytes,ctrl.signal,()=>{}).finally(()=>{
        session.ctrl.signal.removeEventListener('abort',stop);session.stopWhole=null;
      });
    }
    return session.whole;
  }
  async function fetchPart(session,f,i,cache,progress){
    const key=keyFor(f,i),first=firstByte(f,i),[end,,hash]=f.parts[i],size=end-first;
    const saved=await cache?.match(key).catch(()=>null);
    if(saved){
      try{
        const bytes=await saved.arrayBuffer();
        if(bytes.byteLength===size)return await routes.verify(bytes,hash);
      }catch{/* Refetch damaged cache entries. */}
      await cache.delete(key).catch(()=>{});
    }
    check(session);
    const signal=session.ctrl.signal;
    // Keep received slices through a connection failure, but only cache and
    // expose a media fragment after its complete, published SHA-256 matches.
    let piece=partial.get(i);
    if(!piece){piece={data:new Uint8Array(size),offset:0};partial.set(i,piece);}
    const step=size>768*1024?384*1024:size;
    while(piece.offset<size){
      const at=piece.offset,to=Math.min(size,at+step),length=to-at;
      const suffix=step===size?'':'&piece='+at,verified=b=>step===size?routes.verify(b,hash):b;
      const origin=async(s,n)=>{
        if(!session.whole){
          try{return await verified(await routes.read(key+suffix,length,s,n,rangeFor(first+at,first+to,f.bytes)));}
          catch(error){if(!error.rangeIgnored||s.aborted)throw error;}
        }
        return verified((await entireFile(session,f)).slice(first+at,first+to));
      };
      const mirror=(s,n)=>routes.read(routes.address(hash+'.part')+suffix,length,s,n,
        step===size?null:rangeFor(at,to,size)).then(verified);
      const note=n=>progress(at+n);
      const read=()=>f.cloudParts&&routes.hosted?routes.race(mirror,origin,note,signal):origin(signal,note);
      let bytes;
      try{bytes=await read();}
      catch(error){if(signal.aborted||navigator.onLine===false)throw error;bytes=await read();}
      check(session);piece.data.set(new Uint8Array(bytes),at);piece.offset=to;progress(to);
    }
    partial.delete(i);
    const bytes=await routes.verify(piece.data.buffer,hash);
    check(session);
    if(cache)await cache.put(key,new Response(bytes)).catch(()=>{});
    return bytes;
  }
  async function download(session,f){
    if(complete)return complete;
    const cache=await cacheTask;
    const counts=f.parts.map((_,i)=>blocks[i]?.byteLength||0);
    state.verified=state.received=counts.reduce((a,b)=>a+b,0);publish();
    let next=0;
    function progress(i,n){
      if(active!==session||session.ctrl.signal.aborted)return;
      state.received+=n-counts[i];counts[i]=n;publish();
    }
    async function worker(){
      while(next<f.parts.length){
        check(session);
        const i=next++;
        if(blocks[i])continue;
        const bytes=await fetchPart(session,f,i,cache,n=>progress(i,n));
        check(session);
        blocks[i]=bytes;state.verified+=bytes.byteLength;progress(i,bytes.byteLength);
      }
    }
    try{await Promise.all([worker(),worker(),worker()]);}
    catch(error){session.ctrl.abort();throw error;}
    check(session);
    const blob=new Blob(blocks,{type:'video/mp4'});
    if(blob.size!==f.bytes||state.verified!==f.bytes)throw Error('整段视频未完整下载');
    complete=blob;blocks=[];session.stopWhole?.();session.whole=null;
    return blob;
  }
  function attach(session,url){
    const video=session.video,signal=session.ctrl.signal;
    return new Promise((resolve,reject)=>{
      function finish(error){
        clearTimeout(timer);
        for(const event of ['loadeddata','canplay'])video.removeEventListener(event,ready);
        video.removeEventListener('error',bad);signal.removeEventListener('abort',cancel);
        error?reject(error):resolve();
      }
      const ready=()=>{if(video.readyState>=2&&Number.isFinite(video.duration)&&video.duration>0)finish();};
      const bad=()=>finish(Error('浏览器未能解码舞台视频')),cancel=()=>finish(canceled());
      const timer=setTimeout(bad,45000);
      for(const event of ['loadeddata','canplay'])video.addEventListener(event,ready);
      video.addEventListener('error',bad);signal.addEventListener('abort',cancel,{once:true});
      if(signal.aborted){cancel();return;}
      video.src=url;video.load();
    });
  }
  function detach(session){
    session.video.removeAttribute('src');session.video.load();
    if(session.url){URL.revokeObjectURL(session.url);session.url=null;}
  }
  async function prepare(session){
    await selection;check(session);
    const candidates=[format,...playable.filter(f=>f!==format)];
    for(const f of candidates){
      select(f);
      const local=location.protocol==='file:';
      const url=local?f.file:URL.createObjectURL(await download(session,f));
      if(!local)session.url=url;
      try{await attach(session,url);}
      catch(error){
        check(session);detach(session);
        if(f===candidates[candidates.length-1])throw error;
        continue;
      }
      check(session);
      Object.assign(state,{received:f.bytes,verified:f.bytes,seconds:f.duration,ready:true});publish();return;
    }
  }
  function load(video){
    if(active)return active.task;
    const session=active={video,ctrl:new AbortController(),url:null,whole:null};
    session.task=prepare(session).catch(error=>{
      if(active===session){
        active=null;session.ctrl.abort();detach(session);
        state.ready=false;state.received=state.verified;publish();
      }
      error.stageLoad=true;throw error;
    });
    return session.task;
  }
  function release(video){
    if(!active||active.video!==video)return;
    const session=active;active=null;session.ctrl.abort();detach(session);
    Object.assign(state,{ready:false,received:state.verified,seconds:0});publish();
  }
  async function isCached(){
    await selection;
    if(complete)return true;
    const cache=await cacheTask;
    if(!cache)return false;
    const keys=new Set((await cache.keys()).map(r=>r.url));
    return format.parts.every((_,i)=>keys.has(keyFor(format,i)));
  }
  return {state,load,release,isCached};
};
window.StageFilm=window.createStageFilm(window.FNF_STAGE_FILMS,'fnf-stage03-film-v1',1920,1080);
