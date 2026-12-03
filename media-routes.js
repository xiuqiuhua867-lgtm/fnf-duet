(function(root){
  'use strict';
  const hosted=location.hostname==='xiuqiuhua867-lgtm.github.io';
  const prefix='https://storage.googleapis.com/download/storage/v1/b/fnf-duet-music-3260138c9be549/o/webfive%2F';
  const address=name=>prefix+name+'?alt=media';
  function aborted(){return new DOMException('已取消下载','AbortError');}
  async function read(url,size,signal,progress,range){
    if(signal.aborted)throw aborted();
    const controller=new AbortController();
    const cancel=()=>controller.abort();
    signal.addEventListener('abort',cancel,{once:true});
    let timer;
    function arm(ms){clearTimeout(timer);timer=setTimeout(cancel,ms);}
    try{
      arm(75000);
      const response=await fetch(url,{signal:controller.signal,credentials:'omit',headers:range?{Range:range.header}:{}});
      if(range){
        if(response.status!==206||response.headers.get('Content-Range')!==range.expected)
          throw Object.assign(Error('视频分段范围无效'),{rangeIgnored:response.status===200});
      }else if(!response.ok)throw Error('资源下载失败');
      if(!response.body?.getReader){
        arm(60000);
        const result=await response.arrayBuffer();if(result.byteLength!==size)throw Error('资源大小不符');
        progress(size);return result;
      }
      const reader=response.body.getReader(),bytes=new Uint8Array(size);
      let offset=0;
      for(;;){
        const {done,value}=await reader.read();if(done)break;
        if(value.length+offset>size)throw Error('资源大小不符');
        bytes.set(value,offset);offset+=value.length;progress(offset);arm(45000);
      }
      if(offset!==size)throw Error('资源未完整下载');
      return bytes.buffer;
    }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);cancel();}
  }
  async function verify(bytes,expected){
    if(root.crypto?.subtle){
      const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
      if(Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')!==expected)throw Error('资源校验失败');
    }
    return bytes;
  }
  async function race(first,backup,progress,signal){
    const controller=new AbortController(),cancel=()=>controller.abort();
    if(signal?.aborted)throw aborted();
    signal?.addEventListener('abort',cancel,{once:true});
    let kick;
    const startBackup=new Promise(resolve=>{kick=resolve;}),seen=[0,0];
    const update=(i,n)=>{seen[i]=n;if(!controller.signal.aborted)progress(Math.max(...seen));};
    const timer=setTimeout(()=>{if(!seen[0])kick();},6000);
    try{
      if(typeof Promise.any!=='function'){
        try{return await first(controller.signal,n=>update(0,n));}
        catch(e){if(controller.signal.aborted)throw e;return await backup(controller.signal,n=>update(1,n));}
      }
      const a=first(controller.signal,n=>update(0,n)).catch(e=>{kick();throw e;});
      const b=startBackup.then(()=>{if(controller.signal.aborted)throw aborted();return backup(controller.signal,n=>update(1,n));});
      return await Promise.any([a,b]);
    }finally{clearTimeout(timer);cancel();kick();signal?.removeEventListener('abort',cancel);}
  }
  root.FNFMediaRoutes={hosted,address,read,verify,race,decode};
  root.createChartPack=function(id,spec){
    let task,received=0;
    async function load(){
      const update=n=>{received=n;root.dispatchEvent(new Event('track-resource-progress'));};
      const checked=(url,signal,note)=>read(url,spec.bytes,signal,note).then(bytes=>verify(bytes,spec.hash));
      const original=(signal,note)=>checked(spec.file,signal,note);
      const bytes=hosted?await race((signal,note)=>checked(address(spec.hash+'.pack'),signal,note),original,update):
        await original(new AbortController().signal,update);
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const data=await new Response(stream).json();
      root['SONG'+id+'_DATA']=data.standard;
      root['SONG'+id+'_EASY_DATA']=data.easy;
      update(spec.bytes);
    }
    return {size:spec.bytes,get bytes(){return received;},load(){
      if(!task)task=load().catch(e=>{task=null;throw Object.assign(Error('谱面加载失败'),{chartLoad:true,cause:e});});
      return task;
    }};
  };

  async function decode(bytes,file){
    const blob=new Blob([bytes],{type:file.endsWith('.webp')?'image/webp':'image/png'});
    if(typeof createImageBitmap==='function'){
      try{return await createImageBitmap(blob);}catch{/* Some browsers only decode WebP through an image element. */}
    }
    const url=URL.createObjectURL(blob);
    try{
      const img=new Image();
      await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('图片无法解码'));img.src=url;});
      return img;
    }finally{URL.revokeObjectURL(url);}
  }
  root.createTrackArt=function(id){
    const packs=root.FNF_TRACK_ART_PACKS[id],images=new Map(),received=new Array(packs.length).fill(0);
    const pieces=new Map(),originalBytes=new Map();
    const size=packs.reduce((n,p)=>n+p.bytes,0),members=new Set(packs.flatMap(p=>p.files.map(f=>f[0])));
    let task,controller,notify=0;
    function progress(i,n){
      received[i]=n;
      if(!notify)notify=requestAnimationFrame(()=>{notify=0;root.dispatchEvent(new Event('track-resource-progress'));});
    }
    async function decodePack(pack,bytes,signal){
      const result=[];
      try{
        let at=0;
        for(const [url,length] of pack.files){
          if(signal.aborted)throw aborted();
          result.push([url,await decode(new Uint8Array(bytes,at,length),url)]);at+=length;
        }
        if(signal.aborted)throw aborted();
        return result;
      }catch(e){for(const [,im] of result)im.close?.();throw e;}
    }
    async function packed(pack,signal,note){
      const output=new Uint8Array(pack.bytes);
      let at=0;
      for(const [length,hash] of pack.pieces||[[pack.bytes,pack.hash]]){
        if(signal.aborted)throw aborted();
        let data=pieces.get(hash);
        if(!data){
          const url=address(hash+(pack.pieces?'.chunk':'.pack'));
          data=await verify(await read(url,length,signal,n=>note(at+n)),hash);
          if(signal.aborted)throw aborted();pieces.set(hash,data);
        }
        output.set(new Uint8Array(data),at);at+=length;note(at);
      }
      return decodePack(pack,await verify(output.buffer,pack.hash),signal);
    }
    async function originals(pack,signal,note){
      const counts=pack.files.map(([url])=>originalBytes.get(url)?.byteLength||0);
      let next=0;
      async function worker(){
        while(next<pack.files.length){
          if(signal.aborted)throw aborted();
          const i=next++,[url,length]=pack.files[i];
          if(originalBytes.has(url))continue;
          const bytes=await read(url,length,signal,n=>{counts[i]=n;note(counts.reduce((a,b)=>a+b,0));});
          if(signal.aborted)throw aborted();
          originalBytes.set(url,bytes);
        }
      }
      const answers=await Promise.allSettled([worker(),worker()]);
      const failure=answers.find(a=>a.status==='rejected');
      if(failure||signal.aborted)throw failure?.reason||aborted();
      let at=0;const bytes=new Uint8Array(pack.bytes);
      for(const [url,length] of pack.files){bytes.set(new Uint8Array(originalBytes.get(url)),at);at+=length;}
      return decodePack(pack,await verify(bytes.buffer,pack.hash),signal);
    }
    async function load(signal){
      const remaining=packs.map((p,i)=>[p,i]).filter(([p])=>!images.has(p.files[0][0]));
      let next=0;
      async function worker(){
        while(next<remaining.length){
          if(signal.aborted)throw aborted();
          const [pack,i]=remaining[next++],update=n=>progress(i,n);
          const origin=(signal,note)=>originals(pack,signal,note);
          let decoded;
          if(hosted)decoded=await race((s,note)=>packed(pack,s,note),origin,update,signal);
          else decoded=await origin(signal,update);
          for(const [url,img] of decoded)images.set(url,img);
          for(const [,hash] of pack.pieces||[[pack.bytes,pack.hash]])pieces.delete(hash);
          for(const [url] of pack.files)originalBytes.delete(url);
          update(pack.bytes);
        }
      }
      const answers=await Promise.allSettled([worker(),worker(),worker()]);
      const failure=answers.find(a=>a.status==='rejected');
      if(failure)throw Object.assign(Error('画面加载失败'),{artLoad:true,cause:failure.reason});
    }
    return {size,has:url=>members.has(url),get bytes(){return received.reduce((a,b)=>a+b,0);},image:url=>images.get(url),
      cancel(){controller?.abort();},
      load(){
        if(!task){
          controller=new AbortController();
          task=load(controller.signal).catch(e=>{task=null;throw e;}).finally(()=>{controller=null;});
        }
        return task;
      }};
  };
})(window);
