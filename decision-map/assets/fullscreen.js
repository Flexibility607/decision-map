// Fullscreen is a presentation change. It never changes a choice, writes a
// message, or creates a second copy of the map.
function mountScreen(){
  const toggle=part('fullscreen');
  let mode='',before=null,busy=false,sequence=0,timer=0;
  // In an auto-sized conversation frame, maxHeight can be a large document
  // limit. Never use it or innerHeight as the content's requested height.
  let clipping=null,settle=0,width=0,preferred=0;
  function stopSizing(){
    clearTimeout(settle);clipping?.disconnect();clipping=null;width=preferred=0;
    root.style.removeProperty('--dm-host-height');
    root.style.removeProperty('--dm-host-inset');
  }
  function sizeFrame(h){
    root.style.setProperty('--dm-host-height',h+'px');
    // A scaled or fixed frame can clip its own content. Keep the reserved
    // height stable and fit the controls inside it without a resize loop.
    const inset=Math.max(0,h-window.innerHeight);
    root.style.setProperty('--dm-host-inset',Math.min(inset,h-240)+'px');
  }
  function remeasure(){
    clearTimeout(settle);clipping?.unobserve(root);clipping?.observe(root);
  }
  function height(){
    if(mode!=='host')return;
    const w=root.clientWidth;
    if(w<40)return;
    const max=Number(mapHost()?.maxHeight);
    const limit=Number.isFinite(max)&&max>160?max:Infinity;
    const canMeasure=typeof IntersectionObserver==='function';
    const ideal=canMeasure?Math.max(870,w*2/3):Math.max(620,w*9/16);
    const h=Math.max(240,Math.floor(Math.min(limit,ideal,1440)));
    if(width===w&&preferred===h){sizeFrame(root.clientHeight);return}
    stopSizing();width=w;preferred=h;
    sizeFrame(h);
    if(!canMeasure)return;
    const observer=new IntersectionObserver(entries=>{
      if(mode!=='host'||observer!==clipping)return;
      clearTimeout(settle);
      const {boundingClientRect:b,intersectionRect:v}=entries.at(-1);
      const viewport=window.innerHeight,frame=Math.min(b.height,viewport);
      if(v.top>b.top+1||v.height<240||v.width<b.width*.9||v.height>=frame-1)return;
      // The parent may still be adapting to the first layout. Only trim
      // the part clipped by the outer dialog, not by the frame itself.
      settle=setTimeout(()=>{
        if(observer!==clipping||mode!=='host')return;
        if(viewport!==window.innerHeight||Math.abs(b.height-root.clientHeight)>1){
          remeasure();return;
        }
        sizeFrame(Math.max(240,Math.floor(b.height*v.height/frame)-1));
      },80);
    },{threshold:Array.from({length:101},(_,i)=>i/100)});
    clipping=observer;observer.observe(root);
  }
  function complete(){
    sequence++;busy=false;clearTimeout(timer);toggle.removeAttribute('aria-busy');
  }
  function apply(next){
    complete();
    if(next===mode){height();return}
    const previous=before||branches.snapshot();
    before=next?previous:null;
    mode=next;
    if(mode)root.dataset.screen=mode;else delete root.dataset.screen;
    if(mode==='host')height();
    else stopSizing();
    const large=mode==='large';
    const action=large?'退出大图':mode?'退出全屏':'全屏';
    text('fullscreen-label',action);
    text('screen-status',large?'当前窗口限制全屏，已放大画布。':'');
    toggle.setAttribute('aria-pressed',String(!!mode));
    toggle.dataset.tooltip=mode?action+' · Esc':'全屏阅读 · F';
    part('maximize').hidden=!!mode;part('minimize').hidden=!mode;
    branches.screen(previous,!mode);
    toggle.focus({preventScroll:true});
  }
  function nativeChanged(){
    if(document.fullscreenElement===root)apply('native');
    else if(mode==='native')apply('');
  }
  function leaveFailed(){
    complete();
    text('screen-status','请使用窗口的退出全屏操作。');
  }
  async function nativeOrLarge(token){
    if(token!==sequence)return;
    if(document.fullscreenEnabled&&typeof root.requestFullscreen==='function'){
      try{
        await root.requestFullscreen();
        if(token!==sequence)return;
        if(document.fullscreenElement===root){apply('native');return}
      }catch{}
    }
    if(token===sequence)apply('large');
  }
  async function change(){
    if(busy)return;
    if(mode==='large'){apply('');return}
    if(!mode)before=branches.snapshot();
    busy=true;toggle.setAttribute('aria-busy','true');
    const token=++sequence;
    if(mode==='native'){
      try{await document.exitFullscreen();if(token===sequence)nativeChanged()}
      catch{if(token===sequence)leaveFailed()}
      return;
    }
    const api=mapHost(),out=mode==='host';
    if(typeof api?.requestDisplayMode!=='function'){
      if(out)leaveFailed();else await nativeOrLarge(token);
      return;
    }
    // Only use a host transition it actually confirms. The browser and the
    // conversation can independently disallow native fullscreen.
    const fallback=()=>{if(token===sequence){if(out)leaveFailed();else nativeOrLarge(token)}};
    timer=setTimeout(fallback,1400);
    try{
      const target=out?'inline':'fullscreen';
      const reply=await api.requestDisplayMode({mode:target});
      if(token!==sequence)return;
      const result=typeof reply==='string'?reply:reply?.mode;
      if(result===target||api.displayMode===target)apply(out?'':'host');
      else if(result)fallback();
    }catch{fallback()}
  }
  toggle.addEventListener('click',change);
  document.addEventListener('fullscreenchange',nativeChanged);
  window.addEventListener('resize',()=>{
    // A new frame height can expose the same fraction of a larger map.
    // Ask for a fresh observation even if no threshold was crossed.
    if(mode==='host'){height();remeasure()}
  });
  window.addEventListener('openai:set_globals',e=>{
    const globals=e.detail?.globals;
    if(!globals||!mapHost())return;
    if(globals.displayMode==='fullscreen'&&mode!=='native')apply('host');
    else if(mode==='host'&&globals.displayMode&&globals.displayMode!=='fullscreen')apply('');
    else if(mode==='host')height();
  });
  root.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.isComposing)return;
    const escape=e.key==='Escape'&&mode;
    const shortcut=e.key.toLowerCase()==='f'&&!e.target.closest('textarea,select,[contenteditable=true]');
    if(!escape&&!shortcut)return;
    e.stopPropagation();e.preventDefault();change();
  },true);
  if(mapHost()?.displayMode==='fullscreen')apply('host');
}
