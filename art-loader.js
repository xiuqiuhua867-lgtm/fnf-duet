(function(root){
  'use strict';
  const atlas=root.PACKED_GAME_ART;
  const pages=new Map(),tasks=new Map(),surfaces=new Map();
  function readImage(url,timeout=25000,signal){
    return new Promise((resolve,reject)=>{
      if(signal?.aborted){reject(new Error('图片请求已结束'));return;}
      const element=new Image();
      function cleanup(){
        clearTimeout(timer);element.onload=element.onerror=null;
        signal?.removeEventListener('abort',fail);
      }
      function fail(){
        cleanup();element.removeAttribute('src');
        reject(Object.assign(new Error('画面加载失败'),{artLoad:true}));
      }
      const timer=setTimeout(fail,timeout);
      element.onload=()=>{cleanup();resolve(element);};
      element.onerror=fail;
      if(url.origin!==location.origin&&location.protocol!=='file:')element.crossOrigin='anonymous';
      signal?.addEventListener('abort',fail,{once:true});
      element.src=url.href;
    });
  }
  let preferMirror=true;
  async function image(url,alternate,timeout=25000){
    const source=new URL(url,location.href);
    if(alternate){
      const mirror=new URL(alternate);
      const routes=preferMirror?[mirror,source]:[source,mirror];
      async function fetchRoute(route,signal){
        const result=await readImage(route,timeout,signal);
        preferMirror=route===mirror;
        return result;
      }
      if(typeof AbortController!=='function'||typeof Promise.any!=='function'){
        try{return await fetchRoute(routes[0]);}
        catch{return fetchRoute(routes[1]);}
      }
      const controller=new AbortController();
      let startBackup;
      const delayed=new Promise(resolve=>{startBackup=resolve;});
      const timer=setTimeout(startBackup,3500);
      const first=fetchRoute(routes[0],controller.signal).catch(error=>{startBackup();throw error;});
      const backup=delayed.then(()=>fetchRoute(routes[1],controller.signal));
      try{return await Promise.any([first,backup]);}
      catch{throw Object.assign(new Error('画面加载失败'),{artLoad:true});}
      finally{clearTimeout(timer);controller.abort();startBackup();}
    }
    for(let attempt=0;attempt<2;attempt++){
      try{
        if(attempt&&location.protocol!=='file:')source.searchParams.set('retry',Date.now().toString(36));
        return await readImage(source,timeout);
      }catch(error){if(attempt)throw error;}
    }
  }
  function load(group){
    if(tasks.has(group))return tasks.get(group);
    const routes=root.FNFMediaRoutes;
    const mirror=group==='hud'&&routes?.hosted?routes.address('hud-a8521f809469.webp'):null;
    const file='assets/packed/'+atlas.sheets[group];
    let request;
    if(mirror&&routes.decode&&typeof AbortController==='function'){
      const fetchImage=(url,signal,note)=>routes.read(url,785368,signal,note).then(bytes=>routes.decode(bytes,file));
      request=routes.race((sig,note)=>fetchImage(mirror,sig,note),(sig,note)=>fetchImage(file,sig,note),()=>{});
    }else request=image(file,mirror,mirror?60000:25000);
    const task=request.then(element=>{
      pages.set(group,element);return element;
    }).catch(e=>{tasks.delete(group);throw e;});
    tasks.set(group,task);
    return task;
  }
  function draw(ctx,id,x,y,scale=1){
    const frame=atlas.frames[id];
    const [group,sx,sy,sw,sh,, ,left,top,width,height]=frame;
    ctx.drawImage(pages.get(group),sx,sy,sw,sh,x+left*scale,y+top*scale,width*scale,height*scale);
  }
  function surface(id){
    if(surfaces.has(id))return surfaces.get(id);
    const f=atlas.frames[id],c=document.createElement('canvas');
    c.width=f[5];c.height=f[6];draw(c.getContext('2d'),id,0,0,1);
    surfaces.set(id,c);return c;
  }
  root.WebArt={load,draw,surface,image};
})(window);
