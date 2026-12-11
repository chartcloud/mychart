"use strict";
/* ---------- canvas helpers ---------- */
const cv=$('#cv'),cx=cv.getContext('2d'),mainBox=$('#mainBox');
let W=0,H=0,CUR=null,HITS=[],ANCH=[],AX=[];
function sizeCv(){const r=mainBox.getBoundingClientRect(),d=window.devicePixelRatio||1;cv.width=r.width*d;cv.height=r.height*d;cv.style.width=r.width+'px';cv.style.height=r.height+'px';cx.setTransform(d,0,0,d,0,0)}
new ResizeObserver(sizeCv).observe(mainBox);
function tToL(t){const T=BARS,n=T.length;if(!n)return 0;
  if(t<=T[0].t)return (t-T[0].t)/IV;if(t>=T[n-1].t)return n-1+(t-T[n-1].t)/IV;
  let lo=0,hi=n-1;while(hi-lo>1){const m=(lo+hi)>>1;if(T[m].t<=t)lo=m;else hi=m}return lo+(t-T[lo].t)/(T[hi].t-T[lo].t)}
function lToT(l){const n=BARS.length;if(l<=0)return BARS[0].t+l*IV;if(l>=n-1)return BARS[n-1].t+(l-(n-1))*IV;const i=Math.floor(l);return BARS[i].t+(l-i)*(BARS[i+1].t-BARS[i].t)}
const XL=l=>chart.timeScale().logicalToCoordinate(l),X=t=>XL(tToL(t)),Y=p=>candle.priceToCoordinate(p);
const F11='11px '+FF,F12='12px '+FF,F11B='600 11px '+FF;
const FCOL={0:'#787b86',0.236:'#f23645',0.25:'#f23645',0.382:'#ff9800',0.5:'#4caf50',0.618:'#089981',0.75:'#00bcd4',0.786:'#00bcd4',1:'#787b86',1.272:'#2962ff',1.382:'#2962ff',1.618:'#2962ff',2:'#9c27b0',2.382:'#9c27b0',2.618:'#f23645',3:'#ff9800',3.618:'#9c27b0',4.236:'#e91e63'};

const FIB0={tl:1,tc:'#787b86',ls:'solid',lw:1,ext:'none',one:0,bg:0,bga:.2,rev:0,pr:1,pc:0,lh:'right',lv_:'top',fz:12,
 lv:[[0,1,'#787b86'],[0.236,1,'#2962ff'],[0.382,0,'#2962ff'],[0.5,1,'#2962ff'],[0.618,0,'#2962ff'],[0.786,1,'#f23645'],[1,1,'#089981'],[1.618,1,'#f23645'],
  [2.618,1,'#f23645'],[3.618,1,'#089981'],[1.236,1,'#2962ff'],[0.702,0,'#787b86'],[2.236,1,'#2962ff'],[3.887,1,'#089981'],[2,1,'#089981'],[3,1,'#089981'],
  [3.236,1,'#2962ff'],[0.559,0,'#787b86'],[0.887,0,'#f23645'],[4.236,1,'#089981'],[0.146,1,'#787b86'],[4.618,1,'#787b86'],[4,1,'#089981']].map(a=>({v:a[0],on:!!a[1],c:a[2]}))};
let _fd=null;
function fibDef(){if(_fd)return _fd;let u=null;try{u=JSON.parse(localStorage.getItem('dr__fibdef'))}catch(e){}return _fd=Object.assign({},FIB0,u||{})}
const fibCfg=d=>d.fs?Object.assign({},fibDef(),d.fs):fibDef();
let _fpos=null,_fmin=false;
function fibDlg(d){
  const old=document.getElementById('fibdlg');if(old){const same=old._d===d;old.remove();if(same)return}
  const f=JSON.parse(JSON.stringify(fibCfg(d)));
  if(!document.getElementById('fibcss')){const c=document.createElement('style');c.id='fibcss';c.textContent=
   '#fibdlg{position:absolute;top:58px;left:50%;transform:translateX(-50%);z-index:31;width:min(430px,calc(100% - 16px));max-height:calc(100% - 68px);display:flex;flex-direction:column;box-sizing:border-box;padding:8px;border-radius:12px;background:rgba(14,15,18,.94);color:#e7e7ea;border:1px solid rgba(255,255,255,.1);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 12px 32px rgba(0,0,0,.45);font-size:12px}'+
   '#fibdlg .fh{flex:none;display:flex;align-items:center;gap:6px;margin-bottom:6px}#fibdlg .fh{touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none}#fibdlg .fh:active{cursor:grabbing}#fibdlg.min{width:auto!important;padding:6px 8px}#fibdlg.min .fb{display:none}#fibdlg.min .fh{margin:0}#fibdlg .fh b{flex:1;font-weight:600;font-size:12.5px}'+
   '#fibdlg button{height:26px;padding:0 10px;border-radius:7px;border:1px solid rgba(255,255,255,.12);background:#16181d;color:inherit;cursor:pointer;font-size:12px}#fibdlg button.x{width:26px;padding:0;font-size:15px;line-height:1}'+
   '#fibdlg .fb{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}'+
   '#fibdlg .fg{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:4px}'+
   '#fibdlg .lv{display:flex;align-items:center;gap:5px;height:26px;padding:0 6px;border-radius:7px;background:#16181d}'+
   '#fibdlg .lv input[type=number]{width:100%;min-width:0;height:22px;background:transparent;border:0;color:inherit;font-size:12px;padding:0;outline:0;-moz-appearance:textfield}'+
   '#fibdlg input[type=checkbox]{width:15px;height:15px;margin:0;flex:none;accent-color:#fff}'+
   '#fibdlg input[type=color]{-webkit-appearance:none;appearance:none;width:18px;height:18px;padding:0;border:0;border-radius:50%;background:none;flex:none;cursor:pointer;box-shadow:0 0 0 1px rgba(255,255,255,.25)}'+
   '#fibdlg input[type=color]::-webkit-color-swatch-wrapper{padding:0}#fibdlg input[type=color]::-webkit-color-swatch{border:0;border-radius:50%}#fibdlg input[type=color]::-moz-color-swatch{border:0;border-radius:50%}'+
   '#fibdlg details{margin-top:6px}#fibdlg summary{cursor:pointer;height:26px;display:flex;align-items:center;color:#a2a6af;list-style:none}#fibdlg summary::-webkit-details-marker{display:none}#fibdlg summary:before{content:"›";display:inline-block;width:12px;transition:transform .15s}#fibdlg details[open] summary:before{transform:rotate(90deg)}'+
   '#fibdlg .fo{display:flex;flex-wrap:wrap;gap:6px}#fibdlg .o{display:flex;align-items:center;gap:6px;height:28px;padding:0 8px;border-radius:7px;background:#16181d;white-space:nowrap}'+
   '#fibdlg select{height:22px;background:#0e0f12;border:1px solid rgba(255,255,255,.12);border-radius:5px;color:inherit;font-size:12px;padding:0 2px}#fibdlg input[type=range]{width:64px;accent-color:#fff}';
   document.head.appendChild(c)}
  const sel=(id,o,v)=>`<select id="${id}">`+o.map(([k,t])=>`<option value="${k}"${String(k)===String(v)?' selected':''}>${t}</option>`).join('')+'</select>';
  const chk=(id,v)=>`<input type="checkbox" id="${id}"${v?' checked':''}>`;
  const m=document.createElement('div');m.id='fibdlg';m._d=d;
  m.innerHTML=`<div class="fh"><b>⠿ Fib levels</b><button id="f_def" title="Use these settings for every new Fib drawing">Default</button><button class="x" id="f_min" title="Collapse / expand">–</button><button class="x" id="f_x" title="Close">×</button></div>
  <div class="fb"><div class="fg">${f.lv.map((q,i)=>`<label class="lv">${chk('lo'+i,q.on)}<input type="number" step="any" id="lv${i}" value="${q.v}"><input type="color" id="lc${i}" value="${q.c}"></label>`).join('')}</div>
  <details><summary>More options</summary><div class="fo">
   <label class="o">Extend ${sel('f_ext',[['none','None'],['left','Left'],['right','Right'],['both','Both']],f.ext)}</label>
   <label class="o">Line ${sel('f_ls',[['solid','Solid'],['dash','Dashed'],['dot','Dotted']],f.ls)}${sel('f_lw',[[1,'1px'],[2,'2px'],[3,'3px'],[4,'4px']],f.lw)}</label>
   <label class="o">Trend line ${chk('f_tl',f.tl)}<input type="color" id="f_tc" value="${f.tc}"></label>
   <label class="o">One color ${chk('f_one',f.one)}</label>
   <label class="o">Background ${chk('f_bg',f.bg)}<input type="range" id="f_bga" min="0.05" max="0.6" step="0.05" value="${f.bga}"></label>
   <label class="o">Reverse ${chk('f_rev',f.rev)}</label>
   <label class="o">Prices ${chk('f_pr',f.pr)}</label>
   <label class="o">Show ${sel('f_pc',[['val','Values'],['pct','Percents']],f.pc?'pct':'val')}</label>
   <label class="o">Labels ${sel('f_lh',[['left','Left'],['center','Center'],['right','Right']],f.lh)}${sel('f_lvv',[['top','Top'],['middle','Middle'],['bottom','Bottom']],f.lv_)}</label>
   <label class="o">Font ${sel('f_fz',[10,11,12,13,14,16,18].map(x=>[x,x]),f.fz)}</label>
  </div></details></div>`;
  $('#mainBox').appendChild(m);
  {const pb=$('#pbar'),mw=$('#mainBox').clientWidth-16;if(pb&&pb.offsetWidth)m.style.width=Math.max(Math.min(320,mw),Math.min(pb.offsetWidth,mw))+'px'}
  const g=id=>m.querySelector('#'+id),mb=$('#mainBox');
  const place=(l,t)=>{l=Math.max(0,Math.min(l,mb.clientWidth-m.offsetWidth));t=Math.max(0,Math.min(t,mb.clientHeight-40));m.style.transform='none';m.style.left=l+'px';m.style.top=t+'px';m.style.maxHeight='calc(100% - '+(t+8)+'px)';_fpos={l,t}};
  const setMin=v=>{_fmin=v;m.classList.toggle('min',v);g('f_min').textContent=v?'+':'–';if(_fpos)place(_fpos.l,_fpos.t)};
  if(_fmin)setMin(true);else if(_fpos)place(_fpos.l,_fpos.t);
  g('f_min').onclick=()=>setMin(!_fmin);
  {let dg=null;const h=m.querySelector('.fh');
   h.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;const r=m.getBoundingClientRect(),b=mb.getBoundingClientRect();dg={dx:e.clientX-r.left,dy:e.clientY-r.top,bx:b.left,by:b.top};try{h.setPointerCapture(e.pointerId)}catch(_){}e.preventDefault()});
   let fr=0,fe=null;h.addEventListener('pointermove',e=>{if(!dg)return;fe=e;if(!fr)fr=requestAnimationFrame(()=>{fr=0;if(dg&&fe)place(fe.clientX-dg.bx-dg.dx,fe.clientY-dg.by-dg.dy)})});
   const up=()=>{dg=null};h.addEventListener('pointerup',up);h.addEventListener('pointercancel',up)}
  const read=()=>{const o=JSON.parse(JSON.stringify(f));o.tl=g('f_tl').checked;o.tc=g('f_tc').value;o.ls=g('f_ls').value;o.lw=+g('f_lw').value;o.ext=g('f_ext').value;
    o.one=g('f_one').checked;o.bg=g('f_bg').checked;o.bga=+g('f_bga').value;o.rev=g('f_rev').checked;o.pr=g('f_pr').checked;o.pc=g('f_pc').value==='pct';
    o.lh=g('f_lh').value;o.lv_=g('f_lvv').value;o.fz=+g('f_fz').value;
    o.lv=f.lv.map((q,i)=>({on:g('lo'+i).checked,v:parseFloat(g('lv'+i).value),c:g('lc'+i).value})).filter(q=>isFinite(q.v));return o};
  let snapped=false,tm=0;
  const apply=()=>{if(!snapped){snapped=true;snap()}d.fs=read();NEED=1;clearTimeout(tm);tm=setTimeout(saveDR,250)};
  m.addEventListener('input',apply);m.addEventListener('change',apply);
  const close=()=>{clearTimeout(tm);if(snapped)saveDR();document.removeEventListener('keydown',esc);m.remove()};
  const esc=e=>{if(e.key==='Escape')close()};document.addEventListener('keydown',esc);
  m.addEventListener('keydown',e=>e.stopPropagation());
  g('f_x').onclick=close;
  g('f_def').onclick=()=>{const o=read();try{localStorage.setItem('dr__fibdef',JSON.stringify(o));window.cloudDirty&&window.cloudDirty()}catch(e){}_fd=null;if(!snapped){snapped=true;snap()}d.fs=o;NEED=1;saveDR();g('f_def').textContent='Saved ✓';setTimeout(()=>{const b=document.getElementById('f_def');if(b)b.textContent='Default'},1200)};
}
$('#pbar').addEventListener('click',e=>{if(e.target.closest('[data-fib]')&&SEL&&(SEL.k==='fibret'||SEL.k==='fibext'))fibDlg(SEL)});
const FC=lv=>FCOL[lv]||'#787b86';
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2}),dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const lineY=(a,b,x)=>b.x===a.x?a.y:a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x);
function seg(x1,y1,x2,y2){cx.beginPath();cx.moveTo(x1,y1);cx.lineTo(x2,y2);cx.stroke();if(CUR)HITS.push([x1,y1,x2,y2,CUR])}
const L=(a,b)=>seg(a.x,a.y,b.x,b.y);
function ray(a,b,back){const dx=b.x-a.x,dy=b.y-a.y,k=5000/(Math.hypot(dx,dy)||1);seg(back?a.x-dx*k:a.x,back?a.y-dy*k:a.y,b.x+dx*k,b.y+dy*k)}
function arcHit(x,y,r,a0,a1,ccw){if(!CUR||!isFinite(r)||r<1)return;let sw=ccw?-(((a0-a1)%(2*Math.PI))+2*Math.PI)%(2*Math.PI):((a1-a0)%(2*Math.PI)+2*Math.PI)%(2*Math.PI);if(Math.abs(a1-a0)>=2*Math.PI-1e-6)sw=2*Math.PI;
  const n=Math.max(8,Math.min(120,Math.ceil(Math.abs(sw)*r/14)));let px=x+r*Math.cos(a0),py=y+r*Math.sin(a0);
  for(let i=1;i<=n;i++){const a=a0+sw*i/n,qx=x+r*Math.cos(a),qy=y+r*Math.sin(a);HITS.push([px,py,qx,qy,CUR]);px=qx;py=qy}}
const dash=on=>cx.setLineDash(on?[5,4]:[]);
const poly=P=>{for(let i=1;i<P.length;i++)L(P[i-1],P[i])};
function fillP(P,al,col){cx.save();cx.globalAlpha=al;cx.fillStyle=col||cx.strokeStyle;cx.beginPath();P.forEach((p,i)=>i?cx.lineTo(p.x,p.y):cx.moveTo(p.x,p.y));cx.closePath();cx.fill();cx.restore()}
function txt(s,x,y,o={}){cx.fillStyle=o.col||cx.strokeStyle;cx.font=o.f||F11;cx.textAlign=o.al||'left';cx.textBaseline=o.bl||'middle';cx.fillText(String(s),x,y)}
function rr(x,y,w,h,r){cx.beginPath();cx.moveTo(x+r,y);cx.arcTo(x+w,y,x+w,y+h,r);cx.arcTo(x+w,y+h,x,y+h,r);cx.arcTo(x,y+h,x,y,r);cx.arcTo(x,y,x+w,y,r);cx.closePath()}
function pill(s,x,y,col){cx.font=F11B;const w=cx.measureText(s).width+10;cx.fillStyle=col;rr(x-w/2,y-9,w,18,4);cx.fill();txt(s,x,y+.5,{col:'#fff',al:'center',f:F11B})}
function card(lines,x,y,col,center){cx.font=F12;const w=Math.max(...lines.map(s=>cx.measureText(s).width))+16,h=lines.length*16+10;if(center)x-=w/2;
  x=Math.max(4,Math.min(x,W-w-4));y=Math.max(4,Math.min(y,H-h-4));cx.save();cx.globalAlpha=.92;cx.fillStyle=col;rr(x,y,w,h,5);cx.fill();cx.restore();
  lines.forEach((s,i)=>txt(s,x+8,y+13+i*16,{col:'#fff',f:F12}))}
function arrowHead(a,b){const an=Math.atan2(b.y-a.y,b.x-a.x),s=9;cx.beginPath();cx.moveTo(b.x-s*Math.cos(an-0.45),b.y-s*Math.sin(an-0.45));cx.lineTo(b.x,b.y);cx.lineTo(b.x-s*Math.cos(an+0.45),b.y-s*Math.sin(an+0.45));cx.stroke()}
function plabels(P,lb,col){P.forEach((p,i)=>{if(!lb[i])return;const a=P[i-1]||P[i+1],b=P[i+1]||P[i-1];if(!a){pill(lb[i],p.x,p.y-16,col);return}const up=p.y<=(a.y+b.y)/2;pill(lb[i],p.x,up?p.y-16:p.y+16,col)})}
function rt(a,b,v,col){if(!isFinite(v))return;const m=mid(a,b);pill(v.toFixed(3),m.x,m.y,col)}
const dur=ms=>{const m=Math.abs(ms)/6e4;return m<60?Math.round(m)+'m':m<2880?Math.round(m/60)+'h':Math.round(m/1440)+'d'};
const bars=(a,b)=>Math.round(tToL(b.t)-tToL(a.t));
const vline=(x,col,lb)=>{cx.strokeStyle=col;seg(x,0,x,H);if(lb!=null)txt(lb,x+4,12,{col})};
function fork(P,m){const[a,b,c]=P,M=mid(b,c),O=m===1?{x:a.x,y:(a.y+b.y)/2}:m===2?mid(a,b):m===3?mid(a,c):a,v={x:M.x-O.x,y:M.y-O.y},k=5000/(Math.hypot(v.x,v.y)||1);
  const far=p=>({x:p.x+v.x*k,y:p.y+v.y*k});fillP([b,far(b),far(c),c],.07);
  if(m){dash(1);L(a,O);dash(0)}ray(O,M);ray(b,{x:b.x+v.x,y:b.y+v.y});ray(c,{x:c.x+v.x,y:c.y+v.y});L(b,c)}
function gsq(A,B){fillP([A,{x:B.x,y:A.y},B,{x:A.x,y:B.y}],.05);
  seg(A.x,A.y,B.x,A.y);seg(B.x,A.y,B.x,B.y);seg(B.x,B.y,A.x,B.y);seg(A.x,B.y,A.x,A.y);
  const c=cx.strokeStyle;[.25,.5,.75].forEach(k=>{cx.strokeStyle='#9598a1';dash(1);const y=A.y+(B.y-A.y)*k,x=A.x+(B.x-A.x)*k;seg(A.x,y,B.x,y);seg(x,A.y,x,B.y);dash(0);
    cx.strokeStyle=FC(k);L(A,{x:B.x,y:A.y+(B.y-A.y)*k});L(A,{x:A.x+(B.x-A.x)*k,y:B.y})});
  cx.strokeStyle=c;L(A,B);L({x:A.x,y:B.y},{x:B.x,y:A.y})}
function xabcd(P,d,cyp){const[x,a,b,c,e]=P,[X_,A,B,C,D]=d.p.map(q=>q.p),r=(u,v)=>Math.abs(u)/Math.abs(v);
  fillP([x,a,b],.12);fillP([b,c,e],.12);poly(P);dash(1);L(x,b);L(a,c);L(b,e);L(x,e);dash(0);
  rt(x,b,r(A-B,X_-A),d.c);rt(a,c,r(C-B,B-A),d.c);rt(b,e,r(D-C,C-B),d.c);rt(x,e,cyp?r(D-C,X_-C):r(A-D,X_-A),d.c)}

const R={
 trend(P){L(P[0],P[1])},
 ray(P){ray(P[0],P[1])},
 ext(P){ray(P[0],P[1],1)},
 arrow(P){L(P[0],P[1]);arrowHead(P[0],P[1])},
 info(P,d){const[A,B]=P,[a,b]=d.p,dp=b.p-a.p,an=Math.atan2(A.y-B.y,B.x-A.x)*180/Math.PI;L(A,B);
  card([`${dp>=0?'+':''}${fmt(dp)} (${(dp/a.p*100).toFixed(2)}%)`,`${bars(a,b)} bars · ${dur(b.t-a.t)}`,`${an.toFixed(1)}°`],B.x+10,B.y+8,d.c)},
 angle(P,d){const[a,b]=P,an=Math.atan2(a.y-b.y,b.x-a.x);L(a,b);dash(1);seg(a.x,a.y,a.x+Math.max(dist(a,b),40),a.y);dash(0);
  cx.beginPath();cx.arc(a.x,a.y,28,0,-an,an>0);cx.stroke();txt((an*180/Math.PI).toFixed(1)+'°',a.x+34,a.y+(an>0?-8:12),{col:d.c,f:F11B})},
 hline(P,d){seg(0,P[0].y,W,P[0].y);AX.push([P[0].y,d.p[0].p,d.c])},
 hray(P,d){seg(P[0].x,P[0].y,W,P[0].y);AX.push([P[0].y,d.p[0].p,d.c])},
 vline(P){seg(P[0].x,0,P[0].x,H)},
 cross(P,d){seg(0,P[0].y,W,P[0].y);seg(P[0].x,0,P[0].x,H);AX.push([P[0].y,d.p[0].p,d.c])},
 pchan(P){const[a,b,c]=P,dy=c.y-lineY(a,b,c.x),a2={x:a.x,y:a.y+dy},b2={x:b.x,y:b.y+dy};fillP([a,b,b2,a2],.1);L(a,b);L(a2,b2);dash(1);seg(a.x,a.y+dy/2,b.x,b.y+dy/2);dash(0)},
 regr(P,d){let l0=tToL(d.p[0].t),l1=tToL(d.p[1].t);if(l0>l1)[l0,l1]=[l1,l0];const i0=Math.max(0,Math.round(l0)),i1=Math.min(BARS.length-1,Math.round(l1));
  if(i1-i0<2){L(P[0],P[1]);return}let n=i1-i0+1,sx=0,sy=0,sxx=0,sxy=0;for(let i=i0;i<=i1;i++){const y=BARS[i].c;sx+=i;sy+=y;sxx+=i*i;sxy+=i*y}
  const sl=(n*sxy-sx*sy)/(n*sxx-sx*sx),ic=(sy-sl*sx)/n;let ss=0;for(let i=i0;i<=i1;i++)ss+=(BARS[i].c-ic-sl*i)**2;const sd=2*Math.sqrt(ss/n);
  const q=(i,o)=>({x:XL(i),y:Y(ic+sl*i+o)}),u0=q(i0,sd),u1=q(i1,sd),d0=q(i0,-sd),d1=q(i1,-sd);fillP([u0,u1,d1,d0],.08);L(u0,u1);L(d0,d1);dash(1);L(q(i0,0),q(i1,0));dash(0)},
 flat(P){const[a,b,c]=P,a2={x:a.x,y:c.y},b2={x:b.x,y:c.y};fillP([a,b,b2,a2],.1);L(a,b);L(a2,b2)},
 disj(P){const[a,b,c]=P,a2={x:a.x,y:c.y},b2={x:b.x,y:c.y-(b.y-a.y)};fillP([a,b,b2,a2],.1);L(a,b);L(a2,b2)},
 pf(P){fork(P,0)},schiff(P){fork(P,1)},mschiff(P){fork(P,2)},ipf(P){fork(P,3)},
 fibret(P,d){const[A,B]=P,[a,b]=d.p,f=fibCfg(d),xl0=Math.min(A.x,B.x),xr0=Math.max(A.x,B.x),xl=(f.ext==='left'||f.ext==='both')?0:xl0,xr=(f.ext==='right'||f.ext==='both')?W:xr0;
  if(f.tl){cx.strokeStyle=f.tc;dash(1);L(A,B);dash(0)}
  const LV=f.lv.filter(q=>q.on&&isFinite(q.v)).sort((x,y)=>x.v-y.v);let py=null;
  LV.forEach(q=>{const p=f.rev?a.p+(b.p-a.p)*q.v:b.p+(a.p-b.p)*q.v,y=Y(p),col=f.one?d.c:q.c;
   if(f.bg&&py!=null)fillP([{x:xl,y:py},{x:xr,y:py},{x:xr,y},{x:xl,y}],f.bga,col);
   py=y;cx.strokeStyle=col;cx.lineWidth=f.lw;cx.setLineDash(f.ls==='dash'?[6,4]:f.ls==='dot'?[1.5,3]:[]);seg(xl,y,xr,y);cx.setLineDash([]);
   const t=(f.pc?+(q.v*100).toFixed(1)+'%':q.v)+(f.pr?` (${fmt(p)})`:''),al=f.lh,tx=al==='left'?xl+4:al==='center'?(xl+xr)/2:xr-4,ty=f.lv_==='top'?y-8:f.lv_==='bottom'?y+8:y;
   txt(t,tx,ty,{al,col,f:f.fz+'px '+FF})})},
 fibext(P,d){const[A,B,C]=P,[a,b,c]=d.p,f=fibCfg(d),xl0=C.x,xr0=C.x+Math.max(80,Math.abs(B.x-A.x)),xl=(f.ext==='left'||f.ext==='both')?0:xl0,xr=(f.ext==='right'||f.ext==='both')?W:xr0;
  if(f.tl){cx.strokeStyle=f.tc;dash(1);L(A,B);L(B,C);dash(0)}
  const LV=f.lv.filter(q=>q.on&&isFinite(q.v)).sort((x,y)=>x.v-y.v);let py=null;
  LV.forEach(q=>{const p=f.rev?c.p-(b.p-a.p)*q.v:c.p+(b.p-a.p)*q.v,y=Y(p),col=f.one?d.c:q.c;
   if(f.bg&&py!=null)fillP([{x:xl,y:py},{x:xr,y:py},{x:xr,y},{x:xl,y}],f.bga,col);
   py=y;cx.strokeStyle=col;cx.lineWidth=f.lw;cx.setLineDash(f.ls==='dash'?[6,4]:f.ls==='dot'?[1.5,3]:[]);seg(xl,y,xr,y);cx.setLineDash([]);
   const t=(f.pc?+(q.v*100).toFixed(1)+'%':q.v)+(f.pr?` (${fmt(p)})`:''),al=f.lh,tx=al==='left'?xl+4:al==='center'?(xl+xr)/2:xr-4,ty=f.lv_==='top'?y-8:f.lv_==='bottom'?y+8:y;
   txt(t,tx,ty,{al,col,f:f.fz+'px '+FF})})},
 fibchan(P){const[a,b,c]=P,dy=c.y-lineY(a,b,c.x);[0,0.236,0.382,0.5,0.618,0.786,1,1.618].forEach(lv=>{const col=FC(lv),a2={x:a.x,y:a.y+dy*lv};cx.strokeStyle=col;ray(a2,{x:b.x,y:b.y+dy*lv});txt(lv,a2.x-6,a2.y,{al:'right',col})})},
 fibtz(P,d){const l0=tToL(d.p[0].t),u=tToL(d.p[1].t)-l0;[0,1,2,3,5,8,13,21,34,55,89].forEach(f=>{const x=XL(l0+u*f);if(x!=null)vline(x,d.c,f)})},
 fibfan(P,d){const[A,B]=P;cx.save();cx.strokeStyle='#9598a1';dash(1);cx.strokeRect(Math.min(A.x,B.x),Math.min(A.y,B.y),Math.abs(B.x-A.x),Math.abs(B.y-A.y));cx.restore();
  [0.25,0.382,0.5,0.618,0.75].forEach(k=>{cx.strokeStyle=FC(k);ray(A,{x:B.x,y:A.y+(B.y-A.y)*k});ray(A,{x:A.x+(B.x-A.x)*k,y:B.y})});cx.strokeStyle=d.c;ray(A,B)},
 fibtime(P,d){const[la,lb,lc]=d.p.map(q=>tToL(q.t)),u=lb-la;dash(1);poly(P);dash(0);
  [0,0.382,0.5,0.618,1,1.382,1.618,2,2.382,2.618,3].forEach(lv=>{const x=XL(lc+u*lv);if(x!=null)vline(x,FC(lv),lv)})},
 fibcirc(P){const[A,B]=P,C=mid(A,B),r=dist(A,B)/2;dash(1);L(A,B);dash(0);[0.236,0.382,0.5,0.618,0.786,1,1.618,2.618].forEach(lv=>{cx.strokeStyle=FC(lv);cx.beginPath();cx.arc(C.x,C.y,r*lv,0,7);cx.stroke();arcHit(C.x,C.y,r*lv,0,2*Math.PI)})},
 fibspiral(P){const[A,B]=P,r0=dist(A,B),t0=Math.atan2(B.y-A.y,B.x-A.x);cx.beginPath();
  let sp=null;for(let k=-96;k<=64;k++){const th=t0+k*Math.PI/32,r=r0*Math.pow(1.618034,k/16),x=A.x+r*Math.cos(th),y=A.y+r*Math.sin(th);k===-96?cx.moveTo(x,y):cx.lineTo(x,y);if(CUR&&sp&&isFinite(x)&&isFinite(y))HITS.push([sp[0],sp[1],x,y,CUR]);sp=[x,y]}cx.stroke();dash(1);L(A,B);dash(0)},
 fibarcs(P){const[A,B]=P,r=dist(A,B),up=A.y<B.y;dash(1);L(A,B);dash(0);[0.236,0.382,0.5,0.618,0.786,1].forEach(lv=>{cx.strokeStyle=FC(lv);cx.beginPath();cx.arc(B.x,B.y,r*lv,up?Math.PI:0,up?2*Math.PI:Math.PI);cx.stroke();arcHit(B.x,B.y,r*lv,up?Math.PI:0,up?2*Math.PI:Math.PI)})},
 fibwedge(P){const[A,B,C]=P,r=dist(A,B),a1=Math.atan2(B.y-A.y,B.x-A.x),a2=Math.atan2(C.y-A.y,C.x-A.x);let dd=a2-a1;while(dd>Math.PI)dd-=2*Math.PI;while(dd<-Math.PI)dd+=2*Math.PI;const ccw=dd<0;
  cx.save();cx.globalAlpha=.07;cx.fillStyle=cx.strokeStyle;cx.beginPath();cx.moveTo(A.x,A.y);cx.arc(A.x,A.y,r,a1,a2,ccw);cx.closePath();cx.fill();cx.restore();
  L(A,B);seg(A.x,A.y,A.x+r*Math.cos(a2),A.y+r*Math.sin(a2));[0.236,0.382,0.5,0.618,0.786,1].forEach(lv=>{cx.strokeStyle=FC(lv);cx.beginPath();cx.arc(A.x,A.y,r*lv,a1,a2,ccw);cx.stroke();arcHit(A.x,A.y,r*lv,a1,a2,ccw)})},
 pitchfan(P,d){const[A,B,C]=P;[0,0.25,0.382,0.5,0.618,0.75,1].forEach(lv=>{cx.strokeStyle=FC(lv);ray(A,{x:B.x+(C.x-B.x)*lv,y:B.y+(C.y-B.y)*lv})});cx.strokeStyle=d.c;L(B,C)},
 gannbox(P){const[A,B]=P;fillP([A,{x:B.x,y:A.y},B,{x:A.x,y:B.y}],.05);
  [0,0.25,0.382,0.5,0.618,0.75,1].forEach(k=>{const col=FC(k),y=A.y+(B.y-A.y)*k,x=A.x+(B.x-A.x)*k;cx.strokeStyle=col;seg(A.x,y,B.x,y);seg(x,A.y,x,B.y);
   txt(k,Math.min(A.x,B.x)-6,y,{al:'right',col});txt(k,x,Math.min(A.y,B.y)-8,{al:'center',col})});dash(1);cx.strokeStyle='#9598a1';L(A,B);L({x:A.x,y:B.y},{x:B.x,y:A.y});dash(0)},
 gannsq(P){gsq(P[0],P[1])},
 gannsqfix(P){const[A,B]=P,s=Math.abs(B.x-A.x);gsq(A,{x:B.x,y:A.y+(B.y>=A.y?1:-1)*s})},
 gannfan(P,d){const[A,B]=P,dx=B.x-A.x,dy=B.y-A.y,cols=['#f23645','#ff9800','#4caf50','#089981','#2962ff','#089981','#4caf50','#ff9800','#f23645'];
  [[1,8],[1,4],[1,3],[1,2],[1,1],[2,1],[3,1],[4,1],[8,1]].forEach(([p,t],j)=>{const q={x:A.x+dx,y:A.y+dy*p/t},m=Math.hypot(q.x-A.x,q.y-A.y)||1;cx.strokeStyle=cols[j];ray(A,q);
   txt(`${p}/${t}`,A.x+(q.x-A.x)/m*140,A.y+(q.y-A.y)/m*140,{col:cols[j],f:F11B})})},
 xabcd(P,d){xabcd(P,d,0)},cypher(P,d){xabcd(P,d,1)},
 abcd(P,d){const[a,b,c,e]=P,[A,B,C,D]=d.p.map(q=>q.p);poly(P);dash(1);L(a,c);L(b,e);dash(0);rt(a,c,Math.abs(C-B)/Math.abs(B-A),d.c);rt(b,e,Math.abs(D-C)/Math.abs(C-B),d.c)},
 hs(P){fillP(P,.1);poly(P);ray(P[2],P[4],1)},
 tripat(P){fillP(P,.1);poly(P);dash(1);ray(P[0],P[2]);ray(P[1],P[3]);dash(0)},
 three(P){poly(P)},ew1(P){poly(P)},ew2(P){poly(P)},ew3(P){poly(P)},ew4(P){poly(P)},ew5(P){poly(P)},
 box(P,d){const[a,b]=P,c={x:b.x,y:a.y},e={x:a.x,y:b.y};fillP([a,c,b,e],d.fa||.15);L(a,c);L(c,b);L(b,e);L(e,a)},
 measure(P,d){const[A,B]=P,[a,b]=d.p,dp=b.p-a.p,col=dp>=0?'#2962ff':'#f23645',mx=(A.x+B.x)/2,my=(A.y+B.y)/2;cx.strokeStyle=col;cx.lineWidth=1;
  fillP([A,{x:B.x,y:A.y},B,{x:A.x,y:B.y}],.12,col);seg(mx,A.y,mx,B.y);arrowHead({x:mx,y:A.y},{x:mx,y:B.y});seg(A.x,my,B.x,my);arrowHead({x:A.x,y:my},{x:B.x,y:my});
  card([`${dp>=0?'+':''}${fmt(dp)} (${(dp/a.p*100).toFixed(2)}%)`,`${bars(a,b)} bars · ${dur(b.t-a.t)}`],mx,dp>=0?Math.min(A.y,B.y)-50:Math.max(A.y,B.y)+8,col,1)},
 text(P,d){const f=`600 14px ${FF}`;cx.font=f;const w=cx.measureText(d.s||'').width,{x,y}=P[0];txt(d.s||'',x,y,{col:d.c,f,bl:'alphabetic'});
  if(CUR){HITS.push([x,y-4,x+w,y-4,d]);HITS.push([x,y-10,x+w,y-10,d])}}
};
function render(d,live){
  const T=TOOLS[d.k];if(!T)return;
  const P=d.p.map(q=>({x:X(q.t),y:Y(q.p)}));if(P.some(p=>p.x==null||p.y==null))return;
  CUR=live?null:d;cx.save();cx.strokeStyle=cx.fillStyle=d.c;cx.lineWidth=d.w||1;cx.setLineDash(d.ds?[7,5]:[]);
  if(d.dl&&P.length>1){poly(P.slice(0,-1));cx.setLineDash([6,5]);poly(P.slice(-2))}else if(P.length<T.n)poly(P);else R[d.k](P,d);
  if(LBL[d.k]){cx.setLineDash([]);plabels(P,d.lb||LBL[d.k],d.c)}
  if(d.tags&&!live)d.tags.forEach(p=>{const y=Y(p);if(y!=null)AX.push([y,p,d.c])});   /* prices shown as tags on the right price bar */
  cx.restore();CUR=null;
  if(!live)P.forEach((p,i)=>ANCH.push({d,i,x:p.x,y:p.y}));
  if(live||d===SEL||d===HOV)P.forEach(p=>{cx.beginPath();cx.arc(p.x,p.y,d===SEL||live?4.5:3.5,0,7);cx.fillStyle=BGC();cx.fill();cx.lineWidth=1.5;cx.strokeStyle=d.c;cx.stroke()});
}
let NEED=1,SIG='',PD=false,_bg='',_bgT=0;const BGC=()=>{const n=performance.now();if(n-_bgT>500){_bg=getComputedStyle(document.documentElement).getPropertyValue('--bg');_bgT=n}return _bg};
['pointermove','pointerdown','pointerup','wheel','keydown','touchmove'].forEach(ev=>addEventListener(ev,e=>{
  if(ev==='pointermove'||ev==='touchmove'){if(window.PDRAG)return;const t=e.target;if(t&&t.closest&&t.closest('#ewp,#cutp,#pbar,#fibdlg,#pp,#drawer,#fly,#wl'))return}   /* moving a panel never needs the chart drawings painted again */
  if((DR.length||tmp||SEL)&&(!PD||drag))NEED=1},true));
const XM=m=>CH.forEach(c=>c.applyOptions({crosshair:{mode:m}}));
const LBS=()=>[plotS,...upS,...dnS,cHi,cLo,cLine,rsiS];
function dragLabels(h){const lab=CFG.labels&&!S.nt;LBS().forEach(x=>x.applyOptions({lastValueVisible:h?false:(x===rsiS?true:(x===cHi||x===cLo||x===cLine)?!S.nt:lab)}))}
mainBox.addEventListener('pointerdown',e=>{if(tool||e.button!==0||PD||e.target.closest('#pbar,#fibdlg,#txtIn,.ri'))return;const{x,y}=rel(e),h=x<W&&y<H&&!S.hide?hit(x,y,e.pointerType==='touch'):null;if(!h){PD=true;dragLabels(true)}},true);
addEventListener('pointerup',()=>{if(!PD)return;PD=false;dragLabels(false);const r=chart.timeScale().getVisibleLogicalRange();if(r&&r.from<1500)loadMore()},true);
function draw(){
  const lr=chart.timeScale().getVisibleLogicalRange(),sg=[lr&&lr.from,lr&&lr.to,candle.coordinateToPrice(0),candle.coordinateToPrice(mainBox.clientHeight),BARS.length,BARS.length&&BARS[BARS.length-1].c,cv.width,cv.height,DR.length,S.hide,!!tmp,SEL,HOV,SELI].map(String).join('|');
  if(!NEED&&sg===SIG){requestAnimationFrame(draw);return}
  NEED=0;SIG=sg;
  const r=window.devicePixelRatio||1,aw=chart.priceScale('right').width();W=cv.width/r-aw;
  H=cv.height/r-(chart.options().timeScale.visible?chart.timeScale().height():0);
  cx.clearRect(0,0,cv.width/r,cv.height/r);HITS=[];ANCH=[];AX=[];
  if(BARS.length&&!S.hide){
    cx.save();cx.beginPath();cx.rect(0,0,W,H);cx.clip();for(const d of DR)render(d);if(tmp)render(tmp,1);cx.restore();
    AX.forEach(([y,p,col])=>{if(y<0||y>H)return;cx.fillStyle=col;rr(W+1,y-9,aw-3,18,3);cx.fill();txt(fmt(p),W+7,y+.5,{col:'#fff'})});
  }
  if(SELI&&BARS.length)indHandles();
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
