(function(root){
  'use strict';
  const atlas=root.PACKED_GAME_ART;
  const pages=new Map(),tasks=new Map(),surfaces=new Map();
  async function image(url){
    for(let attempt=0;attempt<2;attempt++){
      try{
        return await new Promise((resolve,reject)=>{
          const element=new Image();
          function cleanup(){clearTimeout(timer);element.onload=element.onerror=null;}
          function fail(){
            cleanup();element.removeAttribute('src');
            reject(Object.assign(new Error('画面加载失败'),{artLoad:true}));
          }
          const timer=setTimeout(fail,25000);
          element.onload=()=>{cleanup();resolve(element);};
          element.onerror=fail;
          const src=new URL(url,location.href);
          if(attempt&&location.protocol!=='file:')src.searchParams.set('retry',Date.now().toString(36));
          element.src=src.href;
        });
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
