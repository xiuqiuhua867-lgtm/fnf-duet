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
