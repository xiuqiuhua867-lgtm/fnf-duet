(function(root){
  'use strict';
  root.createStageVideo=function(id,film){
    const element=document.createElement('video');
    element.preload='auto';
    element.muted=element.defaultMuted=true;
    element.playsInline=true;
    element.setAttribute('webkit-playsinline','');
    element.setAttribute('aria-hidden','true');
    element.disablePictureInPicture=true;
    element.disableRemotePlayback=true;
    element.className='stage-video-source';
    let playing=false,seekOnly=false,playPending=false,lastClock=0,lastSync=0;
    function pause(){
      playing=false;
      element.pause();
      element.playbackRate=1;
    }
    element.addEventListener('play',()=>{if(!playing||root.LOCAL_TRACK!==id)pause();});
    element.addEventListener('webkitbeginfullscreen',()=>{
      seekOnly=true;
      pause();
      if(element.webkitDisplayingFullscreen)element.webkitExitFullscreen?.();
    });
    function load(){
      if(!element.isConnected)document.getElementById('stage').after(element);
      return film.load(element);
    }
    function release(){
      pause();film.release(element);element.remove();lastClock=lastSync=0;
    }
    function transport(t,advancing){
      if(!film.state.ready||!Number.isFinite(element.duration))return;
      if(root.LOCAL_TRACK!==id){pause();return;}
      const target=Math.max(0,Math.min(t,element.duration-.016));
      const jump=Math.abs(target-lastClock)>.30;
      lastClock=target;
      if(!advancing||t<0||seekOnly){
        if(playing||!element.paused)pause();
        if(!element.seeking&&element.readyState>=1&&Math.abs(element.currentTime-target)>.025)element.currentTime=target;
        return;
      }
      playing=true;
      let drift=target-element.currentTime;
      const now=performance.now();
      if((jump||Math.abs(drift)>.15)&&now-lastSync>100&&!element.seeking){
        element.currentTime=target;lastSync=now;drift=0;
      }
      if(element.paused&&!playPending){
        playPending=true;element.play().catch(()=>{}).finally(()=>{playPending=false;});
      }
      if(!element.seeking)element.playbackRate=Math.max(.94,Math.min(1.06,1+drift*.72));
    }
    async function seekFrame(t){
      pause();
      const target=Math.max(0,Math.min(t,element.duration-.001));
      if(element.seeking||Math.abs(element.currentTime-target)>.0001){
        await new Promise((resolve,reject)=>{
          function done(){clearTimeout(timer);element.removeEventListener('seeked',done);resolve();}
          const timer=setTimeout(()=>{element.removeEventListener('seeked',done);reject(Error('舞台精确帧超时'));},5000);
          element.addEventListener('seeked',done);element.currentTime=target;
        });
      }
      return element.currentTime;
    }
    return {element,load,release,pause,transport,seekFrame,get media(){
      return {time:element.currentTime,paused:element.paused,seeking:element.seeking,readyState:element.readyState,duration:element.duration,drift:lastClock-element.currentTime};
    }};
  };
})(window);
