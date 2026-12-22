// Relationships are secondary to the tree. Never infer causality from tree order.
const declared=data.relations||[];
const links=declared.slice(),pairs=new Set();
for(const l of links){
  pairs.add(l.from+'>'+l.to);
  if(l.both)pairs.add(l.to+'>'+l.from);
}
function addLink(from,to,label,both=false){
  if(pairs.has(from+'>'+to)||both&&pairs.has(to+'>'+from))return;
  links.push({from,to,label,both});
  pairs.add(from+'>'+to);
  if(both)pairs.add(to+'>'+from);
}
for(const t of items){
  for(const id of t.requires||[])addLink(id,t.id,'前置条件');
  for(const id of t.conflicts||[])addLink(id,t.id,'互斥',true);
}
let showLinks=true;
part('relations').hidden=!links.length;
const endpoint=id=>lookup.get(id)||byId.get(id);
const captionFor=id=>id+' '+endpoint(id).name;
function relationshipText(id){
  return declared.filter(l=>l.from===id||l.to===id).map(l=>{
    if(l.both)return l.label+' ↔ '+captionFor(id===l.from?l.to:l.from);
    return l.from===id?l.label+' → '+captionFor(l.to):'← '+l.label+' · '+captionFor(l.from);
  });
}
function selectedRelationships(){
  const has=id=>choices.has(id)||byId.get(id)?.all.some(t=>choices.has(t.id));
  return declared.filter(l=>has(l.from)&&has(l.to)).map(l=>
    captionFor(l.from)+(l.both?' ↔ ':' → ')+l.label+(l.both?' ↔ ':' → ')+captionFor(l.to));
}

// Plan in world coordinates only when geometry changes. The SVG shares the
// canvas transform. Idle animation is CSS, independent of the spring loop.
function makeRelations(svg){
  if(!links.length)return {plan:()=>[],paint:()=>{},focus:()=>{}};
  const layer=svg('g',edges,{class:'dm-links'});
  const arrow=root.id+'-arrow';
  const tip=svg('marker',svg('defs',layer),{id:arrow,viewBox:'0 0 10 10',refX:9,refY:5,
    markerWidth:9,markerHeight:9,markerUnits:'userSpaceOnUse',orient:'auto-start-reverse'});
  svg('path',tip,{d:'M0 0 L10 5 L0 10 L2.2 5 Z',fill:'var(--link-color)'});
  const paths=svg('g',layer),labels=svg('g',layer);
  const records=new Map(),byNode=new Map();
  for(const link of links){
    for(const id of [link.from,link.to]){
      if(!byNode.has(id))byNode.set(id,[]);
      byNode.get(id).push(link);
    }
  }
  const tag='url(#'+arrow+')';
  function record(link){
    if(records.has(link))return records.get(link);
    const data={'data-from':link.from,'data-to':link.to};
    const path=svg('path',paths,{...data,class:'dm-relationship dm-route','marker-end':tag});
    if(link.both)path.setAttribute('marker-start',tag);
    const label=svg('g',labels,{...data,class:'dm-relationship dm-label'});
    const backing=svg('rect',label,{class:'dm-link-backing',rx:11,y:-11,height:22});
    const text=svg('text',label,{class:'dm-link-label','text-anchor':'middle',dy:'.34em'});
    text.textContent=link.label;
    const width=Math.ceil(text.getComputedTextLength()||[...link.label].length*13)+18;
    backing.setAttribute('x',-width/2);backing.setAttribute('width',width);
    const entry={link,path,label,width};
    records.set(link,entry);return entry;
  }
  const point=(x,y)=>({x,y});
  const rect=(x,y,w,h)=>({l:x-w/2,r:x+w/2,t:y-h/2,b:y+h/2,x,y,w,h});
  const overlaps=(a,b,p=0)=>a.l<b.r+p&&a.r>b.l-p&&a.t<b.b+p&&a.b>b.t-p;
  const segment=(a,b)=>rect((a.x+b.x)/2,(a.y+b.y)/2,Math.abs(a.x-b.x),Math.abs(a.y-b.y));
  function obstacle(n,box){
    const r=rect(box.x,box.y,box.w+8,box.h+8);
    // Where possible, point to the heading, including on a tall open sheet.
    r.cy=n.t&&opened.has(n.id)?r.t+Math.min(r.h/2,29):r.y;
    r.node=n;return r;
  }
  function route(a,b,w,blocks,outer,taken,strokes){
    let best=null;
    function tryPath(points,extra=0){
      const spans=[],lengths=[];
      let score=extra+points.length*5;
      for(let i=1;i<points.length;i++){
        const s=segment(points[i-1],points[i]),length=s.w+s.h;
        spans.push(s);lengths.push(length);score+=length;
      }
      if(best&&score>=best.score)return;
      if(lengths[0]<9||lengths.at(-1)<9)return;
      for(const line of spans){
        if(blocks.some(box=>overlaps(box,line,-.2)))return;
        for(const old of taken)if(overlaps(old,line,3))score+=5000;
        for(const old of strokes)if(overlaps(old,line,2)){
          score+=!!old.w===!!line.w?170:32;
        }
      }
      if(best&&score>=best.score)return;
      for(let i=0;i<spans.length;i++){
        const s=spans[i],along=s.w?w:22;
        if(lengths[i]<along+7)continue;
        const room=(lengths[i]-along)/2-5;
        for(const k of [0,-.6,.6,-1,1]){
          const penalty=14*Math.abs(k)+(s.w?0:12)+Math.abs(i-(spans.length-1)/2)*18;
          if(best&&score+penalty>=best.score)continue;
          const label=rect(s.x+(s.w?k*room:0),s.y+(s.h?k*room:0),w,22);
          if(blocks.some(r=>overlaps(r,label,2))||taken.some(r=>overlaps(r,label,4)))continue;
          const weight=score+penalty+(strokes.some(r=>overlaps(r,label,2))?650:0);
          if(!best||weight<best.score){
            const p=points[i],q=points[i+1];
            const fraction=s.w?(label.x-p.x)/(q.x-p.x):(label.y-p.y)/(q.y-p.y);
            best={points,spans,label,score:weight,labelAt:(i+fraction)/spans.length};
          }
        }
      }
    }
    const left=Math.min(a.l,b.l),right=Math.max(a.r,b.r),top=Math.min(a.t,b.t),bottom=Math.max(a.b,b.b);
    if((a.b<b.t||b.b<a.t)&&Math.abs(a.x-b.x)<Math.min(a.w,b.w)*.45){
      const x=(a.x+b.x)/2;
      tryPath([point(x,a.y<b.y?a.b:a.t),point(x,a.y<b.y?b.t:b.b)]);
    }
    if(Math.abs(a.cy-b.cy)<1&&(a.r<b.l||b.r<a.l))
      tryPath([point(a.x<b.x?a.r:a.l,a.cy),point(a.x<b.x?b.l:b.r,b.cy)]);
    // Try an inner corridor, then either side. Outer lanes keep labels clear
    // when siblings are close to one another or the middle contains the root.
    if(Math.abs(a.cy-b.cy)>16){
      const side=x=>{
        const p=point(x<a.l?a.l:a.r,a.cy),q=point(x<b.l?b.l:b.r,b.cy);
        tryPath([p,point(x,p.y),point(x,q.y),q]);
      };
      if(a.r<b.l||b.r<a.l)side((Math.max(a.l,b.l)+Math.min(a.r,b.r))/2);
      for(const [base,dir] of [[left,-1],[right,1],[outer.l,-1],[outer.r,1]]){
        for(const offset of [w/2+14,w*1.5+28])side(base+dir*offset);
      }
    }
    if(Math.abs(a.x-b.x)>16){
      const cross=y=>{
        const p=point(a.x,y<a.t?a.t:a.b),q=point(b.x,y<b.t?b.t:b.b);
        tryPath([p,point(p.x,y),point(q.x,y),q]);
      };
      if(a.b<b.t||b.b<a.t)cross((Math.max(a.t,b.t)+Math.min(a.b,b.b))/2);
      for(const [base,dir] of [[top,-1],[bottom,1],[outer.t,-1],[outer.b,1]]){
        for(const offset of [22,52])cross(base+dir*offset);
      }
    }
    // A turn outside both endpoints avoids passing through their siblings.
    if(!best||best.score>=500){
      for(const dir of [-1,1])for(const side of [-1,1]){
        const p=point(side<0?a.l:a.r,a.cy),q=point(side<0?b.r:b.l,b.cy);
        const x=p.x+side*15,z=q.x-side*15;
        if(Math.abs(x-z)<w+10)continue;
        for(const edge of [dir<0?top:bottom,dir<0?outer.t:outer.b]){
          const y=edge+dir*26;
          tryPath([p,point(x,p.y),point(x,y),point(z,y),point(z,q.y),q],65);
        }
      }
    }
    return best;
  }
  function rounded(points){
    let result='M'+points[0].x+' '+points[0].y;
    for(let i=1;i<points.length-1;i++){
      const a=points[i-1],b=points[i],c=points[i+1];
      const first=Math.hypot(a.x-b.x,a.y-b.y),second=Math.hypot(c.x-b.x,c.y-b.y);
      const r=Math.min(12,first*.42,second*.42);
      if(r<.2){result+=' L'+b.x+' '+b.y;continue}
      const corner=(p,d)=>(b.x+(p.x-b.x)*r/d)+' '+(b.y+(p.y-b.y)*r/d);
      result+=' L'+corner(a,first)+' Q'+b.x+' '+b.y+' '+corner(c,second);
    }
    const q=points.at(-1);
    return result+' L'+q.x+' '+q.y;
  }
  let activeLinks=[],focused='',last='';
  const toggle=part('relations');
  function focus(id){
    focused=id||'';
    const connected=byNode.get(focused)||[];
    const highlight=activeLinks.some(e=>connected.includes(e.link));
    for(const e of activeLinks){
      const opacity=highlight&&!connected.includes(e.link)?'.58':'';
      e.path.style.opacity=e.label.style.opacity=opacity;
    }
  }
  function plan(nodes,boxFor){
    for(const e of activeLinks)e.path.style.display=e.label.style.display='none';
    activeLinks=[];last='';
    toggle.textContent='关系线';
    delete toggle.dataset.tooltip;
    if(!showLinks)return [];
    const boxes=nodes.map(n=>obstacle(n,boxFor(n)));
    const endpoints=new Map(boxes.map(b=>[b.node.id,b]));
    const candidates=links.filter(l=>endpoints.has(l.from)&&endpoints.has(l.to));
    const taken=[],strokes=[],bounds=[];
    const outer={l:Math.min(...boxes.map(b=>b.l)),r:Math.max(...boxes.map(b=>b.r)),
      t:Math.min(...boxes.map(b=>b.t)),b:Math.max(...boxes.map(b=>b.b))};
    // Attempt every authored relation. Bound only the potentially quadratic
    // set of automatic prerequisite/conflict edges on dense choice maps.
    const interest=id=>Number(opened.has(id))*2+Number(choices.has(id));
    if(candidates.length>12)candidates.sort((a,b)=>
      (interest(b.from)+interest(b.to))-(interest(a.from)+interest(a.to)));
    const explicit=new Set(declared);
    let implicit=0;
    for(const link of candidates){
      if(!explicit.has(link)&&implicit++>=Math.max(12,nodes.length))continue;
      const a=endpoints.get(link.from),b=endpoints.get(link.to);
      const entry=record(link),path=route(a,b,entry.width,boxes,outer,taken,strokes);
      if(!path){entry.path.style.display=entry.label.style.display='none';continue}
      Object.assign(entry,{points:path.points,labelBox:path.label,labelAt:path.labelAt,a,b});activeLinks.push(entry);
      entry.path.style.display=entry.label.style.display='';
      taken.push(path.label);strokes.push(...path.spans);bounds.push(path.label,...path.spans);
    }
    const dense=activeLinks.length<candidates.length;
    toggle.textContent=dense?'关系线 '+activeLinks.length+'/'+candidates.length:'关系线';
    if(dense)toggle.dataset.tooltip='展开或勾选相关条目可优先展示其关系';
    else if(!candidates.length)toggle.dataset.tooltip='两个标题都可见时显示关系线';
    focus(focused);
    return bounds;
  }
  function paint(moving){
    if(!activeLinks.length)return;
    // Follow both live ports while a branch is dragged or springs back.
    const signature=moving?'moving':'still';
    if(last==='still'&&signature===last)return;
    last=signature;
    for(const e of activeLinks){
      const a=e.a.node.pos,b=e.b.node.pos;
      const dx=a.x-e.a.x,dy=a.y-e.a.y,du=b.x-e.b.x,dv=b.y-e.b.y;
      const adjust=(p,t)=>point(p.x+dx+(du-dx)*t,p.y+dy+(dv-dy)*t);
      const coords=e.points.map((p,i)=>adjust(p,i/(e.points.length-1)));
      const label=adjust(e.labelBox,e.labelAt);
      e.path.setAttribute('d',rounded(coords));
      e.label.setAttribute('transform','translate('+label.x+' '+label.y+')');
    }
  }
  return {plan,paint,focus};
}
