(function(){
 'use strict';
 // A new release adds one entry and its gameplay module; the directory never changes layout.
 const catalog=[
   {id:'01',title:'要举止得体',artist:'情绪 × 星界',cover:'assets/packed/court.webp',stage:'情绪与星界演奏舞台'},
   {id:'02',title:'这样就死掉的话也太没出息了！',artist:'夏色祭 × 百鬼绫目',cover:'assets/song02/cover.png',stage:'夏色祭与百鬼绫目演奏舞台',sceneFile:'song02-menu07.js',pixel:true},
   {id:'03',title:'呐呐呐',artist:'镜音铃 × 初音未来',cover:'assets/song03/cover.png',stage:'镜音铃与初音未来演奏舞台',sceneFile:'song03-multi.js'},
   {id:'04',title:'目撃！テト31世',artist:'雨衣 × 重音テト',cover:'assets/song04/cover.png',stage:'雨衣与重音演奏舞台',sceneFile:'song04.js'},
   {id:'05',title:'Telecaster B-boy',artist:'田中姬 × 铃木雏',cover:'assets/song05/cover.webp',stage:'HIMEHINA 双人持琴演奏舞台',sceneFile:'song05.js'}
 ];
 const q=new URLSearchParams(location.search);
 let selected=(catalog.find(t=>t.id===q.get('song'))||catalog[0]).id;
 const music=document.getElementById('music'),tracks={};
 for(const {id} of catalog)tracks[id]={data:null,ui:null,scene:null,audio:TRACK_MANIFEST[id].audio};
 Object.assign(tracks['01'],{data:window.COURT_DATA,scene:window.CourtScene,ui:window.FnfUI,
  audio:{file:music.dataset.src,bytes:Number(music.dataset.bytes),sha256:music.dataset.sha256}});
 tracks['03'].film=window.StageFilm;
 tracks['05'].film=window.createStageFilm(window.SONG05_FILMS,'fnf-stage05-film-v1',1280,720);
 if(window.createTrackArt&&typeof AbortController==='function'&&location.protocol!=='file:'){
   for(const id of ['04','05']){
     tracks[id].art=window.createTrackArt(id);
     if(typeof DecompressionStream==='function'&&window.FNF_CHART_PACKS)
       tracks[id].chartPack=window.createChartPack(id,window.FNF_CHART_PACKS[id]);
   }
 }
 const versions={'song02-menu07.js':'mobile-inline01','song03-multi.js':'full-film03','song04.js':'stage69-web02','song05.js':'concert64-web02'};
 const scripts=new Map();
 function loadScript(file){
  if(!scripts.has(file))scripts.set(file,new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.src=file+'?v='+(versions[file]||'webperf04');
   const fail=()=>{clearTimeout(timer);script.onload=script.onerror=null;script.remove();scripts.delete(file);reject(Object.assign(Error('曲目文件载入失败'),{chartLoad:true}));};
   script.fetchPriority='high';
   const timer=setTimeout(fail,90000);
   script.onload=()=>{clearTimeout(timer);resolve();};script.onerror=fail;
   document.head.appendChild(script);
  }));
  return scripts.get(file);
 }
 async function loadScene(id){
  const track=tracks[id];
  if(!track.scene){
   await Promise.all([track.chartPack?track.chartPack.load():loadScript('assets/song'+id+'/data.js'),
     track.installScene?undefined:loadScript(catalog.find(item=>item.id===id).sceneFile)]);
   if(!track.scene){
    const media=window['SONG'+id+'_DATA'];
    track.data={config:media.config,chart:media.chart};
    track.installScene();
   }
  }
  return track;
 }
 function loadEasy(id){return tracks[id].chartPack?tracks[id].chartPack.load():loadScript(id==='01'?'easy.js':'assets/song'+id+'/easy.js');}
 const list=document.getElementById('track-list'),hint=document.getElementById('track-scroll-hint');
 for(const item of catalog){const cover=new Image();cover.src=item.cover;}
 function setSelected(id,updateURL=false){
   const meta=catalog.find(t=>t.id===id);if(!meta)return;
   selected=id;window.LOCAL_TRACK=id;document.body.dataset.localTrack=id;
   for(const tile of list.querySelectorAll('.track-card')){
     const active=tile.dataset.song===id;tile.setAttribute('aria-pressed',String(active));
     tile.querySelector('.track-state').textContent=active?'→':'↗';
   }
   document.getElementById('current-number').textContent=id;
   document.getElementById('current-title').textContent=meta.title;
   const preview=document.getElementById('track-preview'),image=preview.querySelector('img');
   preview.dataset.pixel=String(!!meta.pixel);image.dataset.src=meta.cover;image.alt=meta.title+'的游戏场景';
   if(updateURL||image.hasAttribute('src'))image.src=meta.cover;
   document.getElementById('stage').setAttribute('aria-label',meta.stage);
   if(updateURL){
     const u=new URL(location.href);u.searchParams.set('song',id);u.searchParams.set('view','select');
     history.replaceState(history.state,'',u.href);
   }
 }
 window.FNFTrackMenu={tracks,loadScene,loadEasy,selected:()=>selected,setSelected};
 window.COURT_DATA=tracks[selected].data;
 Object.assign(music.dataset,{src:tracks[selected].audio.file,bytes:String(tracks[selected].audio.bytes),sha256:tracks[selected].audio.sha256});
 const navigate=id=>{
   // Keep the current document and audio context alive. Every physical
   // click gets the original confirmation; no navigation debounce.
   window.CourtSounds?.play('confirmMenu',{volume:.65});
   if(id!==selected&&window.selectTrackInPlace?.(id))setSelected(id,true);
 };
 const element=(tag,cls,content)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(content!==undefined)e.textContent=content;return e};
 for(const item of catalog){
   const active=item.id===selected,tile=element('button','track-card');
   tile.type='button';tile.id='track'+item.id;tile.dataset.song=item.id;tile.setAttribute('aria-pressed',String(active));
   const no=element('span','track-number',item.id),copy=element('span','track-caption'),state=element('span','track-state',active?'→':'↗');
   copy.append(element('strong','',item.title),element('small','',item.artist));state.setAttribute('aria-hidden','true');
   tile.append(no,copy,state);tile.onclick=()=>navigate(item.id);list.append(tile);
 }
 list.addEventListener('keydown',e=>{
   if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
   const all=[...list.querySelectorAll('button')],i=all.indexOf(document.activeElement);if(i<0)return;
   e.preventDefault();e.stopPropagation();const next=e.key==='Home'?0:e.key==='End'?all.length-1:Math.max(0,Math.min(all.length-1,i+(e.key==='ArrowUp'?-1:1)));
   all[next].focus();all[next].scrollIntoView({block:'nearest'});if(next!==i)window.CourtSounds?.play('scrollMenu',{volume:.65,channel:'track-focus'});
 });
 window.refreshTrackList=()=>{hint.hidden=list.scrollHeight<=list.clientHeight+2;};
 if(window.ResizeObserver)new ResizeObserver(()=>{if(list.clientHeight>0)hint.hidden=list.scrollHeight<=list.clientHeight+2;}).observe(list);
 document.getElementById('track-count').textContent=catalog.length;
 setSelected(selected);
})();
