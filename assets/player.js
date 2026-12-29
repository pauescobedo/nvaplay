// Transport adapted from The Navies.
function fitNvaVideo(v,stage){
 const upcoming=stage.querySelector('.live-next');
 let reference=null;
 function fitUpcoming(width){
  if(!upcoming||width<=0)return;
  const full=document.fullscreenElement===stage||document.webkitFullscreenElement===stage||stage.classList.contains('live-inline-full');
  if(!full){
   upcoming.removeAttribute('data-scaled');
   const style=getComputedStyle(upcoming);
   const max=style.maxWidth;
   reference={width,max:max.endsWith('%')?width*parseFloat(max)/100:Math.min(390,width*.62),
    padding:[style.paddingTop,style.paddingRight,style.paddingBottom].map(parseFloat),
    fonts:['small','strong','span'].map(tag=>parseFloat(getComputedStyle(upcoming.querySelector(tag)).fontSize))};
   return;
  }
  if(!reference)return;
  const scale=width/reference.width;
  const px=n=>n*scale+'px';
  upcoming.style.setProperty('--next-max',px(reference.max));
  upcoming.style.setProperty('--next-padding',reference.padding.map(px).join(' '));
  upcoming.style.setProperty('--next-unit',px(1));
  reference.fonts.forEach((size,i)=>upcoming.style.setProperty('--next-font-'+i,px(size)));
  upcoming.setAttribute('data-scaled','');
 }
 const update=()=>{
 if(!stage.isConnected)return;
 const w=stage.clientWidth,h=stage.clientHeight;
 const actual=v.videoWidth&&v.videoHeight?v.videoWidth/v.videoHeight:16/9;
 const mobile=matchMedia('(max-width:760px), (pointer:coarse)').matches&&!stage.classList.contains('live-stage');
 const vertical=stage.classList.contains('vertical-series');
 if(vertical){
  const side=Math.max(0,(w-h*(v.videoWidth?actual:9/16))/2);
  stage.classList.toggle('side-controls',side>=114);
  stage.style.setProperty('--vertical-side',side+'px');
 }
 const ratio=vertical?w/Math.max(1,h):mobile?actual:16/9;
 const x=Math.max(0,(w-h*ratio)/2),y=Math.max(0,(h-w/ratio)/2);
 stage.style.setProperty('--picture-x',Math.max(0,(w-h*actual)/2)+'px');stage.style.setProperty('--picture-y',Math.max(0,(h-w/actual)/2)+'px');
 stage.style.setProperty('--video-x',x+'px');stage.style.setProperty('--video-y',y+'px');
 fitUpcoming(w-2*x);
 stage.style.setProperty('--video-width',Math.max(0,w-2*x)+'px');
 stage.style.setProperty('--video-height',Math.max(0,h-2*y)+'px');
 stage.style.setProperty('--video-margin',Math.min(34,Math.max(9,Math.min(w-2*x,h-2*y)*.055))+'px');
 if(stage.classList.contains('live-stage')&&document.fullscreenElement!==stage&&document.webkitFullscreenElement!==stage&&w>0&&h>0){const logo=stage.querySelector('.live-channel'),badge=stage.querySelector('.live-onair'),status=stage.querySelector('.live-status');const vw=w-2*x,vh=h-2*y;if(logo&&badge&&status){const lr=logo.getBoundingClientRect(),sr=status.getBoundingClientRect(),r=stage.getBoundingClientRect();for(const [k,val] of Object.entries({'logo-ratio':lr.width/vw,'top-ratio':(lr.top-r.top-y)/vh,'status-y':(sr.top-r.top-y)/vh,'status-x':(sr.left-r.left-x)/vw,'gap-ratio':7/vw,'badge-height':25/vw,'badge-font':13/vw,'badge-pad':8/vw,'badge-radius':4/vw}))stage.style.setProperty('--live-'+k,val)}}
 };
 const resize=new ResizeObserver(update);resize.observe(stage);v.addEventListener('loadedmetadata',update);v.addEventListener('resize',update);stage.addEventListener('fullscreenchange',update);stage.addEventListener('webkitfullscreenchange',update);
 const cleanup=new MutationObserver(()=>{if(!stage.isConnected){resize.disconnect();cleanup.disconnect()}});cleanup.observe(document.body,{childList:true,subtree:true});update();requestAnimationFrame(update);
}
function installNvaControls(v,stage,live=null,chapters=null,premiere=null){
 fitNvaVideo(v,stage);
 const tv=document.documentElement.classList.contains('tv-mode');
 const inlineLive=!!live&&!tv&&/iPhone|iPod/i.test(navigator.userAgent);
 function setInlineFull(full){
  stage.classList.toggle('live-inline-full',full);
  document.documentElement.classList.toggle('live-inline-open',full);
  stage.dispatchEvent(new Event('fullscreenchange'));
 }
 const fullscreen=()=>{
  if(inlineLive){setInlineFull(!stage.classList.contains('live-inline-full'));return}
  if(document.fullscreenElement||document.webkitFullscreenElement){(document.exitFullscreen||document.webkitExitFullscreen)?.call(document)}else if(stage.requestFullscreen)stage.requestFullscreen().catch(()=>{});else if(stage.webkitRequestFullscreen)stage.webkitRequestFullscreen();else v.webkitEnterFullscreen?.()};
 const paths={play:'<path d="m9 5 11 7-11 7Z"/>',pause:'<path d="M8 5v14M16 5v14"/>',stop:'<rect x="6" y="6" width="12" height="12" rx="1" fill="currentColor" stroke="none"/>',back:'<path d="M5 8a8 8 0 1 1-1 8M5 3v5h5"/><text x="12" y="16" class="skip-digit">5</text>',forward:'<path d="M19 8a8 8 0 1 0 1 8M19 3v5h-5"/><text x="12" y="16" class="skip-digit">5</text>',volume:'<path d="m11 5-6 5H2v4h3l6 5ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',muted:'<path d="m11 5-6 5H2v4h3l6 5Zm5 4 6 6m0-6-6 6"/>',expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',collapse:'<path d="M3 8h5V3m13 5h-5V3M8 21v-5H3m13 5v-5h5"/>'};const icon=n=>'<svg viewBox="0 0 24 24">'+paths[n]+'</svg>';const fullscreenIcon=bar=>{const b=bar.querySelector('[data-control=expand]');const update=()=>{const full=stage.classList.contains('live-inline-full')||document.fullscreenElement===stage||document.webkitFullscreenElement===stage;b.innerHTML=icon(full?'collapse':'expand');b.setAttribute('aria-label',full?'Salir de pantalla completa':'Pantalla completa');b.title=b.getAttribute('aria-label')};stage.addEventListener('fullscreenchange',update);stage.addEventListener('webkitfullscreenchange',update);update()};
 const mobile=matchMedia('(max-width:760px), (pointer:coarse)');
 if(live){
 const bar=document.createElement('div');bar.className='watch-transport live-transport';bar.innerHTML='<div class="watch-controls"><button data-control="play" aria-label="Ver en directo">'+icon('play')+'</button><span class="live-control-space"></span><button data-control="volume" aria-label="Silenciar">'+icon('volume')+'</button><input class="watch-volume" type="range" min="0" max="1" step=".01" value="1" aria-label="Volumen"><button data-control="expand" aria-label="Pantalla completa">'+icon('expand')+'</button></div>';stage.append(bar);if(premiere)bar.append(premiere.button);v.controls=false;fullscreenIcon(bar);
 const play=bar.querySelector('[data-control=play]'),mute=bar.querySelector('[data-control=volume]'),vol=bar.querySelector('input');let timer;
 const show=()=>{stage.classList.remove('controls-asleep');clearTimeout(timer);if(!v.paused)timer=setTimeout(()=>{if(!bar.querySelector(':focus-visible')&&!stage.classList.contains('watch-scrubbing'))stage.classList.add('controls-asleep')},3000)};
 const sync=()=>{play.innerHTML=icon(v.paused?'play':'pause');play.setAttribute('aria-label',v.paused?'Ver en directo':'Pausar')};
 play.onclick=()=>{live.toggle();show()};mute.onclick=()=>{v.muted=!v.muted;show()};vol.oninput=()=>{v.volume=Number(vol.value);v.muted=v.volume===0;show()};
 v.addEventListener('volumechange',()=>{mute.innerHTML=icon(v.muted?'muted':'volume');vol.value=v.muted?0:v.volume;vol.style.setProperty('--range-progress',(v.muted?0:v.volume*100)+'%')});
 bar.querySelector('[data-control=expand]').onclick=()=>{fullscreen();show()};
 const key=e=>{
  if(tv||!stage.isConnected||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||
     document.querySelector('.watch-page,dialog[open]'))return;
  if(e.key==='Escape'&&stage.classList.contains('live-inline-full')){
   e.preventDefault();setInlineFull(false);return;
  }
  if(e.target!==vol&&e.target.closest?.('input,textarea,select,[contenteditable]'))return;
  if(e.key.toLowerCase()==='f'){
   e.preventDefault();if(!e.repeat)fullscreen();
  }else{
   if(!stage.contains(e.target)&&e.target.closest?.('button,a'))return;
   if(e.code==='Space'||e.key===' '){
    const retry=stage.querySelector('.live-retry:not([hidden])');
    if(retry)return;
    const start=stage.querySelector('.live-start:not([hidden])');
    e.preventDefault();
    if(e.repeat)return;
    if(start)start.click();
    else if(!stage.classList.contains('live-first-load'))live.toggle();
   }else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    e.preventDefault();
    v.volume=Math.max(0,Math.min(1,v.volume+(e.key==='ArrowUp' ? .05 : -.05)));
   }else return;
  }
  show();
 };
 window.addEventListener('keydown',key);const cleanup=new MutationObserver(()=>{if(!stage.isConnected){if(stage.classList.contains('live-inline-full'))setInlineFull(false);window.removeEventListener('keydown',key);clearTimeout(timer);cleanup.disconnect()}});cleanup.observe(document.body,{childList:true,subtree:true});
 for(const event of ['play','pause'])v.addEventListener(event,()=>{sync();show()});stage.addEventListener('pointermove',show);stage.addEventListener('touchstart',show,{passive:true});bar.addEventListener('focusin',show);v.addEventListener('click',()=>{if(tv||!mobile.matches)live.toggle();show()});vol.style.setProperty('--range-progress','100%');sync();show();return;
 }
 let started=false;stage.classList.add('initial-buffering');const ready=()=>{started=true;stage.classList.remove('initial-buffering');show();stage.querySelector('.watch-start-fallback')?.remove()};if(matchMedia('(max-width:760px), (pointer:coarse)').matches)stage.addEventListener('watch-first-frame',ready,{once:true});else v.addEventListener('playing',ready,{once:true});
 const bar=document.createElement('div');bar.className='watch-transport';bar.innerHTML='<div class="watch-controls"><button data-control="back" aria-label="Retroceder 5 segundos" class="watch-skip-button">'+icon('back')+'</button><button data-control="play" aria-label="Reproducir">'+icon('play')+'</button><button data-control="forward" aria-label="Avanzar 5 segundos" class="watch-skip-button">'+icon('forward')+'</button><span class="watch-clock">0:00</span><input type="range" class="watch-seek" min="0" max="100" step=".1" value="0" aria-label="Posición del vídeo"><span class="watch-clock watch-clock-remaining" title="Tiempo restante">−0:00</span><button data-control="volume" aria-label="Silenciar">'+icon('volume')+'</button><input class="watch-volume" type="range" min="0" max="1" step=".01" value="1" aria-label="Volumen"><button data-control="expand" aria-label="Pantalla completa">'+icon('expand')+'</button></div>';stage.append(bar);if(premiere)bar.append(premiere.button);v.controls=false;fullscreenIcon(bar);
 const seek=bar.querySelector('.watch-seek'),vol=bar.querySelector('.watch-volume'),clock=bar.querySelector('.watch-clock'),remaining=bar.querySelector('.watch-clock-remaining'),play=bar.querySelector('[data-control=play]'),mute=bar.querySelector('[data-control=volume]');let timer;const show=()=>{stage.classList.remove('controls-asleep');clearTimeout(timer);if(!v.paused)timer=setTimeout(()=>{if(!bar.querySelector(':focus-visible')&&!stage.classList.contains('watch-scrubbing'))stage.classList.add('controls-asleep')},3000)};

 const seekLimit=()=>premiere?.edge()??v.duration;
 let scrubbing=false;const time=n=>Number.isFinite(n)?Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0'):'0:00';const updateRemaining=position=>{remaining.textContent='−'+time(Math.max(0,v.duration-position));};const sync=()=>{if(Number.isFinite(v.duration)){seek.max=v.duration;if(!scrubbing)seek.value=v.currentTime}if(!scrubbing){clock.textContent=time(v.currentTime);updateRemaining(v.currentTime)}clock.title='Duración: '+time(v.duration);seek.style.setProperty('--range-progress',(v.duration?100*Number(seek.value)/v.duration:0)+'%');play.innerHTML=icon(v.paused?'play':'pause');play.setAttribute('aria-label',v.paused?'Reproducir':'Pausar')};const toggle=()=>{
 if(!started&&!mobile.matches&&!tv)return;
 if(!v.paused){v.pause();return}
 if(!started&&stage.classList.contains('watch-needs-play')&&(v.readyState<1||stage.dataset.watchRetry==='stalled'))v.load();
 delete stage.dataset.watchRetry;
 stage.classList.remove('watch-needs-play');
 if(!started)stage.dispatchEvent(new Event('watch-start-attempt'));
 v.play().catch(()=>{if(!started&&mobile.matches)stage.classList.add('watch-needs-play')});
 };
 const skip=(n,touch=false,total=n)=>{
  if(!started||!Number.isFinite(v.duration))return;
  const next=Math.max(0,Math.min(seekLimit(),v.currentTime+n));
  if(next===v.currentTime)return;
  v.currentTime=next;
  feedback.dataset.side=n<0?'left':'right';
  feedback.textContent=(n<0?'−':'+')+Math.abs(total)+' s';
  if(touch&&mobile.matches&&!tv){
   feedback.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M3 5v14l9-7zM12 5v14l9-7z"/></svg>');
  }
  pulseFeedback(feedback);
 };
 bar.onclick=e=>{const action=e.target.closest('button')?.dataset.control;if(!started&&(!(mobile.matches||tv)||!['play','expand'].includes(action)))return;switch(action){case 'play':toggle();break;case 'back':skip(-5);break;case 'forward':skip(5);break;case 'volume':v.muted=!v.muted;break;case 'expand':fullscreen();break}show()};
 const preview=document.createElement('output');
 preview.className='watch-seek-preview';
 preview.hidden=true;
 stage.append(preview);
 function previewSeek(){
  if(!mobile.matches||tv||!Number.isFinite(v.duration))return;
  stage.classList.add('watch-scrubbing');
  preview.textContent=time(Number(seek.value))+' / '+time(v.duration);
  preview.hidden=false;
  show();
 }
 function finishSeek(commit){
  if(commit&&Number.isFinite(v.duration))v.currentTime=Math.min(seekLimit(),Number(seek.value));
  scrubbing=false;
  preview.hidden=true;
  stage.classList.remove('watch-scrubbing');
  sync();
  show();
 }
 seek.addEventListener('pointerdown',previewSeek);
 seek.oninput=()=>{
  if(premiere&&Number(seek.value)>seekLimit())seek.value=seekLimit();
  scrubbing=true;
  clock.textContent=time(Number(seek.value));
  updateRemaining(Number(seek.value));
  seek.style.setProperty('--range-progress',(v.duration?100*Number(seek.value)/v.duration:0)+'%');
  previewSeek();
  show();
 };
 seek.onchange=()=>finishSeek(true);
 seek.addEventListener('pointercancel',()=>finishSeek(false));
 seek.addEventListener('pointerup',()=>{
  requestAnimationFrame(()=>{if(!preview.hidden)finishSeek(scrubbing)});
 });
 vol.oninput=()=>{v.volume=Number(vol.value);v.muted=v.volume===0;show()};v.addEventListener('volumechange',()=>{mute.innerHTML=icon(v.muted?'muted':'volume');vol.value=v.muted?0:v.volume;vol.style.setProperty('--range-progress',(v.muted?0:v.volume*100)+'%')});for(const event of ['play','pause','timeupdate','loadedmetadata','ended'])v.addEventListener(event,sync);for(const event of ['play','pause'])v.addEventListener(event,show);stage.addEventListener('pointermove',event=>{if(!mobile.matches&&event.pointerType!=='touch')show()});
 const tapSurface=()=>{
  if(stage.classList.contains('controls-asleep'))show();
  else{clearTimeout(timer);stage.classList.add('controls-asleep')}
 };
 bindNvaVideoSurface(v,stage,mobile,tv,()=>started,show,tapSurface,toggle,skip);
 bar.addEventListener('focusin',show);vol.style.setProperty('--range-progress','100%');
 if(chapters?.length){
 const chapterControl=document.createElement('div');chapterControl.className='watch-chapter-control';
 const toggleChapter=document.createElement('button');toggleChapter.type='button';toggleChapter.className='watch-chapter-toggle';toggleChapter.setAttribute('aria-expanded','false');toggleChapter.innerHTML='<span>♫</span> Canciones <svg class="watch-chapter-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
 const list=document.createElement('div');list.className='watch-chapters';list.hidden=true;list.setAttribute('role','group');list.setAttribute('aria-label','Canciones del concierto');const chapterNext=document.createElement('button');chapterNext.type='button';chapterNext.className='watch-chapter-next';chapterNext.hidden=true;chapterNext.setAttribute('aria-label','Ver más canciones');chapterNext.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';chapterControl.append(toggleChapter,list,chapterNext);bar.prepend(chapterControl);
 const syncChapterNext=()=>{chapterNext.hidden=list.hidden||list.scrollLeft+list.clientWidth>=list.scrollWidth-2};
 const closeChapters=()=>{list.hidden=true;toggleChapter.setAttribute('aria-expanded','false');syncChapterNext()};
 toggleChapter.onclick=()=>{list.hidden=!list.hidden;toggleChapter.setAttribute('aria-expanded',String(!list.hidden));requestAnimationFrame(syncChapterNext);if(tv&&!list.hidden)list.querySelector('button:enabled')?.focus();show()};
 chapterNext.onclick=()=>{list.scrollBy({left:Math.max(100,list.clientWidth*.8),behavior:'smooth'});show()};list.addEventListener('scroll',syncChapterNext,{passive:true});if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(syncChapterNext);observer.observe(list)};
 const buttons=chapters.map(([name,seconds])=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.title=time(seconds);b.onclick=()=>{if(!Number.isFinite(v.duration)||seconds>=seekLimit())return;v.currentTime=seconds;closeChapters();if(tv)play.focus({preventScroll:true});show()};list.append(b);return b});
 const updateChapters=()=>chapters.forEach(([,sec],i)=>{buttons[i].disabled=!Number.isFinite(v.duration)||sec>=seekLimit()});
 if(premiere)v.addEventListener('timeupdate',updateChapters);v.addEventListener('loadedmetadata',updateChapters);v.addEventListener('durationchange',updateChapters);updateChapters();
 }
 const feedback=document.createElement('div');feedback.className='watch-skip-feedback';feedback.setAttribute('aria-hidden','true');stage.append(feedback);const pulse=document.createElement('div');pulse.className='watch-play-pulse';pulse.setAttribute('aria-hidden','true');stage.append(pulse);
 let interacted=false;const mark=()=>{interacted=true};bar.addEventListener('pointerdown',mark);v.addEventListener('pointerdown',mark);stage.addEventListener('keydown',mark);
 const pulseState=()=>{
  if(mobile.matches||!started||!interacted||v.readyState<2)return;
  pulse.innerHTML=icon(v.paused?'pause':'play');
  pulseFeedback(pulse);
 };
 v.addEventListener('play',pulseState);v.addEventListener('pause',pulseState);
 const spinner=document.createElement('div');spinner.className='watch-spinner';spinner.hidden=false;stage.append(spinner);for(const e of ['waiting','seeking'])v.addEventListener(e,()=>spinner.hidden=false);for(const e of ['playing','canplay','seeked','pause','ended','error'])v.addEventListener(e,()=>{if(started||e==='error')spinner.hidden=true});
 const key=e=>{if(tv||!stage.isConnected||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return;if(e.key.toLowerCase()==='f'){if(!e.repeat){e.preventDefault();fullscreen();show()}return}if(!started||e.target.closest?.('button,a'))return;if(e.code==='Space'){e.preventDefault();mark();toggle()}else if(e.key==='ArrowRight'){e.preventDefault();skip(5)}else if(e.key==='ArrowLeft'){e.preventDefault();skip(-5)}else if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();v.volume=Math.max(0,Math.min(1,v.volume+(e.key==='ArrowUp'?.05:-.05)))}else return;show()};window.addEventListener('keydown',key);const observer=new MutationObserver(()=>{if(!stage.isConnected){clearTimeout(timer);window.removeEventListener('keydown',key);observer.disconnect()}});observer.observe(document.body,{childList:true});sync();show();
}
function pulseFeedback(element){
 element.classList.remove('is-active');
 void element.offsetWidth;
 element.classList.add('is-active');
}
function bindNvaVideoSurface(video,stage,mobile,tv,ready,show,tapSurface,togglePlayback,skip){
 const surface=event=>event.target===video||event.target===stage;
 function tapZone(event){
  const bounds=stage.getBoundingClientRect();
  const x=(event.clientX-bounds.left)/bounds.width;
  const y=(event.clientY-bounds.top)/bounds.height;
  if(Math.abs(x-.5)<=.16&&Math.abs(y-.5)<=.2)return 'center';
  return x<.34?'left':x>.66?'right':'outer';
 }
 let touchStart,lastTap,hideTimer,lastTouch=-Infinity;
 const cancelHide=()=>clearTimeout(hideTimer);
 stage.addEventListener('pointerdown',cancelHide);
 video.addEventListener('pause',cancelHide);
 stage.addEventListener('pointerdown',event=>{
  if(event.pointerType!=='touch'||tv)return;
  if(!event.isPrimary||!ready()||!surface(event)){
   touchStart=lastTap=null;
   return;
  }
  touchStart={id:event.pointerId,x:event.clientX,y:event.clientY,time:performance.now()};
 });
 stage.addEventListener('pointercancel',()=>{touchStart=lastTap=null});
 stage.addEventListener('pointerup',event=>{
  if(touchStart?.id!==event.pointerId)return;
  const start=touchStart;
  touchStart=null;
  lastTouch=performance.now();
  if(!surface(event)||lastTouch-start.time>450||Math.hypot(event.clientX-start.x,event.clientY-start.y)>18){
   lastTap=null;
   return;
  }
  const zone=tapZone(event);
  if(zone==='center'){
   lastTap=null;
   togglePlayback();
   show();
   return;
  }
  const side=zone==='left'?-1:zone==='right'?1:0;
  if(side&&lastTap?.side===side&&lastTouch-lastTap.time<320){
   lastTap.time=lastTouch;
   lastTap.seconds+=side*5;
   skip(side*5,true,lastTap.seconds);
   if(lastTap.visible)show();
   return;
  }
  lastTap={side,time:lastTouch,seconds:0,visible:!stage.classList.contains('controls-asleep')};
  if(side&&lastTap.visible){
   hideTimer=setTimeout(()=>{
    if(stage.isConnected&&!stage.classList.contains('controls-asleep'))tapSurface();
   },320);
  }else tapSurface();
 });
 stage.addEventListener('click',event=>{
  if(!ready()||!surface(event)||event.pointerType==='touch'||performance.now()-lastTouch<450)return;
  if(mobile.matches&&!tv&&tapZone(event)!=='center')tapSurface();
  else{togglePlayback();show()}
 });

}
