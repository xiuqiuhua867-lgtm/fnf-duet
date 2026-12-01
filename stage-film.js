(function(){
  'use strict';
  const formats=window.FNF_STAGE_FILMS;
  const Media=window.MediaSource;
  const type=f=>'video/mp4; codecs="'+f.codec+'"';
  let film=formats.find(f=>Media?.isTypeSupported(type(f)))||formats[1];
  const cacheName='fnf-stage03-film-v1';
  let url=new URL(film.file,location.href),parts=film.parts,warm=parts.findIndex(p=>p[1]>=6);
  const state={size:film.bytes,startBytes:parts[warm][0],received:0,seconds:0,
    goal:parts[warm][1],native:false,ready:false};
  const publish=()=>window.dispatchEvent(new Event('track-resource-progress'));
  const selection=(async()=>{
    if(film!==formats[0]||!navigator.mediaCapabilities?.decodingInfo)return;
    const result=await navigator.mediaCapabilities.decodingInfo({type:'media-source',video:{
      contentType:type(film),width:1920,height:1080,bitrate:Math.ceil(film.bytes*8/film.duration),framerate:30}});
    if(result.supported&&result.smooth&&(result.powerEfficient||!matchMedia('(pointer: coarse)').matches))return;
    film=formats[1];parts=film.parts;url=new URL(film.file,location.href);warm=parts.findIndex(p=>p[1]>=6);
    Object.assign(state,{size:film.bytes,startBytes:parts[warm][0],goal:parts[warm][1]});publish();
  })().catch(()=>{});
  function until(target,event,fail,ms,reason){
    return new Promise((resolve,reject)=>{
      const clean=()=>{clearTimeout(timer);target.removeEventListener(event,ok);target.removeEventListener(fail,bad);};
      const ok=()=>{clean();resolve();},bad=()=>{clean();reject(Error(reason));};
      const timer=setTimeout(bad,ms);
      target.addEventListener(event,ok,{once:true});target.addEventListener(fail,bad,{once:true});
    });
  }
  const key=i=>url.href+'?part='+i;
  const store=()=>window.caches?caches.open(cacheName).catch(()=>null):Promise.resolve(null);
  async function cachedStart(){
    await selection;
    const cache=await store();
    return !!cache&&(await Promise.all(parts.slice(0,warm+1).map((_,i)=>cache.match(key(i))))).every(Boolean);
  }
  async function valid(bytes,i){
    if(bytes.byteLength!==parts[i][0]-(i?parts[i-1][0]:0))return false;
    if(!window.crypto?.subtle)return true;
    const sha=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(sha),b=>b.toString(16).padStart(2,'0')).join('')===parts[i][2];
  }
  async function block(i,progress){
    const cache=await store(), saved=await cache?.match(key(i)).catch(()=>null);
    if(saved){
      const bytes=await saved.arrayBuffer();
      if(await valid(bytes,i))return bytes;
      await cache.delete(key(i)).catch(()=>{});
    }
    const first=i?parts[i-1][0]:0, end=parts[i][0];
    for(let attempt=0;attempt<2;attempt++){
      const ctrl=new AbortController();
      let timer;
      const tick=()=>{clearTimeout(timer);timer=setTimeout(()=>ctrl.abort(),16000);};
      try{
        tick();
        const res=await fetch(key(i),{headers:{Range:'bytes='+first+'-'+(end-1)},signal:ctrl.signal,
          credentials:'same-origin',cache:attempt?'reload':'default'});
        if(res.status!==206||res.headers.get('Content-Range')!=='bytes '+first+'-'+(end-1)+'/'+film.bytes)
          throw Error('视频分段读取失败');
        let bytes;
        if(res.body?.getReader){
          const reader=res.body.getReader(),out=new Uint8Array(end-first);
          let offset=0;
          for(;;){
            const {value,done}=await reader.read();
            if(done)break;
            out.set(value,offset);offset+=value.length;tick();progress(offset);
          }
          if(offset!==out.length)throw Error('视频分段不完整');
          bytes=out.buffer;
        }else bytes=await res.arrayBuffer();
        if(!await valid(bytes,i))throw Error('视频分段校验失败');
        if(cache)void cache.put(key(i),new Response(bytes)).catch(()=>{});
        return bytes;
      }catch(e){if(attempt===1)throw e;}
      finally{clearTimeout(timer);ctrl.abort();}
    }
  }

  let stopNative;
  async function nativeLoad(video,at=0){
    const start=formats[1].parts.find(p=>p[1]>=6);
    Object.assign(state,{native:true,size:formats[1].bytes,startBytes:start[0],goal:start[1],received:0,seconds:0,ready:false});publish();
    return new Promise((resolve,reject)=>{
      let timer;
      const cleanup=()=>{
        stopNative=null;clearTimeout(timer);
        for(const e of ['progress','loadeddata','loadedmetadata','canplay'])video.removeEventListener(e,updated);
        video.removeEventListener('error',bad);
      };
      const bad=()=>{cleanup();reject(Error('舞台视频未载入，请重试。'));};
      stopNative=bad;
      const updated=()=>{
        if(video.buffered.length)state.seconds=video.buffered.end(0);
        clearTimeout(timer);timer=setTimeout(bad,45000);
        publish();
        if(video.readyState>=2){cleanup();if(at>0)video.currentTime=at;state.ready=true;publish();resolve();}
      };
      for(const e of ['progress','loadeddata','loadedmetadata','canplay'])video.addEventListener(e,updated);
      video.addEventListener('error',bad,{once:true});
      timer=setTimeout(bad,45000);
      video.src=formats[1].file;video.load();
    });
  }

  let stopStream;
  async function stream(video){
    const media=new Media(), objectURL=URL.createObjectURL(media);
    const loaded=new Set();
    let source,running=false,retired=false,resolveReady,rejectReady;
    const readyPromise=new Promise((res,rej)=>{resolveReady=res;rejectReady=rej;});
    function retire(){
      retired=true;
      for(const e of ['timeupdate','seeking','playing'])video.removeEventListener(e,pump);
      video.removeEventListener('error',fallback);URL.revokeObjectURL(objectURL);
    }
    stopStream=retire;
    async function fallback(){
      if(retired)return;
      const at=video.currentTime||0;
      retire();
      try{await nativeLoad(video,at);resolveReady();}
      catch(e){rejectReady(e);}
    }
    function nextPart(){
      if(!loaded.has(0))return 0;
      const pos=video.currentTime||0;
      for(let i=1;i<parts.length;i++){
        if(parts[i][1]<=pos+.001)continue;
        if(video.paused&&!video.seeking&&pos<.01&&i>warm)break;
        if(i>1&&parts[i-1][1]>=pos+18)break;
        if(!loaded.has(i))return i;
      }
      return -1;
    }
    async function pump(){
      if(retired||running||!source)return;
      running=true;
      try{
        for(let i=nextPart();i>=0;i=nextPart()){
          const offset=i?parts[i-1][0]:0;
          const bytes=await block(i,n=>{
            if(i<=warm&&!retired){state.received=Math.min(state.startBytes,offset+n);publish();}
          });
          if(retired)return;
          source.appendBuffer(bytes);
          await until(source,'updateend','error',12000,'视频画面无法解码');
          if(retired)return;
          loaded.add(i);
          if(i<=warm){state.received=parts[i][0];state.seconds=parts[i][1];publish();}
          if(i===warm&&!state.ready){
            if(video.readyState<2)await until(video,'loadeddata','error',12000,'视频首帧未就绪');
            if(retired)return;
            state.ready=true;publish();resolveReady();
          }
        }
        if(loaded.size===parts.length&&media.readyState==='open')media.endOfStream();
      }catch{await fallback();}
      finally{running=false;}
    }
    try{
      const opened=until(media,'sourceopen','sourceclose',12000,'视频缓冲未打开');
      video.src=objectURL;video.load();await opened;
      source=media.addSourceBuffer(type(film));media.duration=film.duration;
      for(const e of ['timeupdate','seeking','playing'])video.addEventListener(e,pump);
      video.addEventListener('error',fallback);
      void pump();
    }catch{void fallback();}
    return readyPromise;
  }
  let task;
  function load(video){
    if(task)return task;
    task=selection.then(()=>{
      Object.assign(state,{size:film.bytes,startBytes:parts[warm][0],received:0,seconds:0,native:false,ready:false});
      const segmented=location.protocol!=='file:'&&Media?.isTypeSupported(type(film))&&typeof AbortController==='function';
      return segmented?stream(video):nativeLoad(video);
    }).catch(e=>{task=null;e.stageLoad=true;throw e;});
    return task;
  }
  function release(video){
    stopStream?.();stopStream=null;
    stopNative?.();
    task=null;
    Object.assign(state,{native:false,size:film.bytes,startBytes:parts[warm][0],goal:parts[warm][1],received:0,seconds:0,ready:false});
    video.removeAttribute('src');video.load();
  }
  window.StageFilm={state,load,cachedStart,release};
})();
