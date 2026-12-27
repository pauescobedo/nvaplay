(() => {
 if (new URLSearchParams(location.search).get('tv') !== '1') return;
 document.documentElement.classList.add('tv-mode');

 const focusable = 'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]';
 const groupSelector = '.rail,.hero-actions,.hero-controls,.episode-public,.watch-controls,.live-info-actions,body>header';
 const header=document.querySelector('body>header');
 header.querySelector('.brand').inert=true;
 const sidebar=header.querySelector('nav');
 sidebar.classList.add('tv-sidebar');
 sidebar.inert=header.inert;
 header.after(sidebar);
 const headerSize=new ResizeObserver(()=>{
  const height=header.getBoundingClientRect().height;
  document.documentElement.style.setProperty('--tv-header-height',height+'px');
 });
 headerSize.observe(header);
 const rememberedRows = new WeakMap();
 const rememberedRails = new Map();
 const rememberedPages = new Map();
 const currentRoute = () => location.hash || '#/';
 let page = currentRoute();
 let depth = history.state?.nvaTvDepth ?? 0;
 let restoring = false;
 let entering = true;
 let livePlayPending=false;
 let menuOrigin,liveRowOrigin;
 let backPlayer,backPressedAt;
 let searchQuery = '';
 history.replaceState({...history.state,nvaTvDepth:depth},'');
 const directions = {
  ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0]
 };
 function scope(){
  return document.querySelector('.activity-confirmation[open]') ||
   document.querySelector('#account-modal[open],.continue-dialog[open]') ||
   document.querySelector('.watch-page') ||
   document.querySelector('#beta-gate') || document.body;
 }
 function visibleControls(root){
  return [...root.querySelectorAll(focusable)].filter(element =>
   !element.closest('[hidden],[inert],[aria-hidden="true"]') &&
   element.getClientRects().length && getComputedStyle(element).visibility==='visible' &&
   getComputedStyle(element).pointerEvents!=='none'
  );
 }
 function focusControl(element){
  if(!element)return;
  element.focus({preventScroll:true});
  if(element.matches('.hero-actions .primary,.detail-hero .hero-actions [data-trailer]:first-child')){
   if(window.scrollY>0)window.scrollTo({
    top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
   });
   return;
  }
  element.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function groupFor(control){
  return control.closest(groupSelector)||control;
 }
 function railLabel(rail){
  return rail?.closest('.section')?.querySelector('.section-head h2')?.textContent?.trim()||
   rail?.closest('.space-group')?.querySelector('.space-group-title')?.textContent?.trim();
 }
 function railEntry(rail,controls){
  const cards=controls.filter(control=>control.matches('.art')&&control.closest('.rail')===rail);
  const previous=rememberedRails.get(JSON.stringify([page,railLabel(rail)]));
  return cards.find(control=>focusKey(control)===previous)||cards[0];
 }
 function focusKey(control){
  const rail=control.closest('.rail');
  const group=railLabel(rail)||
   (control.closest('.hero-controls')?'Destacados':'');
  const data=control.dataset;
  const action=(control.matches('.hero-controls .dot')&&'slide:'+data.slide)||control.id||control.getAttribute('href')||data.episode||data.watch||
   data.trailer||data.save||(data.progressGroup&&JSON.stringify([data.progressGroup,data.progressHistory]))||(data.resume&&JSON.stringify([data.resume,data.resumeEpisode]))||
   (data.hideProgress&&JSON.stringify([data.progressAction,data.hideProgress,data.hideEpisode]))||
   control.getAttribute('aria-label')||control.textContent.trim();
  return JSON.stringify([group,control.tagName,action]);
 }
 function contentEntry(controls){
  if(page==='#/live'){
   return controls.find(control=>control.matches('.live-start'))||
    controls.find(control=>control.matches('.live-stage [data-control="play"],.live-retry,.live-message button'));
  }
  return controls.find(control=>control.matches('#app .hero-actions .primary,.category-page .rail .art'))||
   controls.find(control=>control.matches('.detail-hero [data-trailer],.episode-public-art'))||
   controls.find(control=>control.closest('#app')&&!control.closest('.hero-controls'));
 }
 function menuEntry(controls){
  return controls.find(control=>control.matches('nav a.active'))||
   controls.find(control=>control.matches('nav a[href="#/"]'));
 }
 function rowTarget(origin,controls,direction){
  const [horizontal,vertical]=direction;
  if(sidebar.contains(origin)){
   if(horizontal>0)return controls.includes(menuOrigin)?menuOrigin:contentEntry(controls)||controls.find(item=>header.contains(item));
   const menu=controls.filter(control=>sidebar.contains(control));
   if(vertical)return menu[menu.indexOf(origin)+vertical];
   return;
  }
  const content=controls.filter(control=>!sidebar.contains(control));
  const openMenu=()=>{
   menuOrigin=origin;
   return menuEntry(controls);
  };
  if(header.contains(origin)){
   const buttons=content.filter(item=>header.contains(item));
   if(horizontal)return buttons[buttons.indexOf(origin)+horizontal]||(horizontal<0?openMenu():undefined);
   if(vertical>0)return contentEntry(content)||content.find(item=>!header.contains(item));
   return;
  }
  const homeActions=origin.closest('.hero:not(.detail-hero) .hero-actions');
  const carousel=origin.closest('.hero-controls');
  if(horizontal===1&&homeActions){
   const selected=controls.find(control=>control.matches('.hero-controls .dot.selected'));
   if(selected)return selected;
  }
  if(vertical===1&&(homeActions||carousel)){
   const first=controls.find(control=>control.matches('.home-content .rail .art'));
   return first&&railEntry(first.closest('.rail'),controls);
  }
  if(vertical===-1&&carousel){
   return controls.find(control=>control.matches('.hero:not(.detail-hero) .hero-actions .primary'));
  }
  const rows=new Map();
  for(const control of content){
   const group=groupFor(control);
   if(group.matches('.hero-controls'))continue;
   if(!rows.has(group))rows.set(group,[]);
   rows.get(group).push(control);
  }
  const group=groupFor(origin);
  const row=rows.get(group);
  if(horizontal){
   const target=group===origin?directionalTarget(origin,content,direction):row[row.indexOf(origin)+horizontal];
   return target||(horizontal<0?openMenu():undefined);
  }
  const groups=[...rows.keys()];
  const next=groups[groups.indexOf(group)+vertical];
  if(!next)return;
  const candidates=rows.get(next);
  if(next.matches('.rail'))return railEntry(next,candidates)||candidates[0];
  if(next.matches('.hero-actions')){
   return candidates.find(control=>!control.matches('.hero-save'))||candidates[0];
  }
  const remembered=rememberedRows.get(next);
  if(candidates.includes(remembered))return remembered;
  const primary=candidates.filter(control=>control.matches('.art,nav a.active'));
  const [first,...rest]=primary.length?primary:candidates;
  const center=element=>{
   const rect=element.getBoundingClientRect();
   return rect.left+rect.width/2;
  };
  const x=center(origin);
  return rest.reduce((nearest,control)=>
   Math.abs(center(control)-x)<Math.abs(center(nearest)-x)?control:nearest,first);
 }
 function directionalTarget(origin,controls,direction){
  const [dx,dy]=direction;
  const start=origin.getBoundingClientRect();
  const x=start.left+start.width/2,y=start.top+start.height/2;
  let best=null,score=Infinity;
  for(const control of controls){
   if(control===origin)continue;
   const rect=control.getBoundingClientRect();
   const rx=rect.left+rect.width/2-x,ry=rect.top+rect.height/2-y;
   const forward=rx*dx+ry*dy;
   if(forward<3)continue;
   const across=Math.abs(rx*dy-ry*dx);
   const distance=forward+across*2+Math.min(1,across/forward)*Math.min(180,across);
   if(distance<score){best=control;score=distance}
  }
  return best;
 }
 function liveArrow(control,[horizontal,vertical],controls){
  if(page!=='#/live')return false;
  const guide=controls.find(element=>element.matches('#program-guide-scroll'));
  const player=controls.find(element=>element.matches('.live-start'))||
   controls.find(element=>element.matches('.live-stage [data-control="play"],.live-retry,.live-message button'));
  const fullscreen=document.fullscreenElement||document.webkitFullscreenElement;
  const actions=[
   controls.find(element=>element.matches('.live-stage [data-control="expand"]')),
   player,
   ...controls.filter(element=>element.matches('.live-info-more,.live-info-actions a,.live-info-actions button'))
  ].filter(element=>element&&(!fullscreen||fullscreen.contains(element)));
  if(control.matches('.live-info-more[aria-expanded="true"]')&&vertical){
   const copy=control.previousElementSibling;
   if(vertical<0?copy.scrollTop>0:copy.scrollTop+copy.clientHeight<copy.scrollHeight-1){
    copy.scrollBy({top:vertical*copy.clientHeight*.65,behavior:'smooth'});
    return true;
   }
  }
  if(control===guide){
   if(horizontal)guide.scrollLeft+=horizontal*Math.max(100,Math.round(guide.clientWidth*.55));
   if(vertical<0)focusControl(actions.includes(liveRowOrigin)?liveRowOrigin:player||actions[0]);
   return true;
  }
  if(!actions.includes(control))return false;
  if(horizontal){
   const next=actions[actions.indexOf(control)+horizontal];
   if(!next&&horizontal<0&&!fullscreen){
    menuOrigin=control;
    focusControl(menuEntry(controls));
   }else focusControl(next);
   return true;
  }
  if(vertical>0){
   if(!fullscreen&&guide){liveRowOrigin=control;focusControl(guide)}
   return true;
  }
  return !!fullscreen;
 }
 function transportArrow(control,[horizontal,vertical],controls){
  const transport=control?.closest('.watch-transport');
  if(!transport||transport.matches('.live-transport'))return false;
  const stage=transport.closest('.watch-stage');
  const video=stage.querySelector('video');
  const play=transport.querySelector('[data-control="play"]');
  const seek=transport.querySelector('.watch-seek');
  const next=controls.find(element=>element.matches('.watch-next-toggle'));
  const premiere=controls.find(element=>element.matches('.premiere-live'));
  const songs=controls.filter(item=>item.closest('.watch-chapter-control'));
  if(songs.includes(control)){
   if(horizontal)focusControl(songs[songs.indexOf(control)+horizontal]);
   if(vertical){
    if(songs[0].getAttribute('aria-expanded')==='true')songs[0].click();
    focusControl(vertical>0?play:controls.find(item=>item.matches('.watch-back')));
   }
   return true;
  }
  if(vertical<0&&songs.length&&(control===play||control===seek)){
   focusControl(songs[0]);return true;
  }
  if(control===premiere&&vertical>0){focusControl(seek);return true}
  if(control===seek){
   if(vertical<0&&premiere){focusControl(premiere);return true}
   if(horizontal&&Number.isFinite(video.duration)&&video.duration>0){
    control.value=Math.max(0,Math.min(video.duration,video.currentTime+horizontal*5));
    control.dispatchEvent(new Event('input',{bubbles:true}));
    control.dispatchEvent(new Event('change',{bubbles:true}));
   }else if(vertical)focusControl(vertical>0&&next?next:play);
   return true;
  }
  if(control!==play)return false;
  if(horizontal>0&&controls.includes(seek)&&Number.isFinite(video.duration)&&video.duration>0)focusControl(seek);
  if(vertical<0)focusControl(controls.find(element=>element.matches('.watch-back')));
  if(vertical>0)focusControl(next);
  return true;
 }
 function defaultFocus(root,controls){
  if(root.id==='account-modal'){
   const first=controls.find(item=>item.matches('.tv-login-options button,#login-account input,.account-menu-action'));
   if(first)return first;
  }
  if(root.classList.contains('watch-page')){
   const play=controls.find(button=>button.matches('[data-control="play"]'));
   if(play)return play;
  }
  if(root===document.body&&document.querySelector('.detail-hero')){
   const action=controls.find(control=>control.matches('.detail-hero .primary,.detail-hero [data-trailer],.episode-public-art'));
   if(action)return action;
  }
  return controls.find(element=>element.matches('nav a.active'))||controls[0];
 }
 function back(){
  if(document.fullscreenElement||document.webkitFullscreenElement){
   (document.exitFullscreen||document.webkitExitFullscreen)?.call(document);
   return;
  }
  const root=scope();
  const close=root.querySelector('.account-close,.continue-close,.watch-back,.activity-cancel');
  const accountBack=root.querySelector('.account-back');
  if(accountBack){accountBack.click();return}
  const stage=root.matches('.watch-page:not(.watch-pending)')?root.querySelector('.watch-stage:has(.watch-seek)'):null;
  if(stage){
   const songs=stage.querySelector('.watch-chapter-toggle[aria-expanded="true"]');
   if(songs){songs.click();focusControl(songs);return}
   const now=performance.now();
   if(backPlayer===stage&&now-backPressedAt<=900){
    backPlayer=null;
    close?.click();
    return;
   }
   backPlayer=stage;
   backPressedAt=now;
   const next=root.querySelector('.watch-next-toggle[aria-expanded="true"]');
   next?.click();
   stage.classList.add('tv-controls-hidden');
   stage.tabIndex=-1;
   stage.focus({preventScroll:true});
   return;
  }
  if(close){close.click();return}
  if(page==='#/'){
   menuOrigin=null;
   window.scrollTo(0,0);
   focusControl(menuEntry(visibleControls(root)));
  }else if(depth>0){
   history.back();
  }else{
   const category=sidebar.dataset.detailParent||sidebar.querySelector('a.active')?.getAttribute('href');
   location.hash=category&&category!==page?category:'#/';
  }
 }
 document.addEventListener('focusin',event=>{
  const control=event.target;
  if(scope()!==document.body||currentRoute()!==page||!control.matches(focusable))return;
  if(sidebar.contains(control))return;
  const rail=control.closest('.rail');
  const key=focusKey(control);
  if(rail&&control.matches('.art'))rememberedRails.set(JSON.stringify([page,railLabel(rail)]),key);
  rememberedRows.set(groupFor(control),control);
  rememberedPages.set(page,key);
 });
 sidebar.addEventListener('click',event=>{
  const link=event.target.closest('nav a');
  if(!link||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button>0)return;
  const destination=link.getAttribute('href');
  if(destination==='#/live')link.blur();
  if(destination!==page)return;
  entering=true;
  menuOrigin=null;
  ensureFocus();
 });
 document.addEventListener('click',event=>{
  if(event.target.closest('.live-start'))livePlayPending=true;
 },true);
 document.addEventListener('input',event=>{
  if(event.target.id==='query')searchQuery=event.target.value;
 });
 window.addEventListener('hashchange',()=>{
  const next=currentRoute();
  if(next===page)return;
  const entryDepth=history.state?.nvaTvDepth;
  restoring=Number.isInteger(entryDepth)&&entryDepth<depth;
  entering=!restoring;
  livePlayPending=false;
  liveRowOrigin=null;
  menuOrigin=null;
  depth=entryDepth??depth+1;
  history.replaceState({...history.state,nvaTvDepth:depth},'');
  page=next;
  if(page==='#/buscar'){
   const query=document.querySelector('#query');
   if(restoring&&query&&searchQuery){
    query.value=searchQuery;
    query.dispatchEvent(new Event('input',{bubbles:true}));
   }else searchQuery='';
  }
  ensureFocus();
 });
 document.addEventListener('keydown',event=>{
  if(event.ctrlKey||event.metaKey||event.altKey)return;
  const root=scope(),current=document.activeElement;
  const editing=current?.matches('input:not([type="range"]),textarea,select,[contenteditable="true"]');
  if(['Escape','BrowserBack','GoBack','Backspace'].includes(event.key)){
   if(event.key==='Backspace'&&editing)return;
   event.preventDefault();event.stopImmediatePropagation();if(!event.repeat)back();return;
  }
  const hiding=root.classList.contains('watch-page')&&root.querySelector('.tv-controls-hidden');
  if(hiding&&(directions[event.key]||['Accept','Enter',' '].includes(event.key))){
   event.preventDefault();event.stopImmediatePropagation();
   backPlayer=null;
   hiding.classList.remove('tv-controls-hidden','controls-asleep');
   focusControl(hiding.querySelector('[data-control="play"]'));
   return;
  }
  if((event.key==='Accept'||event.key==='Enter')&&current?.matches('.watch-seek')){
   event.preventDefault();
   focusControl(current.closest('.watch-controls').querySelector('[data-control="play"]'));
   return;
  }
  if(current?.matches('select,textarea,[contenteditable="true"]'))return;
  if(editing&&event.key==='ArrowRight'&&current.matches('#login-account [name=password]')&&current.selectionStart===current.value.length){
   const toggle=current.closest('.password-wrap')?.querySelector('.password-toggle');
   if(toggle){event.preventDefault();event.stopImmediatePropagation();focusControl(toggle);return}
  }
  if(editing&&!['ArrowUp','ArrowDown'].includes(event.key))return;
  if((event.key==='Accept'||event.key==='Enter')&&current?.matches('#program-guide-scroll')){
   event.preventDefault();
   const returnToLive=current.parentElement.querySelector('.guide-return-button.is-visible');
   returnToLive?.click();
   return;
  }
  if(event.key==='Accept'&&current?.matches('a,button')){
   event.preventDefault();current.click();return;
  }
  const direction=directions[event.key];
  if(!direction||current?.matches('input[type="range"]:not(.watch-seek)')&&direction[0])return;
  event.preventDefault();event.stopImmediatePropagation();
  if(root===document.body&&direction[0]&&current?.closest('.hero-controls')){
   const carousel=current.closest('.hero-controls');
   const dots=[...carousel.querySelectorAll('.dot')];
   const selected=dots.findIndex(dot=>dot.classList.contains('selected'));
   dots[(selected+direction[0]+dots.length)%dots.length]?.click();
   focusControl(document.querySelector('.hero-controls .dot.selected'));
   return;
  }
  const available=visibleControls(root);
  if(root.id==='account-modal'&&current?.closest('.tv-pair-page')&&direction[1]<0){
   focusControl(root.querySelector('.account-return'));return;
  }
  if(root.id==='account-modal'&&direction[0]&&current?.matches('.account-return,.account-close')){
   focusControl(root.querySelector(direction[0]>0?'.account-close':'.account-return'));return;
  }
  const login=root.querySelector('#login-account,.tv-login-options');
  if(login&&root.id==='account-modal'){
   const fields=available.filter(item=>login.contains(item)&&!item.matches('.password-toggle'));
   const password=login.querySelector('[name=password]');
   const origin=current?.matches('.password-toggle')?password:current;
   if(direction[1]){
    const position=fields.indexOf(origin);
    focusControl(position<0?fields[0]:fields[position+direction[1]]||(direction[1]<0?root.querySelector('.account-return')||root.querySelector('.account-close'):null));
   }else if(current?.matches('.password-toggle')&&direction[0]<0)focusControl(password);
   return;
  }
  if(root===document.body&&current?.matches('.live-stage')){
   const target=direction[0]<0?menuEntry(available):
    direction[1]>0?available.find(element=>element.matches('#program-guide-scroll')):null;
   if(target){entering=false;focusControl(target)}
   return;
  }
  if(root===document.body&&liveArrow(current,direction,available))return;
  if(current?.matches('.watch-back')&&direction[1]>0){
   focusControl(available.find(item=>item.matches('.watch-chapter-toggle'))||available.find(item=>item.matches('.watch-controls [data-control="play"]')));
   return;
  }
  if(current?.matches('.watch-next-toggle')&&direction[1]<0){
   focusControl(available.find(element=>element.matches('.watch-controls [data-control="play"]')));
   return;
  }
  if(transportArrow(current,direction,available))return;
  const controls=available.filter(control=>!control.matches('.watch-seek'));
  const target=controls.includes(current)
   ?root===document.body
    ?rowTarget(current,controls,direction)
    :directionalTarget(current,controls,direction)
   :defaultFocus(root,controls);
  focusControl(target);
 },true);
 let pending=false;
 function ensureFocus(){
  if(pending)return;
  pending=true;
  requestAnimationFrame(()=>{
   pending=false;
   const root=scope(),current=document.activeElement;
   if(root.classList.contains('watch-page')&&root.querySelector('.tv-controls-hidden'))return;
   const controls=visibleControls(root);
   const isPage=root===document.body;
   if(isPage&&page==='#/live'&&livePlayPending){
    const play=controls.find(control=>control.matches('.live-stage [data-control="play"],.live-retry'));
    if(!play)return;
    livePlayPending=false;
    focusControl(play);
    return;
   }
   if(isPage&&entering){
    const first=contentEntry(controls);
    if(first){
     entering=false;
     focusControl(first);
     return;
    }
    if(page==='#/live'){
     const stage=document.querySelector('.live-stage:not(.live-guest)');
     if(stage){
      if(current===document.body){
       stage.tabIndex=-1;
       stage.focus({preventScroll:true});
      }
      return;
     }
    }
    if(document.body.classList.contains('catalog-loading'))return;
   }
   if(isPage&&page==='#/live'&&current===document.body){
    const play=contentEntry(controls);
    if(play){focusControl(play);return}
   }
   const restore=isPage&&restoring;
   if(isPage)restoring=false;
   if(!restore&&controls.includes(current))return;
   const key=root===document.body&&rememberedPages.get(page);
   const previous=key&&controls.find(control=>focusKey(control)===key);
   focusControl(previous||defaultFocus(root,controls));
  });
 }
 new MutationObserver(mutations=>{
  if(mutations.some(change=>change.type==='childList'||change.target===document.activeElement||
    change.target.matches('.live-start,.live-retry,.watch-mark-seen')))ensureFocus();
 }).observe(document.body,{
  subtree:true,childList:true,attributes:true,attributeFilter:['hidden','disabled']
 });
 ensureFocus();
})();
