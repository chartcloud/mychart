"use strict";
/* ---------- interaction ---------- */
const rel=e=>{const r=mainBox.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
function pt(e,noMag){
  const{x,y}=rel(e);let l=chart.timeScale().coordinateToLogical(x),p=candle.coordinateToPrice(y);
  if(l==null||p==null||!BARS.length)return null;
  if(S.mag&&!noMag&&!e.shiftKey){const i=Math.round(l),b=BARS[i];if(b){let best=null,bd=1e9;for(const v of[b.o,b.h,b.l,b.c]){const dd=Math.abs(Y(v)-y);if(dd<bd){bd=dd;best=v}}if(bd<40){l=i;p=best}}}
  return{t:lToT(l),p};
}
function dseg(px,py,x1,y1,x2,y2){const dx=x2-x1,dy=y2-y1,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((px-x1)*dx+(py-y1)*dy)/l)):0;return Math.hypot(px-x1-t*dx,py-y1-t*dy)}
function hit(x,y,tc){const TA=tc?26:8,TL=tc?18:5;
  for(let i=ANCH.length-1;i>=0;i--){const a=ANCH[i];if(Math.hypot(a.x-x,a.y-y)<TA)return{d:a.d,i:a.i}}
  for(let i=HITS.length-1;i>=0;i--){const[x1,y1,x2,y2,d]=HITS[i];if(dseg(x,y,x1,y1,x2,y2)<TL)return{d,i:-1}}
  return null;
}
function select(d){SEL=d;pbar()}
function commit(d){snap();DR.push(d);saveDR();tmp=null;setTool(null);select(d)}
function place(q){if(!tmp){tmp=newD(tool,[q,{...q}]);return}tmp.p[tmp.p.length-1]=q;if(tmp.p.length>=TOOLS[tmp.k].n)commit(tmp);else tmp.p.push({...q})}
let down=null,drag=null,grabbed=false;
cv.addEventListener('pointerdown',e=>{
  if(!tool||e.button>0)return;e.preventDefault();const q=pt(e);if(!q)return;down=rel(e);
  if(tool==='text'){askText(q);return}
  if(TOOLS[tool].n===1){commit(newD(tool,[q]));return}
  place(q);
});
let CHQ=null,CHR=0;
cv.addEventListener('pointermove',e=>{
  const q=pt(e);if(!q)return;if(tmp)tmp.p[tmp.p.length-1]=q;
  NEED=1;CHQ=q;if(!CHR)CHR=requestAnimationFrame(()=>{CHR=0;const i=Math.round(tToL(CHQ.t));if(BARS[i])chart.setCrosshairPosition(CHQ.p,BARS[i].t/1000,candle)});
});
cv.addEventListener('pointerleave',()=>chart.clearCrosshairPosition());
cv.addEventListener('pointerup',e=>{if(tmp&&down){const r=rel(e);if(Math.hypot(r.x-down.x,r.y-down.y)>8){const q=pt(e);if(q)place(q)}}down=null});
mainBox.addEventListener('pointerdown',e=>{
  if(tool||e.button>0||e.target.closest('#pbar,#txtIn,.ri'))return;
  const{x,y}=rel(e),h=x<W&&y<H&&!S.hide?hit(x,y,e.pointerType==='touch'):null;
  if(!h){if(SEL)select(null);if(x<W&&y<H){pan={x:e.clientX,y:e.clientY,was:AUTO};setAuto(false)}return}
  e.stopPropagation();e.preventDefault();grabbed=true;select(h.d);snap();
  drag={d:h.d,i:h.i,x,y,o:JSON.parse(JSON.stringify(h.d.p)),moved:false};
},true);
['mousedown','touchstart'].forEach(ev=>mainBox.addEventListener(ev,e=>{if(grabbed)e.stopPropagation()},true));
mainBox.addEventListener('pointermove',e=>{
  if(tool||drag||PD)return;const{x,y}=rel(e),h=x<W&&y<H&&!S.hide?hit(x,y):null;HOV=h?h.d:null;mainBox.classList.toggle('grab',!!h);
},true);
addEventListener('pointermove',e=>{
  if(!drag)return;e.preventDefault();drag.moved=true;
  if(drag.i>=0){const q=pt(e);if(q)drag.d.p[drag.i]=q;return}
  const r=rel(e),dx=r.x-drag.x,dy=r.y-drag.y;
  drag.d.p=drag.o.map(q=>{const l=chart.timeScale().coordinateToLogical(X(q.t)+dx),p=candle.coordinateToPrice(Y(q.p)+dy);return{t:l==null?q.t:lToT(l),p:p==null?q.p:p}});
});
/* free drag: chart moves up/down too; a click or sideways-only drag keeps auto scale */
let AUTO=true,pan=null;
function setAuto(v){AUTO=v;chart.priceScale('right').applyOptions({autoScale:v});$('#auto').classList.toggle('on',v)}
addEventListener('pointerup',e=>{if(pan){if(pan.was&&Math.abs(e.clientY-pan.y)<5)setAuto(true);pan=null}});
mainBox.addEventListener('dblclick',e=>{if(!tool&&!e.target.closest('.ri,#pbar'))setAuto(true)});
/* click an indicator line or its legend row */
function openInd(k){OPEN[k]=true;drawer();$('#drawer').classList.add('open');const s=$(`#drawer [data-sec="${k}"]`);if(s)s.scrollIntoView({block:'nearest'})}
function indAct(a,k){
  if(a==='set'){openInd(k);return}
  if(a==='eye')S.hid[k]=!S.hid[k];
  if(a==='del'){S.hid[k]=false;setPath(k==='fbb'||k==='vol'?'I.'+k:'I.'+k+'.on',false);save('ind',IND);drawer();calc()}
  saveS();styles();
}
document.addEventListener('click',e=>{const b=e.target.closest('.ri [data-a]');if(b){indAct(b.dataset.a,b.dataset.k);return}
  const r=e.target.closest('.ri');if(r)openInd(r.dataset.k)});
document.addEventListener('pointerdown',e=>{if(e.target.closest('.ri'))e.stopPropagation()},true);
chart.subscribeClick(p=>{
  if(tool||!p.point||!p.time)return;const i=IDX.get(p.time);if(i==null)return;const y=p.point.y,c=[];
  if(IND.fbb&&!S.hid.fbb&&FB&&FB.basis[i]!=null){c.push(['fbb',FB.basis[i]]);LV.forEach(lv=>{c.push(['fbb',FB.basis[i]+lv*FB.dev[i]],['fbb',FB.basis[i]-lv*FB.dev[i]])})}
  [['ema1',E1],['ema2',E2],['sma',SM]].forEach(([k,a])=>{if(IND[k].on&&!S.hid[k])c.push([k,a[i]])});
  if(BB&&!S.hid.bb)c.push(['bb',BB.m[i]],['bb',BB.u[i]],['bb',BB.l[i]]);
  if(IND.vwap.on&&!S.hid.vwap)c.push(['vwap',VW[i]]);
  if(ST&&!S.hid.st)c.push(['st',ST.val[i]]);
  if(DC&&!S.hid.dc)c.push(['dc',DC.u[i]],['dc',DC.m[i]],['dc',DC.l[i]]);
  let best=null,bd=6;for(const[k,v]of c){if(v==null)continue;const d=Math.abs(Y(v)-y);if(d<bd){bd=d;best=k}}
  if(best)openInd(best);
});
addEventListener('pointerup',()=>{if(drag){if(drag.moved)saveDR();else HIST.pop();drag=null}setTimeout(()=>grabbed=false)});
function askText(q,d){
  const inp=$('#txtIn');inp.style.left=X(q.t)+'px';inp.style.top=(Y(q.p)-26)+'px';inp.value=d?d.s:'';inp.classList.add('open');setTimeout(()=>inp.focus());
  const close=()=>{inp.onkeydown=inp.onblur=null;inp.classList.remove('open')};
  const done=()=>{close();const s=inp.value.trim();if(d){if(s){snap();d.s=s;saveDR()}}else if(s)commit(Object.assign(newD('text',[q]),{s}));else setTool(null)};
  inp.onkeydown=e=>{if(e.key==='Enter')done();if(e.key==='Escape'){close();setTool(null)}};inp.onblur=done;
}
function undo(){if(!HIST.length)return;DR=JSON.parse(HIST.pop());saveDR();select(null)}
function del(d){snap();DR.splice(DR.indexOf(d),1);saveDR();select(null)}
