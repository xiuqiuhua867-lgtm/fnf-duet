(function (root) {
  'use strict';

  const clips = new Map(), loading = new Map(), elements = new Map(), clipURLs = new Map();
  const active = new Set(), history = [];
  let files = {}, base = '', master = .45, context = null, unavailable = false, music = null;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

  function audioContext() {
    if (context && context.state !== 'closed') return context;
    if (unavailable) return null;
    const AudioEngine = root.AudioContext || root.webkitAudioContext;
    if (!AudioEngine) { unavailable = true; return null; }
    try { context = new AudioEngine({latencyHint:'interactive'}); }
    catch { try { context = new AudioEngine(); } catch { unavailable = true; } }
    return unavailable ? null : context;
  }

  function deadline(task, ms, message) {
    let timer;
    return Promise.race([
      Promise.resolve(task),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); })
    ]).finally(() => clearTimeout(timer));
  }

  // Unlock within a real user gesture, before starting the countdown.
  function unlock() {
    const ctx = audioContext();
    if (!ctx) return Promise.resolve(false);
    if (ctx.state === 'running') return Promise.resolve(true);
    try { return Promise.resolve(ctx.resume()).then(() => ctx.state === 'running', () => false); }
    catch { return Promise.resolve(false); }
  }

  async function fetchBytes(url, priority='auto') {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const task = (async () => {
      const response = await fetch(url, {credentials:'same-origin',priority, ...(controller ? {signal:controller.signal} : {})});
      if (!response.ok) throw new Error('音频资源读取失败');
      return response.arrayBuffer();
    })();
    try { return await deadline(task, 20000, '音频下载超时'); }
    finally { controller?.abort(); }
  }

  async function validSong(bytes, size, sha256) {
    if (bytes.byteLength !== size) return false;
    if (sha256 && root.crypto?.subtle) {
      const digest = await root.crypto.subtle.digest('SHA-256', bytes);
      const actual = Array.from(new Uint8Array(digest), value=>value.toString(16).padStart(2,'0')).join('');
      return actual === sha256.toLowerCase();
    }
    return true;
  }

  const cloudSongs = {
    '34fb998bef922bf53092fcbf251123481302616da02cec9ee0e8a80539b3dd58': '01-34fb998bef92.m4a',
    '8554c449dd75213417654f991734d76f18d46d5e252d563bd64d3c3013c1cae7': '02-8554c449dd75.m4a',
    'b9b4b11155b0f82356e91a894a258f7a095cd8b7301d18990190a5a1b77fd570': '03-b9b4b11155b0.m4a',
    'cf96e1942f2e1d777fff2530539c57167fc4bbcb0c18e10c92a6db5443778396': '04-cf96e1942f2e.m4a',
    'c7e85997dcc001f6a2d78377a14bd2511ac3a0fc3f9da4994de6d35552e5717c': '05-c7e85997dcc0.m4a'
  };
  const cloudAudio = 'https://storage.googleapis.com/download/storage/v1/b/fnf-duet-music-3260138c9be549/o/audio%2F';

  async function readSongFile(url, size, sha256, progress, mirror, stop) {
    if (stop?.aborted) throw new Error('下载已结束');
    const output = new Uint8Array(size);
    let received = 0, attempts = 0;
    progress(0,size);
    while (received < size) {
      if (stop?.aborted) throw new Error('下载已结束');
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      const cancel=()=>controller?.abort();
      stop?.addEventListener('abort',cancel,{once:true});
      try {
        const response = await deadline(fetch(url,{
          credentials:mirror?'omit':'same-origin',priority:'high',
          ...(controller?{signal:controller.signal}:{}),
          ...(received?{headers:{Range:'bytes='+received+'-'}}:{})
        }),15000,'乐曲连接超时');
        if (response.status === 206) {
          const range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('Content-Range')||'');
          if (!range || Number(range[1])!==received || Number(range[3])!==size) throw new Error('音频续传范围不符');
        } else if (response.status === 200) {
          received=0;
        } else throw new Error('乐曲下载失败');
        function append(chunk) {
          if (received+chunk.byteLength>size) throw new Error('乐曲文件大小不符');
          output.set(chunk,received);received+=chunk.byteLength;progress(received,size);
        }
        if (response.body?.getReader) {
          const reader = response.body.getReader();
          for (;;) {
            const {done,value} = await deadline(reader.read(),12000,'乐曲下载中断');
            if (done) break;
            append(value);
          }
        } else {
          append(new Uint8Array(await deadline(response.arrayBuffer(),mirror?20000:120000,'乐曲下载超时')));
        }
        if (received < size) throw new Error('乐曲下载不完整');
      } catch (error) {
        attempts++;
        if (stop?.aborted||mirror||!received||attempts>=4) throw error;
      } finally { stop?.removeEventListener('abort',cancel);controller?.abort(); }
    }
    const bytes=output.buffer;
    if (!await validSong(bytes,size,sha256)) throw new Error('乐曲文件校验不符');
    return bytes;
  }

  async function downloadWithBackup(mirrorURL,url,size,sha256,progress,signal) {
    const stop=new AbortController(),counts=[0,0];
    if(signal?.aborted)throw new Error('下载已暂停');
    let wake, previous=0;
    const waitForBackup=new Promise(resolve=>{wake=resolve;});
    const cancel=()=>{stop.abort();wake();};
    signal?.addEventListener('abort',cancel,{once:true});
    const note=(side,n)=>{
      if(stop.signal.aborted)return;
      counts[side]=n;
      progress(Math.min(size-1,Math.max(...counts)),size);
    };
    // Start the original host if the mirror fails or delivers less than 384 KiB
    // in a 2.5 s window. An active but slow first route may still win.
    const timer=setInterval(()=>{
      if(counts[0]-previous<384*1024)wake();
      previous=counts[0];
    },2500);
    const google=readSongFile(mirrorURL,size,sha256,n=>note(0,n),true,stop.signal)
      .catch(error=>{note(0,0);wake();throw error;});
    const original=waitForBackup.then(()=>readSongFile(url,size,sha256,n=>note(1,n),false,stop.signal))
      .catch(error=>{note(1,0);throw error;});
    try {
      const bytes=await Promise.any([google,original]);
      progress(size,size);
      return bytes;
    } finally {
      clearInterval(timer);signal?.removeEventListener('abort',cancel);stop.abort();wake();
    }
  }

  async function fetchSong(url, size, sha256, progress,signal) {
    if (!(size > 0)) return fetchBytes(url);
    const file = location.hostname === 'xiuqiuhua867-lgtm.github.io' && cloudSongs[sha256];
    const bytes=file && typeof AbortController==='function' && typeof Promise.any==='function'
      ? await downloadWithBackup(cloudAudio+file+'?alt=media',url,size,sha256,progress,signal)
      : await readSongFile(url,size,sha256,progress,false,signal);
    // Keep the original cache key, also for downloads completed through the mirror.
    if (typeof caches !== 'undefined'){
      const response=new Response(bytes,{headers:{'Content-Type':'audio/mp4'}});
      void caches.open('fnf-duet-song-'+(sha256||String(size))).then(cache=>cache.put(url,response)).catch(()=>{});
    }
    return bytes;
  }

  function decode(ctx, bytes) {
    return deadline(new Promise((resolve, reject) => {
      try {
        const task = ctx.decodeAudioData(bytes, resolve, reject);
        if (task && typeof task.then === 'function') task.then(resolve, reject);
      } catch (error) { reject(error); }
    }), 18000, '音频解码超时');
  }

  // Prefer the audible output timestamp when a browser supplies a fresh one.
  // Never allow the estimate to run ahead of the rendered audio.
  function outputClock(ctx) {
    const current = ctx.currentTime;
    try {
      const stamp = ctx.getOutputTimestamp?.();
      if (stamp && stamp.performanceTime > 0) {
        const age = (performance.now() - stamp.performanceTime) / 1000;
        const output = stamp.contextTime + Math.max(0, age);
        if (Number.isFinite(output) && age >= -.035 && age < .25 && output >= current - .5) {
          return clamp(output, 0, current);
        }
      }
    } catch {}
    return current;
  }

  // A short, local metronome uses the same output clock as musical playback.
  // Schedule the whole sequence on the audio thread, not on animation frames.
  // Nothing in this test is recorded, uploaded, or played in the game itself.
  async function startTimingPulse(beatSeconds, count) {
    const ctx = audioContext();
    if (!ctx || !Number.isFinite(beatSeconds) || beatSeconds < .3 || beatSeconds > 1 ||
        !Number.isInteger(count) || count < 1 || count > 32 ||
        !(await deadline(unlock(), 4000, '校准音频无法启动'))) {
      throw new Error('当前浏览器不能播放校准节拍');
    }
    if (ctx.state !== 'running') throw new Error('校准音频尚未就绪');
    const sampleRate = ctx.sampleRate, buffer = ctx.createBuffer(1, Math.round(sampleRate * .055), sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      const t = i / sampleRate, envelope = Math.min(1, t / .002) * Math.exp(-t * 84) * Math.min(1, (.055 - t) / .006);
      samples[i] = (.72 * Math.sin(2 * Math.PI * 1050 * t) + .28 * Math.sin(2 * Math.PI * 1700 * t)) * envelope;
    }
    const gain = ctx.createGain(), sources = [];
    gain.gain.value = .24;
    gain.connect(ctx.destination);
    const start = ctx.currentTime + .35;
    let stopped = false;
    const session = {
      elapsed: () => outputClock(ctx) - start,
      get running() { return !stopped && ctx.state === 'running'; },
      stop() {
        if (stopped) return;
        stopped = true;
        for (const source of sources) {
          source.onended = null;
          try { source.stop(); } catch {}
          try { source.disconnect(); } catch {}
        }
        try { gain.disconnect(); } catch {}
      }
    };
    try {
      for (let i = 0; i < count; i++) {
        const source = ctx.createBufferSource();
        sources.push(source);
        source.buffer = buffer; source.connect(gain);
        source.onended = () => { try { source.disconnect(); } catch {} };
        source.start(start + i * beatSeconds);
      }
    } catch (error) { session.stop(); throw error; }
    return session;
  }

  class MusicPlayer {
    constructor(element) {
      this.element = element;
      this.events = new EventTarget();
      this.mode = 'loading';
      this.prepared = false;
      this.preparation = null;
      this.buffer = null;
      this.fullFile = false;
      this.downloadProgress = null; this.downloadReceived = 0; this.downloadTotal = 0;
      this.objectURL = null;
      this.nativeURL = '';
      this.nativeDuration = NaN;
      this.source = null;
      this.gain = null;
      this.playingContext = null;
      this.startAt = 0;
      this.offset = 0;
      this.position = 0;
      this.finished = false;
      this.request = 0;
      this.level = .85;
      for (const name of ['playing','waiting','seeking','seeked','pause','ended','error','stalled']) {
        element.addEventListener(name, () => { if (this.mode === 'native') this.emit(name); });
      }
    }

    addEventListener(name, listener) { this.events.addEventListener(name, listener); }
    emit(name) { this.events.dispatchEvent(new Event(name)); }

    get currentTime() {
      if (this.mode === 'native') {
        const time = this.element.currentTime;
        if (Number.isFinite(time) && !this.element.error) this.position = time;
        return this.position;
      }
      if (this.source && this.playingContext) {
        const played = Math.max(0, outputClock(this.playingContext) - this.startAt);
        this.position = clamp(Math.max(this.position, this.offset + played), 0, this.duration);
      }
      return this.position;
    }

    set currentTime(value) {
      const time = clamp(Number(value) || 0, 0, Number.isFinite(this.duration) ? this.duration : Infinity);
      if (this.mode === 'native') {
        this.position = time;
        if (this.element.readyState > 0) this.element.currentTime = time;
        return;
      }
      const ctx = this.playingContext, wasPlaying = !!this.source;
      this.stopBuffer();
      this.offset = this.position = time;
      this.finished = false;
      if (wasPlaying && ctx?.state === 'running' && time < this.duration) this.startBuffer(ctx);
    }

    get duration() { return this.mode === 'native' ? (Number.isFinite(this.element.duration) ? this.element.duration : this.nativeDuration) : this.buffer?.duration ?? NaN; }
    get paused() { return this.mode === 'native' ? this.element.paused : !this.source; }
    get ended() { return this.mode === 'native' ? this.element.ended : this.finished; }
    get seeking() { return this.mode === 'native' && this.element.seeking; }
    get readyState() { return this.mode === 'native' ? this.element.readyState : this.buffer ? 4 : 0; }
    get interrupted() { return this.mode === 'web-audio' && !!this.source && this.playingContext?.state !== 'running'; }
    get volume() { return this.level; }
    set volume(value) {
      this.level = clamp(Number(value) || 0, 0, 1);
      this.element.volume = this.level;
      if (this.gain) this.gain.gain.value = this.level;
    }

    async prepareNative(url) {
      this.mode = 'native';
      this.nativeURL = url;
      const el = this.element;
      el.preload = 'auto';
      await new Promise((resolve, reject) => {
        const clean = () => {
          clearTimeout(timer);
          el.removeEventListener('loadedmetadata', loaded);
          el.removeEventListener('error', failed);
        };
        const loaded = () => { clean(); resolve(); };
        const failed = () => { clean(); reject(new Error('无法读取乐曲')); };
        const timer = setTimeout(failed, 15000);
        el.addEventListener('loadedmetadata', loaded);
        el.addEventListener('error', failed);
        el.src = url;
        el.load();
      });
      if (Number.isFinite(el.duration)) this.nativeDuration = el.duration;
    }

    readCached() {
      if (this.cacheProbe) return this.cacheProbe;
      const {src,bytes,sha256}=this.element.dataset,size=Number(bytes);
      if (!size || typeof caches==='undefined') return Promise.resolve(null);
      const probe=async()=>{
        const saved=await caches.match(new URL(src,location.href).href,{cacheName:'fnf-duet-song-'+(sha256||String(size))});
        if (!saved)return null;
        const data=await saved.arrayBuffer();
        return await validSong(data,size,sha256)?data:null;
      };
      this.cacheProbe=deadline(probe(),3500,'乐曲缓存读取超时').catch(()=>null).finally(()=>{this.cacheProbe=null;});
      return this.cacheProbe;
    }

    prepare(cachedBytes) {
      if (this.prepared) return Promise.resolve();
      if (this.preparation) return this.preparation;
      this.preparation = (async () => {
        this.downloadController=new AbortController();
        const url = this.element.dataset.src;
        this.downloadProgress=null;this.downloadReceived=0;this.downloadTotal=Number(this.element.dataset.bytes)||0;
        const ctx = audioContext();
        // Download every byte before the round. Where available, a native
        // fallback also uses that complete local file.
        if (typeof fetch === 'function' && location.protocol !== 'file:') {
          const progress=(received,total)=>{
            this.downloadReceived=received;this.downloadTotal=total;const percent=Math.floor(received*100/total);
            if(percent!==this.downloadProgress){this.downloadProgress=percent;this.emit('progress');}
          };
          const cached=cachedBytes||await this.readCached();
          const bytes=cached||await fetchSong(url,this.downloadTotal,this.element.dataset.sha256,progress,this.downloadController.signal);
          if(cached)progress(bytes.byteLength,bytes.byteLength);
          this.fullFile = true;
          if (ctx) {
            try {
              this.buffer = await decode(ctx, bytes.slice(0));
              if (!this.buffer || !(this.buffer.duration > 0)) throw new Error('空音频');
              this.mode = 'web-audio';
              this.prepared = true;
              return;
            } catch { this.buffer = null; }
          }
          if (typeof URL.createObjectURL === 'function') {
            this.objectURL = URL.createObjectURL(new Blob([bytes], {type:'audio/mp4'}));
            try {
              await this.prepareNative(this.objectURL);
              this.prepared = true;
              return;
            } catch {
              URL.revokeObjectURL(this.objectURL);
              this.objectURL = null;
              this.fullFile = false;
            }
          }
        }
        if (location.protocol !== 'file:') throw new Error('完整乐曲未能载入或解码');
        await this.prepareNative(url);
        this.fullFile = true;
        this.prepared = true;
      })().finally(() => { this.preparation = null; this.downloadController=null; });
      return this.preparation;
    }

    cancelDownload() { this.downloadController?.abort(); }

    stopBuffer() {
      const source = this.source, gain = this.gain;
      this.source = this.gain = null;
      if (source) {
        source.onended = null;
        try { source.stop(); } catch {}
        try { source.disconnect(); } catch {}
      }
      if (gain) { try { gain.disconnect(); } catch {} }
    }

    startBuffer(ctx) {
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = this.buffer;
      gain.gain.value = this.level;
      source.connect(gain); gain.connect(ctx.destination);
      this.source = source; this.gain = gain; this.playingContext = ctx;
      this.startAt = ctx.currentTime;
      this.position = this.offset;
      this.finished = false;
      source.onended = () => {
        if (this.source !== source) return;
        this.source = this.gain = null;
        source.disconnect(); gain.disconnect();
        this.offset = this.position = this.duration;
        this.finished = true;
        this.emit('ended');
      };
      try { source.start(this.startAt, this.offset); }
      catch (error) { this.stopBuffer(); throw error; }
      this.emit('playing');
    }

    async play() {
      const request = ++this.request;
      await this.prepare();
      if (request !== this.request) return;
      if (this.mode === 'native') {
        if (this.element.error || this.element.readyState === 0 || (this.element.ended && this.position < this.duration-.25)) {
          const position = this.position;
          await this.prepareNative(this.nativeURL);
          if (request !== this.request) return;
          this.element.currentTime = clamp(position, 0, this.duration);
        }
        try { await deadline(this.element.play(), 6000, '乐曲播放等待超时'); }
        catch (error) { if (request === this.request) this.element.pause(); throw error; }
        return;
      }
      const ctx = audioContext();
      if (!ctx) throw new Error('浏览器音频引擎不可用');
      if (ctx.state !== 'running' && !await deadline(unlock(), 4000, '浏览器未能恢复音频')) {
        throw new Error('浏览器未能恢复音频');
      }
      if (request !== this.request || this.source) return;
      if (this.offset >= this.duration) this.offset = this.position = 0;
      this.startBuffer(ctx);
    }

    pause() {
      this.request++;
      if (this.mode === 'native') { this.position=this.currentTime;this.element.pause();return; }
      if (!this.source) return;
      this.offset = this.position = this.currentTime;
      this.stopBuffer();
      this.emit('pause');
    }

    status() {
      return {
        currentTime:this.currentTime, duration:this.duration, paused:this.paused, ended:this.ended,
        volume:this.volume, mode:this.mode, fullFile:this.fullFile, readyState:this.readyState,
        contextState:this.playingContext?.state || context?.state || null,
        decodedBytes:this.buffer ? this.buffer.length * this.buffer.numberOfChannels * 4 : 0
      };
    }
  }

  function nativeElement(name) {
    if (!hasOwn(files, name)) return null;
    if (!elements.has(name)) {
      const url=clipURLs.get(name)||(location.protocol==='file:'?base+files[name]:null);
      if(!url)return null;
      const audio = new Audio();
      audio.preload = 'none';
      audio.src = url;
      elements.set(name, audio);
    }
    return elements.get(name);
  }

  function clip(name, priority='auto') {
    if (clips.has(name)) return Promise.resolve(clips.get(name));
    if (loading.has(name)) return loading.get(name);
    if (elements.get(name)?.readyState>=2)return Promise.resolve(null);
    if (!hasOwn(files,name))return Promise.reject(Error('音效不存在'));
    const task=(async()=>{
      if(location.protocol!=='file:'){
        const url=base+files[name],spec=root.FNF_EFFECT_FILES[url];
        const bytes=root.FNFMediaRoutes&&spec
          ? await root.FNFMediaRoutes.read(url,spec.bytes,new AbortController().signal,()=>{})
          : await fetchBytes(url,priority);
        if(!spec||!await validSong(bytes,spec.bytes,spec.hash))throw Error('音效未完整下载');
        if(!clipURLs.has(name))clipURLs.set(name,URL.createObjectURL(new Blob([bytes],{type:'audio/mp4'})));
        const ctx=audioContext();
        if(ctx){
          try{
            const buffer=await decode(ctx,bytes);
            if(buffer?.duration>0){clips.set(name,buffer);return buffer;}
          }catch{/* Use the same complete local file with the native decoder. */}
        }
      }
      const el=nativeElement(name);
      await new Promise((resolve,reject)=>{
        function finish(error){
          clearTimeout(timer);el.removeEventListener('loadeddata',ready);el.removeEventListener('error',bad);
          error?reject(error):resolve();
        }
        const ready=()=>finish(),bad=()=>finish(Error('音效未能解码'));
        const timer=setTimeout(bad,20000);
        el.addEventListener('loadeddata',ready);el.addEventListener('error',bad);
        el.preload='auto';el.load();
      });
      return null;
    })().finally(()=>loading.delete(name));
    loading.set(name, task);
    return task;
  }
  function warmup(names, priority='auto') {
    return Promise.allSettled(names.map(name=>clip(name,priority))).then(results=>{
      const failure=results.find(r=>r.status==='rejected');
      if(failure)throw failure.reason;
    });
  }

  function detach(voice) {
    const source = voice.source, gain = voice.gain;
    voice.source = voice.gain = null;
    if (source) {
      source.onended = null;
      try { source.stop(); } catch {}
      try { source.disconnect(); } catch {}
    }
    if (gain) { try { gain.disconnect(); } catch {} }
  }

  function remove(voice) {
    voice.generation++;
    detach(voice);
    if (voice.element) {
      voice.element.removeEventListener('ended', voice.discard);
      voice.element.removeEventListener('error', voice.discard);
      voice.element.pause();
    }
    active.delete(voice);
  }

  function startClip(voice, buffer, ctx) {
    if (!buffer || !(buffer.duration > 0) || !active.has(voice) || voice.paused) return remove(voice);
    const offset = voice.loop ? voice.offset % buffer.duration : voice.offset;
    if (offset >= buffer.duration) return remove(voice);
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer; source.loop = voice.loop;
    gain.gain.value = clamp(master * voice.relative, 0, 1);
    source.connect(gain); gain.connect(ctx.destination);
    voice.source = source; voice.gain = gain; voice.ctx = ctx;
    voice.offset = offset; voice.startedAt = ctx.currentTime;
    source.onended = () => { if (voice.source === source) remove(voice); };
    try { source.start(voice.startedAt, offset); }
    catch { remove(voice); }
  }

  function startNativeVoice(voice, generation) {
    let element = voice.element || nativeElement(voice.name);
    // Native fallback must not steal an earlier physical confirm click.
    // Keep the preloaded base element; only concurrent confirmations
    // need their own element, using the very same original source.
    if (element && !voice.element && voice.name === 'confirmMenu' &&
        [...active].some(other => other!==voice && other.element===element)) {
      element=element.cloneNode(true);element.preload='auto';
    }
    if (!element) return remove(voice);
    if (!voice.element) {
      for (const other of active) if (other !== voice && other.element === element) remove(other);
      voice.element = element;
      element.preload = 'auto'; element.loop = voice.loop;
      element.addEventListener('ended', voice.discard = () => remove(voice));
      element.addEventListener('error', voice.discard);
    }
    element.volume = clamp(master * voice.relative, 0, 1);
    try { element.currentTime = voice.offset; } catch {}
    try { Promise.resolve(element.play()).catch(() => { if (voice.generation === generation) remove(voice); }); }
    catch { remove(voice); }
  }

  function startVoice(voice) {
    const generation = ++voice.generation;
    const ctx = audioContext();
    if (ctx && !voice.element && typeof fetch === 'function' && location.protocol !== 'file:') {
      const buffer = clips.get(voice.name);
      if (buffer && ctx.state === 'running') { startClip(voice, buffer, ctx); return; }
      Promise.all([buffer || clip(voice.name), deadline(unlock(), 1800, '音效等待超时').catch(()=>false)])
        .then(([ready, unlocked]) => {
          if (!active.has(voice) || voice.paused || voice.generation !== generation) return;
          if (!unlocked || !ready) {
            startNativeVoice(voice, generation);
            return;
          }
          startClip(voice, ready, ctx);
        }).catch(() => { if (voice.generation === generation) remove(voice); });
      return;
    }
    if(elements.has(voice.name)||clipURLs.has(voice.name)||location.protocol==='file:')startNativeVoice(voice, generation);
    else void clip(voice.name).then(()=>{
      if(active.has(voice)&&!voice.paused&&voice.generation===generation)startNativeVoice(voice,generation);
    }).catch(()=>remove(voice));
  }

  function stop(channel) {
    for (const voice of active) if (!channel || voice.channel === channel) remove(voice);
  }

  function play(name, options = {}) {
    if (!hasOwn(files, name)) return null;
    if (options.channel) stop(options.channel);
    const voice = {
      name, relative:options.volume ?? 1, channel:options.channel || '',
      loop:!!options.loop, paused:false, offset:Math.max(0,Number.isFinite(options.offset)?options.offset:0), generation:0, source:null, gain:null, element:null
    };
    active.add(voice);
    history.push({name, volume:clamp(master * voice.relative, 0, 1), loop:voice.loop, channel:voice.channel, at:performance.now()});
    if (history.length > 96) history.shift();
    try { startVoice(voice); } catch { remove(voice); }
    return voice;
  }

  function setVolume(value) {
    master = clamp(value, 0, 1);
    for (const voice of active) {
      const level = clamp(master * voice.relative, 0, 1);
      if (voice.element) voice.element.volume = level;
      if (voice.gain) voice.gain.gain.value = level;
    }
  }

  function pauseAll() {
    for (const voice of active) {
      if (voice.paused) continue;
      voice.paused = true; voice.generation++;
      if (voice.source) {
        voice.offset += Math.max(0, voice.ctx.currentTime - voice.startedAt);
        detach(voice);
      }
      if (voice.element) { voice.offset = voice.element.currentTime; voice.element.pause(); }
    }
  }

  function resumeAll() {
    for (const voice of active) if (voice.paused) {
      voice.paused = false;
      try { startVoice(voice); } catch { remove(voice); }
    }
  }

  root.CourtSounds = {
    load(manifest, directory) { files = manifest?.sounds || {}; base = directory; },
    createMusic(element) { music = new MusicPlayer(element); return music; },
    selectMusic(player) { music = player; },
    musicStatus() { return music?.status() || null; },
    unlock, warmup, play, stop, setVolume, pauseAll, resumeAll, startTimingPulse,
    get ready() { return !!Object.keys(files).length; },
    get canPlayImmediately() { return context?.state === 'running'; },
    snapshot() {
      return {
        ready:this.ready, loaded:[...new Set([...clips.keys(), ...[...elements].filter(([,el])=>el.readyState>=1).map(([name])=>name)])],
        active:[...active].map(v=>({name:files[v.name],paused:v.paused,loop:v.loop,channel:v.channel})),
        history:history.map(h=>({...h})), music:this.musicStatus()
      };
    }
  };
})(window);
