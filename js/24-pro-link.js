"use strict";
/* ---------- Elliott Pro: a tested signal drawn on the chart, with a plain "what to do" guide ---------- */
(function(){
const btn=$('#pro');if(!btn||typeof EWE==='undefined')return;
const CAL=window.EW_CAL||null,GREEN='#089981',RED='#f23645',GREY='#787b86';
const P={list:[],idx:0,on:false,key:'',size:false,why:false,htf:null,lv:null};
const key=()=>S.ex+'|'+S.sym+'|'+S.tf+'|'+(CUT==null?'':CUT);
const pr=x=>fmt(x),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=x=>x>=1?x.toLocaleString('en',{maximumFractionDigits:2}):x.toPrecision(3);

const st=document.createElement('style');
st.textContent='#prop{position:absolute;left:50%;transform:translateX(-50%);z-index:29;display:none;flex-direction:column;gap:9px;width:min(380px,calc(100% - 20px));box-sizing:border-box;padding:12px 14px;background:var(--pan);color:var(--txt);border:1px solid var(--line);border-radius:16px;box-shadow:var(--sh);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);font-size:13px;line-height:1.4}'+
'#prop.open{display:flex}'+
'#prop .h{display:flex;align-items:center;gap:8px}#prop .h i{width:10px;height:10px;border-radius:50%;flex:none}#prop .h b{font-size:15px;font-weight:700}#prop .h span{color:var(--mut);font-size:12px}#prop .h .sp{flex:1}'+
'#prop .s{font-size:14px;font-weight:600}#prop .s small{display:block;font-weight:400;color:var(--mut);font-size:12.5px;margin-top:1px}'+
'#prop .g{display:grid;grid-template-columns:auto 1fr;gap:5px 12px;padding:9px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}#prop .g span{color:var(--mut)}#prop .g b{font-weight:600;text-align:right}'+
'#prop .n{color:var(--mut);font-size:12.5px}#prop .n b{color:var(--txt);font-weight:600}'+
'#prop .ex{display:flex;flex-direction:column;gap:6px;color:var(--mut);font-size:12.5px}#prop .ex b{color:var(--txt);font-weight:600}'+
'#prop .ex .in{display:flex;gap:8px;align-items:center;flex-wrap:wrap}#prop input{width:84px;height:28px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--txt);padding:0 8px;font-size:12.5px}'+
'#prop .r3{display:flex;gap:6px}#prop button{height:28px;padding:0 11px;border-radius:9px;border:1px solid var(--line);background:transparent;color:var(--txt);cursor:pointer;font-size:12px;font-weight:600}'+
'#prop button:hover{background:var(--hi)}#prop button.on{background:var(--hi);color:var(--acc);border-color:var(--acc)}#prop button.x{width:28px;padding:0}#prop .r3 .sp{flex:1}';
document.head.appendChild(st);
const mb=$('#mainBox'),pp=document.createElement('div');pp.id='prop';$('#stack').appendChild(pp);
const place=()=>{pp.style.top=Math.max(8,mb.offsetTop+mb.offsetHeight-pp.offsetHeight-42)+'px'};
['pointerdown','mousedown','touchstart'].forEach(ev=>pp.addEventListener(ev,e=>e.stopPropagation()));

/* what past tests say about this kind of reading */
function verdict(c){
  const s=CAL&&CAL.by&&CAL.by[c.kind+'-'+c.phase];
  if(!s)return{lvl:'na',s:null};
  if(s.right-s.moe>s.chance&&s.h1>50&&s.h2>50)return{lvl:'edge',s};
  if(s.right>s.chance)return{lvl:'weak',s};
  return{lvl:'none',s};
}
const HEAD={edge:['Good signal','#089981'],weak:['Weak signal','#e08a00'],none:["Don't trade this",RED],na:["Don't trade this",RED]};

/* the plan: where to buy / sell / stop */
function plan(c){
  const v=verdict(c),n=c.next,cur=BARS[BARS.length-1].c,inv=n.inv,legs=n.legs||[],sig=v.lvl==='edge'||v.lvl==='weak',o={c,v,sig,cur,inv:inv?inv.p:null,invL:inv?inv.l:''};
  if(!sig||!legs.length||!inv)return o;
  const T=legs[0].p,S0=inv.p,up=T>cur;
  if(up?!(S0<cur):!(S0>cur)){o.bad='The stop level is on the wrong side of price, so there is no clean trade now.';return o}
  const E=r=>(T+r*S0)/(1+r),a=E(2),b=E(1.5);
  o.up=up;o.T=T;o.S=S0;o.lo=Math.min(a,b);o.hi=Math.max(a,b);
  const t2=legs[1]&&legs[1].p;o.T2=t2!=null&&(up?t2>T:t2<T)?t2:null;
  o.now=up?cur<=o.hi:cur>=o.lo;
  return o;
}

/* chart drawings (auto drawings are never saved and go when symbol / timeframe change) */
let extra=null;
const clearDraw=()=>{DR=DR.filter(d=>d.au!=='pro');extra=null;candle.applyOptions({autoscaleInfoProvider:undefined});NEED=1};
function draw(p){
  DR=DR.filter(d=>d.au!=='pro');
  const n0=BARS.length-1,t0=lToT(Math.max(0,n0-70)),tx=lToT(Math.max(0,n0-26)),add=d=>DR.push(Object.assign(d,{au:'pro'}));
  const ray=(price,col,ds)=>add(Object.assign(newD('hray',[{t:t0,p:price}]),{c:col,w:1,ds}));
  const lab=(s,price,col)=>add(Object.assign(newD('text',[{t:tx,p:price}]),{c:col,s}));
  const lv=[];
  if(p.sig&&p.S!=null&&!p.bad){
    add(Object.assign(newD('box',[{t:lToT(n0-3),p:p.hi},{t:lToT(n0+11),p:p.lo}]),{c:p.up?GREEN:RED,w:1}));
    lab(p.up?'Buy zone':'Sell zone',p.hi,p.up?GREEN:RED);
    ray(p.S,RED,1);lab('Stop',p.S,RED);
    ray(p.T,GREEN,0);lab('Target 1',p.T,GREEN);
    lv.push(p.S,p.T,p.lo,p.hi);
    if(p.T2!=null){ray(p.T2,GREEN,1);lab('Target 2',p.T2,GREEN);lv.push(p.T2)}
  }else if(p.inv!=null){
    ray(p.inv,GREY,1);lab('Wrong if price goes here',p.inv,GREY);lv.push(p.inv);
  }
  extra=lv.length?{lo:Math.min(...lv),hi:Math.max(...lv)}:null;
  candle.applyOptions({autoscaleInfoProvider:extra?(base)=>{const r=base();if(!r||!extra)return r;
    const pad=(extra.hi-extra.lo)*.06;return{priceRange:{minValue:Math.min(r.priceRange.minValue,extra.lo-pad),maxValue:Math.max(r.priceRange.maxValue,extra.hi+pad)},margins:r.margins}}:undefined});
  setAuto(true);NEED=1;
}

/* the panel */
function panel(){
  const c=P.list[P.idx];
  if(!c){pp.innerHTML='<div class="h"><i style="background:#787b86"></i><b>No clear reading</b><span class="sp"></span><button class="x" data-a="x" title="Close">✕</button></div><div class="n">'+esc(P.whyTxt||'The tool could not find a clean pattern on this chart.')+'</div>';return}
  const p=plan(c),[h1,col]=HEAD[p.v.lvl],base=S.sym.replace(/(USDT|USDC|FDUSD|BUSD|USD|EUR|GBP|BTC|ETH)$/,'')||'units';
  let status='',g='',note='';
  if(p.bad)status=`<div class="s">No trade now<small>${p.bad}</small></div>`;
  else if(p.sig&&p.S!=null){
    const z=pr(p.lo)+' – '+pr(p.hi),verb=p.up?'Buy':'Sell';
    status=p.now?`<div class="s" style="color:${col}">${verb} area: price is in a good place now<small>Enter inside the zone ${z}. Cancel the plan if price touches the stop first.</small></div>`
      :`<div class="s">Wait. Price is too ${p.up?'high':'low'} to ${verb.toLowerCase()} now<small>${verb} only if price ${p.up?'falls':'rises'} to ${pr(p.up?p.hi:p.lo)} or better. Cancel if it touches the stop first.</small></div>`;
    g=`<div class="g"><span>${verb} zone</span><b>${z}</b><span>Take profit</span><b>${p.T2!=null?'Half at '+pr(p.T)+', rest at '+pr(p.T2):'All at '+pr(p.T)}</b><span>Stop (exit all)</span><b style="color:${RED}">${pr(p.S)}</b></div>`;
    note=p.T2!=null?`<div class="n">After Target 1, move your stop to your entry price.</div>`:'';
    if(!p.up)note+=`<div class="n">Down signal: sell what you hold, or short.</div>`;
  }else{
    status=`<div class="s">Stay out<small>${p.v.lvl==='na'?'This kind of reading was never tested, so there is nothing to trust yet.':'This kind of reading did not work in past tests, so no buy or sell level is shown.'}</small></div>`;
    if(p.inv!=null)note=`<div class="n">The reading is wrong if price goes ${p.inv<p.cur?'below':'above'} <b>${pr(p.inv)}</b>.</div>`;
  }
  let htf='';if(P.htf&&P.htf.c&&p.sig&&!p.bad){const same=P.htf.c.dir===c.dir;htf=`<div class="n">Bigger timeframe (${P.htf.l}) ${same?'agrees.':'points the other way. Be careful.'}</div>`}
  let ex='';
  if(P.size&&p.sig&&p.S!=null&&!p.bad){
    let A=1000,R=1;try{A=+localStorage.getItem('pro_acc')||1000;R=+localStorage.getItem('pro_rk')||1}catch(e){}
    ex=`<div class="ex"><div class="in">Account <input id="pa" type="number" min="0" value="${A}"> Risk % <input id="pk" type="number" min="0" step="0.1" value="${R}"></div><div id="po"></div></div>`;
  }else if(P.why){
    const s=p.v.s;
    ex=`<div class="ex">${s?`<div>In <b>${s.n}</b> past tests this kind of reading pointed the right way <b>${s.right}%</b> of the time. Pure luck gives about ${s.chance}% (margin ±${s.moe}). First half of the data ${s.h1}%, second half ${s.h2}%.</div>`:'<div>This kind of reading was never tested.</div>'}${CAL?`<div>All kinds together: right ${CAL.all.right}% of the time, luck ${CAL.all.chance}% (${CAL.all.n} tests, ${CAL.markets} markets).</div>`:''}</div>`;
  }
  pp.innerHTML=`<div class="h"><i style="background:${col}"></i><b>${h1}</b><span>${esc(S.sym)} · ${esc(S.tf)}</span><span class="sp"></span><button class="x" data-a="x" title="Close">✕</button></div>`+status+g+note+htf+ex+
    `<div class="r3">${p.sig&&p.S!=null&&!p.bad?`<button data-a="size" class="${P.size?'on':''}" title="How much to buy so a stop-out costs only what you accept">Size</button>`:''}<button data-a="why" class="${P.why?'on':''}">Why</button>${P.list.length>1?`<button data-a="alt" title="Next reading">Reading ${P.idx+1}/${P.list.length}</button>`:''}</div>`;
  if(P.size&&p.sig&&p.S!=null&&!p.bad){
    const calc=()=>{const A=+$('#pa').value,R=+$('#pk').value,E=p.now?p.cur:(p.up?p.hi:p.lo),d=Math.abs(E-p.S),o=$('#po');
      try{localStorage.setItem('pro_acc',A);localStorage.setItem('pro_rk',R)}catch(e){}
      if(!(A>0&&R>0&&d>0)){o.textContent='Enter your account and risk.';return}
      const loss=A*R/100,u=loss/d;o.innerHTML=`${p.up?'Buy':'Sell'} about <b>${num(u)} ${esc(base)}</b> at ${pr(E)} (value ${num(u*E)}). If the stop is hit you lose about <b>${num(loss)}</b>. Reward vs risk <b>${(Math.abs(p.T-E)/d).toFixed(1)} : 1</b>.`};
    $('#pa').oninput=$('#pk').oninput=calc;calc();
  }
}
function show(){const c=P.list[P.idx];panel();pp.classList.add('open');place();if(c)draw(plan(c));else clearDraw();btn.classList.add('on')}
function close(){P.on=false;P.list=[];pp.classList.remove('open');btn.classList.remove('on');clearDraw()}

pp.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
  if(a==='x')close();
  else if(a==='size'){P.size=!P.size;P.why=false;panel();place()}
  else if(a==='why'){P.why=!P.why;P.size=false;panel();place()}
  else if(a==='alt'){P.idx=(P.idx+1)%P.list.length;show()}
});

async function run(){
  if(!BARS.length)return;
  P.on=true;P.key=key();btn.classList.add('on');
  if(typeof DEFER!=='undefined'&&DEFER){
    pp.innerHTML='<div class="h"><b>Loading history…</b></div><div class="n">The reading starts when all candles are in.</div>';pp.classList.add('open');place();
    const k0=P.key;for(let t=0;DEFER&&t<150;t++)await new Promise(r=>setTimeout(r,200));
    if(key()!==k0||!BARS.length||!P.on)return;
  }
  P.htf=null;
  try{const k=EWE.hk(IV),hb=EWE.htf(BARS,k);if(hb.length>=80){const hr=EWE.run(hb,{log:S.log,rsi:rsiCalc(hb,14)});if(hr.counts[0])P.htf={l:EWE.lbl(IV*k),c:hr.counts[0]}}}catch(e){}
  const lr=chart.timeScale().getVisibleLogicalRange();let r;
  try{r=EWE.run(BARS,{log:S.log,rsi:rsiCalc(BARS,14),span:lr?(lr.to-lr.from)*1.3:undefined,htf:P.htf&&{dir:P.htf.c.dir,score:P.htf.c.score}})}catch(e){r={counts:[],why:'The count failed.'}}
  r.counts.forEach(c=>c.pts.forEach(q=>q.t=BARS[q.i].t));
  P.list=r.counts;P.idx=0;P.why=false;P.size=false;P.whyTxt=r.why;
  show();
}
btn.onclick=()=>P.on?close():run();

/* symbol, exchange or timeframe changed: the reading no longer fits, remove it */
setInterval(()=>{if(P.on&&P.key!==key())close()},300);
setInterval(()=>{if(P.on&&pp.classList.contains('open'))place()},800);
addEventListener('keydown',e=>{if(e.key==='Escape'&&P.on)close()});
})();
