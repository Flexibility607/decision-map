// Render only delimited math. The source strings stay intact for both copy formats.
__MAP_TEX_ENGINE__
const texStart=/\$\$?|\\(?:\(|\[|begin\{((?:[bpvVB]?matrix|smallmatrix|cases|array|align(?:ed|at)?|gather(?:ed)?|equation|split)\*?)\})/g;
const eqSource=new WeakMap();
function typeset(node,source,display,wrap=false){
  // A fresh macro scope per expression prevents one field from changing another.
  const options={displayMode:display&&!wrap,wrap:wrap?'tex':'none',
    trust:false,throwOnError:true,maxExpand:800,maxSize:[12,250],macros:{}};
  // The host owns the doctype. Temml 0.14.1 disables render() in quirks
  // mode, but its parser still builds the same native MathML tree.
  if(document.compatMode==='CSS1Compat'){
    temml.render(source,node,options);
  }else{
    const tree=temml.__renderToMathMLTree(source,options);
    node.replaceChildren(tree.toNode());
  }
}
function appendText(parent,value){
  if(!temml||!/[\\$\n]/.test(value)){
    if(!String(value).includes('\n')){parent.append(document.createTextNode(value));return}
  }
  const plain=s=>{
    if(!s)return;
    const rows=s.split(/\r?\n/);
    for(const [i,row] of rows.entries()){
      if(i)parent.append(document.createElement('br'));
      parent.append(document.createTextNode(row.replace(/\\\$/g,'$')));
    }
  };
  if(!temml){plain(String(value));return}
  const s=String(value);
  const escaped=i=>{
    let slashes=0;
    while(i>0&&s[--i]==='\\')slashes++;
    return (slashes&1)!==0;
  };
  let begin=0,found;
  texStart.lastIndex=0;
  while((found=texStart.exec(s))){
    const [open,env]=found,i=found.index,start=texStart.lastIndex;
    if(escaped(i)||open==='$'&&/\s/.test(s[start]||''))continue;
    const close=env?'\\end{'+env+'}':open==='\\('?'\\)':open==='\\['?'\\]':open;
    let j=s.indexOf(close,start);
    while(j!==-1&&escaped(j))j=s.indexOf(close,j+close.length);
    if(j<0||open==='$'&&(/\s/.test(s[j-1])||s[j+1]==='$'||/\d/.test(s[j+1]||'')&&/^\d/.test(s[start])))continue;
    const end=j+close.length;
    const expr=(env?s.slice(i,end):s.slice(start,j)).trim();
    if(!expr)continue;
    const block=!!env||open==='$$'||open==='\\[';
    const span=document.createElement('span');
    span.className=block?'dm-math dm-display':'dm-math';
    plain(s.slice(begin,i));
    try{
      typeset(span,expr,block);
      eqSource.set(span,{expr,block});
    }catch{
      // Invalid math should remain legible without aborting other nodes.
      span.className='dm-tex-source';
      span.textContent=s.slice(i,end);
      span.dataset.tooltip='公式未能解析，已保留 LaTeX 原文';
    }
    parent.append(span);
    begin=texStart.lastIndex=end;
  }
  plain(s.slice(begin));
}
// Use untransformed CSS pixels. Panning and zooming must not change line breaks.
// Try a break at a mathematical operator before shrinking a wide indivisible row.
function sizeMath(scope){
  if(!temml)return;
  const all=Array.from(scope.querySelectorAll('.dm-math')).filter(n=>eqSource.has(n));
  const changed=all.filter(n=>n.clientWidth>0&&eqSource.get(n).width!==n.parentElement.clientWidth);
  for(const n of changed){
    const meta=eqSource.get(n);
    n.style.removeProperty('font-size');
    if(n.classList.contains('dm-wrap')){
      n.classList.remove('dm-wrap');typeset(n,meta.expr,meta.block);
    }
  }
  const wide=changed.filter(n=>n.scrollWidth>n.clientWidth+1);
  for(const n of wide){
    const meta=eqSource.get(n);
    try{
      typeset(n,meta.expr,meta.block,true);
      n.classList.add('dm-wrap');
    }catch{typeset(n,meta.expr,meta.block)}
  }
  // A centred row can overflow equally on both sides, while scrollWidth
  // reports only the right side. Compare widths at the same canvas scale.
  for(let pass=0;pass<2;pass++){
    const edits=[];
    for(const n of wide){
      if(n.scrollWidth<=n.clientWidth+1)continue;
      const box=n.getBoundingClientRect(),math=n.querySelector('math');
      const rows=math?[math,...math.children]:[];
      const widest=Math.max(box.width,...rows.map(r=>r.getBoundingClientRect().width));
      const ratio=Math.min(box.width/widest,n.clientWidth/n.scrollWidth);
      edits.push([n,parseFloat(getComputedStyle(n).fontSize)*ratio*.975]);
    }
    if(!edits.length)break;
    for(const [n,size] of edits)n.style.fontSize=Math.max(1,size)+'px';
  }
  for(const n of changed)eqSource.get(n).width=n.parentElement.clientWidth;
}
