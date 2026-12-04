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
 const versions={'song02-menu07.js':'mobile-inline01','song03-multi.js':'full-film04','song04.js':'stage69-miss03','song05.js':'guitar-miss04'};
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

(function(root){
'use strict';
const track=root.FNFTrackMenu.tracks['04'];
track.installScene=function(){
const M=root.SONG04_DATA,oldUI=root.FNFTrackMenu.tracks['01'].ui,W=1920,H=1080,DIR=['left','down','up','right'];
const INK='#1b1232',PAPER='#fff8e8',NAVY='#240c59',RED='#ff305e',BLUE='#3588fb',colors=['#ac78f3','#24cbe8','#aadd49','#ff5478'];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mod=(x,n)=>(x%n+n)%n,smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
let atlas,loading,ready=false,settings={downscroll:false,scrollSpeed:870};
const rows=M.phrases,A=M.atlas,roots=[497,1423],beat=.375,beatOrigin=M.chart.beatOrigin;
const find=(arr,t,get)=>{let l=0,r=arr.length;while(l<r){const m=(l+r)>>>1;if(get(arr[m])<=t)l=m+1;else r=m;}return l-1};
const rect=(c,x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
const round=(c,x,y,w,h,r,col)=>{c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()};
const poly=(c,p,col)=>{c.fillStyle=col;c.beginPath();c.moveTo(...p[0]);for(let i=1;i<p.length;i++)c.lineTo(...p[i]);c.closePath();c.fill()};
function txt(c,v,x,y,size,col=PAPER,family='Arial',stroke=0,align='center'){c.font='900 '+size+'px '+family;c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';if(stroke){c.strokeStyle=INK;c.lineWidth=stroke;c.strokeText(v,x,y)}c.fillStyle=col;c.fillText(v,x,y)}
function spr(c,k,x,y,w,h){const a=A[k];if(!a||!atlas)return;const [sx,sy,sw,sh]=a;c.drawImage(atlas,sx,sy,sw,sh,x,y,w??sw,h??sh)}
function centered(c,k,x,y,w,h=w){spr(c,k,x-w/2,y-h/2,w,h)}
function loadArt(){
 if(!loading){
  const file='assets/song04/atlas.webp';
  const request=track.art?track.art.load().then(()=>track.art.image(file)):WebArt.image(file);
  loading=request.then(image=>{atlas=image;ready=true;}).catch(error=>{loading=null;throw error;});
 }
 return loading;
}
function phrase(t){const j=find(rows,t,n=>n.start);return j<0?null:rows[j]}
const ray=(c,cx,cy,base,alt,n=18,phase=0)=>{
 rect(c,-60,-60,W+120,H+120,base);
 for(let i=0;i<n;i++){const a=2*Math.PI*i/n+phase,b=a+Math.PI/n*.82;poly(c,[[cx,cy],[cx+2400*Math.cos(a),cy+2400*Math.sin(a)],[cx+2400*Math.cos(b),cy+2400*Math.sin(b)]],alt)}
};
function outline(c,x,y,w,h,col=PAPER){c.strokeStyle=col;c.lineWidth=3;c.strokeRect(x,y,w,h)}
function diamond(c,x,y,r,col){poly(c,[[x,y-r],[x+r,y],[x,y+r],[x-r,y]],col)}
function headline(c,word,x,y,s,col=PAPER){txt(c,word,x+10,y+12,s,INK,'Georgia');txt(c,word,x,y,s,col,'Georgia')}
function tag(c,label,x,y,w=210,color=PAPER,fg=INK){c.save();c.translate(x,y);c.rotate(-.035);rect(c,-w/2+5,-20+5,w,40,INK);rect(c,-w/2,-20,w,40,color);txt(c,label,0,0,25,fg,'Arial');c.restore()}
function question(t){return t<12.5?1:t<18.5?2:t<24.5?3:4}
const questionText=[['君の一番','かわいいところ？'],['飛び出ちゃうもの','な〜んだ？'],['大きくなると','固くなるもの？'],['君が一番','ドキドキするの？']];
const letterLines=[
 [59.60,60.60,'よいこのみんなへ'],
 [60.87,62.73,'今からボクは、お前らの'],
 [62.89,63.25,'■■■■■ を'],
 [63.25,65.75,'いただきに参上します！'],
 [65.80,68.00,'from テト31世'],
 [68.50,71.10,'p.s. ちなみにボクは〜'],
 [71.10,75.70,'名画も秘宝も、|絶〜っ対 奪ったりなんて|しないんだからね？'],
 [75.71,77.50,'…ほ、本当だよ？'],
 [77.50,82.80,'あ、あと… 最後に一言…|ういちゃんに|どうしても伝えたいことが|あるんだ！']
];
function letterWriting(c,t){
 const page=t<68.5?0:1,arr=letterLines.filter(x=>page===0?x[0]<68.5:x[0]>=68.5);
 let lines=[];
 for(const [a,b,v] of arr){
  if(t<a)continue;let n=Math.floor(clamp((t-a)/(b-a))*v.length),str=v.slice(0,n);
  lines.push(...str.split('|'));
 }
 const max=5;lines=lines.slice(-max);
 c.font='700 27px "Yu Gothic", "Meiryo", sans-serif';c.textAlign='left';c.textBaseline='middle';c.fillStyle=INK;
 lines.forEach((s,i)=>c.fillText(s,-224,-64+i*47,448));
 if(page===0&&t>=66.2){c.save();c.translate(166,139);c.rotate(.18);c.strokeStyle='#b5245e';c.lineWidth=5;c.strokeRect(-70,-34,140,68);txt(c,'31',0,0,47,'#b5245e','Georgia');c.restore()}
 if(page===1){c.save();c.translate(187,151);c.rotate(.18);txt(c,'P.S.',0,0,38,'#b5245e','Georgia');c.restore()}
}
function styleAt(t){
 const p=phrase(t),ly=p?.lyric||'',sec=p?.section||'S00';
 if(t<6.5)return {kind:'title',word:'31',color:RED};
 if(t<29.4)return {kind:'question',word:'Q.'+question(t),color:p?.side==='L'?'#fa3b81':PAPER,answer:p?.side==='L',q:question(t)};
 if(t<30.65)return {kind:'logout',word:'LOG OUT'};
 if(t<33.5)return {kind:'question',word:p?.side==='L'?'NO.':'AH YEAH!',color:p?.side==='L'?'#f968b2':RED,answer:true,q:4};
 if(t<58.2||t>=92.3&&t<118||t>=125.35&&t<135.0){
  let word=ly.startsWith('PARTY')?'PARTY':ly.startsWith('PUMPKIN')?'PUMPKIN':ly.startsWith('ZOMBIE')?'ZOMBIE':ly.startsWith('CANDY')?'CANDY':ly.includes('チョコ')?'CHOCOLATE':t>=125.35?'CATCH ME!':p?.side==='L'?'31st':'TETO!';
  return {kind:'chorus',word,color:word==='PUMPKIN'?'#ffba3b':word==='ZOMBIE'?'#35d4bc':word==='CANDY'?'#f9ad58':word==='CHOCOLATE'?'#a477d7':RED,side:p?.side};
 }
 if(t<59.6)return {kind:'letter',word:'NOTICE',side:'L'};
 if(t<83)return {kind:'letter',word:'NOTICE',side:p?.side};
 if(t<90.7)return {kind:'dialogue',word:t<86?'!?':t<89?'NO.':'AHHH!',side:p?.side};
 if(t<92.3)return {kind:'count',word:'READY'};
 if(t<125.35)return {kind:'credits',word:'CASE 31'};
 return {kind:'end',word:'CASE CLOSED'};
}
function world(c,t){
 const s=styleAt(t),p=phrase(t),phase=mod((t-.2435)/beat,1),pulse=Math.exp(-phase*7);
 // composition intentionally leaves the two performers and eight HUD lanes readable.
 switch(s.kind){
 case 'title':{
  rect(c,-100,-100,W+200,H+200,INK);ray(c,960,554,INK,'#301748',18,.12);
  c.save();c.translate(960,540);c.rotate(-.06);
  for(let i=0;i<3;i++){outline(c,-322+12*i,-314+12*i,644-24*i,628-24*i,i===0?'#9d5c8b':'#3c2851')}
  headline(c,'31',0,-35,370,RED);txt(c,'TETO THE 31st',0,202,42,PAPER,'Georgia');c.restore();
  tag(c,'CASE FILE',960,192,230,PAPER);break;
 }
 case 'question':{
  if(!s.answer){
   ray(c,960,562,'#f7f3e8','#e1deda',24,.04);
   poly(c,[[690,-60],[1230,-60],[1180,1140],[740,1140]],'#fff9ec');
   headline(c,s.word,960,455,228,INK);
   const lines=questionText[s.q-1];for(let i=0;i<lines.length;i++)txt(c,lines[i],960,635+i*49,32,INK,'"Yu Gothic');
   diamond(c,960,778,12,RED);
  }else{
   rect(c,-100,-100,W+200,H+200,s.color);
   poly(c,[[-60,120],[1980,340],[1980,725],[-60,954]],NAVY);
   headline(c,s.word,960,505,s.word.length>5?112:190);
   tag(c,'ANSWER '+String(s.q),960,680,230,PAPER);
  }break;
 }
 case 'logout':{
  rect(c,-80,-80,W+160,H+160,'#16151e');outline(c,655,374,610,330,'#faf4ec');
  txt(c,'×',960,466,118,RED);txt(c,'LOG OUT',960,592,56,PAPER,'Georgia');break;
 }
 case 'chorus':{
  ray(c,960,665,NAVY,s.color,18,.06+(pulse*.018));
  const w=s.word.length,sz=w>9?150:w>6?212:272;
  if(t>=92.3&&t<104.2){
   // The MV's social-post contact sheet, reinterpreted as a four-card detective
   // evidence wall with a changing case stamp instead of literal copied UI.
   c.save();c.translate(960,500);c.rotate(-.025);
   rect(c,-336+13,-242+14,672,484,INK);rect(c,-336,-242,672,484,'#f8f1e6');
   rect(c,-313,-218,626,66,INK);txt(c,'EVIDENCE  /  31',0,-185,34,PAPER,'Georgia');
   for(let k=0;k<4;k++){let x=-304+k%2*310,y=-139+Math.floor(k/2)*170;
    rect(c,x,y,294,155,k%2?s.color:NAVY);outline(c,x+5,y+5,284,145,PAPER);
    txt(c,k===0?'UI':k===1?'TETO':k===2?s.word:'31st',x+147,y+78,k===2?38:61,k%2?INK:PAPER,'Georgia');
    diamond(c,x+17,y+17,7,PAPER);diamond(c,x+277,y+138,7,PAPER)
   }
   c.restore();
  }else{
   c.save();c.translate(960,465);c.rotate(-.035);headline(c,s.word,0,0,sz);c.restore();
  }
  // Small offset print-registration marks are a recurring MV-inspired motif.
  for(let z=0;z<3;z++){diamond(c,884+z*76,708,12+3*pulse,PAPER)}
  tag(c,s.side==='BOTH'?'DOUBLE ACT':s.side==='L'?'DETECTIVE':'PHANTOM',960,775,260,PAPER);
  break;
 }
 case 'letter':{
  ray(c,960,600,'#f6bedc','#ffe0ec',18,.11);
  c.save();c.translate(960,538);c.rotate(-.045);
  rect(c,-285+14,-258+15,570,485,'#77465d');rect(c,-285,-258,570,485,'#fff3e7');
  outline(c,-263,-236,526,441,'#c771a1');txt(c,'NOTICE',0,-174,83,INK,'Georgia');rect(c,-207,-100,414,6,RED);
  for(let i=0;i<5;i++)rect(c,-224,-42+i*47,448,2,'#ead4d8');
  letterWriting(c,t);c.restore();
  tag(c,s.side==='R'?'FROM: TETO':'PREVIEW LETTER',960,827,305,INK,PAPER);break;
 }
 case 'dialogue':{
  ray(c,960,640,'#fbd0e3','#f4a9cb',20,.08);
  headline(c,s.word,960,418,s.word.length>2?172:286,RED);
  const str=t<84.55?'おかしなこと言ってもいい？':t<86?'ボクと結婚してくれ！':t<89?'するワケないんだがー？':'ぬあああああ！';
  round(c,705,640,510,150,4,INK);outline(c,716,651,488,128,PAPER);
  txt(c,str,960,713,32,PAPER,'Yu Gothic');break;
 }
 case 'count':{
  rect(c,-100,-100,W+200,H+200,INK);const n=clamp(Math.floor((t-90.78)/.375)+1,1,4);
  headline(c,String(n),960,515,310,RED);tag(c,'READY?',960,730,224,PAPER);break;
 }
 case 'credits':{
  rect(c,-80,-80,W+160,H+160,'#181323');ray(c,960,580,'#181323','#272039',20,.08);
  txt(c,'INTERMISSION',960,383,68,PAPER,'Georgia');outline(c,705,451,510,196,'#aa709b');txt(c,'Hallo Cel',960,504,51,PAPER,'Georgia');txt(c,'UI × TETO',960,582,37,'#fdb1cc');break;
 }
 default:{
  rect(c,-80,-80,W+160,H+160,'#15131f');headline(c,'CASE CLOSED',960,500,125,PAPER);tag(c,'31st',960,675,180,RED);break;
 }}
 // A flat stage-print platform (not a realistic floor) keeps foot contact legible.
 const foot=settings.downscroll?796:858;
 for(let i=0;i<2;i++){const x=roots[i];c.save();c.globalAlpha=.14;poly(c,[[x-245,foot-10],[x+245,foot-10],[x+315,foot+52],[x-315,foot+52]],PAPER);c.restore();rect(c,x-160,foot+12,320,4,i?RED:BLUE)}
}
function idle(t){let f=mod((t-.2435)/beat,1);return f<.24?'idleB':'idleA'}
function motion(t,side,state){
 const h=state?.recentHeads?.[side],miss=state?.lastMissAt?.[side]??-1e3;
 if(t-miss<.25&&t-miss>=0&&(!h||miss>=h.t)) return {key:'miss',age:t-miss,dx:0,dy:0,sx:1,sy:1,rot:0,hold:false,dir:-1};
 if(!h||t<h.t){const b=mod((t-.2435)/beat,1);return {key:idle(t),dx:0,dy:0,sx:1+.009*Math.sin(b*6.283),sy:1-.009*Math.sin(b*6.283),rot:0,hold:false,dir:-1,age:b*beat}}
 const age=t-h.t, lane=h.lane, d=DIR[lane],ls=state?.laneStates?.[side]?.[lane]||{},holding=h.hold>0&&t<h.end&&(state?.autoSides?.[side]||ls.held);
 if(!holding&&age>(h.hold>0?Math.max(.19,h.end-h.t+.09):.215))return {key:idle(t),dx:0,dy:0,sx:1,sy:1,rot:0,hold:false,dir:-1,age};
 // Every distinct judged head restarts the attack age, even if the prior key is identical.
 let prior=null;const fs=state?.feedbackEvents||[];for(let i=fs.length-1;i>=0;i--){const a=fs[i];if(a.side===side&&a.type==='hit'&&a.noteId!==h.id&&a.at<=h.t+.0001){prior=a;break}}
 const repeated=prior&&prior.lane===lane&&h.t-prior.at<.46;
 let imp=Math.exp(-age*22)*(1+.14*Math.sin(age*72)),rel=holding?1:1-smooth((age-.10)/.115);
 let dx=0,dy=0,sx=1,sy=1,rot=0;
 if(lane===0||lane===3){const sg=lane===0?-1:1;dx=sg*(17+imp*(22+(repeated?13:0)))*rel;rot=sg*(1.7+imp*3.2)*rel*Math.PI/180}
 if(lane===2){dy=-(12+imp*(18+(repeated?11:0)))*rel;sy=1+(.025+.065*imp)*rel}
 if(lane===1){dy=(7+imp*(11+(repeated?9:0)))*rel;sy=1-(.035+.07*imp)*rel}
 sx=1/sy;
 if(holding&&age>.085){dx+=3.0*Math.sin(age*2*Math.PI*13);dy+=2.3*Math.cos(age*2*Math.PI*13);sy*=1+.014*Math.sin(age*2*Math.PI*13);sx=1/sy}
 const frame=age<.07?0:holding&&Math.floor((age-.085)*26)%2===1?2:1;
 return {key:d+'_'+frame,frame,age,dx,dy,sx,sy,rot,hold:holding,dir:lane,repeat:!!repeated};
}
function actor(c,t,side,m){
 if(!atlas)return;const x=roots[side],y=settings.downscroll?796:858,asset='actor'+side+'_'+m.key,a=A[asset],base=M.anchors[asset];if(!a||!base)return;
 const scale=1.11,foot=y+(m.dir===2?m.dy:0);
 c.save();c.fillStyle='rgba(15,11,33,'+(m.dir===2?.20:.27)+')';c.beginPath();c.ellipse(x+m.dx*.52,y+6,(m.dir===1?108:m.dir===2?67:84),14,0,0,Math.PI*2);c.fill();c.restore();
 c.save();c.translate(x+m.dx,foot);c.rotate(m.rot);c.scale(m.sx*scale,m.sy*scale);
 // Ground contact: DOWN scale is rooted at the planted shoes, not an offset below the platform.
 // Horizontal motion intentionally shifts the root as the foot makes its posed step.
 spr(c,asset,-base[0],-base[1]);c.restore();
 if(m.key==='miss'){for(let i=0;i<3;i++)round(c,x-31+i*17,y-540+i*3,7,42-i*6,2,'#47345e')}
}
function drawScene(c,t,poses,state){
 c.save();c.scale(c.canvas.width/W,c.canvas.height/H);
 const m=[motion(t,0,state),motion(t,1,state)];
 const active=m.filter(a=>a.dir>=0),cam=active.length===2?.24:.55,dx=active.reduce((a,x)=>a+x.dx,0)*cam,dy=active.reduce((a,x)=>a+x.dy,0)*cam;
 c.translate(clamp(dx,-22,22),clamp(dy,-20,20));world(c,t);
 if(t<135.2){actor(c,t,0,m[0]);actor(c,t,1,m[1])}
 c.restore();return {motion:m,camera:[clamp(dx,-22,22),clamp(dy,-20,20)]};
}
function gameOver(c,t=0,opt={}){
 c.save();c.scale(c.canvas.width/W,c.canvas.height/H);rect(c,0,0,W,H,'#040711');
 let a=opt.phase==='retry'?1-clamp((opt.retryAge-.75)/.65):1,base=A.defeat,anchor=M.anchors.defeat;
 c.globalAlpha=a;const y=880-17*Math.max(0,1-t/.5)**2,x=960;let scale=1.55;
 c.fillStyle='#19253c';c.beginPath();c.ellipse(x,880,200,25,0,0,Math.PI*2);c.fill();
 c.save();c.translate(x,y);c.scale(scale,scale);spr(c,'defeat',-anchor[0],-anchor[1]);
 let pulse=.5+.5*Math.sin((opt.phase==='retry'?10:1.9)*Math.PI*(opt.phase==='retry'?(opt.retryAge||0):t));c.globalAlpha=a*(.18+.82*pulse);
 if(opt.glowLayer)c.drawImage(opt.glowLayer,-anchor[0],-anchor[1]);
 else spr(c,'defeatGlow',-anchor[0],-anchor[1]);
 c.restore();c.restore();return {phase:opt.phase||'loop',defeatedPose:!!base,pulse,glowMasks:opt.glowLayer?['drill0','drill1','tip0','tip1']:['drill0','drill1']};
}
const scene={load:()=>loadArt().then(()=>scene),draw:drawScene,idle,configure:o=>{if(o?.config)settings={...settings,...o.config};return scene},drawGameOver:gameOver,transport:()=>{},pauseStage:()=>{},get ready(){return ready},motion};
const lane=(side,l)=>({x:(side?1245:195)+160*l,y:settings.downscroll?934:146});
function ns(s,n){return s.noteStates?.get?.(n.id)||s.noteStates?.[n.id]||{}}
function good(s){return s.judged&&!['miss','ghost','drop'].includes(s.judgement)}
const icon=share=>share<.25?'low':share>.75?'advantage':'normal';
// Four recognizable arrow silhouettes, cut-paper white keyline and skewed print block.
const pathArrow=c=>{c.beginPath();c.moveTo(-36,-18);c.lineTo(2,-18);c.lineTo(2,-37);c.lineTo(42,0);c.lineTo(2,37);c.lineTo(2,18);c.lineTo(-36,18);c.closePath()};
function arrow(c,l,x,y,s,mode='move'){
 c.save();c.translate(x,y);c.rotate([Math.PI,Math.PI/2,-Math.PI/2,0][l]);c.scale(s/96,s/96);
 c.lineJoin='round';c.lineCap='round';
 if(mode==='receptor'){pathArrow(c);c.fillStyle='#211431';c.fill();c.strokeStyle='#fff3e6';c.lineWidth=5;c.stroke();pathArrow(c);c.strokeStyle='#4d306b';c.lineWidth=2;c.stroke();c.restore();return}
 c.save();c.translate(4,4);pathArrow(c);c.fillStyle=INK;c.fill();c.strokeStyle=INK;c.lineWidth=10;c.stroke();c.restore();
 pathArrow(c);c.strokeStyle=PAPER;c.lineWidth=8;c.stroke();pathArrow(c);c.strokeStyle=INK;c.lineWidth=4;c.stroke();c.fillStyle=mode==='confirm'?PAPER:colors[l];c.fill();
 c.save();pathArrow(c);c.clip();poly(c,[[-38,-20],[-15,-20],[-4,20],[-27,20]],mode==='confirm'?colors[l]:'#ffffff59');rect(c,-36,-18,90,3,'#ffffff8c');c.restore();
 if(mode==='held'){pathArrow(c);c.strokeStyle=PAPER;c.lineWidth=3;c.stroke()}
 c.restore()
}
function roundedTail(c,x,y0,y1,l,alpha=1){
 if(y1<=y0+2)return;c.save();c.globalAlpha*=alpha;const len=y1-y0,w=32,r=w/2,yy=Math.min(y1-r,(y0+y1)/2);
 c.beginPath();c.moveTo(x-r,y0);c.lineTo(x+r,y0);c.lineTo(x+r,yy);c.quadraticCurveTo(x+r,y1,x,y1);c.quadraticCurveTo(x-r,y1,x-r,yy);c.closePath();c.fillStyle=INK;c.fill();c.strokeStyle=PAPER;c.lineWidth=3;c.stroke();
 c.save();c.clip();rect(c,x-r+4,y0,w-8,len,colors[l]);rect(c,x-r+7,y0,6,len,'#ffffff45');c.strokeStyle='#ffffff58';c.lineWidth=4;
 for(let z=y0+30;z<y1-19;z+=68){c.beginPath();c.moveTo(x-r,z);c.lineTo(x+r,z+16);c.stroke()}c.restore();c.restore();
}
function hud(c,t,s){
 const share=clamp(Number.isFinite(s.health)?s.health:.5),seam=530+860*share,y=settings.downscroll?64:1000;
 // fractured ticket divider, duo color bars and unframed face cutouts.
 round(c,516,y-9,888,42,8,INK);round(c,522,y-4,876,32,6,PAPER);
 c.save();c.beginPath();c.roundRect(530,y,860,24,4);c.clip();rect(c,530,y,860,24,TINT(1));rect(c,530,y,seam-530,24,TINT(0));c.restore();
 poly(c,[[seam-12,y-8],[seam+9,y-8],[seam-3,y+31],[seam-24,y+31]],INK);
 const states=[icon(share),icon(1-share)];
 for(let side=0;side<2;side++){
  let k='icon_'+side+'_'+states[side],a=A[k];if(a){let size=108,x=seam+(side?9:-size-9),yy=settings.downscroll?y+8:y-size+16;spr(c,k,x,yy,size,size)}
  const combo=String(s.combo?.[side]||0).padStart(3,'0'),score=String(s.scores?.[side]||0).padStart(6,'0'),acc=(s.accuracy?.[side]??100).toFixed(2);
  txt(c,'SCORE '+score+'   COMBO '+combo+'   ACC '+acc+'%',side?1390:530,settings.downscroll?27:1057,24,side?'#ffc0d2':'#b5ddff','Arial',5);
  const p=s.pop?.[side];if(p&&p.age<.24&&['sick','good','bad','shit'].includes(p.kind)){
   const word=p.kind==='sick'?'SICK!':p.kind==='good'?'GOOD!':'BAD!',xx=side?1300:620,yy=settings.downscroll?810:250;
   txt(c,word,xx+4,yy+5,42,side?RED:BLUE,'Georgia',7);txt(c,word,xx,yy,42,PAPER,'Georgia',5);txt(c,combo,xx,yy+39,30,PAPER,'Arial',5)
  }
 }return {health:share,iconStates:states}
}
function TINT(s){return s?RED:BLUE}
function drawUI(c,t,notes,state={},w=c.canvas.width,h=c.canvas.height){
 if(!ready||t>=135.2)return {notesDrawn:0,sustainDrawn:0,health:state.health};
 t=Math.max(0,t);const down=settings.downscroll,sign=down?-1:1,speed=settings.scrollSpeed,S=100,rec=146;
 c.save();c.scale(w/W,h/H);const v=hud(c,t,state),start=Math.max(0,find(notes,t-4.9,n=>n.hit)),end=Math.min(notes.length,find(notes,t+(H+150)/speed,n=>n.hit)+1);let num=0,holds=0;
 for(let s=0;s<2;s++)for(let l=0;l<4;l++){let p=lane(s,l);arrow(c,l,p.x,p.y,S,'receptor')}
 c.save();if(down){c.translate(0,H);c.scale(1,-1)}
 for(let i=start;i<end;i++){
  const n=notes[i];if(n.hold<=0||t>=n.hit+n.hold)continue;const st=ns(state,n),x=lane(n.side,n.lane).x,hy=rec+(n.hit-t)*speed,tail=rec+(n.hit+n.hold-t)*speed,active=good(st)&&!st.dropped&&t>=n.hit;
  if(tail<0||hy>H+150)continue;c.save();if(active){c.beginPath();c.rect(0,rec,W,H-rec);c.clip()}roundedTail(c,x,active?Math.max(rec,hy):hy,tail,n.lane,st.dropped||st.judgement==='miss'?.40:1);c.restore();holds++;
 }
 c.restore();
 for(let i=start;i<end;i++){const n=notes[i],st=ns(state,n),p=lane(n.side,n.lane),y=p.y+(n.hit-t)*speed*sign;if(y<-S||y>H+S||good(st)||(state.autoSides?.[n.side]&&n.hit<=t))continue;c.save();if(st.judgement==='miss')c.globalAlpha=.47;arrow(c,n.lane,p.x,y,S);c.restore();num++}
 for(let s=0;s<2;s++)for(let l=0;l<4;l++){const st=state.laneStates?.[s]?.[l]||{},p=lane(s,l),age=t-(st.confirmAt??-1000);if(age>=0&&age<.12){arrow(c,l,p.x,p.y,S,'confirm');c.save();c.globalAlpha=1-age/.12;for(let i=0;i<4;i++){const a=i*Math.PI/2+.78;const rr=55+age*145;diamond(c,p.x+Math.cos(a)*rr,p.y+Math.sin(a)*rr,8,PAPER)}c.restore()}else if(st.held||st.pressed)arrow(c,l,p.x,p.y,S,'held')}
 c.restore();return {notesDrawn:num,sustainDrawn:holds,...v}
}
const ui={load:base=>Promise.all([loadArt(),track.art?.has('assets/countdown/go.webp')?track.art.load():oldUI.load(base)]).then(()=>ui),configure:o=>{if(o?.config)settings={...settings,...o.config};return ui},draw:drawUI,lanePosition:lane,iconState:icon,displayHealth:s=>({health:s.health,iconStates:[icon(s.health),icon(1-s.health)]}),warmSplashes:()=>Promise.resolve(),getExtraImage:n=>track.art?.image('assets/countdown/'+n+'.webp')||oldUI.getExtraImage(n),get ready(){return ready}};
(function installStage69(previousScene,previousUI){
let ctx;const images={},dirs=['left','down','up','right'],colors=['#ab68ed','#16dace','#aadd24','#ff3860'];
const assets={"art":{"Teto_idleA":["assets/song04/stage69/characters/Teto_idleA.webp",1087,259],"Teto_idleB":["assets/song04/stage69/characters/Teto_idleB.webp",1093,243],"Teto_idleC":["assets/song04/stage69/characters/Teto_idleC.webp",1101,233],"Teto_downA":["assets/song04/stage69/characters/Teto_downA.webp",1055,245],"Teto_downB":["assets/song04/stage69/characters/Teto_downB.webp",1085,229],"Teto_downC":["assets/song04/stage69/characters/Teto_downC.webp",1095,229],"Teto_downH1":["assets/song04/stage69/characters/Teto_downB.webp",1085,229],"Teto_downH2":["assets/song04/stage69/characters/Teto_downC.webp",1095,229],"Teto_downH3":["assets/song04/stage69/characters/Teto_downC.webp",1095,229],"Teto_upA":["assets/song04/stage69/characters/Teto_upA.webp",1028,199],"Teto_upB":["assets/song04/stage69/characters/Teto_upB.webp",1052,218],"Teto_upC":["assets/song04/stage69/characters/Teto_upC.webp",1045,216],"Teto_upH1":["assets/song04/stage69/characters/Teto_upB.webp",1052,218],"Teto_upH2":["assets/song04/stage69/characters/Teto_upC.webp",1045,216],"Teto_upH3":["assets/song04/stage69/characters/Teto_upC.webp",1045,216],"Teto_rightA":["assets/song04/stage69/characters/Teto_rightA.webp",1111,228],"Teto_rightB":["assets/song04/stage69/characters/Teto_rightB.webp",1106,228],"Teto_rightC":["assets/song04/stage69/characters/Teto_rightC.webp",1103,228],"Teto_rightH1":["assets/song04/stage69/characters/Teto_rightB.webp",1106,228],"Teto_rightH2":["assets/song04/stage69/characters/Teto_rightC.webp",1103,228],"Teto_rightH3":["assets/song04/stage69/characters/Teto_rightC.webp",1103,228],"Teto_downP0":["assets/song04/stage69/characters/Teto_downP0.webp",1026,212],"Teto_downP1":["assets/song04/stage69/characters/Teto_downP1.webp",1026,212],"Teto_downP2":["assets/song04/stage69/characters/Teto_downP2.webp",1026,212],"Teto_downP3":["assets/song04/stage69/characters/Teto_downP3.webp",1026,212],"Teto_downP4":["assets/song04/stage69/characters/Teto_downP4.webp",1026,212],"Teto_downP5":["assets/song04/stage69/characters/Teto_downP5.webp",1026,212],"Teto_downP6":["assets/song04/stage69/characters/Teto_downP6.webp",1026,212],"Teto_downP7":["assets/song04/stage69/characters/Teto_downP7.webp",1026,212],"Teto_sustainP0":["assets/song04/stage69/characters/Teto_sustainP0.webp",1063,216],"Teto_sustainP1":["assets/song04/stage69/characters/Teto_sustainP1.webp",1063,216],"Teto_sustainP2":["assets/song04/stage69/characters/Teto_sustainP2.webp",1063,216],"Teto_sustainP3":["assets/song04/stage69/characters/Teto_sustainP3.webp",1063,216],"Teto_sustainP4":["assets/song04/stage69/characters/Teto_sustainP4.webp",1063,216],"Teto_sustainP5":["assets/song04/stage69/characters/Teto_sustainP5.webp",1063,216],"Teto_sustainP6":["assets/song04/stage69/characters/Teto_sustainP6.webp",1063,216],"Teto_sustainP7":["assets/song04/stage69/characters/Teto_sustainP7.webp",1063,216],"Teto_leftP0":["assets/song04/stage69/characters/Teto_leftP0.webp",937,227],"Teto_leftP1":["assets/song04/stage69/characters/Teto_leftP1.webp",940,227],"Teto_leftP2":["assets/song04/stage69/characters/Teto_leftP2.webp",940,226],"Teto_leftP3":["assets/song04/stage69/characters/Teto_leftP3.webp",942,226],"Teto_leftP4":["assets/song04/stage69/characters/Teto_leftP4.webp",943,226],"Teto_leftP5":["assets/song04/stage69/characters/Teto_leftP5.webp",944,225],"Teto_leftP6":["assets/song04/stage69/characters/Teto_leftP6.webp",944,225],"Teto_leftP7":["assets/song04/stage69/characters/Teto_leftP7.webp",945,227],"Ui_idle_A":["assets/song04/stage69/characters/Ui_idle_A.webp",521,264],"Ui_idle_B":["assets/song04/stage69/characters/Ui_idle_B.webp",519,262],"Ui_idle_C":["assets/song04/stage69/characters/Ui_idle_C.webp",514,253],"Ui_up_A":["assets/song04/stage69/characters/Ui_up_A.webp",492,237],"Ui_up_B":["assets/song04/stage69/characters/Ui_up_B.webp",487,253],"Ui_up_C":["assets/song04/stage69/characters/Ui_up_C.webp",486,256],"Ui_down_A":["assets/song04/stage69/characters/Ui_down_A.webp",450,256],"Ui_down_B":["assets/song04/stage69/characters/Ui_down_B.webp",463,255],"Ui_down_C":["assets/song04/stage69/characters/Ui_down_C.webp",455,256],"Ui_down_H":["assets/song04/stage69/characters/Ui_down_H.webp",460,255],"Ui_leftP0":["assets/song04/stage69/characters/Ui_leftP0.webp",497,257],"Ui_leftP1":["assets/song04/stage69/characters/Ui_leftP1.webp",497,257],"Ui_leftP2":["assets/song04/stage69/characters/Ui_leftP2.webp",497,256],"Ui_leftP3":["assets/song04/stage69/characters/Ui_leftP3.webp",497,256],"Ui_leftP4":["assets/song04/stage69/characters/Ui_leftP4.webp",497,256],"Ui_leftP5":["assets/song04/stage69/characters/Ui_leftP5.webp",497,256],"Ui_leftP6":["assets/song04/stage69/characters/Ui_leftP6.webp",497,256],"Ui_leftP7":["assets/song04/stage69/characters/Ui_leftP7.webp",497,256],"Ui_up_H":["assets/song04/stage69/characters/Ui_up_B.webp",487,253],"Ui_rightP0":["assets/song04/stage69/characters/Ui_rightP0.webp",533,256],"Ui_rightP1":["assets/song04/stage69/characters/Ui_rightP1.webp",533,256],"Ui_rightP2":["assets/song04/stage69/characters/Ui_rightP2.webp",533,257],"Ui_rightP3":["assets/song04/stage69/characters/Ui_rightP3.webp",533,257],"Ui_rightP4":["assets/song04/stage69/characters/Ui_rightP4.webp",533,257],"Ui_rightP5":["assets/song04/stage69/characters/Ui_rightP5.webp",533,257],"Ui_rightP6":["assets/song04/stage69/characters/Ui_rightP6.webp",533,258],"Ui_rightP7":["assets/song04/stage69/characters/Ui_rightP7.webp",533,258]},"avatars":{"Ui_normal":"assets/song04/stage69/avatars/Ui_normal.webp","Ui_advantage":"assets/song04/stage69/avatars/Ui_advantage.webp","Ui_low":"assets/song04/stage69/avatars/Ui_low.webp","Teto_normal":"assets/song04/stage69/avatars/Teto_normal.webp","Teto_advantage":"assets/song04/stage69/avatars/Teto_advantage.webp","Teto_low":"assets/song04/stage69/avatars/Teto_low.webp"},"arrows":"assets/song04/stage69/arrows","defeatMaterial":{"w":274,"h":380,"parts":[{"key":"leftDrill","count":2503},{"key":"rightDrill","count":3499},{"key":"rightInnerFacet","count":24},{"key":"leftTip","count":95},{"key":"rightTip","count":109}],"runs":[[33,187,"iyvYRP9c/3L/hv+Y/6n/uP/E/9D/1//Z/9j/1//S/8v/wv+4/6z/nP+I/3T/XNhEli8="],[34,182,"00r/dv+h/8D/2P/m/+//8v/0//X/9v/2//X/9P/0//P/8//z//P/8//z//P/9P/0//P/8v/y//H/7P/h/9D/uf+e/3r/Ws05"],[35,178,"/1f/kP/A/97/7v/z//T/8//y//D/7//t/+3/7f/t/+3/7f/s/+z/7P/s/+z/7P/s/+z/7P/r/+v/6v/q/+v/6v/r/+3/8P/0//b/9v/0/+L/wP+Q/2PdQg=="],[36,174,"40f/ef+v/93/8//2//P/7//u/+7/7v/u/+7/7f/t/+3/7f/u/+7/7v/u/+7/7f/t/+3/7f/t/+3/7f/t/+3/7P/s/+z/7P/s/+z/6//s/+z/7f/s/+3/7//z//f/9//G"],[37,170,"hSX/X/+e/8z/7//1//X/8v/x/+//7v/t/+7/7f/u/+7/7v/u/+7/7v/u/+7/7v/u/+7/7v/t/+7/7f/t/+3/7f/t/+z/7P/s/+z/7P/s/+z/7P/s/+z/7P/t/+z/7P/r/+z/7//3/74="],[38,168,"60T/lP/Z//L/9//1//L/8f/w//D/8P/v/+//7//u/+7/7v/u/+7/7v/v/+//7//u/+7/7v/u/+7/7//v/+7/7v/u/+3/7f/t/+7/7f/t/+3/7f/s/+z/7P/s/+3/7f/u/+3/7v/u/+//9/+w"],[39,166,"/17/tf/u//f/9f/w//D/8P/w//D/8P/w//D/8P/v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+7/7v/u/+7/7v/u/+7/7v/u/+3/7f/t/+3/7v/u/+7/7//v/+//7//u//H/ow=="],[40,164,"/2b/w//v//T/8f/v/+7/7//v//D/7//v/+//7//w/+//8P/v//D/8P/w//D/8P/w//H/8f/x//H/8f/x//H/8P/w//D/8P/w//D/7//w/+//7//v/+//7//v/+7/7v/u/+//7//v/+//8P/w//D/7P/u/5Y="],[41,164,"/9//8f/w//D/8P/v/+7/7v/v/+//7//v/+//7//v/+//7//v/+//7//v//D/8P/w//H/8f/x//H/8f/x//D/8P/w//D/8P/w//D/8P/w//D/7//v/+//7//v/+//7//v/+//7//v/+//8P/x//D/7P/u/4w="],[42,164,"/8r/7//u//D/8P/u/+3/7v/u/+//7//v/+//7//v/+7/7//v//D/8P/v//D/8P/w//H/8f/w//H/8P/w/+//7//v//D/7//w/+//7//w//D/7//v/+//7//v/+//7//v/+//7//v/+//7//w/+//7P/u/30="],[43,164,"/6v/8P/t//D/8P/u/+3/7v/u/+7/7//v/+//7//v/+//7//v/+//8P/w//D/8P/w//D/8P/w//H/8P/w//D/8P/v/+//7//v/+//8P/w//D/8P/w//D/8P/w/+//7//v/+//7//v/+//7//w/+//7f/u/2w="],[44,164,"/4T/8v/s//D/8P/v/+7/7v/u/+//7v/v/+//7//v/+//7//v//D/8P/w//H/8P/w//D/8P/w//H/8f/x//D/8P/w/+//7//v//D/8P/w//H/8f/x//D/8P/w/+//7//v/+//7//v/+//7//w/+//7v/r/1k="],[45,164,"/2H/8v/s//D/8P/u/+7/7//v/+//7//v/+//7//v//D/8P/v//D/8P/x//H/8P/w//D/8P/w//H/8f/x//H/8P/w//D/8P/v//D/8P/w//H/8f/x//H/8P/w//D/8P/w//D/8P/w/+//8P/x//D/8P/p+Ug="],[46,164,"40L/7v/u/+//7//u/+7/7//v//D/8P/w//D/7//v//D/7//w/+//8P/w//H/8P/x//D/8P/x//H/8P/w//H/8P/x//D/8P/w/+//8P/w//H/8f/x//H/8P/x//D/8f/w//D/8P/w/+//8P/x//D/8f/lzTo="],[47,164,"mCf/4v/x/+//8P/u/+7/7//v/+//7//w/+//7//v/+//7//v/+//8P/w//D/8P/x//H/8f/x//H/8P/x//H/8P/x//H/8P/w//D/8P/x//H/8P/w//D/8P/w//D/8P/x//H/8P/w//D/8P/x//D/8//goS4="],[48,165,"/8j/9v/w//H/8P/v/+//7v/v/+//8P/v/+//8P/w/+//8P/v/+//8P/w//D/8P/x//H/8f/w//H/8f/x//D/8f/x//D/8f/x//D/8f/x//D/8P/w/+//8P/w//D/8P/x//D/8P/x//D/8f/w//X/1w=="],[49,165,"/6j/+f/w//H/8P/v/+//7v/v/+//7//w/+//8P/v/+//8P/v/+//7//v//D/8P/w//D/8f/x//D/8f/w//D/8P/w//D/8P/w//D/8P/w//D/7//v/+//8P/w//D/8P/w//D/8f/x//H/8f/x//f/zQ=="],[50,165,"/3z/+f/x//D/7//v/+//7v/v/+//7//w/+//8P/w//D/7//v/+//8P/w/+//7//w//D/8P/x//H/8f/x//D/8P/w/+//8P/w/+//7//w/+//7//v//D/8P/x//H/8P/x//H/8f/x//H/8v/x//j/vw=="],[51,50,"eijTRP9n/4f/n/+u/7v/wP+//8PIQw=="],[51,165,"/1D/9//z//D/7//v/+//7//v/+//7//v/+//8P/w//D/8P/w/+//8P/w/+//7//v//D/8P/x//D/8P/w//D/8P/w//D/8P/v//D/8P/w//D/8P/w//D/8P/x//H/8P/x//D/8f/x//H/8v/x//n/rQ=="],[52,45,"hSb5U/+E/67/yf/k//H/9//3//f/9//1//P/9P/dmyc="],[52,165,"piz/6v/3//D/7//v/+//7//w/+//7//u/+//7//w//D/8P/w/+//8P/w/+//7//w//D/8P/x//D/8P/w//D/8P/w//D/8P/w//D/8P/x//H/8P/w//D/8P/w//H/8f/x//D/8P/x//H/8v/x//j/mA=="],[53,41,"iyr/Yf+V/8X/5P/2//r/+v/2//P/8f/x//H/8P/v/+7/6//w/44="],[53,166,"/9P//P/z//H/7//v/+//8P/v/+//7//v/+//7//v/+//7//w/+//8P/v/+//8P/w//D/8P/w//D/7//w//D/8P/w//D/7//w//D/8P/w//D/8f/w//D/8f/w//H/8f/w//H/8f/x//L/8v/4/4A="],[54,38,"pjH/bP+x/+D/8//1//b/9P/y//H/8f/w/+//7//w//D/8P/w/+//6//v/1s="],[54,166,"/7T////1//L/8P/v/+//8P/w//D/7//v/+//7//v/+//8P/w//D/7//v/+//7//w//D/8P/v//D/8P/v//D/7//v//D/7//v/+//8P/w//D/8f/x//H/8f/w//D/8f/x//H/8v/y//L/8//3/2Q="],[55,35,"rDL/ev+8/+n/9f/1//H/7//v//D/8P/w//D/8P/w//D/8P/v/+//7//v/+7/7v/nmzA="],[55,166,"/43////2//L/8P/v/+//8P/w//D/8P/v/+//7//v/+//8P/w/+//7//v/+//8P/v/+//8P/v//D/8P/v//D/7//w//D/8P/v/+//7//w//D/8f/w//D/8f/w//H/8f/x//H/8v/y//L/9f/0/0w="],[56,33,"/2n/uv/m//P/8v/v/+7/7//v/+//8P/w//D/8P/w//D/8f/x//D/7//v/+//7//u//L/xQ=="],[56,166,"/2H//v/3//P/8f/v/+//8P/v//D/8P/v/+//7//v/+//7//w/+//7//v/+//7//v/+//7//v/+//7//v/+//7//w//D/8P/v/+//8P/w//D/8P/x//H/8f/x//D/8f/x//L/8//z//L/9//rtTM="],[57,30,"7kv/n//j//P/8f/s/+z/7f/u/+//7//v/+//8P/w//D/7//v//D/8P/w//D/8P/v/+//7//u//X/ig=="],[57,166,"2D3/9v/4//P/8v/w/+//8P/w//D/7//w//D/8P/w//D/8P/w//D/8P/w//D/8P/w//D/8P/v//D/8P/v//D/8P/w//D/8P/v/+//8P/w//D/8f/w//D/8f/x//H/8f/x//L/8//z//L/+P/c"],[58,28,"/2n/wP/x//X/8f/t/+z/7P/t/+7/7v/u/+//7//v/+//7//w/+//7//w//D/8P/w//D/7//v/+//7//v/1A="],[58,167,"/+L/+f/z//L/8P/w//H/8P/w/+//8P/w//D/8P/w//H/8f/w//D/8f/x//D/8P/w//D/7//w//D/8P/w//D/8P/w//D/7//w//D/8P/w//H/8f/w//H/8f/x//L/8v/y//P/8//x//n/xw=="],[59,26,"/3//2f/1//P/8P/u/+7/7f/t/+7/7v/v/+//7//v/+7/7//v/+//7//v//D/7//w/+//8P/w/+//8P/v//L/3oso"],[59,167,"/77/+v/z//P/8f/w//H/8P/w//D/8P/w//H/8f/x//H/8P/w//D/8P/w//D/8P/w/+//7//v/+//7//v/+//7//v/+//7//v//D/8P/w//D/8P/w//H/8f/x//L/8v/y//P/8//w//n/qg=="],[60,24,"/4j/4v/2//P/8P/v/+7/7f/t/+3/7f/u/+//8P/w/+//7//u/+7/7//v/+//8P/w//D/8P/w/+//7//v/+//7//1/8A="],[60,167,"/43/+v/z//T/8v/x//H/8P/w//H/8f/x//H/8f/x//H/8P/w//D/7//w//D/8P/w/+//7//v/+//7//v/+//7v/v/+//7//v//D/7//w//D/8P/w//H/8f/x//L/8v/y//L/8v/v//f/gw=="],[61,22,"/4H/4P/0//D/8P/v/+//7v/t/+3/7f/t/+3/7v/v/+//7//v/+7/7v/u/+//7//v/+//7//v//D/7//v/+//7//v/+//+P+V"],[61,167,"/1n/+P/0//P/8v/x//H/8P/x//H/8f/w//D/8P/w//D/8P/w/+//7//v/+//7//w//D/7//v/+7/7v/u/+7/7v/u/+7/7//v/+//7//v//D/8P/w//H/8f/x//L/8v/y//L/8v/x//T/XQ=="],[62,20,"/3b/1v/0//L/8f/w/+//7v/u/+7/7v/u/+7/7v/u/+//7//v/+//7//v/+//7//w/+//7//v/+//7//w//D/7//v/+//7//v//H/Wg=="],[62,167,"liz/8P/1//P/8//x//H/8f/w//H/8P/w//D/8P/w//D/7//v//D/8P/w//D/8P/w//D/7//v/+7/7v/u/+7/7//u/+//7//u/+//7//v//D/8P/w//H/8f/x//L/8v/y//H/8P/x/+vjPA=="],[63,18,"/1P/yv/0//H/8P/x//H/8P/w/+//7f/t/+3/7v/u/+7/7//v/+//7//u/+7/7v/u/+//7//v/+//7//v/+//7//v/+//7v/u/+7/8//iiyk="],[63,168,"/9r/9v/x//P/8v/y//D/8P/w//D/8f/x//D/8P/v/+//7//w//D/8P/w/+//7//v/+//7//v/+//7//u/+//7//u/+7/7v/v/+//7//v/+//8P/x//H/8f/w//D/8P/v//D/8//noSk="],[64,16,"rC3/oP/y//P/7//w//D/8f/w//D/8P/v/+7/7f/u/+7/7//v//D/8P/v//D/7//v/+//7v/u/+7/7//v//D/7//v/+//7//u/+7/7f/t//X/yg=="],[64,168,"/7f/+P/x//P/8v/y//D/7//w//D/8f/w//D/8P/v/+//7//v//D/8P/v/+//7//v/+7/7v/v/+//7v/u/+7/7v/v/+7/7v/u/+7/7v/u/+//7//w//H/8P/w/+//7//y//b/9/+6"],[65,15,"/2P/1//2//D/7//w//D/8P/w//D/7//v/+7/7v/u/+7/7//v/+//7//v/+//8P/w/+//7//v/+//7//v/+//8P/v/+//7//v/+7/7f/s/+3/9f+s"],[65,168,"/4z/+P/x//P/8f/x//D/7//w//D/8P/w//D/8P/w//D/8P/w//D/7//v/+//7//v/+7/7v/u/+7/7v/u/+//7//v/+//7//v/+//7//v//D/8P/w//H/8f/y//b/+f/x/7D/Ww=="],[66,13,"kCf/pv/w//T/8P/v/+7/7v/w/+//7//v/+//7v/u/+7/7v/u/+7/7v/u/+//7//v/+//8P/v//D/7//v//D/7//w//D/7//v//D/7//v/+3/7P/t//P/ew=="],[66,168,"/1n/9f/x//H/8P/w/+//7//w//D/8P/w/+//7//w//D/8P/w/+//7//u/+//7//v/+7/7v/v/+7/7v/u/+//7//v//D/7//w//D/7//w//D/8P/w//L/9//5/+P/l+lC"],[67,13,"/5H/9v/u//H/8P/u/+7/7//w/+//7//v/+7/7v/u/+//7v/u/+//7//u/+7/7v/v/+//8P/v//D/8P/w//D/8P/v/+//7//v//D/8P/v/+7/7f/v/+//Ug=="],[67,168,"pi3/5v/x//D/8P/w/+//7//v/+//7//v/+//7//v/+//7//v/+//7//u/+7/7v/u/+7/7v/v/+//7//v/+//7//v//D/8P/w//D/7//w//D/8v/4//r/4v+ChSk="],[68,13,"/2b/7//t/+//7//v/+//7//w/+//7//v/+//7//u/+7/7v/u/+//7v/u/+7/7//v/+//7//w//D/7//w//D/7//v/+//7v/v/+//7//v/+//7f/v/+K3Mg=="],[68,169,"/8L/8//v//D/8P/w//D/7//w//D/7//v/+7/7v/t/+7/7v/u/+7/7//u/+7/7v/u/+7/7//v/+//7//w//D/7//w//D/8P/v/+7/7v/v//H/zP92"],[69,13,"iyX/2//t/+3/7v/u/+7/7//w/+//7//v/+//7v/v/+//7//u/+7/7v/u/+7/7//v/+//8P/w//D/8P/v//D/7//v/+//7//v//D/7//v/+//7f/y/9A="],[69,169,"/5v/9P/v//D/8P/v/+//8P/w//D/8P/u/+3/7f/t/+3/7f/u/+7/7v/u/+7/7v/u/+7/7//v/+//8P/w//D/7//v/+//7//v/+7/7f/x/68="],[70,14,"/7X/7//r/+7/7v/u/+7/7//v/+//7v/u/+//7//v/+7/7v/u/+3/7v/u/+//7//v/+//8P/w/+//7//v/+//7//v/+//7//w/+//7//u/+z/8v+5"],[70,169,"/2b/8//w//D/7//v/+7/7//v//D/8P/u/+7/7f/t/+3/7f/t/+3/7f/u/+7/7//u/+7/7//v/+//8P/w//D/7//v/+//7//v/+//7//w/7/rPg=="],[71,14,"/4D/8f/r/+3/7v/u/+7/7//u/+7/7v/u/+7/7//v/+7/7v/u/+7/7v/u/+//7//w//D/7//v/+//7//w//D/8P/w/+//7//v/+//7//u/+3/9P+f"],[71,169,"yDT/4v/3//X/8//x/+//7v/t/+3/7v/v/+//7v/u/+7/7v/u/+7/7f/u/+7/7//v/+7/7v/v/+//7//v/+//7//v//D/8P/w//D/8P/v//L/4f+g4jw="],[72,14,"3kD/6//s/+3/7v/u/+7/7//u/+7/7v/u/+//7//u/+7/7v/u/+7/7v/u/+//7//v/+//7//v/+//7//v/+//8P/w/+//7//v/+//7//u/+z/8/9+"],[72,170,"/2D/kv+u/8b/3f/o//D/8v/z//D/7v/v/+7/7v/u/+7/7v/u/+3/7v/u/+//7//u/+7/7v/v/+//7v/v/+//7//w//H/8f/x//D/8P/x//H/9P/n/5zjRA=="],[73,15,"/8b/8f/t/+7/7v/u/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//8P/v/+//7//v/+//7//v/+//7//u//H/Xw=="],[73,174,"3jr/Tf9j/3n/l/+7/9n/7v/u/+7/7v/u/+7/7v/u/+7/7v/v/+7/7//u/+7/7v/u/+7/7v/v/+//8P/w//D/7//v/+7/7v/t/+3/7f/y/+P/rP9U"],[74,15,"/4j/9f/s/+3/7v/v//D/7//w//D/8P/v/+//7//u/+//7//v/+//7//u/+7/7v/v/+//7//w//D/8P/v/+//7//u/+//8P/w/+//7//u/+3NQw=="],[74,168,"sTj/p/+C/0GWJQ=="],[74,180,"/3j/6//t/+3/7v/u/+//7//u/+//7v/v/+//7v/u/+//7v/u/+7/7v/v/+//7//w/+//7v/u/+7/7v/u/+7/7P/t/+v/8v/s/7X/VA=="],[75,15,"9ET/7//t/+3/7v/v/+//7//v/+//7//v/+//7//u/+//7//v/+//7//u/+7/7v/v/+//7//v/+//7//v/+//7v/u/+//8P/w//D/8P/w/+h0KA=="],[75,168,"jiX/4f/v/9L/vP+o/43dQA=="],[75,180,"/7H/8P/s/+3/7f/u/+7/7v/u/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+7/7v/u/+7/7v/u/+7/7f/t/+v/7P/u//X/3I4n"],[76,16,"/83/8P/r/+7/7//v/+7/7//v/+//7//v/+//7//v/+//7//v/+7/7v/v/+//7//v/+//7//v/+//7v/u/+7/7//v//D/8P/w//D/8v/b"],[76,169,"/5L/7//s//L/8v+yoig="],[76,178,"oi7/uf/r/+z/7P/t/+3/7f/u/+7/7v/v/+//8P/w/+//7//w//D/7//v/+//7v/u/+//7//v/+//7v/u/+7/7v/t/+3/7v/t/+7/7f/1/7k="],[77,16,"/47/9P/r/+7/7v/v/+7/7v/u/+7/7v/u/+7/7//u/+7/7v/v/+7/7//v/+7/7v/u/+7/7v/u/+7/7v/v/+//7//v//D/8P/w//H/9v/I"],[77,169,"/0//6P/r/+L/gQ=="],[77,177,"/1D/1P/r/+v/7f/t/+7/7v/u/+7/7v/v/+//7//v/+//8P/w//D/7//v/+//7//u/+//7v/u/+7/7v/u/+7/7v/u/+3/7f/u/+3/7f/t//f/fA=="],[78,16,"3j7/7//s/+7/7//v/+//7v/u/+7/7v/u/+7/7//v/+//7v/v/+7/7//v/+7/7v/v/+7/7//v/+//7v/v/+//8P/v//D/8P/w//H/9v+z"],[78,170,"/+D/7P9s"],[78,176,"/3T/4v/u/+7/7//v/+7/7v/u/+//7//w/+//7//v/+//7//v/+//7//v/+7/7v/u/+7/7//v/+7/7v/u/+7/7v/u/+//7v/v/+7/7v/t/+3/8flN"],[79,17,"/8T/7//s/+//7//u/+7/7v/u/+7/7v/u/+7/7v/u/+7/7v/u/+//7//v/+//7//v/+//7v/u/+7/7//w//D/8P/x//H/8P/x//b/oQ=="],[79,170,"/8n/nA=="],[79,175,"/5P/6f/q/+7/7//u/+//7v/u/+//7//v/+//7//v/+//7v/v/+//7//v/+//7v/u/+//7//v/+7/7v/u/+7/7v/u/+//7//v/+//7//u/+3/8f/jiyw="],[80,17,"/3n/8v/r/+7/7v/t/+3/7f/u/+7/7f/t/+7/7v/u/+7/7v/u/+//7//v/+//8P/w/+//7//u/+//7//w//D/8f/y//H/8f/x//b/kg=="],[80,170,"/3imNg=="],[80,174,"/63/6v/r/+3/7P/t/+7/7//u/+//7//w//D/8P/v/+//7//u/+7/7//v/+//7//u/+7/7//u/+//7v/v/+7/7//v/+//7//w//D/8P/w/+//7f/0/8Q="],[81,17,"rCr/4//s/+3/7f/s/+z/7f/u/+7/7f/t/+3/7f/t/+7/7v/u/+7/7//v/+//7//v//D/7//v/+//8P/w//H/8f/y//L/8f/z//b/hg=="],[81,173,"/2f/6//r/+//7v/t/+3/7v/v/+//7//v//D/8P/v/+//7//v/+//7//u/+7/7v/u/+7/7v/v/+7/7v/u/+//7v/v/+//7//v//D/8P/w/+//7//t//f/lg=="],[82,18,"/6n/8f/r/+3/7P/s/+3/7v/u/+3/7P/t/+3/7f/u/+7/7v/v/+7/7v/v/+//7//w//D/8P/w//H/8f/w//H/8v/y//H/9P/1/3o="],[82,173,"/1P/5//s/+7/7v/u/+7/7//w/+//7//w//D/7//w/+//8P/w/+//7//v/+//7//v/+//7//v/+7/7//v/+//7v/u/+//7//v//D/8P/w/+//7v/u//X/Xg=="],[83,18,"/1T/7v/p/+z/7P/s/+3/7f/t/+3/7f/t/+3/7f/u/+7/7v/v/+//7//v//D/8P/w//D/8f/x//H/8f/x//H/8v/y//H/9P/0/3A="],[83,174,"/9X/7P/u/+//7//v//D/8P/w//D/8P/w//D/8P/v/+//7//v/+//7//u/+7/7v/u/+7/7//u/+7/7//v/+7/7//v/+//7//v/+//7//v/+7/8//ppjI="],[84,19,"/8X/6v/q/+v/7P/t/+3/7f/t/+3/7v/t/+3/7f/u/+7/7//v/+//8P/w//D/8f/x//H/8f/x//H/8f/x//L/8f/x//T/8/9m"],[84,174,"/6j/8f/u/+//8P/w//D/8f/w//H/8P/w//D/8P/v/+//7//v/+7/7v/u/+//7v/u/+7/7v/u/+//7v/v/+7/7v/v/+7/7v/v/+7/7//v/+3/9//H"],[85,19,"/3X/7//r/+3/7P/s/+z/7P/s/+3/7f/t/+3/7v/u/+7/7//v/+//7//w//D/8P/w//D/8P/x//H/8f/x//L/8f/x//T/8v9d"],[85,174,"/3H/8//v//D/8P/w//D/8f/w//D/8P/w//D/8P/v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//u/+//7v/v/+7/7v/v/+7/7//u/+3/+f+W"],[86,20,"/93/7f/r/+z/7P/r/+v/7P/s/+3/7f/t/+7/7v/u/+//7v/v/+//7//v//D/8P/w/+//8P/w//H/8f/x//H/8P/z/+//Uw=="],[86,174,"rDL/5f/x//D/8f/w/+//8P/w//D/8P/w//D/7//w//D/7//w/+//7//v//D/7//v/+//7//v/+//7//u/+7/7v/v/+//7v/v/+7/7f/u/+3/9f9e"],[87,20,"/53/8v/s/+3/7P/r/+v/7P/t/+3/7f/u/+7/7v/v/+//7v/u/+//7//v//D/8P/v/+//8P/w//H/8f/x//H/8P/z/+3pSw=="],[87,175,"/8D/+f/y//H/8P/v//D/7//v/+//7//v/+//7//v/+//8P/w//D/8P/w//D/8P/w//D/8P/v/+//7//u/+7/7v/u/+7/7v/u/+3/7P/u/+qbMg=="],[88,20,"6T7/6f/q/+z/7P/r/+v/7P/t/+7/7v/u/+//7v/u/+//7v/u/+7/7//v/+//8P/v/+//8P/w//H/8f/x//H/7//y/+vjRg=="],[88,175,"/4f////1//L/8P/v//D/7//v/+//7//u/+//7v/v/+//8P/w//D/8P/v/+//7//w//D/8P/w/+//7v/u/+3/7f/t/+3/7v/t/+v/6f/v/9A="],[89,21,"/7P/7f/s/+3/7P/s/+3/7f/v/+7/7v/v/+//7//v/+//7//v/+//7//v/+//7//v//D/8P/w//D/8f/w/+7/8f/q2EQ="],[89,175,"/0z/9//3//L/8f/v//D/7//u/+7/7v/u/+7/7v/v/+//8P/w/+//7//w//D/8P/w//D/8f/w//D/7//v/+7/7v/u/+//7v/t/+z/6//2/54="],[90,21,"/1X/7P/s/+z/7P/s/+3/7v/v/+//7v/v/+//7//w//D/8P/v/+//7//v/+//7//w//D/8P/v//D/8P/w/+7/8P/p00M="],[90,176,"/9H/+f/x//H/7//v/+7/7v/u/+7/7v/u/+//7//v//D/8P/v//D/8P/w//H/8f/w//D/8f/w//D/8P/w//D/8P/v/+7/7v/y//P/yKYy"],[91,22,"/77/7v/s/+z/7P/t/+7/7//v/+//7//v//D/8P/w//D/7//v/+//7//v/+//7//v/+//7//w//D/8P/u/+//6c1C"],[91,176,"/57/+f/x//L/8P/v/+7/7v/t/+3/7v/u/+7/7//v/+//7//v//D/8P/w//H/8f/x//H/8f/x//H/8f/w//D/7//v//L/+P/h/28="],[92,22,"/3D/8P/s/+v/7P/t/+7/7//v//D/8P/w//H/8P/w//D/7//w//D/7//v/+//7//v/+//7//w//D/7//u/+//6tND"],[92,176,"/13/8f/z//H/8P/v/+7/7v/u/+3/7v/u/+7/7//u/+//7//v/+//8P/w//H/8f/x//H/8v/y//L/8f/v/+//7v/0//P/m4so"],[93,22,"ty3/2v/y/+//7//t/+3/7v/u/+7/8P/w//D/8f/v/+//7//v/+//7//v/+//7v/v/+//7//v//D/7//u/+//695H"],[93,176,"tSv/zv/2//H/8f/w/+//7//u/+7/7v/v/+7/7//u/+7/7//v/+//8P/w//H/8f/x//H/8v/y//H/8v/y//b/+v/W/1o="],[94,23,"/4T/6P/p/+7/8v/0//b/9//4//b/8f/w//L/7//u/+7/7v/u/+//7v/u/+7/7//u/+//7//x//D/7v/v/+z0UA=="],[94,177,"/57/9//x//H/8P/w/+//7//u/+7/7v/u/+7/7v/v/+//7//v//D/8P/x//H/8P/w//L/8v/x//H/8f/i/5I="],[95,24,"0zb/Qf9M/1X/Yf9z/4v/oP++/93/7v/w/+//7//u/+7/7//v/+//7v/u/+//7//v//D/8f/w/+//8f/v/14="],[95,177,"/2D/8//1//H/8P/w/+//7//v/+7/7//v/+//7//v/+//7//w//D/8P/w//D/8P/w//H/8v/x//L/8f+U"],[96,33,"ujD/sv/x/+z/7v/t/+7/7v/v/+//7v/u/+//7//w//D/8f/w/+//8f/w/2o="],[96,178,"/7L/9P/2//b/8v/t/+3/7f/t/+//7//v/+//8P/v/+//7//w/+//8P/w//D/8P/y//P/8v/z//T/2P9/"],[97,33,"vDf/0P/v/+3/7v/t/+7/7v/u/+7/7v/v/+//7//w//D/8P/w/+//8f/y/3Y="],[97,178,"sSr/XP+O/7b/3P/x//H/7v/u/+//7//v/+//8P/v/+//8P/v/+//7//w//D/8P/x//L/8f/y//H/9P/z/8H/XA=="],[98,32,"pjb/zP/s/+3/7f/v/+7/7f/u/+7/7v/u/+//7//v/+//7//w/+//7v/w//H/hA=="],[98,182,"xDP/dP/Q/+//7f/v/+//7//v//D/7//v//D/8P/v/+//8P/v/+//8P/w/+//7//v//D/8f/1//D/ru5C"],[99,31,"rDL/z//r/+v/7f/t/+//7v/u/+7/7v/u/+7/7v/v/+//8P/w//D/7//v//D/8/+Y"],[99,184,"/3T/8//u/+//7//w/+//8P/w//D/8P/w//D/8P/w//D/8P/w//D/8P/v/+7/7v/u/+//8P/1/+P/hg=="],[100,30,"zTf/zv/r/+n/6f/s/+3/7//v/+//7v/u/+//7//v/+//7//w//D/8P/w/+//7//0/64="],[100,183,"mCn/uf/y/+7/8P/v//D/7//w//D/8P/x//H/8P/w//H/8P/w//D/8P/v/+//7v/u/+7/7v/t/+z/7//L"],[101,29,"3j7/0v/q/+r/6f/q/+z/7v/v/+7/7v/v/+7/7v/u/+7/7//v//D/8P/w//D/7//w//X/ww=="],[101,182,"zjr/v//w/+//7//v//D/8P/v/+//8P/w//D/8P/w//D/8P/w//D/8P/w/+//7v/t/+3/7f/u/+z/6v/s/3A="],[102,28,"/1P/1v/p/+n/6//q/+r/7P/u/+//7//v/+7/7v/v/+//7v/v/+//7//w//D/8P/v//D/8//V"],[102,181,"/2n/3P/x//D/7//u/+//8P/w//D/8P/w//D/8P/w//D/8P/w//D/8P/v/+//7v/u/+7/7f/u/+7/7P/r/9yQLA=="],[103,27,"/2L/4P/o/+n/6v/r/+v/7P/t/+3/7v/u/+//7//v/+//7//v/+//7//w//D/8f/w/+//8P/x/+SFKA=="],[103,180,"/5L/7v/0//H/8f/v/+//7//v/+//7//v/+//7//v/+//7//w//D/7//v/+//7//u/+7/7v/t/+7/7v/s/+//vw=="],[104,27,"/7X/5v/o/+r/6//r/+v/7P/t/+3/7v/v/+//7//v//D/7//v/+//7//w//D/8f/w//D/7//v/+zNPw=="],[104,180,"/8v/8//y//H/8P/v/+//7//u/+//7//v/+//7//w//D/7//w//D/8P/v/+//7//v/+7/7v/u/+//7//r//L/jg=="],[105,27,"/2T/5P/l/+n/6//s/+z/7P/t/+3/7v/v/+//8P/v//D/8P/w//D/7//v//D/8f/w//D/7//u//L/YQ=="],[105,180,"/7X/9P/w//D/7//v/+7/7v/u/+7/7v/v/+//7//w/+//7//v/+//7//v/+//7//u/+7/7v/t/+7/7v/s//D/WA=="],[106,28,"/6P/5P/l/+v/7f/s/+z/7f/t/+7/7//v/+//7//w//D/7//v//D/7//w//H/8P/w//D/7f/1/4k="],[106,180,"/5z/9P/v/+//7//u/+3/7f/u/+7/7v/v/+//7//v/+//7//v/+//7//v/+//7//u/+7/7v/t/+3/7P/u/9uLKg=="],[107,28,"myr/1f/k/+r/7P/t/+3/7f/t/+7/7v/v/+//7//w/+//8P/v//D/7//v//D/8P/w/+//7f/1/64="],[107,180,"/4r/9v/v/+//7//u/+3/7v/u/+7/7v/v/+//7//v/+//7//v/+//7//v/+//7//v/+7/7v/u/+3/7P/z/7E="],[108,29,"/3j/6f/n/+z/7f/u/+7/7v/u/+3/7v/u/+//7//v//D/8P/w/+//7//w//D/8P/v/+3/8//P"],[108,180,"/3n/9//x//D/7//u/+3/7v/u/+7/7v/v/+7/7v/u/+7/7v/v/+//7v/v/+//7//w/+//7//u/+3/7f/1/3E="],[109,30,"/8v/6v/s/+3/7v/u/+3/7f/t/+7/7v/u/+//7//v/+//7//v//D/8P/w/+//7v/t//H/7M03"],[109,180,"/3H/9//x//D/7//u/+3/7v/t/+7/7v/u/+7/7f/t/+3/7v/u/+7/7v/u/+//7//v/+//7//u/+3/8v/ptzY="],[110,30,"/2T/7f/r/+z/7P/t/+z/7v/t/+3/7f/u/+7/7v/v/+//7//v//D/8f/w//D/7v/t/+//+P97"],[110,180,"/2j/9v/w/+//7//t/+3/7f/s/+3/7f/u/+7/7f/t/+3/7f/t/+3/7f/u/+7/7v/u/+7/7v/t/+3/+P/F"],[111,31,"/73/8P/s/+z/7f/u/+7/7f/t/+7/7v/u/+//7v/v/+//8P/w//D/8P/v/+//7v/v//n/wA=="],[111,180,"6VH/9P/y//H/8P/u/+3/7f/t/+3/7f/t/+3/7f/t/+3/7P/s/+z/7P/t/+3/7f/t/+z/7P/s/+z/+P+A"],[112,31,"/1P/8f/t/+z/7v/u/+7/7f/t/+3/7f/u/+7/7//v/+//8P/w//D/7//v/+//7//w//L/6rc3"],[112,181,"/9r/9P/x//H/7//u/+7/7f/t/+3/7f/s/+z/7P/s/+z/7P/s/+z/7P/s/+3/7f/t/+3/7v/z//bwPw=="],[113,32,"/7D/8v/s/+7/7v/t/+3/7f/t/+3/7v/u/+7/7//v/+//7//w//D/7//v//D/8P/w//r/dg=="],[113,181,"/6f/+//z//L/7//u/+7/7f/t/+3/7f/s/+v/6//s/+z/6//s/+z/7P/s/+3/8f/2//b/7//a/40="],[114,32,"sS//6P/v/+7/7v/u/+3/7f/t/+7/7v/v/+//7//v/+//7//w//D/8P/w//D/8f/v//n/ug=="],[114,181,"/2D/+//2//L/7//u/+7/7f/t/+3/7f/s/+z/6//r/+z/6//s/+7/8//1//H/3/+8/4X/TA=="],[115,33,"/4r/8f/r/+z/7f/u/+7/7v/v/+//7//u/+//7//v/+//8P/w//D/8P/x//D/8P/0/++8NQ=="],[115,181,"sTX/7v/2//H/7v/t/+z/6v/r/+r/6v/s/+7/8f/z//T/8f/r/9X/tP+G/1inLQ=="],[116,34,"/9f/7P/p/+v/7P/s/+//7//u/+7/7v/u/+//7//w//D/8P/w//D/8P/w//D/8f/7/4Q="],[116,182,"/8v//P/6//f/9//2//P/8P/r/+X/3//O/7z/o/+C/1y8OQ=="],[117,34,"/17/3v/l//D/9f/0//T/7//s/+//7v/u/+//8P/w//D/8P/w//D/7//v/+//8f/5/84="],[117,182,"/2j/t/+n/6H/nP+V/43/fv9p8E+xOA=="],[118,35,"iya8OvRO/3n/nv/A/9n/7P/x/+7/7//w/+//7//w//D/8P/v/+//7//w//L/9f/2/2M="],[119,41,"pyv/i//t/+7/8P/w//D/8P/w//D/8P/w//D/8P/x//L/8f/5/7g="],[120,42,"/37/8f/u//H/8P/w//D/8f/x//H/8f/x//H/8f/y//L/9f/q/2M="],[121,41,"/0z/2f/x//D/8f/w//D/8P/x//H/8f/x//H/8f/x//H/8v/y//P/xZYn"],[122,40,"tTT/zv/t//D/8P/x/+//7//w//H/8v/y//L/8f/x//H/8f/x//L/7//w/5E="],[123,39,"liv/w//u/+//8f/x//H/7//v//H/8f/y//L/8f/x//H/8f/x//H/8P/u//D/5P9W"],[124,38,"sTD/uf/v/+7/7//x//D/8f/w//D/8f/y//H/8f/x//H/8P/w//D/8f/w/+//8P/u/8ybKg=="],[125,38,"/67/7//v/+//8P/x//D/8v/x//H/8v/y//H/8f/x//H/8f/w//D/8f/x//D/8P/t/+3/rA=="],[126,38,"/3X/7P/u//D/8P/x//H/8v/y//L/8v/y//H/8f/x//H/8f/x//D/8f/x//H/8f/w/+7/6/+S"],[126,190,"/2n/tf+K/1Q="],[127,39,"/7j/8f/v/+//8P/y//P/8v/y//L/8v/y//L/8f/x//H/8f/x//H/8f/x//L/8P/w/+z/5v+G"],[127,190,"/4z/6P/r/+X/yP+P/1mAKg=="],[128,39,"zUD/6//v//D/8v/z//P/8v/y//L/8v/y//L/8v/x//H/8v/x//H/8f/x//H/8f/w/+//7f/o/5U="],[128,190,"/43/5P/i/+T/5v/w/+7/3f++/4jYPg=="],[129,40,"/5T/9P/w//P/8v/z//P/8v/z//P/8//y//L/8v/y//L/8f/y//H/8f/w//D/8P/v//D/7v/s/6/TOg=="],[129,190,"/5H/5f/i/+L/5P/k/+f/6P/u//P/pA=="],[130,41,"/9b/8v/y//L/8v/y//L/8//z//L/8v/y//L/8f/x//L/8v/y//L/8f/w//D/8P/w/+//7P/s/8z/UA=="],[130,190,"/5b/5P/g/+L/5P/k/+X/5f/o/+DiPA=="],[131,41,"/1b/8f/x//P/8//y//L/8v/y//H/8f/x//L/8f/x//H/8v/y//H/8P/v/+//7//v/+7/7P/p//H/1psv"],[131,190,"/57/4f/e/+L/4//j/+T/5f/u/3k="],[132,42,"/4v/8//y//P/8v/x//L/8f/x//H/8v/y//H/8f/x//H/8f/x//D/7v/v/+//8v/0//L/6f/S/5aJKg=="],[132,190,"/6f/3//d/+H/4//k/+T/6f+1"],[133,43,"/7f/9f/z//H/8P/w//D/8P/x//H/8f/w//D/7//u/+//8P/z//X/9f/u/9n/uP+S/2G1NA=="],[133,190,"/7H/3//d/+H/4//j/+X/27w6"],[134,44,"/+L/8//v/+3/7v/u/+//7//w//H/8//1//b/9P/v/+f/1v+v/4T/U802"],[134,190,"/7v/3//e/+L/5P/i/+n/dA=="],[135,44,"/3P/9v/0//P/9P/0//T/9P/y//D/5v/K/6j/f/9f2EOWKw=="],[135,190,"/8T/4f/g/+T/4//p/68="],[136,45,"/5T/xv+3/6r/mP+F/3H/YNNLei8="],[136,190,"/8r/5P/j/+T/5f/WpjE="],[137,190,"/9D/5f/j/+H/5/9i"],[138,190,"/9H/5P/g/+T/mA=="],[139,189,"hSb/0v/j/+P/xA=="],[140,189,"iyv/1P/h/9axNw=="],[141,189,"rDv/3f/d/1M="],[142,189,"40r/4/9y"],[143,63,"/2HuRA=="],[143,189,"6Vn/nA=="],[144,61,"/2D/u//v/44="],[144,189,"cTA="],[145,59,"7kj/pP/o//L/8f+x"],[146,57,"9Er/o//h//P/6//m/+v/z7Ey"],[147,55,"pjb/mf/m//T/7P/q/+f/5f/l/+n/Xw=="],[148,55,"/3n/9P/o/+X/5P/k/+T/5f/i/+3/kg=="],[149,56,"/53/6P/h/+H/4//j/+T/4v/q/8E="],[150,57,"/4//5v/f/+L/4//j/+D/5P/h40M="],[151,58,"/4j/4P/f/+L/5P/i/+P/7f97"],[152,59,"/37/5f/h/+L/4//i/+r/rg=="],[153,60,"/2n/4f/i/+H/5v/n/9N6Jg=="],[154,61,"/1L/0v/l/+X/5v/o/1Q="],[155,62,"2Dj/vv/p/+b/8P+J"],[156,64,"/53/6v/x/8I="],[157,65,"/4D/6P/j2Dk="],[158,66,"/1r/xv9p"],[159,68,"kzU="]]}};

const P58={ink:'#171027',navy:'#201052',pink:'#ff1655',gold:'#ffb52c',mint:'#22d9c4',cream:'#fff4e9',blue:'#365bff'};
const W58=1920,H58=1080;
const ease58=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function poly58(points,fill){ctx.fillStyle=fill;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill()}
function box58(x,y,w,h,fill,stroke=null,lw=3){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.strokeRect(x,y,w,h)}}
function text58(str,x,y,size,fill,font='Arial Black',align='center',shadow=false){ctx.save();ctx.font='bold '+size+'px "'+font+'"';ctx.textAlign=align;ctx.textBaseline='middle';if(shadow){ctx.fillStyle='#160f29';ctx.fillText(str,x+7,y+8)}ctx.fillStyle=fill;ctx.fillText(str,x,y);ctx.restore()}
function rays58(cx,cy,a,b,phase=0,count=18){ctx.fillStyle=a;ctx.fillRect(0,0,W58,H58);let r=2500;for(let i=0;i<count;i++){let q=i*Math.PI*2/count+phase,k=Math.PI/count;poly58([[cx,cy],[cx+Math.cos(q)*r,cy+Math.sin(q)*r],[cx+Math.cos(q+k)*r,cy+Math.sin(q+k)*r]],b)}}
function slant58(x,y,w,h,c,off=80){poly58([[x+off,y],[x+w,y],[x+w-off,y+h],[x,y+h]],c)}
function chapter58(t){
 if(t<6.7)return {type:'title',start:0};
 const questions=[[6.7,11.45,'01','君の一番 かわいいところ'],[12.8,17.55,'02','撃ち抜かれたり とびでちゃうもの'],[18.8,23.92,'03','大きくなると 固くなるもの'],[25.4,29.4,'04','君が一番 ドキドキするの']];
 if(t<31){let q=questions[0];for(const z of questions)if(t>=z[0])q=z;return {type:t>=q[1]?'answer':'question',start:t>=q[1]?q[1]:q[0],q:q[2],title:q[3]}}
 if(t<33.5)return {type:'hook',word:'AHOY!!',color:P58.pink,start:31};
 if(t<58.1){const base=t<45.5?33.5:45.5;let m=(t-base)%3;let j=Math.floor((t-base)/3);if(j>=3)return {type:'cards',start:base+9};return m<1.5?{type:'hook',word:['PARTY','PUMPKIN','ZOMBIE'][j],color:[P58.pink,P58.gold,P58.mint][j],start:base+j*3}:{type:'date',start:base+j*3+1.5}}
 if(t<83)return {type:'letter',start:58.1};
 if(t<90.65)return {type:'dialogue',start:83};
 if(t<92.28)return {type:'count',start:90.78};
 if(t<104.4)return {type:'cards',start:92.28};
 if(t<117.95){let j=Math.floor((t-104.2)/3),m=(t-104.2)%3;if(j>=3)return {type:'cards',start:113.2};return m<1.5?{type:'hook',word:['PARTY','PUMPKIN','ZOMBIE'][j],color:[P58.pink,P58.gold,P58.mint][j],start:104.2+j*3}:{type:'date',start:104.2+j*3+1.5}}
 if(t<125.4)return {type:'credits',start:117.95};
 if(t<135.1)return {type:'hook',word:'TETO THE 31ST',color:P58.pink,start:125.4};
 return {type:'end',start:135.1}
}
function sideShade58(light=false){
 const g=ctx.createLinearGradient(0,0,600,0);g.addColorStop(0,light?'rgba(251,229,239,.75)':'rgba(22,13,40,.86)');g.addColorStop(.52,light?'rgba(251,229,239,.51)':'rgba(22,13,40,.61)');g.addColorStop(1,'rgba(22,13,40,0)');ctx.fillStyle=g;ctx.fillRect(0,0,600,910);
 const h=ctx.createLinearGradient(1920,0,1320,0);h.addColorStop(0,light?'rgba(251,229,239,.75)':'rgba(22,13,40,.86)');h.addColorStop(.52,light?'rgba(251,229,239,.51)':'rgba(22,13,40,.61)');h.addColorStop(1,'rgba(22,13,40,0)');ctx.fillStyle=h;ctx.fillRect(1320,0,600,910)
}
function paintScene58(t,c){
 let a= ease58((t-c.start)/.28), beat=((t-beatOrigin)% .375+.375)%.375, pulse=Math.exp(-beat*18);
 let lite=false;
 if(c.type==='title'||c.type==='credits'||c.type==='end'||c.type==='count'){
  box58(0,0,1920,1080,P58.ink);
  slant58(440,75,1040,760,'#241742',150);
  for(let i=0;i<5;i++)slant58(510+i*65,100,52,710,'#34204e',95);
  if(c.type==='title'){text58('目撃！テト31世',960,110,66,P58.cream,'Yu Gothic');text58('TETO the 31st',960,195,40,P58.pink,'Georgia');text58('UI   ×   TETO',960,530,96,'#56406f','Georgia')}
  if(c.type==='credits'){text58('TETO THE 31ST',960,130,54,P58.cream,'Georgia');text58('はろける  /  Hallo Cel',960,205,28,'#d6c5e6','Yu Gothic')}
  if(c.type==='count'){for(let i=0;i<4;i++){let on=t>=90.78+i*.375;slant58(660+i*150,330,118,118,on?[P58.pink,P58.gold,P58.mint,P58.cream][i]:'#3c3052',22)}text58('31',960,175,95,P58.cream,'Georgia')}
  if(c.type==='end'){text58('目撃！',960,170,100,P58.cream,'Yu Gothic');text58('31',960,475,350,'#49335e','Georgia')}
 }else if(c.type==='question'||c.type==='answer'){
  if(c.type==='question'){
   rays58(960,660,'#2a2236','#bcb7c3',-.13+.035*Math.sin(t*2),14);
   slant58(460,35,1000,215,P58.ink,42);slant58(450,35,110,215,P58.pink,35);
   text58('Q.'+c.q,960,135,105,P58.cream,'Georgia', 'center',true);
   text58(c.title,960,218,31,'#f9f4f1','Yu Gothic');
   text58(c.q,960,520,430,'rgba(255,250,243,.20)','Georgia')
  }else{
   box58(0,0,1920,1080,P58.pink);poly58([[0,100+130*(1-a)],[1920,300],[1920,760],[0,970]],P58.navy)
   text58('Q.'+c.q,960,117,74,P58.cream,'Georgia');text58('?',960,530,480,'#3d236e','Georgia')
  }
 }else if(c.type==='hook'||c.type==='date'){
  if(c.type==='date'){
   box58(0,0,1920,1080,'#211e28');ctx.save();ctx.beginPath();ctx.arc(960,480,465,0,Math.PI*2);ctx.clip();rays58(960,480,'#4c4756','#a7a4ab',.15,14);ctx.restore()
   text58('10.31',960,530,310,'#fff9f3','Georgia','center',true)
   text58('THE 31ST',960,130,67,'#fff9f3','Georgia','center',true)
  }else{
   rays58(960,535,P58.navy,c.color,.08*Math.sin(t*.75),16);
   let labelSize=c.word.length>9?103:160;
   text58(c.word,960,145,labelSize*(.975+.025*pulse),P58.cream,'Georgia','center',true);
   text58('31',960,550,410,'rgba(255,255,255,.12)','Georgia');
   for(let side of [-1,1])for(let j=0;j<4;j++){let x=960+side*(120+j*114),y=782+j*8;poly58([[x,y],[x+side*42,y-40],[x+side*75,y]],'rgba(255,255,255,.24)')}
  }
 }else if(c.type==='letter'||c.type==='dialogue'){
  lite=true;rays58(960,420,'#f5b9d6','#ffe3ed',0,24);
  for(let i=0;i<8;i++){ctx.strokeStyle='rgba(255,255,255,.35)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(960,425,150+i*86,0,Math.PI*2);ctx.stroke()}
  if(c.type==='letter'){
   const y=27+54*(1-a);box58(570,y,780,210,'#fef9f3','#f36d96',9);
   text58('予 告 状',960,y+35,42,'#3d214a','Yu Gothic');
   const lines=['【よいこのみんなへ】','今からボクは、おまえらの','いただきに参上します！','from テト31世'];
   const starts=[59.6,61.1,64.1,65.8];for(let i=0;i<4;i++){if(t>=starts[i])text58(lines[i],960,y+78+i*33,27,'#3d214a','Yu Gothic')}
   if(t>=63){box58(1132,y+101,115,22,'#1b1724');text58('を',1266,y+111,25,'#3d214a','Yu Gothic')}
   if(t>74){ctx.save();ctx.globalAlpha=Math.min(.23,(t-74)*.025);text58('31',960,535,540,'#8c315c','Georgia');ctx.restore()}
  }else{
   box58(555,69,810,192,'#1c1726','#fff4ea',6);
   let word=t<85.4?'おかしなこといってもいい？':t<87.5?'ボクとけっこんしてくれ！':t<89?'するワケないんだが':'ぬああああああ！';
   text58('＊ '+word,960,156,36,'#fff4ea','Yu Gothic');
  }
 }else if(c.type==='cards'){
  box58(0,0,1920,1080,'#101f35');
  let n=Math.floor((t-c.start)/.75), j=Math.floor((t-c.start)/3)%3, words=['PARTY','PUMPKIN','ZOMBIE'],cl=[P58.pink,P58.gold,P58.mint];
  for(let i=0;i<4;i++){
   let x=500+(i%2)*475,y=80+Math.floor(i/2)*375+(i===n%4?8*pulse:0);
   ctx.save();ctx.beginPath();ctx.rect(x,y,450,345);ctx.clip();
   rays58(x+225,y+172,P58.navy,cl[(j+i)%3],i*.13,12);
   text58(words[(j+i)%3],x+225,y+165,73,P58.cream,'Georgia','center',true);ctx.restore();
   ctx.strokeStyle='#f9eddf';ctx.lineWidth=5;ctx.strokeRect(x,y,450,345);
  }
  text58('31',960,800,95,'#fff5e8','Georgia');
 }
 sideShade58(lite);
 // Keep the graphic field continuous behind the fight HUD.
 // A pair of understated floor shadows give the fixed standing anchors a base.
 ctx.fillStyle=lite?'rgba(65,24,77,.17)':'rgba(0,0,0,.25)';
 for(let x of [660,1238]){ctx.beginPath();ctx.ellipse(x,902,128,14,0,0,Math.PI*2);ctx.fill()}
}
function paint58(t,s){
 const c=chapter58(t),age=t-c.start;
 if(c.start>0&&age>=0&&age<.22){
  const prior=chapter58(c.start-.001);
  paintScene58(c.start-.001,prior);
  const x=-160+2240*ease58(age/.22);
  ctx.save();ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(x+160,0);ctx.lineTo(x-160,1080);ctx.lineTo(0,1080);ctx.closePath();ctx.clip();paintScene58(t,c);ctx.restore();
 }else paintScene58(t,c);
}
function healthGeometry63(health){
 const L=510,R=1410,y=settings.downscroll?72:972,h=32,cut=L+(R-L)*Math.max(0,Math.min(1,health));
 return {L,R,y,h,cut,centers:[cut-47,cut+47]};
}
function hud58(s,t){
 const {L,R,y,h,cut,centers}=healthGeometry63(s.health);
 // Slashed border, two solid fills and a moving diagonal seam.
 poly58([[L-9,y-5],[R+9,y-5],[R-5,y+h+5],[L-23,y+h+5]],'#fff2e5');
 poly58([[L-4,y-1],[R+4,y-1],[R-8,y+h+1],[L-16,y+h+1]],'#20162e');
 ctx.save();ctx.beginPath();ctx.moveTo(L,y+3);ctx.lineTo(R,y+3);ctx.lineTo(R-11,y+h-3);ctx.lineTo(L-11,y+h-3);ctx.closePath();ctx.clip();
 box58(L-18,y,R-L+30,h,P58.pink);
 poly58([[L-20,y],[cut+9,y],[cut-9,y+h],[L-20,y+h]],P58.blue);
 // The seam never protrudes beyond the clipped rail; the portrait pair
 // follows its real position even at a 4% or 96% share.
 poly58([[cut+4,y-2],[cut+13,y-2],[cut-5,y+h+2],[cut-14,y+h+2]],'#fff2e5');
 ctx.restore();
 const names=['Ui','Teto'],stateNames=['normal','advantage','low'];
 for(let i=0;i<2;i++){
  const im=images['avatar_'+names[i]+'_'+stateNames[s.iconStates[i]]];
  if(im)drawBattlePortrait(im,i,cut,y+h/2);
 }
 for(let i=0;i<2;i++){
  let x=i?1240:680;
  const label='SCORE '+String(s.scores[i]).padStart(6,'0')+'   COMBO '+String(s.combo[i]).padStart(3,'0')+'   ACC '+s.accuracy[i].toFixed(2)+'%';
  ctx.save();ctx.font='bold 21px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineJoin='round';ctx.strokeStyle='#21152d';ctx.lineWidth=5;ctx.strokeText(label,x,settings.downscroll?30:1054);
  ctx.fillStyle=i?'#ff7899':'#91acff';ctx.fillText(label,x,settings.downscroll?30:1054);ctx.restore();
 }
 if(s.pop[1].age<.15)text58(s.pop[1].kind.toUpperCase()+'!',1230,settings.downscroll?838:215,40,'#fff0dc','Arial Black','center',true)
}


// The question sheet, answer tokens and chorus cards share one visual language.
const previousScene61=paintScene58;
const previousChapter61=chapter58;
const K61={paper:'#fff2df',ink:'#21152f',violet:'#29145d',red:'#fa2458',blue:'#5869ff',mint:'#22d5c3',gold:'#ffbb36'};
const questions61=[
 {start:6.7,answer:11.30,end:12.60,q:'01',title:'君の一番 かわいいところ',word:'かかと？',symbol:'heel'},
 {start:12.60,answer:17.30,end:18.60,q:'02',title:'撃ち抜かれたり 飛び出ちゃうもの',word:'ハート？',symbol:'heart'},
 {start:18.60,answer:23.30,end:24.60,q:'03',title:'大きくなると 固くなるもの',word:'あー…',symbol:'dots'},
 {start:24.60,answer:29.40,end:30.70,q:'04',title:'君が一番 ドキドキするの',word:'LOG OUT',symbol:'logout'}
];
chapter58=function(t){
 if(t>=6.7&&t<30.7){const q=questions61.find(x=>t>=x.start&&t<x.end)||questions61[3];return {...q,type:t>=q.answer?'answer':'question',start:t>=q.answer?q.answer:q.start}}
 if(t>=30.7&&t<32.1)return {type:'hook',word:'AHOY!!',color:K61.red,start:30.7};
 if(t>=32.1&&t<33.5)return {...questions61[3],type:'answer',word:'違うがー？',symbol:'cross',start:32.1};
 return previousChapter61(t);
};
function inkStroke61(color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round'}
function rotated61(x,y,angle,fn){ctx.save();ctx.translate(x,y);ctx.rotate(angle);fn();ctx.restore()}
function paper61(w,h,color=K61.paper){box58(-w/2+11,-h/2+12,w,h,'#170f2a');box58(-w/2,-h/2,w,h,color,K61.ink,5)}
function symbol61(kind,x,y,size,col=K61.ink){
 ctx.save();ctx.translate(x,y);ctx.scale(size/100,size/100);ctx.fillStyle=col;inkStroke61(col,5);
 if(kind==='heart'){ctx.beginPath();ctx.moveTo(0,36);ctx.bezierCurveTo(-72,-3,-38,-54,0,-25);ctx.bezierCurveTo(38,-54,72,-3,0,36);ctx.fill()}
 else if(kind==='heel'){poly58([[-43,-27],[-17,-27],[-12,2],[17,15],[44,15],[45,29],[-44,29],[-44,14]],col);poly58([[-42,28],[-27,28],[-27,45],[-42,45]],col)}
 else if(kind==='dots'){for(let k=-1;k<=1;k++){ctx.beginPath();ctx.arc(k*29,0,9,0,Math.PI*2);ctx.fill()}}
 else if(kind==='logout'){ctx.strokeRect(-39,-39,39,78);poly58([[-12,-8],[28,-8],[28,-23],[49,0],[28,23],[28,8],[-12,8]],col)}
 else if(kind==='cross'){ctx.beginPath();ctx.moveTo(-29,-29);ctx.lineTo(29,29);ctx.moveTo(29,-29);ctx.lineTo(-29,29);ctx.stroke()}
 else if(kind==='PARTY'||kind==='AHOY!!'){poly58([[-40,40],[-11,-32],[42,15]],col);for(const [a,b] of [[-5,-42],[23,-30],[42,-12]]){ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(a+8,b-13);ctx.stroke()}}
 else if(kind==='PUMPKIN'){for(let k=-1;k<=1;k++){ctx.beginPath();ctx.ellipse(k*22,5,25,36,0,0,Math.PI*2);ctx.fill()}ctx.fillRect(-7,-42,14,14);ctx.fillStyle=K61.paper;poly58([[-24,-4],[-10,-16],[-6,2]],K61.paper);poly58([[24,-4],[10,-16],[6,2]],K61.paper)}
 else if(kind==='ZOMBIE'){ctx.beginPath();ctx.roundRect(-39,-36,78,73,22);ctx.fill();ctx.fillStyle=K61.paper;ctx.fillRect(-24,-13,14,8);ctx.fillRect(10,-13,14,8);ctx.fillRect(-16,14,32,5)}
 else text58('?',0,0,92,col,'Georgia');
 ctx.restore()
}
function base61(primary,light=false){
 box58(0,0,1920,1080,light?'#f5dce4':K61.ink);
 poly58([[0,0],[760,0],[1430,1080],[630,1080]],light?'#fbeaf0':'#352061');
 poly58([[1920,0],[1520,0],[890,1080],[1480,1080]],primary);
 poly58([[0,760],[1920,250],[1920,320],[0,830]],light?'#ecc0d1':'#fff0dc');
 // Small print texture tucked into the two outer corners.
 ctx.save();ctx.globalAlpha=light?.2:.15;ctx.fillStyle=light?K61.red:K61.paper;
 for(let r=0;r<12;r++)for(let c=0;c<13;c++){for(let side of [0,1]){let x=side?1900-c*22:20+c*22,y=22+r*22;ctx.beginPath();ctx.arc(x,y,3.2,0,Math.PI*2);ctx.fill()}}ctx.restore();
}
function answerToken61(q,x,y,n=1){rotated61(x,y,n*.04,()=>{paper61(82,86,K61.paper);symbol61(q.symbol,0,-3,48,K61.ink);text58(q.q,0,31,14,K61.ink,'Arial')})}
function question61(t,c){
 const age=t-c.start,e=ease58(age/.32),pulse=Math.exp(-((t-beatOrigin)%.375+.375)% .375*20);
 base61(c.type==='answer'?K61.red:'#57556e',false);
 rotated61(960,105,-.035,()=>{paper61(880,154);box58(-440,-77,158,154,K61.red);text58('Q.'+c.q,-361,-4,52,K61.paper,'Georgia');text58(c.title,74,-3,32,K61.ink,'Yu Gothic')});
 // The large answer sheet flips into place, then its icon becomes a small collected card.
 const y=520+90*(1-e),scale=(c.type==='answer'?.91+.09*e:1);
 rotated61(960,y,(c.type==='answer'?-.10: .055)*e,()=>{
  ctx.scale(scale,scale);paper61(295,382,c.type==='answer'?K61.paper:'#dedce5');
  box58(-147,-191,295,48,c.type==='answer'?K61.red:K61.ink);
  text58('Q.'+c.q,0,-166,27,K61.paper,'Georgia');
  symbol61(c.type==='answer'?c.symbol:'question',0,-23,188*(1+.025*pulse),K61.ink);
  if(c.type==='answer')text58(c.word,0,135,c.word.length>7?33:45,K61.ink,'Yu Gothic');
  else{for(let j=-1;j<=1;j++)box58(j*66-19,131,38,6,'#a49bb4')}
 });
 const answered=questions61.filter(q=>t>=q.answer);
 for(let i=0;i<answered.length;i++)answerToken61(answered[i],835+i*82,790,i-1);
 sideShade58(false);
}
function chorus61(t,c){
 let age=t-c.start,e=ease58(age/.28),pulse=Math.exp(-(((t-beatOrigin)%.375+.375)%.375)*14),names=['PARTY','PUMPKIN','ZOMBIE'];
 let j=Math.max(0,names.indexOf(c.word)),color=c.color||K61.red;
 base61(color,false);
 // A cut-out poster rather than a full-screen repetition of the PV's rays.
 rotated61(960,520,-.075+(.075*(1-e)),()=>{
  paper61(935,625,color);ctx.save();ctx.beginPath();ctx.rect(-455,-300,910,600);ctx.clip();
  rays58(0,0,color,'rgba(35,21,77,.18)',.12,12);
  ctx.restore();
  text58(String(j+1).padStart(2,'0'),0,15,390,'rgba(255,242,223,.24)','Georgia');
  symbol61(c.word,0,18,245*(1+.035*pulse),K61.ink);
 });
 rotated61(960,112,-.025,()=>{box58(-460,-76,920,152,K61.ink,K61.paper,5);text58(c.word,0,0,c.word.length>9?76:118,K61.paper,'Georgia','center',true)});
 let cl=[K61.red,K61.gold,K61.mint];for(let i=0;i<3;i++){let x=844+i*116;rotated61(x,833,(i-1)*.035,()=>{paper61(100,93,i===j?cl[i]:K61.paper);symbol61(names[i],0,0,55,K61.ink)})}
 sideShade58(false);
}
function date61(t,c){
 base61('#777184',false);
 rotated61(960,531,.055,()=>{paper61(360,510);box58(-180,-255,360,105,K61.ink);text58('OCT',0,-202,51,K61.paper,'Arial');text58('31',0,20,230,K61.ink,'Georgia');for(let i=-2;i<=2;i++){box58(i*61-24,179,48,12,'#bab2c0')}});
 text58('THE 31ST',960,113,92,K61.paper,'Georgia','center',true);sideShade58(false)
}
function letter61(t,c){
 base61('#f2a9c9',true);
 // Envelope opened from below the letter; fold flaps stay behind the actors.
 rotated61(960,540,-.055,()=>{paper61(760,400,'#f7a9c5');poly58([[-380,-200],[0,60],[380,-200]],'#ffe5e8');poly58([[-380,200],[0,-48],[380,200]],'#f9c9dd');symbol61('heart',0,35,83,'#e95686')});
 const y=119+40*(1-ease58((t-c.start)/.6));
 rotated61(960,y,-.026,()=>{paper61(820,206);text58('予 告 状',0,-72,38,K61.ink,'Yu Gothic');const rows=['【よいこのみんなへ】','今からボクは、おまえらの　　　　を','いただきに参上します！','from テト31世'];[59.6,61.1,64.1,65.8].forEach((v,i)=>{if(t>=v)text58(rows[i],0,-31+i*35,28,K61.ink,'Yu Gothic')});if(t>=63)box58(174,-9,124,20,K61.ink)});
 if(t>66.2){rotated61(960,335,.15,()=>{text58('31',0,0,135,'#d66997','Georgia')})}
 sideShade58(true)
}
function cards61(t,c){
 const age=t-c.start,words=['PARTY','PUMPKIN','ZOMBIE'],colors=[K61.red,K61.gold,K61.mint],n=Math.floor(age/.75)%3;
 base61(colors[n],false);
 for(let i=0;i<3;i++){
  let x=960+(i-1)*238,y=492+(i===n?-42:34),ang=(i-1)*.14;
  rotated61(x,y,ang,()=>{paper61(238,370,colors[i]);box58(-119,-185,238,62,K61.ink);text58(words[i],0,-152,28,K61.paper,'Georgia');symbol61(words[i],0,8,133,K61.ink);text58('0'+(i+1),0,148,32,K61.ink,'Georgia')});
 }
 text58(words[n],960,110,112,K61.paper,'Georgia','center',true);
 questions61.forEach((q,i)=>answerToken61(q,835+i*82,795,i-1));sideShade58(false)
}
paintScene58=function(t,c){
 if(c.type==='question'||c.type==='answer')question61(t,c);
 else if(c.type==='hook')chorus61(t,c);
 else if(c.type==='date')date61(t,c);
 else if(c.type==='letter')letter61(t,c);
 else if(c.type==='cards')cards61(t,c);
 else{previousScene61(t,c);return}
 ctx.fillStyle='rgba(25,12,40,.18)';for(const x of [660,1238]){ctx.beginPath();ctx.ellipse(x,902,128,14,0,0,Math.PI*2);ctx.fill()}
}


// Full-length art direction. The chart clock and actors are untouched.
const priorScene62=paintScene58;
const hooks62=['PARTY','PUMPKIN','ZOMBIE'];
const colors62=[K61.red,K61.gold,K61.mint];
const beat62=.375;
const boundaries62=[];
function cue62(start,type,extra={}){boundaries62.push({start,type,...extra})}
cue62(0,'intro');
const q62=[
 [6.704,11.454,'01','君の一番 かわいいところ','かかと？','heel'],
 [12.704,17.548,'02','撃ち抜かれたり 飛び出ちゃうもの','ハート？','heart'],
 [18.704,23.923,'03','大きくなると 固くなるもの','あー…','dots'],
 [24.704,29.454,'04','君が一番 ドキドキするの','LOG OUT','logout']
].map(([start,answer,q,title,word,symbol])=>({start,answer,q,title,word,symbol}));
questions61.splice(0,questions61.length,...q62);
for(const q of q62){cue62(q.start,'question',q);cue62(q.answer,'answer',{...q,start:q.answer})}
cue62(30.579,'reaction',{word:'ボクのことでしょ？',speaker:'TETO',color:K61.red,symbol:'heart'});
cue62(32.454,'reaction',{word:'違うがー？',speaker:'UI',color:K61.blue,symbol:'cross'});
function rounds62(base,round,reply){
 for(let j=0;j<3;j++){
  cue62(base+j*3,'hook62',{word:hooks62[j],color:colors62[j],j,round});
  cue62(base+j*3+1.5,'reply62',{word:reply[j],j,round});
 }
}
rounds62(33.579,1,['Today is the 31st','Teto is 31','Today is the 31st']);
cue62(42.579,'reaction',{word:'英語じゃ何言ってっか わかんない！！',speaker:'TETO',color:K61.red,symbol:'dots'});
rounds62(45.579,2,['無責任だけど！','奪ったげるわ','痛くしないから']);
cue62(54.579,'crescendo',{word:'ボクが奪ったげるわ',round:2});
cue62(58.517,'letter');
cue62(68.641,'postscript');
cue62(83.266,'dialogue62',{word:'おかしなこと言ってもいい？',speaker:'TETO'});
cue62(85.0,'dialogue62',{word:'ボクとけっこんしてくれ！',speaker:'TETO'});
cue62(86.079,'dialogue62',{word:'するワケないんだがー？',speaker:'UI'});
cue62(89.079,'reaction',{word:'ぬああああああ！',speaker:'TETO',color:K61.red,symbol:'cross'});
cue62(90.579,'count62');
rounds62(92.079,3,['Today is the 31st','Teto is 31','Today is the 31st']);
cue62(101.079,'candy62',{word:'CANDY / COOKIE',speaker:'TETO'});
cue62(102.673,'candy62',{word:'チョコレート！',speaker:'UI'});
rounds62(104.079,4,['無責任なのは','ボクじゃないわ！','勘違いしないで キミたち']);
cue62(114.766,'crescendo',{word:'ボクが奪ったげるわ！',round:4});
cue62(117.954,'credits62');
cue62(125.173,'encore62',{word:'捕まえられるものなら',step:0});
cue62(128.267,'encore62',{word:'られるものなら',step:1});
cue62(129.767,'encore62',{word:'られるものなら',step:2});
cue62(131.267,'encore62',{word:'捕まえてみろよーっ！！',step:3});
cue62(135.1,'end62');
boundaries62.sort((a,b)=>a.start-b.start);
chapter58=function(t){let r=boundaries62[0];for(const c of boundaries62){if(c.start>t)break;r=c}return r};
function moment62(t,c){return {age:t-c.start,e:ease58((t-c.start)/.24),pulse:Math.exp(-(((t-beatOrigin)%beat62+beat62)%beat62)*18)}}
function banner62(word,sub,color=K61.ink,light=false){
 rotated61(960,111,-.025,()=>{
  paper61(850,145,light?K61.paper:color);
  let col=light?K61.ink:K61.paper;
  if(sub){text58(sub,0,-42,22,col,'Arial');text58(word,0,13,word.length>23?29:word.length>13?38:word.length>8?55:80,col,'Yu Gothic')}
  else text58(word,0,0,word.length>18?37:word.length>12?45:word.length>8?58:85,col,'Georgia');
 })
}
function tokens62(t,y=810){
 const q=q62.filter(x=>t>=x.answer);
 q.forEach((x,i)=>answerToken61(x,835+i*82,y,i-1));
}
function badge62(j,x,y,active,scale=1){
 rotated61(x,y,(j-1)*.045,()=>{ctx.scale(scale,scale);paper61(104,91,active?colors62[j]:K61.paper);symbol61(hooks62[j],0,-3,52,K61.ink);text58('0'+(j+1),0,33,15,K61.ink,'Arial')})
}
function header62(t,c){
 let {e,pulse}=moment62(t,c);
 base61(c.type==='end62'?'#4b4467':K61.red,false);
 if(c.type==='intro'){
  rotated61(960,525,-.07,()=>{paper61(640,560,K61.paper);box58(-320,-280,640,96,K61.red);text58('10 / 31',0,-230,58,K61.paper,'Georgia');text58('31',0,0,320,K61.ink,'Georgia');text58('UI  ×  TETO',0,216,40,K61.ink,'Arial')});
  banner62('目撃！テト31世','HALLO CEL',K61.ink);
  if(t>3.0)for(let i=0;i<3;i++)badge62(i,844+i*116,824,false)
 }else{
  rotated61(960,521,.065,()=>{paper61(620,525,K61.paper);text58('31',0,-40,270,K61.ink,'Georgia');rotated61(0,130,-.13,()=>{box58(-240,-52,480,104,K61.red);text58('目撃！',0,0,64,K61.paper,'Yu Gothic')})});
  banner62('TETO THE 31ST','FIN.',K61.ink);tokens62(t);
 }
 sideShade58(false)
}
function question62(t,c){
 // Keep the recognizable card and make questions increasingly animated as
 // their answers arrive. The current answer gets its own palette.
 priorScene62(t,c);
 const done=q62.filter(q=>t>=q.answer).length;
 for(let i=0;i<4;i++)box58(869+i*48,866,36,6,i<done?K61.red:'#9186a7');
}
function poster62(t,c){
 const {e,pulse,age}=moment62(t,c),j=c.j,final=c.round>=3,beat=Math.min(3,Math.max(0,Math.floor(age/.375)));
 base61(c.color,false);
 // First chorus: individual print. Reprise: the accumulating three-card set.
 if(!final){
  rotated61(960,518,-.055,()=>{
   paper61(890,590,c.color);
   ctx.save();ctx.beginPath();ctx.rect(-432,-282,864,564);ctx.clip();
   for(let i=-7;i<8;i++)poly58([[i*120-80,-300],[i*120-25,-300],[i*120+180,300],[i*120+110,300]],'rgba(33,21,47,.12)');
   text58('0'+(j+1),0,-7,385,'rgba(255,242,223,.23)','Georgia');
   symbol61(c.word,0,10,244*(1+.035*pulse),K61.ink);
   ctx.restore();
  })
 }else{
  for(let k=0;k<3;k++){
   if(k===j)continue;
   rotated61(960+(k-j)*108,535,(k-j)*.16,()=>{paper61(370,465,colors62[k]);symbol61(hooks62[k],0,0,164,K61.ink)})
  }
  rotated61(960,505,-.04*(1-e),()=>{paper61(400,484,c.color);box58(-200,-242,400,76,K61.ink);text58(c.word,0,-203,40,K61.paper,'Georgia');symbol61(c.word,0,10,218*(1+.035*pulse),K61.ink);text58('0'+(j+1),0,188,38,K61.ink,'Georgia')});
 }
 banner62(c.word,final?'UI  ×  TETO':c.round===1?'TETO':'UI',K61.ink);
 // Four sung words = four visible strikes. No artificial movement between beats.
 for(let i=0;i<4;i++){const x=856+i*55;box58(x,759,43,12,i<=beat?K61.paper:'#584765');if(i===beat)box58(x,753,43,3,c.color)}
 for(let i=0;i<3;i++)badge62(i,844+i*116,831,i===j);
 sideShade58(false);
}
function reply62(t,c){
 const {pulse}=moment62(t,c);let date=c.word.includes('31');
 base61('#766b8a',false);
 rotated61(960,512,.045,()=>{
  paper61(400,490,K61.paper);box58(-200,-245,400,87,K61.ink);
  text58(date?'OCT':'REPLY',0,-204,39,K61.paper,'Arial');
  if(date)text58('31',0,0,247,K61.ink,'Georgia');
  else{symbol61('heart',0,-2,152*(1+.025*pulse),K61.red);text58('31',0,137,55,K61.ink,'Georgia')}
 });
 banner62(c.word,c.round===1||c.round===3?'UI':'TETO',K61.ink,true);
 for(let i=0;i<3;i++)badge62(i,844+i*116,825,i===c.j);sideShade58(false)
}
function reaction62(t,c){
 const {pulse}=moment62(t,c);
 base61(c.color,false);
 rotated61(960,518,-.045,()=>{paper61(460,487,K61.paper);symbol61(c.symbol,0,-10,245*(1+.045*pulse),c.color);text58(c.speaker,0,180,34,K61.ink,'Arial')});
 banner62(c.word,c.speaker,K61.ink,true);
 if(t<33.5)tokens62(t,820);
 sideShade58(false)
}
function postscript62(t,c){
 base61('#e6a2bc',true);
 let k=t<72.3?0:t<76.5?1:t<79.0?2:3;
 const lines=['名画も秘宝も','絶〜っ対奪ったりなんてしない','ほ、本当だよ？','最後に一言…'];
 rotated61(960,515,-.055,()=>{paper61(600,500,K61.paper);box58(-300,-250,600,80,K61.red);text58('P.S. / 31',0,-211,44,K61.paper,'Georgia');
 for(let i=0;i<4;i++){let y=-115+i*85;ctx.fillStyle=i<=k?'#e3b8cb':'#e9e4df';ctx.fillRect(-248,y-19,496,55);if(i<=k){text58('0'+(i+1),-221,y+8,21,K61.ink,'Arial','left');text58(lines[i],18,y+8,i===1?25:31,K61.ink,'Yu Gothic')}else box58(-170,y,280,5,'#bfb4be')}
 });
 banner62('追伸','TETO',K61.ink,true);sideShade58(true);
}
function dialogue62(t,c){
 base61(c.speaker==='UI'?'#b2b8ed':'#f29ab7',true);
 rotated61(960,500,c.speaker==='UI'?-.07:.07,()=>{paper61(462,388,K61.paper);symbol61(c.speaker==='UI'?'cross':'heart',0,-20,198,c.speaker==='UI'?K61.blue:K61.red);text58(c.speaker,0,125,33,K61.ink,'Arial')});
 banner62(c.word,c.speaker,K61.ink,true);sideShade58(true);
}
function count62(t,c){
 const n=Math.floor((t-c.start)/beat62);
 base61('#746987',false);banner62('READY','UI  ×  TETO',K61.ink);
 for(let i=0;i<4;i++)rotated61(840+(i%2)*240,410+Math.floor(i/2)*210,(i%2?1:-1)*.045,()=>{paper61(206,168,i<=n?[...colors62,K61.paper][i]:'#83778c');text58(String(i+1),0,0,80,K61.ink,'Georgia')});
 sideShade58(false)
}
function candy62(t,c){
 base61('#d292bb',true);
 rotated61(960,525,-.06,()=>{paper61(630,478,K61.paper);
 for(let i=0;i<6;i++){let x=-185+(i%3)*185,y=-95+Math.floor(i/3)*190;
 ctx.fillStyle=i%2?'#bd855c':'#f2a9c5';ctx.beginPath();ctx.arc(x,y,77,0,Math.PI*2);ctx.fill();for(let k=0;k<3;k++){ctx.beginPath();ctx.arc(x-28+k*28,y+(k%2?20:-13),8,0,Math.PI*2);ctx.fillStyle=K61.ink;ctx.fill()}}
 });
 banner62(c.word,c.speaker,K61.ink,true);sideShade58(true)
}
function crescendo62(t,c){
 const {pulse}=moment62(t,c);
 base61(K61.red,false);
 rotated61(960,525,-.05,()=>{paper61(730,540,K61.ink);for(let i=0;i<3;i++)rotated61((i-1)*190,0,(i-1)*.12,()=>{paper61(206,340,colors62[i]);symbol61(hooks62[i],0,0,125*(1+.025*pulse),K61.ink)});});
 banner62(c.word,'TETO',K61.ink,true);if(c.round===4)tokens62(t,818);
 sideShade58(false)
}
function credits62(t,c){
 base61('#5d5377',false);
 rotated61(960,532,-.04,()=>{paper61(620,560,K61.paper);text58('TETO THE 31ST',0,-215,43,K61.ink,'Georgia');
 const r=[['Music / Movie / Illust.','はろける  /  Hallo Cel'],['Vocal','Kasane Teto  ×  Ui'],['Special Thanks','Candy  Cookie  Chocolate']];
 r.forEach((z,i)=>{text58(z[0],0,-104+i*113,22,'#75627f','Arial');text58(z[1],0,-65+i*113,34,K61.ink,'Yu Gothic')});
 });
 banner62('CREDITS','10 / 31',K61.ink);sideShade58(false)
}
function encore62(t,c){
 const {pulse}=moment62(t,c);
 base61(K61.red,false);
 rotated61(960,519,-.05,()=>{paper61(680,535,K61.ink);ctx.save();ctx.beginPath();ctx.rect(-323,-250,646,500);ctx.clip();
 for(let i=-4;i<5;i++)poly58([[i*128,-260],[i*128+45,-260],[i*128+270,260],[i*128+215,260]],'#54306d');
 text58('31',0,0,325*(1+.015*pulse),K61.red,'Georgia');ctx.restore();});
 banner62(c.word,'ENCORE',K61.ink,true);tokens62(t,815);sideShade58(false)
}
paintScene58=function(t,c){
 const f={intro:header62,end62:header62,question:question62,answer:question62,hook62:poster62,reply62:reply62,reaction:reaction62,postscript:postscript62,dialogue62:dialogue62,count62:count62,candy62:candy62,crescendo:crescendo62,credits62:credits62,encore62:encore62}[c.type];
 if(!f){priorScene62(t,c);return}
 f(t,c);
 if(c.type==='question'||c.type==='answer')return;
 ctx.fillStyle='rgba(25,12,40,.18)';for(const x of [660,1238]){ctx.beginPath();ctx.ellipse(x,902,128,14,0,0,Math.PI*2);ctx.fill()}
};

// Native stage revisions; no edits to source art, notes or judge state.
const originalText63=text58,originalSymbol63=symbol61,originalScene63=paintScene58,originalPaint63=paint58;
const names63=new Map([['UI','雨衣'],['Ui','雨衣'],['TETO','重音テト'],['UI  ×  TETO','雨衣  ×  重音テト'],['UI   ×   TETO','雨衣  ×  重音テト'],['Kasane Teto  ×  Ui','重音テト  ×  雨衣']]);
text58=function(str,...args){return originalText63(names63.get(str)||str,...args)};
const priorHeader64=header62;
header62=function(t,c){
 if(c.type!=='intro'){priorHeader64(t,c);return}
 const rise=ease58(t/.55),stack=t=>ease58((t-3)/.4);
 base61(K61.red,false);
 rotated61(960,525+86*(1-rise),-.07,()=>{
  paper61(640,560,K61.paper);box58(-320,-280,640,96,K61.red);
  text58('10 / 31',0,-230,58,K61.paper,'Georgia');text58('31',0,0,320,K61.ink,'Georgia');
  if(t>=3.0)text58('雨衣  ×  重音テト',0,216,36,K61.ink,'Yu Gothic');
 });
 banner62('目撃！テト31世','HALLO CEL',K61.ink);
 for(let i=0;i<3;i++)if(t>=3+i*.375)badge62(i,844+i*116,824,false,.75+.25*stack(t-i*.375));
 sideShade58(false)
};
// Broad silhouette, outstretched arms, hair silhouette, stitched forehead,
// asymmetrical eyes and block teeth. Legible at both poster and token size.
symbol61=function(kind,x,y,size,col=K61.ink){
 if(kind!=='ZOMBIE')return originalSymbol63(kind,x,y,size,col);
 ctx.save();ctx.translate(x,y);ctx.scale(size/100,size/100);
 poly58([[-49,43],[-49,15],[-39,5],[-26,19],[-15,17],[-15,5],[15,5],[15,17],[26,19],[39,5],[49,15],[49,43],[39,43],[37,25],[31,27],[26,44],[-26,44],[-31,27],[-37,25],[-39,43]],col);
 poly58([[-30,-37],[-19,-44],[-14,-39],[-1,-46],[8,-41],[22,-43],[30,-34],[35,-11],[29,9],[18,18],[-19,18],[-29,8],[-35,-11]],col);
 // Bone pale features, offset eyelids and a very obvious stitched scar.
 poly58([[-24,-16],[-21,-23],[-9,-20],[-6,-14],[-12,-10],[-22,-10]],K61.paper);
 poly58([[6,-16],[12,-25],[24,-20],[25,-13],[13,-10]],K61.paper);
 box58(-17,-17,5,6,col);box58(16,-18,6,8,col);
 inkStroke61(K61.paper,3.2);ctx.beginPath();ctx.moveTo(-13,-33);ctx.lineTo(16,-29);for(const v of [-8,1,10]){ctx.moveTo(v,-36);ctx.lineTo(v-2,-27)}ctx.stroke();
 box58(-13,1,26,10,K61.paper);for(const v of [-5,4])box58(v,1,2,6,col);
 ctx.restore();
};
// Original PV hints that Ui once says what Teto took. Keep the clue in
// the game composition before the iris-style card contraction.
crescendo62=function(t,c){
 const {pulse}=moment62(t,c);
 const shrink=c.round===2?1-.93*ease58((t-56.85)/1.58):1;
 base61(K61.red,false);
 rotated61(960,525,-.05,()=>{
  ctx.scale(shrink,shrink);
  paper61(730,540,K61.ink);
  for(let i=0;i<3;i++)rotated61((i-1)*190,0,(i-1)*.12,()=>{paper61(206,340,colors62[i]);symbol61(hooks62[i],0,0,125*(1+.025*pulse),K61.ink)});
 });
 if(c.round===2){
  if(t<56.2)banner62(c.word,'重音テト',K61.ink,true);
  else banner62('ヒント：雨衣の言葉に注目','#teto31',K61.ink,true);
  // The three cards are never attached to the HUD or character layer.
  if(t>57.25){ctx.save();ctx.globalAlpha=ease58((t-57.25)/.7);text58('予告状',960,765,43,K61.paper,'Yu Gothic');ctx.restore()}
 }else{
  banner62(c.word,'重音テト',K61.ink,true);tokens62(t,818)
 }
 sideShade58(false)
};
// The text on the actual PV is one continuous notice followed by a P.S.,
// not four menu choices. The document below keeps its signature and redaction.
const ps63=[
 {t:68.641,l:['P.S.','ちなみにボクは〜・・・']},
 {t:70.8,l:['名画も秘宝も、','絶〜〜っ対奪ったり','なんてしないんだからね？']},
 {t:75.35,l:['…ほ、本当だよ？','あ、あと、']},
 {t:76.75,l:['ういちゃんはこの予告状、','気にいってもらえたかな？']},
 {t:78.1,l:['マシュマロで送られてきて','ビックリしちゃったかも']},
 {t:80.1,l:['世界的にナウい怪盗の','犯行声明だぞっ']},
 {t:81.15,l:['ムダに長い文章を','書いてるのには理由があって']}
];
function letter63(t,c){
 const ps=t>=68.641,age=t-c.start;
 base61('#e6a2bc',true);
 const dim=ps?ease58((t-76)/6):0;
 ctx.save();ctx.globalAlpha=dim*.2;box58(0,0,1920,1080,'#4d2845');ctx.restore();
 let active=ps63[0];for(const p of ps63){if(t>=p.t)active=p}
 banner62(ps?active.l[active.l.length-1]:'予告状',ps?'予告状  /  P.S.':'from テト31世',K61.ink,true);
 rotated61(960,520,-.04,()=>{
  // The top of the envelope remains visible; the letter unrolls upward
  // in a narrow central lane which is not covered by either receptor.
  paper61(530,526,'#f3a9c5');
  const rise=ps?1:ease58((t-58.52)/1.05);
  ctx.save();ctx.beginPath();ctx.rect(-252,-252,504,504);ctx.clip();
  ctx.translate(0,(1-rise)*180);
  box58(-217,-222,434,450,K61.paper);
  const body=[
    {t:59.64,l:['【よいこのみんなへ】']},
    {t:61.1,l:['今からボクは、','おまえらの　　　　を']},
    {t:63.67,l:['いただきに参上します！']},
    {t:65.829,l:['from テト31世']}
  ];
  let rows=[],y=-179;
  for(const b of body){if(t>=b.t)for(const line of b.l){rows.push({line,y});y+=45}}
  y+=30;
  for(const p of ps63){if(t>=p.t)for(const line of p.l){rows.push({line,y});y+=43}}
  const excess=Math.max(0,y-167);
  // Ease only the most recent expansion so the earlier lines genuinely
  // move upward, with no jump between a header and an unrelated menu.
  const shift=ps?Math.max(0,excess-(1-ease58((t-active.t)/.38))*active.l.length*43):0;
  for(const r of rows){
   const yy=r.y-shift;
   if(yy<-207||yy>198)continue;
   text58(r.line,0,yy,24,K61.ink,'Yu Gothic','center');
   if(r.line.startsWith('おまえらの')&&t>=63.15){
    box58(5,yy-11,102,22,K61.ink)
   }
  }
  ctx.restore();
  // envelope flap behind, not over the current lines
  poly58([[-265,263],[-218,214],[218,214],[265,263]],'#f6c6dc');
  if(!ps)symbol61('heart',0,237,36,'#df5b8c');
 });
 sideShade58(true);
 // Active sentence is reproduced in the unobstructed top banner.
}
// Explicitly cue the line fragments on the three-beat rejection sequence.
const reject63=[
 {start:86.079,word:'おまえと…'},
 {start:86.88,word:'結婚…'},
 {start:87.58,word:'するワケないんだがー？'}
];
const baseDialog63=dialogue62;
dialogue62=function(t,c){
 if(c.speaker==='UI'){
  let word=reject63[0].word;for(const r of reject63)if(t>=r.start)word=r.word;
  baseDialog63(t,{...c,word});
 }else baseDialog63(t,c)
};
const baseReaction63=reaction62;
reaction62=function(t,c){
 if(c.start!==89.079){baseReaction63(t,c);return}
 base61(K61.red,false);
 const k=moment62(t,c).pulse;
 rotated61(960,518,-.065,()=>{
  paper61(466,470,K61.ink);
  const spokes=[];for(let i=0;i<24;i++){const a=i*Math.PI/12,r=(i%2?130:187)*(1+.027*k);spokes.push([Math.cos(a)*r,Math.sin(a)*r])}
  poly58(spokes,K61.red);text58('!!',0,5,210,K61.paper,'Georgia')
 });
 banner62(c.word,c.speaker,K61.ink,true);sideShade58(false)
};
// Distinct candy, cookie and chocolate silhouettes, not just six cookies.
candy62=function(t,c){
 base61('#d292bb',true);
 const chocolate=t>=102.673;
 rotated61(960,525,-.06,()=>{
  paper61(560,472,K61.paper);
  if(chocolate){
   rotated61(0,-5,-.1,()=>{paper61(185,284,'#8b5541');for(let j=0;j<4;j++)for(let k=0;k<2;k++)box58(-80+k*83,-130+j*65,74,56,'#ac765d',K61.ink,3)});
  }else{
   for(let i=0;i<2;i++){
    rotated61(-135+i*270,-94,(i?1:-1)*.15,()=>{
     poly58([[-76,30],[-76,-30],[-36,-12],[36,-12],[76,-30],[76,30],[36,12],[-36,12]],K61.red);
     ctx.fillStyle=K61.red;ctx.beginPath();ctx.arc(0,0,43,0,Math.PI*2);ctx.fill();box58(-10,-37,20,74,'#ffdcc2')
    });
    ctx.fillStyle='#b98556';ctx.beginPath();ctx.arc(-135+i*270,82,53,0,Math.PI*2);ctx.fill();
    for(const [a,b] of [[-22,-15],[16,-22],[-9,17],[23,10],[-26,21]]){ctx.beginPath();ctx.arc(-135+i*270+a,82+b,6,0,Math.PI*2);ctx.fillStyle=K61.ink;ctx.fill()}
   }
  }
 });
 banner62(c.word,c.speaker,K61.ink,true);sideShade58(true)
};
// Physically scrolling credit strip, accelerated like the MV, and held
// at the paused frame while the encore arrives. Purely a visual effect.
const startRoll63=117.954,fastRoll63=122.0,stopRoll63=126.54;
function creditOffset63(t){
 const tc=Math.max(startRoll63,Math.min(stopRoll63,t));
 return 99*(Math.min(tc,fastRoll63)-startRoll63)+180*Math.max(0,tc-fastRoll63);
}
function creditPanel63(t,x=960,y=520,scale=1,alpha=1){
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.scale(scale,scale);
 paper61(572,672,K61.ink);
 ctx.save();ctx.beginPath();ctx.rect(-270,-285,540,606);ctx.clip();
 const offset=creditOffset63(t),top=289-offset;
 const lines=[
  [0,'きゃすと',41],[78,'イラスト  はろける',31],[122,'音楽  はろける',31],[166,'動画  はろける',31],
  [236,'ボーカル',27],[280,'重音テト  ×  雨衣',32],[353,'スペシャルサンクス',25],[394,'キャンディークッキーチョコレート',21],
  [475,'CAST',39],[553,'Illustration / Music / Movie',24],[599,'Hallo Cel',35],
  [677,'Vocal',28],[721,'Kasane Teto  /  Ui',29],[795,'Special Thanks',27],[842,'Candy Cookie Chocolate',25],
  [973,'TETO',97],[1065,'the 31ST',70]
 ];
 for(const [dy,word,size] of lines)originalText63(word,0,top+dy,size,K61.paper,dy>=973?'Georgia':'Yu Gothic');
 ctx.restore();
 box58(-268,-312,536,3,'#685f74');
 box58(-268,-312,536*offset/creditOffset63(stopRoll63),3,'#fff0e1');
 if(t>=stopRoll63){box58(208,-297,7,23,K61.paper);box58(220,-297,7,23,K61.paper)}
 else if(t>=fastRoll63){for(let i=0;i<2;i++)poly58([[205+i*17,-297],[205+i*17,-275],[220+i*17,-286]],K61.paper)}
 else poly58([[213,-297],[213,-275],[230,-286]],K61.paper);
 ctx.restore()
}
credits62=function(t,c){
 base61('#51486d',false);
 banner62('CREDITS','10 / 31',K61.ink);
 creditPanel63(t);
 sideShade58(false)
};
let snapshot63=null;
paint58=function(t,s){snapshot63=s;originalPaint63(t,s)};
// The original gives a paused credit card, repeatedly interrupted by
// an animated character close-up. Use the live sprite/frame, with a
// clipped central inset so the normal actors and lanes remain untouched.
const peek63=[
 {start:127.40,end:128.21,side:1},
 {start:128.90,end:129.71,side:0},
 {start:130.40,end:131.21,side:1},
 {start:131.90,end:132.70,side:1}
];
function peekPanel63(t,p){
 if(!snapshot63)return;
 const alpha=ease58((t-p.start)/.14)*(1-ease58((t-(p.end-.17))/.17));
 if(alpha<=0)return;
 const x=925-88*(1-alpha),y=520,side=p.side,role=side?'Teto':'Ui';
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);
 paper61(306,378,side?K61.red:K61.blue);
 ctx.save();ctx.beginPath();ctx.rect(-144,-180,288,360);ctx.clip();
 for(let k=-3;k<5;k++)poly58([[k*75-25,-185],[k*75+4,-185],[k*75+144,185],[k*75+108,185]],'rgba(33,21,47,.18)');
 // the sprite anchor shifts in the inset only, so no gameplay actor jumps
 const cx=side?1238:660,cy=side?327:361,z=1.65;
 ctx.scale(z,z);ctx.translate(-cx,-cy);
 actor(role,t,snapshot63.recentHeads[side],snapshot63);
 ctx.restore();ctx.restore();
}
encore62=function(t,c){
 const last=t>=132.72,peeking=peek63.find(p=>t>=p.start&&t<p.end);
 const reveal=ease58((t-132.72)/.43);
 base61(K61.red,false);
 if(!last){
  let progress=peeking?ease58((t-peeking.start)/.14)*(1-ease58((t-(peeking.end-.17))/.17)):0;
  // Rolling strip persists into the first sung notes, then gets interrupted.
  creditPanel63(t,960+145*progress,520,1-.15*progress);
  if(peeking)peekPanel63(t,peeking);
  banner62(c.word,'アンコール',K61.ink,true);
 }else{
  // The final phrase pushes the paused credits away and reopens the stage.
  if(reveal<1)creditPanel63(stopRoll63,960+620*reveal,520,1,1-reveal);
  rotated61(960,519,-.05,()=>{ctx.globalAlpha=reveal;paper61(680,535,K61.ink);
   for(let i=-4;i<5;i++)poly58([[i*128,-260],[i*128+45,-260],[i*128+270,260],[i*128+215,260]],'#54306d');
   text58('31',0,0,325,K61.red,'Georgia');ctx.globalAlpha=1
  });
  banner62(c.word,'アンコール',K61.ink,true);tokens62(t,815)
 }
 sideShade58(false)
};
function finish63(t,c){
 const k=ease58((t-135.1)/.5),fade=ease58((t-136.3)/.8);
 base61('#4b4467',false);
 rotated61(960,520,.065,()=>{ctx.scale(k,k);paper61(620,525,K61.paper);text58('31',0,-40,270,K61.ink,'Georgia');rotated61(0,130,-.13,()=>{box58(-240,-52,480,104,K61.red);text58('目撃！',0,0,64,K61.paper,'Yu Gothic')})});
 // Closing shutters are understated and never flash the entire frame.
 box58(0,0,1920,210*k,'#21152f');box58(0,1080-210*k,1920,210*k,'#21152f');
 ctx.save();ctx.globalAlpha=fade*.8;box58(0,0,1920,1080,'#1c1726');ctx.restore();sideShade58(false);
}
paintScene58=function(t,c){
 if(c.type==='letter'||c.type==='postscript'){letter63(t,c);return}
 if(c.type==='end62'){finish63(t,c);return}
 originalScene63(t,c);
};

// Three focused stage refinements. All timings use the existing chart clock.
const symbolBefore65=symbol61;
symbol61=function(kind,x,y,size,col=K61.ink){
 if(kind!=='ZOMBIE')return symbolBefore65(kind,x,y,size,col);
 ctx.save();ctx.translate(x,y);ctx.scale(size/100,size/100);
 // A single bold head silhouette; no protruding hands or shoulder shapes.
 poly58([[-40,-28],[-33,-36],[-22,-37],[-15,-43],[-3,-39],[8,-44],[20,-38],[31,-39],[40,-29],[43,-8],[39,15],[29,30],[21,37],[-22,37],[-32,29],[-41,13],[-43,-9]],col);
 poly58([[-29,-10],[-26,-19],[-12,-16],[-8,-8],[-14,-5],[-27,-5]],K61.paper);
 poly58([[8,-9],[16,-18],[29,-15],[29,-7],[22,-3],[10,-5]],K61.paper);
 box58(-20,-15,5,7,col);box58(19,-13,5,7,col);
 inkStroke61(K61.paper,3.4);ctx.beginPath();ctx.moveTo(-16,-29);ctx.lineTo(16,-26);
 for(const v of [-9,0,10]){ctx.moveTo(v,-35);ctx.lineTo(v-2,-22)}ctx.stroke();
 poly58([[-15,15],[-12,10],[12,10],[15,15],[12,24],[-12,24]],K61.paper);
 box58(-4,10,3,7,col);box58(5,10,3,7,col);
 ctx.restore();
};

const sweetBeats65=[101.079,101.454,101.829,102.204];
const chocoStart65=102.673,chocoEnd65=104.079;
const sweetSlots65=[[-135,-94],[135,-94],[-135,82],[135,82]];
function sweetProgress65(t,i){
 const p=Math.max(0,Math.min(1,(t-sweetBeats65[i])/.29));
 // One quick out-and-back rebound, then a completely stationary card slot.
 const a=1.12,e=1+(a+1)*Math.pow(p-1,3)+a*Math.pow(p-1,2);
 return {active:t>=sweetBeats65[i],p,x:sweetSlots65[i][0]+215*(1-e),y:sweetSlots65[i][1]-75*Math.sin(Math.PI*p),angle:(i%2?1:-1)*.12+.32*(1-p)};
}
function drawSweet65(kind){
 if(kind==='candy'){
  poly58([[-71,28],[-71,-28],[-33,-12],[33,-12],[71,-28],[71,28],[33,12],[-33,12]],K61.red);
  ctx.fillStyle=K61.red;ctx.beginPath();ctx.arc(0,0,41,0,Math.PI*2);ctx.fill();
  box58(-10,-35,20,70,'#ffdcc2');
 }else{
  ctx.fillStyle='#b98556';ctx.beginPath();ctx.arc(0,0,51,0,Math.PI*2);ctx.fill();
  for(const [a,b] of [[-22,-15],[16,-22],[-9,17],[23,10],[-26,21]]){ctx.beginPath();ctx.arc(a,b,6,0,Math.PI*2);ctx.fillStyle=K61.ink;ctx.fill()}
 }
}
function chocoPosition65(t){
 const p=Math.max(0,Math.min(1,(t-chocoStart65)/(chocoEnd65-chocoStart65)));
 return {p,x:1125-290*p,y:1240-890*4*p*(1-p),angle:.46-.96*p};
}
function drawChoco65(){
 // A compact chocolate tablet, not another card on the paper.
 paper61(134,205,'#784835');
 for(let j=0;j<4;j++)for(let k=0;k<2;k++)
  box58(-60+k*62,-93+j*48,56,42,'#a46d50',K61.ink,2);
}
candy62=function(t,c){
 base61('#d292bb',true);
 const chocolate=t>=chocoStart65;
 // Keep all four sweets on the page even during the separate chocolate toss.
 rotated61(960,525,-.06,()=>{
  paper61(560,472,K61.paper);
  for(let i=0;i<4;i++){
   const v=sweetProgress65(t,i);if(!v.active)continue;
   rotated61(v.x,v.y,v.angle,()=>drawSweet65(i<2?'candy':'cookie'));
  }
 });
 if(chocolate){
  const v=chocoPosition65(t);
  // This is a world-space parabola, independent of the paper transform.
  rotated61(v.x,v.y,v.angle,drawChoco65);
 }
 const count=sweetBeats65.filter(b=>t>=b).length;
 banner62(chocolate?'チョコレート！':count<=2?'CANDY':'COOKIE',chocolate?'巧克力 · 雨衣':count<=2?'糖果':'曲奇',K61.ink,true);
 sideShade58(true)
};

// Continuous centered credits with four groups of three forward skips.
// These are the exact visible three-stage opening cuts in the 60fps PV.
const rollStart65=117.954,rollEnd65=135.1;
const rollStep65=56,rollPause65=.05;
const accents65=Array.from({length:4},(_,group)=>
 [7638,7653,7670].map((frame,i)=>({start:(frame+90*group)/60,frame:frame+90*group,group:group+1,stage:i+1}))).flat();
const rollSpeed65=(1697-rollStep65*accents65.length)/(rollEnd65-rollStart65-rollPause65*accents65.length);
function rollSteps65(t){return accents65.filter(p=>t>=p.start).length}
function creditOffset65(t){
 const elapsed=Math.max(0,Math.min(t,rollEnd65)-rollStart65);
 const paused=accents65.reduce((total,p)=>total+Math.max(0,Math.min(rollPause65,t-p.start+rollPause65)),0);
 return rollSpeed65*Math.max(0,elapsed-paused)+rollSteps65(t)*rollStep65;
}
const creditLines65=[
 [0,'きゃすと',41],[78,'イラスト  はろける',31],[122,'音楽  はろける',31],[166,'動画  はろける',31],
 [236,'ボーカル',27],[280,'重音テト  ×  雨衣',32],[353,'スペシャルサンクス',25],[394,'キャンディークッキーチョコレート',21],
 [475,'CAST',39],[553,'Illustration / Music / Movie',24],[599,'Hallo Cel',35],
 [677,'Vocal',28],[721,'Kasane Teto  /  Ui',29],[795,'Special Thanks',27],[842,'Candy Cookie Chocolate',25],
 [973,'TETO',97],[1065,'the 31ST',70]
];
function creditPanel65(t,x=960,y=520,scale=1,alpha=1){
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.scale(scale,scale);
 paper61(572,672,K61.ink);
 ctx.save();ctx.beginPath();ctx.rect(-270,-285,540,606);ctx.clip();
 const top=289-creditOffset65(t);
 for(const [dy,word,size] of creditLines65)originalText63(word,0,top+dy,size,K61.paper,dy>=973?'Georgia':'Yu Gothic');
 ctx.restore();
 box58(-268,-312,536,3,'#7c6c8c');
 ctx.restore()
}
credits62=function(t,c){
 base61('#51486d',false);
 banner62('CREDITS','10 / 31',K61.ink);
 creditPanel65(t);sideShade58(false)
};
encore62=function(t,c){
 base61(K61.red,false);
 // No panel movement, no inserted portraits, no inset or early fade.
 creditPanel65(t);
 banner62(c.word,'アンコール',K61.ink,true);
 sideShade58(false)
};
const priorPaint65=paint58;
paint58=function(t,s){
 const c=chapter58(t);
 // The old chapter wipe masked the start of bouncing props and interrupted
 // the continuous credit scroll whenever the lyric changed.
 if(c.type==='candy62'||c.type==='credits62'||c.type==='encore62'){
  snapshot63=s;paintScene58(t,c)
 }else priorPaint65(t,s)
};

let playerMiss=false;
function actor(role,t,recent,snapshot){
 if(role==='Ui')return actorUi(t,recent,snapshot);
 if(playerMiss){
   const key='actor1_miss',frame=A[key],anchor=M.anchors[key];
   const scale=649/frame[3],x=1230,y=908;
   spr(ctx,key,x-anchor[0]*scale,y-anchor[1]*scale,frame[2]*scale,649);
   for(let i=0;i<3;i++)round(ctx,x+26+i*14,y-672+i*4,6,32-i*5,3,'#47345e');
   return 'Teto_miss';
 }
 const beat=((t-beatOrigin)%.375+.375)%.375;
 let d='idle',k=beat<.06?'A':beat<.12?'B':'C';
 if(recent){
   const age=Math.max(0,t-recent.t),held=recent.hold>0 && t<recent.end && snapshot.noteStates.get(recent.id)?.held;
   if(held||age<.54||(recent.hold>0&&t>=recent.end&&t<recent.end+.12)){
     d=dirs[recent.lane];const draw=Math.floor((age+1e-8)*24);
     k=d==='left'&&draw<4?(draw<2?'A':'B'):held&&draw>=3?'H'+(1+(draw-3)%3):'ABC'[Math.min(2,draw)];
   }
 }
 if(role==='Teto' && d==='left' && recent?.id==='S04R02_32_000_1')d='sustain';
 const customKey=role+'_'+d+'P';
 if(assets.art[customKey+'0']){
   let f;
   if(d==='idle'){
     const pulse=beat/.375;
     // Fast recoil, a readable standing rest, then prepare the next beat.
     const beatIndex=Math.floor((t-beatOrigin)/.375);
     const key=pulse<.41?(1+Math.cos(Math.PI*pulse/.41))*.5:
       pulse<.72?0:(1-Math.cos(Math.PI*(pulse-.72)/.28))*.5;
     const accentBeat=pulse>.72?beatIndex+1:beatIndex;
     f=key>=.5 ? 1 : 0;
   }else{
     const age=Math.max(0,t-recent.t);
     f=Math.min(7,Math.floor(60*age));
     if(age>=.14 && recent.hold>0 && t<recent.end)
       f=6+Math.round(Math.sin(2*Math.PI*8*(age-.14)));
   }
   k='P'+f;
 }
 const id=role+'_'+d+k,[,x,y]=assets.art[id];
 ctx.drawImage(images[id],x,y);
 return id;
}
function actorUi(t,recent,snapshot){
 const beat=((t-beatOrigin)%.375+.375)%.375;
 let id='Ui_idle_'+(beat<.060?'A':beat<.120?'B':'C');
 if(recent){
   const age=Math.max(0,t-recent.t);
   const held=recent.hold>0 && t<recent.end && snapshot.noteStates.get(recent.id)?.held;
   const dir=dirs[recent.lane];
   const tail=recent.hold>0 && t>=recent.end && t<recent.end+.12;
   const end=recent.hold>0?recent.end:recent.t+.42;
   const active=dir==='down'?t<end+.12:held||age<.54||tail;
   if(active){
     if(dir==='left'||dir==='right'){
       // Same eight-frame recoil structure as Teto. Each frame comes from
       // one fixed drawing, so rapid re-triggers never change the face art.
       let frame=Math.min(7,Math.floor(60*age+1e-8));
       if(held && age>=.14)frame=6+Math.round(Math.sin(2*Math.PI*8*(age-.14)));
       id='Ui_'+dir+'P'+frame;
     }else{
       const tick=Math.floor((age+1e-8)*24);
       const cel=held && tick>=3?['H','C','C'][(tick-3)%3]:'ABC'[Math.min(2,tick)];
       id='Ui_'+dir+'_'+cel;
     }
   }
 }
 const [,x,y]=assets.art[id];
 ctx.drawImage(images[id],x,y);
 return id;
}



// Called inside the Stage 69 renderer closure with the live game's judge state.

const settings = { scrollSpeed: 870, downscroll: false };
let artPromise;
const pendingImages=new Map();
let stageArtReady = false;
let defeatGlow;
function createDefeatGlow(material) {
  const surface=document.createElement('canvas');
  surface.width=material.w;surface.height=material.h;
  const paint=surface.getContext('2d'),pixels=paint.createImageData(material.w,material.h);
  for(const [y,x,encoded] of material.runs){
    const texels=atob(encoded);
    for(let i=0;i<texels.length;i+=2){
      const offset=4*(y*material.w+x+i/2),light=texels.charCodeAt(i+1)/255;
      pixels.data[offset]=37+77*light;
      pixels.data[offset+1]=117+98*light;
      pixels.data[offset+2]=187+68*light;
      pixels.data[offset+3]=texels.charCodeAt(i);
    }
  }
  paint.putImageData(pixels,0,0);
  const layer=document.createElement('canvas');layer.width=surface.width;layer.height=surface.height;
  const glow=layer.getContext('2d');
  glow.save();glow.filter='blur(5px)';glow.globalAlpha=.42;glow.drawImage(surface,0,0);glow.restore();
  glow.drawImage(surface,0,0);
  return layer;
}
function drawBattlePortrait(image,side,seam,midY) {
  const height=82,width=height*image.width/image.height;
  const left=side===0?seam-3-width:seam+3;
  ctx.save();ctx.shadowColor='rgba(255,242,229,.75)';ctx.shadowBlur=2;
  ctx.drawImage(image,left,midY-height/2,width,height);ctx.restore();
}
function loadStageArt() {
  if (!artPromise) {
    const urls = Object.fromEntries(Object.entries(assets.art).map(([key, entry]) => [key, entry[0]]));
    for (const [key, url] of Object.entries(assets.avatars)) urls['avatar_' + key] = url;
    for (const type of ['idle', 'move', 'hit', 'held']) {
      for (let lane = 0; lane < 4; lane++) urls[type + lane] = assets.arrows + '/' + type + '_' + lane + '.png';
    }
    artPromise = Promise.all(Object.entries(urls).map(async ([key, url]) => {
      if(track.art){await track.art.load();images[key]=track.art.image(url);return;}
      if(!pendingImages.has(url))pendingImages.set(url, WebArt.image(url).catch(error=>{
        pendingImages.delete(url);throw error;
      }));
      images[key]=await pendingImages.get(url);
    })).then(() => {
      defeatGlow=createDefeatGlow(assets.defeatMaterial);stageArtReady=true;
    }).catch(error => { artPromise = undefined; throw error; });
  }
  return artPromise;
}
function scaled(context, draw) {
  ctx = context;
  ctx.save();
  try {
    ctx.scale(ctx.canvas.width / 1920, ctx.canvas.height / 1080);
    return draw();
  } finally { ctx.restore(); }
}
track.scene = {
  ...previousScene,
  drawGameOver(context,time,options) {
    return previousScene.drawGameOver(context,time,{...options,glowLayer:defeatGlow});
  },
  get ready() { return stageArtReady && previousScene.ready; },
  async load(base) {
    await Promise.all([previousScene.load(base), loadStageArt()]);
    return track.scene;
  },
  draw(context, time, poses, state) {
    return scaled(context, () => {
      const t = Math.max(0, time);
      playerMiss=poses?.sekai==='miss';
      paint58(t, state);
      const states = ['Ui','Teto'].map((role, side) => actor(role,t,state.recentHeads[side],state));
      return {states};
    });
  }
};
function lanePosition(side, lane) {
  return { x: (side ? 1445 : 100) + lane * 125, y: settings.downscroll ? 934 : 146 };
}
function drawArrow(type, lane, x, y) {
  ctx.drawImage(images[type + lane], x - 56, y - 56, 112, 112);
}
function drawNotes(t, notes, state) {
  const sign = settings.downscroll ? -1 : 1;
  const speed = settings.scrollSpeed;
  const line = lanePosition(0,0).y;
  const visible = notes.filter(n => n.hit < t + 1080 / speed + .15 && n.end > t - .20);
  let heads = 0, tails = 0;
  for (const n of visible) {
    if (!n.hold || n.end <= t) continue;
    const x = lanePosition(n.side,n.lane).x;
    const start = Math.max(0,(n.hit-t)*speed);
    const end = Math.max(start,(n.end-t)*speed-18);
    const ns = state.noteStates.get(n.id);
    ctx.save();
    if (ns?.dropped || ns?.judgement === 'miss') ctx.globalAlpha = .42;
    for (const [width,color] of [[39,'#fffaf2'],[35,'#211535'],[29,colors[n.lane]]]) {
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.beginPath();
      ctx.moveTo(x,line+sign*start);ctx.lineTo(x,line+sign*end);ctx.stroke();
    }
    ctx.restore();
    tails++;
  }
  for (let side=0;side<2;side++) for (let lane=0;lane<4;lane++) {
    drawArrow('idle',lane,lanePosition(side,lane).x,line);
  }
  for (const n of visible) {
    const ns = state.noteStates.get(n.id);
    if (ns && ns.judgement !== 'miss') continue;
    const x=lanePosition(n.side,n.lane).x, y=line+sign*(n.hit-t)*speed;
    if (y < -56 || y > 1136) continue;
    ctx.save();if (ns?.judgement === 'miss') ctx.globalAlpha=.45;
    drawArrow('move',n.lane,x,y);ctx.restore();heads++;
  }
  for (let side=0;side<2;side++) for (let lane=0;lane<4;lane++) {
    const ls=state.laneStates[side][lane],age=t-ls.confirmAt;
    const x=lanePosition(side,lane).x;
    if (age>=0 && age<.12) drawArrow('hit',lane,x,line);
    else if (ls.held||ls.pressed) drawArrow('held',lane,x,line);
  }
  hud58(state,t);
  if (t>137.05) {
    ctx.save();ctx.globalAlpha=ease58((t-137.05)/.85);box58(0,0,1920,1080,'#15101e');ctx.restore();
  }
  return {notesDrawn:heads,sustainDrawn:tails,health:state.health,iconStates:state.iconStates,
    chapter:chapter58(t).type,creditSteps:rollSteps65(t),stageRevision:69};
}
track.ui = {
  ...previousUI,
  get ready() { return stageArtReady && previousUI.ready; },
  async load(base) { await Promise.all([previousUI.load(base),loadStageArt()]);return track.ui; },
  configure(options) { if(options?.config) Object.assign(settings,options.config);return track.ui; },
  lanePosition,
  draw(context,t,notes,state) { return scaled(context,()=>drawNotes(t,notes,state)); }
};

})(scene,ui);
};
})(window);

(function(root){
  'use strict';
  const track=root.FNFTrackMenu.tracks['05'];
  track.installScene=function(){
    const media=root.SONG05_DATA,art=media.stageArt,shared=root.FNFTrackMenu.tracks['01'].ui;
    const video=root.createStageVideo('05',track.film);
    const width=1280,height=720,beat=60/media.chart.bpm,origin=media.chart.beatOrigin;
    const dirs=['left','down','up','right'],finale=137.78,fade=161.65,end=162.23;
    const bytes=Uint8Array.from(atob(art.camera),c=>c.charCodeAt(0));
    const camera=new DataView(bytes.buffer);
    const settings={downscroll:false,scrollSpeed:870};
    const files=[...art.actors.map(a=>a.file),'notes.webp','faces.webp','bar-hime.webp','bar-hina.webp','headstock.webp'];
    const defeatFile='guitar-defeat-full.webp',missFile='hina-miss.webp';
    const images={},pending=new Map();
    let ready=false,poseChart,notesById,defeatArt;
    const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
    function visibility(t){
      const p=clamp((t-fade)/(end-fade));
      return 1-p*p*(3-2*p);
    }
    function loadImage(file){
      if(!pending.has(file))pending.set(file,WebArt.image('assets/song05/'+file).then(im=>{
        images[file]=im;
      }).catch(e=>{pending.delete(file);throw e;}));
      return pending.get(file);
    }
    async function load(deferFilm=false){
      const film=deferFilm?null:video.load();
      const defeat=loadImage(defeatFile).then(()=>{
        if(!defeatArt)defeatArt=createDefeatArt(images[defeatFile]);
      });
      const miss=loadImage(missFile);
      if(track.art){
        await Promise.all([film,defeat,miss,track.art.load()]);
        for(const file of files)images[file]=track.art.image('assets/song05/'+file);
      }else await Promise.all([film,defeat,miss,...files.map(loadImage)]);
      ready=true;
    }
    function idle(t){
      const phase=((t-origin)/beat%1+1)%1;
      return phase<.42?'idleB':'idleA';
    }
    function pose(side,t,state){
      if(!state||t<0)return idle(t);
      if(poseChart!==media.chart){
        poseChart=media.chart;
        notesById=new Map(poseChart.events.map(n=>[n.id,n]));
      }
      const hit=state.recentHeads?.[side],n=hit&&notesById.get(hit.id);
      if(!n||t<hit.t)return idle(t);
      const judged=state.noteStates.get(n.id);
      if(judged?.dropped)return idle(t);
      const offset=state.autoSides?.[side]?0:hit.t-n.hit;
      return t<n.poseStop/60+offset||judged?.held?dirs[n.lane]:idle(t);
    }
    function drawActor(ctx,side,key,layer){
      const role=art.actors[side],r=role.poses[key][layer];
      ctx.drawImage(images[role.file],r[0],r[1],r[2],r[3],r[4],r[5],r[2],r[3]);
    }
    function applyCamera(ctx,t){
      const frame=clamp(Math.floor(t*60+1e-7),0,camera.byteLength/8-1)*8;
      const a=1+camera.getInt16(frame,true)/16384,b=camera.getInt16(frame+2,true)/16384;
      ctx.transform(a,-b,b,a,camera.getInt16(frame+4,true)/64,camera.getInt16(frame+6,true)/64);
    }
    function drawScene(ctx,t,inputs,state){
      ctx.save();ctx.scale(ctx.canvas.width/width,ctx.canvas.height/height);
      ctx.fillStyle='#28252d';ctx.fillRect(0,0,width,height);
      if(video.element.readyState>=2)ctx.drawImage(video.element,0,0,width,height);
      if(ready&&t<end){
        const missed=inputs?.sekai==='miss';
        const left=pose(0,t,state),right=missed?'idleB':pose(1,t,state);
        ctx.globalAlpha=visibility(t);
        applyCamera(ctx,t);
        const shadow=t<finale?'shadow':'warmShadow',sprite=t<finale?'stage':'live';
        drawActor(ctx,0,left,shadow);drawActor(ctx,1,right,shadow);
        drawActor(ctx,0,left,sprite);
        if(missed){
          ctx.filter=t<finale?'saturate(.8) brightness(.94)':'sepia(.17) saturate(.8) brightness(.92)';
          ctx.drawImage(images[missFile],730,241);
          ctx.filter='none';
          ctx.fillStyle='#45425e';ctx.strokeStyle='#eee1d9';ctx.lineWidth=1.25;
          for(let i=0;i<3;i++){
            ctx.beginPath();ctx.roundRect(865+i*10,227+i*3,4,20-i*3,2);
            ctx.stroke();ctx.fill();
          }
        }else drawActor(ctx,1,right,sprite);
      }
      ctx.restore();
    }
    function createDefeatArt(atlas){
      const w=atlas.width/2,h=atlas.height;
      const halo=Object.assign(document.createElement('canvas'),{width:w,height:h});
      const blur=halo.getContext('2d');
      blur.filter='blur(8px)';
      blur.drawImage(atlas,w,0,w,h,0,0,w,h);
      return {atlas,w,h,halo};
    }
    function gameOver(ctx,t=0,opt={}){
      video.pause();
      ctx.save();ctx.scale(ctx.canvas.width/width,ctx.canvas.height/height);
      ctx.fillStyle='#040711';ctx.fillRect(0,0,width,height);
      const phase=opt.phase||'loop',age=opt.retryAge||0;
      const settle=phase==='enter'?14*(1-clamp(t/.5))**2:0;
      const fade=phase==='retry'?1-clamp((age-.75)/.65):1;
      const pulse=.5+.5*Math.sin(phase==='retry'?age*Math.PI*10:t*Math.PI*1.9);
      ctx.globalAlpha=fade;
      ctx.fillStyle='#19253c';ctx.beginPath();ctx.ellipse(653,606,108,11,0,0,Math.PI*2);ctx.fill();
      ctx.translate(528,164-settle);ctx.scale(.47,.47);
      const {atlas,w,h,halo}=defeatArt;
      ctx.globalAlpha=fade*pulse*.44;ctx.drawImage(halo,0,0);
      ctx.globalAlpha=fade;ctx.drawImage(atlas,0,0,w,h,0,0,w,h);
      ctx.globalAlpha=fade*(.08+.88*pulse);ctx.drawImage(atlas,w,0,w,h,0,0,w,h);
      ctx.restore();
      return {phase,defeatedPose:true,pulse,glowMasks:['headstock','neck','body']};
    }
    function configure(options){
      if(options?.config)Object.assign(settings,options.config);
    }
    track.scene={
      load:(_,deferFilm)=>load(deferFilm).then(()=>track.scene),loadStage:video.load,draw:drawScene,idle,configure:()=>track.scene,drawGameOver:gameOver,
      transport:video.transport,pauseStage:video.pause,releaseStage(){ready=false;video.release();},
      get media(){return video.media;},get ready(){return ready;}
    };
    if(new URLSearchParams(location.search).get('test')==='1')track.scene.prepareExportFrame=video.seekFrame;

    function laneX(side,lane){return Math.round(((side?1448:100)+124*lane)*2/3);}
    function receptorY(){return settings.downscroll?height-90:90;}
    function lanePosition(side,lane){return {x:laneX(side,lane)*1.5,y:receptorY()*1.5};}
    function note(ctx,key,x,y,w,h){
      const r=art.notes[key];
      ctx.drawImage(images['notes.webp'],r[0],r[1],r[2],r[3],x,y,w,h);
    }
    function head(ctx,type,x,y){
      note(ctx,type,x-34.5,y-34.5,69,69);
    }
    function firstAt(notes,t){
      let lo=0,hi=notes.length;
      while(lo<hi){const mid=(lo+hi)>>>1;if(notes[mid].hit<t)lo=mid+1;else hi=mid;}
      return lo;
    }
    function battleBar(ctx,t,state){
      const display=shared.displayHealth(state);
      const barX=380,barY=settings.downscroll?14:669;
      const seam=7+Math.round(502*clamp(display.health));
      ctx.drawImage(images['headstock.webp'],barX-33,barY+2);
      ctx.drawImage(images['bar-hina.webp'],barX,barY);
      ctx.drawImage(images['bar-hime.webp'],0,0,seam,37,barX,barY,seam,37);
      ctx.save();ctx.translate(barX+seam,barY);
      ctx.strokeStyle='#76606a';ctx.beginPath();ctx.moveTo(0,10);ctx.lineTo(0,25);ctx.stroke();
      ctx.fillStyle='#2e2635';ctx.beginPath();ctx.ellipse(-2,21,3,2,-.35,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#2e2635';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(.5,21);ctx.lineTo(.5,10);ctx.lineTo(4.7,14.3);ctx.lineTo(5.3,16.9);ctx.stroke();ctx.restore();
      const phase=((t-origin)/beat%1+1)%1,pulse=Math.exp(-10*phase);
      const [w,h]=art.faceSize,H=55+2*pulse,W=H*w/h;
      for(let side=0;side<2;side++){
        const stateId=display.iconStates[side];
        ctx.drawImage(images['faces.webp'],stateId*(w+2),side*(h+2),w,h,
          barX+seam+(side?32:-32)-W/2,barY+17-1.5*pulse-H/2,W,H);
      }
      const last=state.pop?.[1];
      if(!state.auto&&last?.age<.22){
        const x=1078,y=settings.downscroll?568:154;
        ctx.font='900 22px Arial';ctx.textAlign='center';ctx.lineJoin='round';
        ctx.lineWidth=4;ctx.strokeStyle='#26202c';ctx.fillStyle='#fff3d9';
        const label=last.kind.toUpperCase()+'!';ctx.strokeText(label,x,y);ctx.fillText(label,x,y);
      }
      return display;
    }
    function drawUI(ctx,t,notes,state,w=ctx.canvas.width,h=ctx.canvas.height){
      if(!ready||t>=end)return {notesDrawn:0,sustainDrawn:0,health:state.health};
      ctx.save();ctx.scale(w/width,h/height);
      const alpha=visibility(t),speed=settings.scrollSpeed*2/3,line=receptorY(),sign=settings.downscroll?-1:1;
      const start=firstAt(notes,t-media.maxHold-(height+69)/speed),stop=firstAt(notes,t+(height+69)/speed);
      ctx.globalAlpha=alpha;
      const display=battleBar(ctx,t,state);
      let tails=0,heads=0;
      ctx.save();
      if(settings.downscroll){ctx.translate(0,height);ctx.scale(1,-1);}
      for(let i=start;i<stop;i++){
        const n=notes[i];if(!n.hold||n.end<=t)continue;
        const ns=state.noteStates.get(n.id);
        const active=ns?.judged&&!ns.dropped&&ns.judgement!=='miss'&&t>=n.hit;
        const y=90+(active?0:n.hit-t)*speed,bottom=90+(n.end-t)*speed;
        if(y>height||bottom<=0||bottom<=y)continue;
        ctx.globalAlpha=alpha*(ns?.dropped||ns?.judgement==='miss'?.46:1);
        const cap=Math.min(39,bottom-y),x=laneX(n.side,n.lane)-13.5;
        if(bottom-cap>y)note(ctx,'body_'+n.lane,x,y,27,bottom-cap-y);
        note(ctx,'cap_'+n.lane,x,bottom-cap,27,cap);tails++;
      }
      ctx.restore();ctx.globalAlpha=alpha;
      for(let side=0;side<2;side++)for(let lane=0;lane<4;lane++){
        const st=state.laneStates[side][lane],age=t-st.confirmAt;
        let key='idle_'+lane;
        if(age>=0&&age<.105)key='hit_'+lane+'_'+Math.min(2,Math.floor(age/.035));
        else if(st.held||st.pressed)key='held_'+lane;
        head(ctx,key,laneX(side,lane),line);
      }
      for(let i=start;i<stop;i++){
        const n=notes[i],ns=state.noteStates.get(n.id),yy=line+sign*(n.hit-t)*speed;
        if(yy< -35||yy>height+35||(ns?.judged&&ns.judgement!=='miss')||(state.autoSides[n.side]&&t>=n.hit))continue;
        ctx.globalAlpha=alpha*(ns?.judgement==='miss'?.46:1);
        head(ctx,'note_'+n.lane,laneX(n.side,n.lane),yy);heads++;
      }
      ctx.restore();
      return {notesDrawn:heads,sustainDrawn:tails,health:display.health,iconStates:display.iconStates};
    }
    track.ui={
      async load(base,deferFilm){
        await Promise.all([load(deferFilm),track.art?.has('assets/countdown/go.webp')?undefined:shared.loadCountdown(base)]);
        return track.ui;
      },
      configure(options){configure(options);return track.ui;},draw:drawUI,lanePosition,
      displayHealth:s=>shared.displayHealth(s),getExtraImage:n=>track.art?.image('assets/countdown/'+n+'.webp')||shared.getExtraImage(n),
      warmSplashes:()=>Promise.resolve(),get ready(){return ready;}
    };
  };
})(window);
