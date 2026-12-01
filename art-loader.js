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
  async function image(url,alternate){
    const source=new URL(url,location.href);
    if(alternate&&typeof AbortController==='function'&&typeof Promise.any==='function'){
      const controller=new AbortController();
      let startOriginal;
      const delayed=new Promise(resolve=>{startOriginal=resolve;});
      const timer=setTimeout(startOriginal,3500);
      const mirror=readImage(new URL(alternate),17000,controller.signal).catch(error=>{startOriginal();throw error;});
      const original=delayed.then(()=>readImage(source,25000,controller.signal));
      try{return await Promise.any([mirror,original]);}
      catch{/* Retry below with a fresh request to the original URL. */}
      finally{clearTimeout(timer);controller.abort();startOriginal();}
      source.searchParams.set('retry',Date.now().toString(36));
      return readImage(source);
    }
    for(let attempt=0;attempt<2;attempt++){
      try{
        if(attempt&&location.protocol!=='file:')source.searchParams.set('retry',Date.now().toString(36));
        return await readImage(source);
      }catch(error){if(attempt)throw error;}
    }
  }
  function load(group){
    if(tasks.has(group))return tasks.get(group);
    const task=image('assets/packed/'+atlas.sheets[group]).then(element=>{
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
