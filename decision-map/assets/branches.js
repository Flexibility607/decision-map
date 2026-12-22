// Positions are measured in unscaled map pixels. One transform on the world
// moves the text, checkboxes and curves together, including during a pinch.
const branches=(()=>{
  const world=part('world'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const clip=(v,a,b)=>Math.max(a,Math.min(b,v)),unit=k=>clip(k,0,1);
  const mix=(a,b,k)=>a+(b-a)*k,ease=t=>1-(1-unit(t))**3;
  const between=(a,b,k)=>({x:mix(a.x,b.x,k),y:mix(a.y,b.y,k)});
  const rest=()=>({x:0,y:0,vx:0,vy:0});
  const measureBox=n=>({w:n.el.offsetWidth,h:n.el.offsetHeight,x:0,y:0});
  const plus=(a,b)=>({...a,x:a.x+b.x,y:a.y+b.y});
  const svg=(tag,parent,attrs={})=>{
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
    parent.append(n);return n;
  };
  const palette=[1,6,3,2,4,5];
  const nodes=[],arms=trunk.children;
  function initialize(n,arm,level){
    nodes.push(n);Object.assign(n,{armRoot:arm,level,force:rest(),shift:rest()});
    if(n!==trunk){
      if(n===arm){
        const tone='var(--viz-series-'+palette[arms.indexOf(n)%palette.length]+')';
        n.arm.style.setProperty('--tone',tone);
        n.layer=svg('g',edges,{class:'dm-strand','stroke-linecap':'round','stroke-linejoin':'round'});
        n.layer.style.setProperty('--tone',tone);
      }
      n.path=svg('path',arm.layer,{stroke:'var(--tone)'});
      if(n.t)n.dot=svg('circle',arm.layer,{fill:'var(--tone)',r:2.8});
    }
    for(const child of n.children)initialize(child,arm||child,level+1);
  }
  initialize(trunk,null,0);
  const connections=makeRelations(svg);
  for(const event of ['pointerover','focusin'])tree.addEventListener(event,e=>{
    connections.focus(nodeHit(e)?.id);
  });
  for(const event of ['pointerleave','focusout'])tree.addEventListener(event,()=>connections.focus(''));
  const groupWeight=a=>Math.max(1.7,a.g.all.length);
  // Split from the original sizes so opening a long item never changes its side.
  let split=0,imbalance=Infinity,total=arms.reduce((s,a)=>s+groupWeight(a),0),prefix=0;
  for(let i=1;i<arms.length;i++){
    prefix+=groupWeight(arms[i-1]);
    if(Math.abs(prefix*2-total)<imbalance){split=i;imbalance=Math.abs(prefix*2-total)}
  }
  let W=0,H=0,compact=false,fan=false,active=[],extent,contentExtent,frame=0,last=0,trace=null,lit=null;
  let animation=null,cam={x:0,y:0,z:1},flight=null,mapCamera=null,manual=false;
  let minZ=.22,maxZ=3,grid='',gesture=null,suppress=false;
  const touches=new Map();
  const center=()=>({x:W/2,y:H/2});
  const boxFor=n=>plus(n.home,n.offset);
  function bounds(boxes){
    const l=Math.min(...boxes.map(b=>b.x-b.w/2)),r=Math.max(...boxes.map(b=>b.x+b.w/2));
    const t=Math.min(...boxes.map(b=>b.y-b.h/2)),b=Math.max(...boxes.map(b=>b.y+b.h/2));
    return {x:(l+r)/2,y:(t+b)/2,w:r-l,h:b-t};
  }
  function selection(){
    for(const u of itemUI.values()){
      const selected=choices.has(u.id);
      u.dot.setAttribute('r',selected?4.3:opened.has(u.id)?3.8:2.65);
      u.dot.setAttribute('stroke',selected?'var(--foreground)':'var(--tone)');
      u.dot.setAttribute('stroke-width',selected?1.15:0);
    }
    // A group count can wrap, so recheck the actual labels after a selection.
    if(shown&&!saving&&(links.length>12||active.some(n=>!n.t&&(n.el.offsetWidth!==n.home.w||n.el.offsetHeight!==n.home.h)))){
      layout({resize:true,instant:true});
    }
  }
  const at=(n,x,y)=>{n.home.x=x;n.home.y=y};
  const gap=n=>n.t?5:20;
  function span(n){
    const sums=n.visibleChildren.map(span);
    n.span=Math.max(n.home.h,sums.reduce((a,h)=>a+h,0)+Math.max(0,sums.length-1)*(n.g.items?5:20));
    return n.span;
  }
  function placeChildren(n){
    let top=n.home.y-n.span/2;
    if(n.visibleChildren.length===1)top=n.home.y-n.visibleChildren[0].span/2;
    for(const child of n.visibleChildren){
      const dx=n.home.w/2+(child.t?30:48)+child.home.w/2;
      at(child,n.home.x+n.side*dx,top+child.span/2);
      top+=child.span+gap(child);
      placeChildren(child);
    }
  }
  function spread(){
    for(const side of [-1,1]){
      const half=side===-1?arms.slice(0,split):arms.slice(split);
      if(!half.length)continue;
      const sum=half.reduce((s,a)=>s+span(a),0);
      const gap=half.length>1?clip((H*.87-sum)/(half.length-1),20,94):0;
      const h=sum+(half.length-1)*gap;
      let y=-h/2;
      for(const a of half){
        const cy=y+a.span/2,bow=1-(2*cy/h)**2;
        const radius=clip(W*.088,55,118)*(.78+.4*bow);
        at(a,side*(trunk.home.w/2+radius+a.home.w/2),cy);
        y+=a.span+gap;placeChildren(a);
      }
    }
  }
  // Folded branches fan out from the centre on narrow screens.
  function fanOut(){
    const split=Math.ceil(arms.length/2);
    for(const dir of [-1,1]){
      const half=dir<0?arms.slice(0,split):arms.slice(split);
      const rows=[];
      if(dir<0&&half.length%2)rows.push([half.shift()]);
      for(let i=0;i<half.length;i+=2)rows.push(half.slice(i,i+2));
      if(dir<0)rows.reverse();
      let edge=trunk.home.h/2+32;
      for(const row of rows){
        const height=Math.max(...row.map(n=>n.home.h));
        for(const [j,n] of row.entries()){
          n.side=row.length===1?0:j?1:-1;n.dir=dir;
          at(n,n.side*(Math.min(44,W*.09)+n.home.w/2),dir*(edge+height/2));
        }
        edge+=height+24;
      }
    }
  }
  // On a narrow screen open items follow one stem, with a taller world and
  // no nested scrolling areas that would compete with canvas gestures.
  function vertical(){
    at(trunk,0,0);
    let cursor=trunk.home.h/2+28;
    const edge=-W/2+45;
    let previous=trunk;
    for(const n of active.slice(1)){
      if(showLinks&&(pairs.has(previous.id+'>'+n.id)||pairs.has(n.id+'>'+previous.id)))cursor+=38;
      previous=n;
      const indent=Math.min(3,n.level-1)*16;
      at(n,edge+indent+n.home.w/2,cursor+n.home.h/2);
      cursor+=n.home.h+(n.t?8:11);
      if(!n.t&&!n.visibleChildren.length)cursor+=2;
    }
  }
  const enlarged=()=>root.hasAttribute('data-screen');
  function columns(){
    // Leave 282px of text space per column, 18px gaps and 16px edges.
    const n=enlarged()&&W>=1250?Math.min(6,Math.floor((W-14)/300)):W>=938?3:W>=572?2:1;
    return Math.min(opened.size,n);
  }
  // Equalize short rows across adjacent leaves. Long explanations can differ by
  // many screens, so never pad a short text to the height of a very long one.
  let adjusted=[];
  function alignReading(){
    for(const el of adjusted)el.style.removeProperty('min-height');
    adjusted=[];
    if(!reading||columns()<2)return;
    const nodes=[...opened].map(id=>itemUI.get(id)),count=columns(),edits=[];
    for(let i=0;i<nodes.length;i+=count){
      const batch=nodes.slice(i,i+count);
      if(batch.length<2)continue;
      for(let j=0;j<batch[0].align.length;j++){
        const cells=batch.map(n=>n.align[j]);
        const heights=cells.map(cell=>cell.offsetHeight),h=Math.max(...heights);
        if(j===1&&h-Math.min(...heights)>124)continue;
        cells.forEach((cell,index)=>{if(heights[index]<h)edits.push([cell,h])});
      }
    }
    for(const [cell,h] of edits){cell.style.minHeight=h+'px';adjusted.push(cell)}
  }
  function arrangeReading(){
    const sheets=[...opened].map(id=>itemUI.get(id));
    const count=columns(),dx=sheets[0].home.w+18;
    const related=showLinks&&links.some(l=>opened.has(l.from)&&opened.has(l.to));
    let top=trunk.home.h/2+(related?52:38);
    for(let i=0;i<sheets.length;i+=count){
      const batch=sheets.slice(i,i+count);
      for(const [j,n] of batch.entries()){
        at(n,(j-(count-1)*.5)*dx,top+n.home.h*.5);
        n.preceding=i?sheets[i+j-count]:trunk;
      }
      top+=Math.max(...batch.map(n=>n.home.h))+(related?52:22);
    }
  }
  const hits=(a,b,pad=8)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+pad&&Math.abs(a.y-b.y)<(a.h+b.h)/2+pad;
  function descendants(n,out=[]){
    out.push(n);
    for(const child of n.visibleChildren)descendants(child,out);
    return out;
  }
  function valid(n,shift){
    const group=new Set(descendants(n)),other=active.filter(x=>!group.has(x));
    const parent=boxFor(n.parent),target=plus(boxFor(n),shift);
    if(fan){
      if(target.y*n.dir<(parent.h+target.h)/2+10||n.side&&target.x*n.side<target.w/2+5)return false;
    }else if(compact){
      if(target.y<parent.y+(target.h+parent.h)/2+8)return false;
    }else if((target.x-parent.x)*n.side<(parent.w+target.w)/2+22)return false;
    for(const a of group){
      const box=plus(boxFor(a),shift);
      if(other.some(b=>hits(box,boxFor(b))))return false;
    }
    return true;
  }
  function offsets(){
    for(const n of active)n.offset=rest();
    if(reading)return;
    for(const n of active){
      if(!n.shift.x&&!n.shift.y)continue;
      if(!valid(n,n.shift)){n.shift=rest();continue}
      for(const x of descendants(n))x.offset=plus(x.offset,n.shift);
    }
  }
  function measureLayout(){
    compact=W<560;
    const width=reading?clip(Math.floor((W-32-18*(columns()-1))/columns()),264,enlarged()?548:406)
      :compact?clip(W-72,248,345):clip(W*.418,298,enlarged()?416:352);
    tree.style.setProperty('--sheet',width+'px');
    fan=compact&&!reading&&arms.length>1&&arms.length<=10&&!arms.some(a=>expanded.has(a.id));
    tree.style.setProperty('--fork-limit',fan?Math.floor((W-70)/2)+'px':'11.3em');
    tree.style.setProperty('--leaf',Math.min(220,W-84)+'px');
    active=[];
    for(const n of nodes){
      n.visible=n===trunk||(reading?!!n.t&&opened.has(n.id):
        n.parent.visible&&(n.parent===trunk||expanded.has(n.parent.id)));
      n.el.hidden=!n.visible;
      if(n.path)n.path.style.display=n.visible?'':'none';
      if(n.dot)n.dot.style.display=n.visible&&!reading?'':'none';
      if(!n.visible)continue;
      active.push(n);
      n.side=compact||reading?1:n===trunk?0:n.level===1?(arms.indexOf(n)<split?-1:1):n.parent.side;
      n.el.toggleAttribute('data-left',n.side<0);
      if(n.path){
        const main=n.level===1&&!compact&&!reading;
        n.path.setAttribute('fill',main?'var(--tone)':'none');
        n.path.setAttribute('stroke-width',main ? .85:!n.t?2.5:1.45);
        n.path.setAttribute('opacity',n.t ? .78:.9);
      }
    }
    sizeMath(tree);
    alignReading();
    for(const n of active){
      n.home=measureBox(n);
      n.visibleChildren=n.children.filter(x=>x.visible);
      if(n.cap){
        if(n.cap.scrollWidth>n.cap.clientWidth+1)n.button.dataset.tooltip=n.cap.textContent+' · '+n.g.name;
        else delete n.button.dataset.tooltip;
      }
    }
    if(reading)arrangeReading();else if(fan)fanOut();else if(compact)vertical();else spread();
    offsets();
    updateExtent();
  }
  function updateExtent(){
    const routes=connections.plan(active,boxFor);
    contentExtent=bounds(active.map(boxFor));
    extent=routes.length?bounds([contentExtent,...routes]):contentExtent;
    minZ=Math.min(.23,fit().z);
  }
  const around=(c,p,z)=>({x:p.x+(c.x-p.x)*z/c.z,y:p.y+(c.y-p.y)*z/c.z,z});
  const centred=(b,z)=>({x:W/2-b.x*z,y:H/2-b.y*z,z});
  const fitScale=b=>Math.min((W-32)/b.w,(H-34)/b.h);
  const fit=()=>centred(extent,Math.min(reading?1:enlarged()?1.25:1.09,fitScale(extent)));
  function limit(c){
    // Keep part of the diagram reachable even after a very long drag.
    const {x,y,w,h}=extent,z=c.z;
    return {x:clip(c.x,W*.14-(x+w/2)*z,W*.86-(x-w/2)*z),
      y:clip(c.y,H*.13-(y+h/2)*z,H*.87-(y-h/2)*z),z};
  }
  function move(c){
    cam=c;
    world.style.transform='translate('+c.x+'px,'+c.y+'px) scale('+c.z+')';
    let step=Math.max(.001,22*c.z);
    while(step<14)step*=2;
    while(step>34)step*=.5;
    tree.style.backgroundSize=step+'px '+step+'px';
    tree.style.backgroundPosition=(c.x%step)+'px '+(c.y%step)+'px';
    const label=Math.max(1,Math.round(c.z*100))+'%';
    if(grid!==label){grid=label;text('ratio',label)}
    part('minus').disabled=c.z<=minZ+.000001;
    part('plus').disabled=c.z>=maxZ-.000001;
  }
  function travel(to,ms=220){
    flight=null;
    if(reduce.matches||!ms)return move(to);
    flight={from:cam,to,start:performance.now(),ms};queue();
  }
  function contain(c,b){
    const z=c.z;
    const axis=(x,mid,w,d)=>w*z>d-30?15-(mid-w/2)*z:
      clip(x,15-(mid-w/2)*z,d-15-(mid+w/2)*z);
    return limit({x:axis(c.x,b.x,b.w,W),y:axis(c.y,b.y,b.h,H),z});
  }
  function readingStart(){
    // Side routes remain reachable by panning and Fit. Keep the type readable.
    const extent=contentExtent;
    const z=Math.min(1,(W-30)/extent.w,Math.max(.91,(H-30)/extent.h));
    const target=centred(extent,z);
    if(extent.h*z>H-28){
      target.y=15-(extent.y-extent.h/2)*z;
      // In a shallow dialog, show the text of the first comparison row
      // before the space above it. The root remains reachable by panning.
      if(enlarged()){
        const row=[...opened].slice(0,columns()).map(id=>itemUI.get(id).home);
        const top=Math.min(...row.map(b=>b.y-b.h/2)),end=Math.max(...row.map(b=>b.y+b.h/2));
        const overflow=end*z+target.y-H+15;
        if(overflow>10)target.y=15-top*z;
        else target.y-=Math.max(0,overflow);
      }
    }
    return target;
  }
  function overview(){
    if(reading)return readingStart();
    const whole=fit();
    if(whole.z>=.715||fan)return whole;
    const focusNode=categoryUI.get(current.id);
    const b=focusNode?.visible?boxFor(focusNode):trunk.home;
    const z=compact?Math.min(1,Math.max(.84,(W-24)/contentExtent.w)):.9;
    const top=centred(contentExtent,z);
    if(compact)top.y=18-(contentExtent.y-contentExtent.h/2)*z;
    if(!compact&&contentExtent.h*z>H-32)top.y=H/2-b.y*z;
    return contain(top,b);
  }
  const contentKey=()=>JSON.stringify([reading,[...opened],[...expanded],focus]);
  function snapshot(){
    const c=flight?.to||cam;
    // Keep the point being read in view as text wraps at a different width.
    let mark,best=Infinity;
    for(const n of active){
      if(!n.t||!opened.has(n.id))continue;
      const b=boxFor(n),x=b.x*c.z+c.x,y=b.y*c.z+c.y,w=b.w*c.z,h=b.h*c.z;
      if(x+w/2<0||x-w/2>W||y+h/2<0||y-h/2>H)continue;
      const dx=clip((W/2-x)/w,-.5,.5),dy=clip((H/2-y)/h,-.5,.5);
      const sx=x+dx*w,sy=y+dy*h,d=Math.hypot(sx-W/2,sy-H/2);
      if(d<best){best=d;mark={n,dx,dy,sx:sx/W,sy:sy/H}}
    }
    return {W,H,manual,reading,cam:{...c},mapCamera:mapCamera&&{...mapCamera},key:contentKey(),mark,
      shifts:new Map([...categoryUI.values()].map(n=>[n,{...n.shift}]))};
  }
  function screenTarget(record,leaving){
    const adjust=c=>c&&({...c,x:c.x+(W-record.W)/2,y:c.y+(H-record.H)/2});
    const same=record.key===contentKey();
    if(leaving){
      mapCamera=reading?adjust(record.reading?record.mapCamera:{...record.cam,manual:record.manual}):null;
      if(same){
        manual=record.manual;
        if(Math.abs(W-record.W)<2&&Math.abs(H-record.H)<2)return limit(record.cam);
        if(manual&&!record.mark)return limit(adjust(record.cam));
      }
    }
    manual=false;
    const {mark}=record;
    if(same&&record.manual&&mark?.n.visible){
      if(reading){
        const c=readingStart(),b=boxFor(mark.n),extent=contentExtent;
        if(extent.h*c.z>H-30){
          c.y=clip(H*mark.sy-(b.y+mark.dy*b.h)*c.z,
            H-15-(extent.y+extent.h/2)*c.z,15-(extent.y-extent.h/2)*c.z);
        }
        return c;
      }
      const b=boxFor(mark.n),z=clip(record.cam.z,minZ,maxZ);
      manual=true;
      return limit({x:W*mark.sx-(b.x+mark.dx*b.w)*z,y:H*mark.sy-(b.y+mark.dy*b.h)*z,z});
    }
    if(reading)return readingStart();
    const open=active.filter(n=>n.t&&opened.has(n.id));
    if(!open.length)return overview();
    const whole=fit(),joint=bounds(open.map(boxFor)),z=fitScale(joint);
    if(whole.z>=.87)return whole;
    if(z>=.87)return centred(joint,Math.min(1.08,z));
    const focusNode=mark?.n.visible?mark.n:open.at(-1);
    return contain(centred(boxFor(focusNode),1),boxFor(focusNode));
  }
  // The host can announce a display change before the enclosing frame has
  // actually resized. Only replay the transition until the next user input.
  let settling=null;
  function screen(record,leaving){
    settling={screen:record,leaving,instant:true,until:performance.now()+1750};
    layout(settling);
  }
  for(const event of ['pointerdown','wheel','keydown']){
    root.addEventListener(event,()=>{settling=null},{capture:true,passive:true});
  }
  function cameraTarget({mode,fit:all,initial,resize,anchor,opening,screen,leaving}){
    if(screen)return screenTarget(screen,leaving);
    if(initial){mapCamera=null;manual=false;return overview()}
    if(mode&&reading){mapCamera={...cam,manual};manual=false;return readingStart()}
    if(mode&&mapCamera){
      const saved=mapCamera;mapCamera=null;manual=saved.manual;
      if(!all)return limit({x:saved.x,y:saved.y,z:saved.z});
    }
    if(all){manual=false;return fit()}
    if(reading){
      if(resize&&manual)return limit(cam);
      return anchor?.visible?contain(cam,boxFor(anchor)):readingStart();
    }
    if(resize&&!manual){
      const last=itemUI.get([...opened].at(-1));
      if(!last?.visible)return overview();
      return contain(overview(),boxFor(last));
    }
    if(!anchor?.visible)return limit(cam);
    const b=boxFor(anchor);
    let target=cam;
    if(!manual&&opening&&anchor.t&&cam.z<.91)target=around(cam,{x:b.x*cam.z+cam.x,y:b.y*cam.z+cam.y},.95);
    if(!opening&&!manual&&(fit().z>=.715||fan)&&!opened.size)return fit();
    if(opening){
      const group=anchor.t?[...itemUI.values()].filter(n=>n.visible&&opened.has(n.id)):descendants(anchor);
      const joint=bounds(group.map(boxFor));
      if(anchor.t&&group.length===1){
        const siblings=anchor.parent.visibleChildren;
        const i=siblings.indexOf(anchor);
        const next=siblings[i+1]||siblings[i-1];
        if(next){
          const nearby=bounds([b,boxFor(next)]),k=fitScale(nearby);
          if(k>=target.z)return contain(target,nearby);
          if(!manual&&k>=.87)return centred(nearby,k);
        }
      }
      if(fitScale(joint)>=target.z)return contain(target,joint);
      if(!manual&&anchor.t&&fitScale(joint)>=.88)return centred(joint,fitScale(joint));
      if(!anchor.t&&anchor.visibleChildren.length){
        const first=bounds([b,boxFor(anchor.visibleChildren[0])]);
        if(fitScale(first)>=target.z)return contain(target,first);
      }
    }
    return contain(target,b);
  }
  function layout(options={}){
    // During mounting or a sidebar resize the host may momentarily be narrower
    // than the fitting margins. Wait for its next ResizeObserver callback.
    if(tree.clientWidth<=40||tree.clientHeight<=40)return;
    if(gesture)cancel();
    const oldW=W,oldH=H;
    W=tree.clientWidth;H=tree.clientHeight;
    if(oldW&&(W!==oldW||H!==oldH)){
      const adjust=c=>({...c,x:c.x+(W-oldW)/2,y:c.y+(H-oldH)/2});
      if((oldW<560)!==(W<560)){
        manual=false;mapCamera=null;
        for(const n of nodes)n.shift=rest();
      }else if(mapCamera)mapCamera=adjust(mapCamera);
      cam=adjust(cam);
    }
    light(null);
    const previous=new Set(active),oldFan=fan;
    if(oldFan&&arms.some(a=>expanded.has(a.id))||!oldFan&&compact&&!reading&&!arms.some(a=>expanded.has(a.id))){
      for(const a of arms)a.shift=rest();
    }
    if(options.screen&&options.leaving&&options.screen.key===contentKey()){
      for(const [n,shift] of options.screen.shifts)n.shift=shift;
    }
    measureLayout();
    const intro=!oldW,now=performance.now();
    const ms=reduce.matches||options.instant||options.resize?0:intro?560:options.mode?340:320;
    for(const n of active){
      n.fresh=!previous.has(n);
      n.from=(!n.fresh&&n.pos)||n.parent?.pos||trunk.home;
      n.force=rest();n.back=null;
    }
    animation=ms?{at:now,ms,intro}:null;
    const dest=cameraTarget(intro?{initial:true}:options);
    if(intro)cam=around(dest,center(),dest.z*.96);
    travel(dest,ms);
    cancelAnimationFrame(frame);frame=0;paint(now);
  }
  function resize(force=false){
    if(W===tree.clientWidth&&H===tree.clientHeight){
      if(!force||!active.some(n=>n.el.offsetWidth!==n.home.w||n.el.offsetHeight!==n.home.h))return;
    }
    if(settling&&performance.now()<settling.until&&settling.screen.key===contentKey()){
      layout(settling);
    }else{
      settling=null;layout({resize:true});
    }
  }
  // The same endpoints drive the tapered stroke, the tip dot and the hover trace.
  function wire(n){
    const src=reading?n.preceding:n.parent;
    const a=src.pos,b=n.pos,side=n.side,main=n.level===1&&!compact&&!reading;
    let x,y,u,v,p,q,r,s;
    if(reading){
      x=a.x;y=a.y+a.h/2-2;u=b.x;v=b.y-b.h/2+1;
      p=x;q=mix(y,v,.63);r=u;s=mix(y,v,.32);
    }else if(fan){
      x=a.x+side*a.w*.09;y=a.y+n.dir*(a.h/2-4);
      u=b.x-side*(b.w/2-2);v=side?b.y:b.y-n.dir*(b.h/2-2);
      p=x;q=mix(y,v,.52);r=mix(x,u,.18);s=v;
    }else if(compact){
      x=a.x-a.w/2+16;y=a.y+a.h/2-3;
      u=b.x-b.w/2-(n.t?5:-1);v=n.t&&opened.has(n.id)?b.y-b.h/2+24:b.y;
      const lane=u-(n.t?13:20);
      p=lane;q=y+14;r=lane;s=v;
      const curve='M'+x+' '+y+' Q'+lane+' '+y+' '+lane+' '+(y+13)+' L'+lane+' '+(v-11)+' Q'+lane+' '+v+' '+u+' '+v;
      n.path.setAttribute('d',curve);
    }else{
      x=a.x+side*(a.w/2-(main?5:2));
      y=a.y+(main?clip((b.y-a.y)*.115,-a.h*.34,a.h*.34)-2.5:0);
      u=b.x-side*(b.w/2+(n.t?5:-2));v=b.y;
      p=mix(x,u,main ? .49:.45);q=y;r=mix(x,u,main ? .46:.5);s=v;
    }
    if(reading||!compact||fan){
      let d='M'+x+' '+y+' C'+p+' '+q+' '+r+' '+s+' '+u+' '+v;
      if(main){
        const normal=side*clip((v-y)*.049,-5.4,5.4);
        d+=' L'+u+' '+(v+1.25)+' C'+(r-normal*.71)+' '+(v+1.25)+' '+(p-normal)+' '+(y+6)+' '+x+' '+(y+6)+' Z';
      }
      n.path.setAttribute('d',d);
    }
    if(n.dot&&!reading){n.dot.setAttribute('cx',u);n.dot.setAttribute('cy',v)}
    if(trace?.node===n){
      const t=trace.k,j=1-t;
      const cubic=(a,b,c,d)=>a*j*j*j+3*b*j*j*t+3*c*j*t*t+d*t*t*t;
      trace.dot.setAttribute('cx',cubic(x,p,r,u));trace.dot.setAttribute('cy',cubic(y,q,s,v)+2.6*j+.55*t);
    }
  }
  function light(a){
    if(lit===a)return;
    if(trace){trace.dot.remove();trace=null}
    lit=a;
    for(const n of arms){
      n.arm.toggleAttribute('data-lit',a===n);n.layer.style.opacity=a&&a!==n?'.33':'';
    }
    if(a&&!reduce.matches&&!animation&&!gesture&&!reading&&!compact){
      trace={node:a,dot:svg('circle',a.layer,{r:3.8,fill:'var(--background)',stroke:'var(--tone)','stroke-width':2.1}),at:performance.now(),k:0};
      queue();
    }
  }
  // Unit-mass springs, integrated in substeps independent of the display refresh rate.
  function tether(body,x,y,dt){
    if(reduce.matches){body.x=x;body.y=y;body.vx=body.vy=0;return false}
    const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps;
    for(let i=0;i<steps;i++){
      body.vx+=((x-body.x)*485-body.vx*31)*h;
      body.vy+=((y-body.y)*485-body.vy*31)*h;
      body.x+=body.vx*h;body.y+=body.vy*h;
    }
    if(Math.hypot(x-body.x,y-body.y)<.045&&Math.hypot(body.vx,body.vy)<.65){
      body.x=x;body.y=y;body.vx=body.vy=0;return false;
    }
    return true;
  }
  function motion(n,now){
    if(gesture?.moved&&gesture.node===n)return gesture.delta;
    if(!n.back)return {x:0,y:0};
    const t=unit((now-n.back.start)/360);
    if(reduce.matches||t>=1){n.back=null;return {x:0,y:0}}
    const k=(1-t)**3*Math.cos(6*t);
    return {x:n.back.x*k,y:n.back.y*k};
  }
  function queue(){if(!frame)frame=requestAnimationFrame(paint)}
  function paint(now){
    frame=0;
    if(!tree.isConnected||!W)return;
    const dt=last?clip((now-last)/1000,0,.048):1/60;
    last=now;
    if(flight){
      const f=reduce.matches?1:ease((now-flight.start)/flight.ms);
      const {from,to}=flight;
      move(f===1?to:{...between(from,to,f),z:mix(from.z,to.z,f)});
      if(f===1)flight=null;
    }
    const t=animation&&!reduce.matches?unit((now-animation.at)/animation.ms):1;
    if(t===1)animation=null;
    if(trace){
      trace.k=unit((now-trace.at)/440);
      if(trace.k>=1||reduce.matches){trace.dot.remove();trace=null}
    }
    let more=!!(flight||trace||animation);
    const drag=gesture?.moved?gesture.node:null;
    const dx=drag?gesture.delta.x:0,dy=drag?gesture.delta.y:0;
    if(drag===trunk)Object.assign(trunk.force,{x:dx,y:dy,vx:0,vy:0});
    else more=tether(trunk.force,reduce.matches?0:clip(dx*.1,-12,12),reduce.matches?0:clip(dy*.09,-12,12),dt)||more;
    for(const [i,n] of active.entries()){
      const target=boxFor(n);
      if(n===trunk)n.extra=n.force;
      else{
        let x=0,y=0;
        if(n.level===1&&drag&&drag!==n&&!reduce.matches){
          if(drag===trunk){x=dx*.46;y=dy*.46}
          else if(drag.armRoot!==n){
            const b=boxFor(drag),ex=target.x-b.x-dx,ey=target.y-b.y-dy;
            const d=Math.max(1,Math.hypot(ex,ey)),repel=unit((170-d)/120)*Math.min(16,Math.hypot(dx,dy)*.22);
            x=clip(dx*.035+repel*ex/d,-17,17);y=clip(dy*.035+repel*ey/d,-17,17);
          }
        }
        more=tether(n.force,x,y,dt)||more;
        n.extra=plus(motion(n,now),n.force);
        if(!reading&&n.level>1)n.extra=plus(n.extra,n.parent.extra);
        if(n.back)more=true;
      }
      const delay=n.fresh&&n!==trunk ? .02+.07*n.level+.06*i/active.length:0;
      const k=ease((t-delay)/(1-delay));
      const dest=plus(target,n.extra);
      const p=k===1?dest:between(n.from,dest,k);
      const f=k<1&&n.fresh?(n===trunk ? .9+.1*k:.64+.36*k):1;
      n.pos={x:p.x,y:p.y,w:dest.w*f,h:dest.h*f};
      n.el.style.transform='translate('+p.x+'px,'+p.y+'px) scale('+f+')';
      const alpha=n.fresh&&k<1?String(unit(n===trunk?k*4:(k-.52)*3.1)):'';
      n.el.style.opacity=alpha;
      if(n.path){
        n.path.style.opacity=alpha;
        if(n.dot)n.dot.style.opacity=alpha;
      }
    }
    // Compare order is the order of opening, independent of the original branch order.
    for(const n of active)if(n.path)wire(n);
    connections.paint(more||!!drag);
    if(more)queue();else last=0;
  }
  function zoom(z,p=center(),ms=165){
    if(gesture?.moved)return;
    manual=true;
    travel(limit(around(cam,p,clip(z,minZ,maxZ))),ms);
  }
  function reset(){
    cancel();
    if(!reading)for(const n of nodes)n.shift=rest();
    layout({fit:true});
  }
  const step=ratio=>zoom((flight?.to.z||cam.z)*ratio);
  part('plus').addEventListener('click',()=>step(1.24));
  part('minus').addEventListener('click',()=>step(1/1.24));
  part('ratio').addEventListener('click',()=>zoom(1));
  part('fit').addEventListener('click',reset);
  const relative=e=>{
    const r=tree.getBoundingClientRect();
    return {x:e.clientX-r.left,y:e.clientY-r.top};
  };
  const groupHit=e=>categoryUI.get(e.target.closest('.dm-arm')?.dataset.group);
  const nodeHit=e=>itemUI.get(e.target.closest('[data-entry]')?.dataset.entry)||groupHit(e);
  const pinch=()=>{
    const [a,b]=touches.values();
    return {mid:between(a,b,.5),dist:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
  };
  function releaseNode(commit){
    const {node,delta,moved}=gesture;
    if(!node)return;
    (node.arm||node.el).removeAttribute('data-pulling');
    if(moved&&node!==trunk){
      if(commit&&valid(node,delta)){
        node.shift=plus(node.shift,delta);
        for(const n of descendants(node))n.offset=plus(n.offset,delta);
        updateExtent();
      }else if(!reduce.matches)node.back={x:delta.x,y:delta.y,start:performance.now()};
    }
    gesture.node=null;
    queue();
  }
  function cancel(){
    if(!gesture)return;
    suppress=gesture.moved;
    releaseNode(false);
    const ids=[...touches.keys()];
    gesture=null;touches.clear();tree.removeAttribute('data-moving');
    for(const id of ids)if(tree.hasPointerCapture(id))tree.releasePointerCapture(id);
    light(null);
  }
  function beginGesture(){
    gesture.moved=true;flight=null;light(null);
    tree.setAttribute('data-moving','');
    if(!part('tree').contains(document.activeElement))part('fit').focus({preventScroll:true});
    const n=gesture.node;
    if(n){
      n.back=null;
      (n.arm||n.el).setAttribute('data-pulling','');
    }
    for(const id of touches.keys())tree.setPointerCapture(id);
  }
  tree.addEventListener('pointerdown',e=>{
    if(e.button!==0||touches.size>=2)return;
    const p=relative(e);
    suppress=false;touches.set(e.pointerId,p);
    if(touches.size===1){
      const node=e.target.closest('.dm-root')?trunk:e.target.closest('.dm-fork')?groupHit(e):null;
      const initial=node===trunk?{...trunk.force}:node?motion(node,performance.now()):rest();
      gesture={start:p,node,initial,delta:initial,moved:false};
    }else{
      releaseNode(false);beginGesture();
    }
  });
  tree.addEventListener('pointermove',e=>{
    const prev=touches.get(e.pointerId);
    if(!prev||!gesture){
      if(!gesture&&e.pointerType!=='touch')light(groupHit(e)?.armRoot||null);
      return;
    }
    const p=relative(e),delta={x:p.x-gesture.start.x,y:p.y-gesture.start.y};
    if(!gesture.moved){
      if(Math.hypot(delta.x,delta.y)<5)return;
      beginGesture();
    }
    if(touches.size===2){
      const before=pinch();
      touches.set(e.pointerId,p);
      const after=pinch();
      const to=around(cam,before.mid,clip(cam.z*after.dist/before.dist,minZ,maxZ));
      to.x+=after.mid.x-before.mid.x;to.y+=after.mid.y-before.mid.y;
      manual=true;move(limit(to));return;
    }
    touches.set(e.pointerId,p);
    if(!gesture.node){
      manual=true;move(limit({x:cam.x+p.x-prev.x,y:cam.y+p.y-prev.y,z:cam.z}));return;
    }
    const raw={x:gesture.initial.x+delta.x/cam.z,y:gesture.initial.y+delta.y/cam.z};
    gesture.delta=gesture.node===trunk?{x:32*Math.tanh(raw.x/32),y:40*Math.tanh(raw.y/40)}:raw;
    queue();
  });
  function end(e){
    // A touch target implicitly loses capture on transfer to the viewport.
    if(e.type==='lostpointercapture'&&e.target!==tree)return;
    if(!gesture||!touches.delete(e.pointerId))return;
    if(touches.size){
      gesture.start=touches.values().next().value;
      return;
    }
    suppress=gesture.moved;
    releaseNode(e.type==='pointerup');
    gesture=null;tree.removeAttribute('data-moving');
    if(suppress)light(null);
  }
  for(const event of ['pointerup','pointercancel'])window.addEventListener(event,end,true);
  tree.addEventListener('lostpointercapture',end);
  window.addEventListener('blur',cancel);
  tree.addEventListener('pointerleave',e=>{
    if(!gesture?.moved){
      if(e.pointerType==='mouse'&&touches.has(e.pointerId))cancel();
      light(null);
    }
  });
  tree.addEventListener('click',e=>{
    if(suppress&&e.detail!==0){e.preventDefault();e.stopPropagation()}
    suppress=false;
  },true);
  tree.addEventListener('wheel',e=>{
    if(gesture||e.altKey||e.shiftKey)return;
    const dy=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?H:1);
    const z=clip(cam.z*Math.exp(-clip(dy,-150,150)*(e.ctrlKey ? .008:.0016)),minZ,maxZ);
    if(Math.abs(z-cam.z)<1e-8&&!e.ctrlKey)return;
    e.preventDefault();zoom(z,relative(e),0);
  },{passive:false});
  tree.addEventListener('focusin',e=>{
    if(gesture)return;
    const n=nodeHit(e);
    if(!n?.visible)return;
    const b=boxFor(n),rect=e.target.getBoundingClientRect(),host=tree.getBoundingClientRect();
    const focusBox=n.t&&opened.has(n.id)?{
      x:(rect.x+rect.width/2-host.x-cam.x)/cam.z,y:(rect.y+rect.height/2-host.y-cam.y)/cam.z,
      w:rect.width/cam.z,h:rect.height/cam.z
    }:b;
    const c=cam.z<.78?centred(focusBox,1):cam;
    const to=contain(c,focusBox);
    if(to.x!==cam.x||to.y!==cam.y||to.z!==cam.z)travel(to,150);
    light(n.armRoot);
  });
  tree.addEventListener('focusout',()=>light(null));
  part('tree').addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    const dx=Number(e.key==='ArrowLeft')-Number(e.key==='ArrowRight');
    const dy=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown');
    if(e.key==='Escape'&&gesture)cancel();
    else if(e.key==='Escape'&&reading)changeView(false);
    else if(e.key==='0'||e.key==='Home')reset();
    else if(e.key==='+'||e.key==='=')step(1.24);
    else if(e.key==='-')step(1/1.24);
    else if(dx||dy){
      manual=true;const c=flight?.to||cam;
      travel(limit({x:c.x+dx*80,y:c.y+dy*80,z:c.z}),135);
    }else return;
    e.preventDefault();
  });
  reduce.addEventListener('change',queue);
  return {layout,resize,selection,snapshot,screen};
})();
