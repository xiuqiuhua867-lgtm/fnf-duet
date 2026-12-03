window.createStageFilm=function(formats, cacheName, width, height){
  'use strict';
  const Media=window.MediaSource;
  const type=f=>'video/mp4; codecs="'+f.codec+'"';
  let film=formats.find(f=>Media?.isTypeSupported(type(f)))||formats[1];
  function initialState(format,native=false){
    const start=format.parts.find(p=>p[1]>=6);
    return {size:format.bytes,startBytes:start[0],received:0,seconds:0,goal:start[1],native,ready:false};
  }
  const state=initialState(film);
  const publish=()=>window.dispatchEvent(new Event('track-resource-progress'));
  const selection=(async()=>{
    if(film!==formats[0]||!navigator.mediaCapabilities?.decodingInfo)return;
    const result=await navigator.mediaCapabilities.decodingInfo({type:'media-source',video:{
      contentType:type(film),width,height,bitrate:Math.ceil(film.bytes*8/film.duration),framerate:30}});
    if(result.supported&&result.smooth&&(result.powerEfficient||!matchMedia('(pointer: coarse)').matches))return;
    film=formats[1];
    Object.assign(state,initialState(film));publish();
  })().catch(()=>{});
  function until(target,event,fail,ms,reason,signal){
    return new Promise((resolve,reject)=>{
      const clean=()=>{clearTimeout(timer);target.removeEventListener(event,ok);target.removeEventListener(fail,bad);signal.removeEventListener('abort',bad);};
      const ok=()=>{clean();resolve();},bad=()=>{clean();reject(Error(reason));};
      const timer=setTimeout(bad,ms);
      target.addEventListener(event,ok,{once:true});target.addEventListener(fail,bad,{once:true});
      signal.addEventListener('abort',bad,{once:true});
      if(signal.aborted)bad();
    });
  }
  const store=()=>window.caches?caches.open(cacheName).catch(()=>null):Promise.resolve(null);
  async function valid(bytes,parts,i){
    if(bytes.byteLength!==parts[i][0]-(i?parts[i-1][0]:0))return false;
    if(!window.crypto?.subtle)return true;
    const sha=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(sha),b=>b.toString(16).padStart(2,'0')).join('')===parts[i][2];
  }
  async function block(format,i,signal,progress){
    const parts=format.parts,key=new URL(format.file,location.href).href+'?part='+i;
    const cache=await store(), saved=await cache?.match(key).catch(()=>null);
    if(saved){
      const bytes=await saved.arrayBuffer();
      if(await valid(bytes,parts,i))return bytes;
      await cache.delete(key).catch(()=>{});
    }
    const first=i?parts[i-1][0]:0, end=parts[i][0];
    const routes=window.FNFMediaRoutes;
    if(format.cloudParts&&routes?.hosted){
      const hash=parts[i][2],size=end-first;
      const range={header:'bytes='+first+'-'+(end-1),expected:'bytes '+first+'-'+(end-1)+'/'+format.bytes};
      const verified=(url,signal,note,range)=>routes.read(url,size,signal,note,range).then(bytes=>routes.verify(bytes,hash));
      const bytes=await routes.race((sig,note)=>verified(routes.address(hash+'.part'),sig,note),
        (sig,note)=>verified(key,sig,note,range),progress,signal);
      if(cache)void cache.put(key,new Response(bytes)).catch(()=>{});
      return bytes;
    }
    for(let attempt=0;attempt<2;attempt++){
      const ctrl=new AbortController();
      const cancel=()=>ctrl.abort();
      if(signal.aborted)throw Error('视频加载已取消');
      signal.addEventListener('abort',cancel,{once:true});
      let timer;
      const tick=()=>{clearTimeout(timer);timer=setTimeout(()=>ctrl.abort(),16000);};
      try{
        tick();
        const res=await fetch(key,{headers:{Range:'bytes='+first+'-'+(end-1)},signal:ctrl.signal,
          credentials:'same-origin',cache:attempt?'reload':'default'});
        if(res.status!==206||res.headers.get('Content-Range')!=='bytes '+first+'-'+(end-1)+'/'+format.bytes)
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
        if(!await valid(bytes,parts,i))throw Error('视频分段校验失败');
        if(cache)void cache.put(key,new Response(bytes)).catch(()=>{});
        return bytes;
      }catch(e){if(attempt===1||signal.aborted)throw e;}
      finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);ctrl.abort();}
    }
  }

  function nativeLoad(session,at=0){
    const video=session.video;
    Object.assign(state,initialState(formats[1],true));publish();
    return new Promise((resolve,reject)=>{
      let timer;
      const cleanup=()=>{
        session.stop=null;clearTimeout(timer);
        for(const e of ['progress','loadeddata','loadedmetadata','canplay'])video.removeEventListener(e,updated);
        video.removeEventListener('error',bad);
      };
      const cancel=()=>{cleanup();reject(Error('舞台视频未载入，请重试。'));};
      const bad=()=>{
        cancel();
        if(active===session){video.removeAttribute('src');video.load();}
      };
      session.stop=cancel;
      const updated=()=>{
        if(active!==session)return;
        if(video.buffered.length)state.seconds=video.buffered.end(0);
        publish();
        if(video.readyState>=2){cleanup();if(at>0)video.currentTime=at;state.ready=true;publish();resolve();}
      };
      for(const e of ['progress','loadeddata','loadedmetadata','canplay'])video.addEventListener(e,updated);
      video.addEventListener('error',bad,{once:true});
      // The decoder can emit progress while repeatedly reading bytes but never deliver a frame.
      timer=setTimeout(bad,45000);
      video.src=formats[1].file;video.load();
    });
  }

  function stream(session,format,onFailure){
    const video=session.video,parts=format.parts,warm=parts.findIndex(p=>p[1]>=6);
    const controller=new AbortController(),signal=controller.signal;
    Object.assign(state,initialState(format));publish();
    const media=new Media(), objectURL=URL.createObjectURL(media);
    const loaded=new Set();
    let source,running=false,retired=false,resolveReady,rejectReady;
    const readyPromise=new Promise((res,rej)=>{resolveReady=res;rejectReady=rej;});
    function retire(){
      retired=true;controller.abort();
      for(const e of ['timeupdate','seeking','playing'])video.removeEventListener(e,pump);
      video.removeEventListener('error',fallback);URL.revokeObjectURL(objectURL);
    }
    session.stop=()=>{retire();rejectReady(Error('视频加载已取消'));};
    async function fallback(){
      if(retired)return;
      const at=video.currentTime||0;
      retire();
      try{await onFailure(at);resolveReady();}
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
          const bytes=await block(format,i,signal,n=>{
            if(i<=warm&&!retired){state.received=Math.min(state.startBytes,offset+n);publish();}
          });
          if(retired)return;
          source.appendBuffer(bytes);
          await until(source,'updateend','error',12000,'视频画面无法解码',signal);
          if(retired)return;
          loaded.add(i);
          if(i<=warm){state.received=parts[i][0];state.seconds=parts[i][1];publish();}
          if(i===warm&&!state.ready){
            if(video.readyState<2)await until(video,'loadeddata','error',12000,'视频首帧未就绪',signal);
            if(retired)return;
            state.ready=true;publish();resolveReady();
          }
        }
        if(loaded.size===parts.length&&media.readyState==='open')media.endOfStream();
      }catch{await fallback();}
      finally{running=false;}
    }
    async function open(){
      const opened=until(media,'sourceopen','sourceclose',12000,'视频缓冲未打开',signal);
      video.src=objectURL;video.load();await opened;
      if(retired)return;
      source=media.addSourceBuffer(type(format));media.duration=format.duration;
      for(const e of ['timeupdate','seeking','playing'])video.addEventListener(e,pump);
      video.addEventListener('error',fallback);
      void pump();
    }
    void open().catch(fallback);
    return readyPromise;
  }
  let active;
  function load(video){
    if(active)return active.task;
    const session=active={video,stop:null};
    session.task=selection.then(()=>{
      if(active!==session)throw Error('视频加载已取消');
      const canStream=f=>location.protocol!=='file:'&&typeof AbortController==='function'&&Media?.isTypeSupported(type(f));
      const native=at=>nativeLoad(session,at);
      if(!canStream(film))return native(0);
      const fallback=at=>{
        // Before playback, the AVC warm-up is enough. During playback preserve the current time.
        if(at===0&&film!==formats[1]&&canStream(formats[1]))return stream(session,formats[1],native);
        return native(at);
      };
      return stream(session,film,fallback);
    }).catch(e=>{if(active===session)active=null;e.stageLoad=true;throw e;});
    return session.task;
  }
  function release(video){
    if(active&&active.video!==video)return;
    const previous=active;active=null;
    previous?.stop?.();
    Object.assign(state,initialState(film));
    video.removeAttribute('src');video.load();
  }
  return {state,load,release};
};
window.StageFilm=window.createStageFilm(window.FNF_STAGE_FILMS,'fnf-stage03-film-v1',1920,1080);
