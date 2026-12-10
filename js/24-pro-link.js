"use strict";
/* ---------- Elliott Pro: spot buy / sell levels on the chart (rules in 25-spot.js) + collapsible pop-ups ---------- */
(function(){
const btn=$('#pro');if(!btn||typeof SPOT==='undefined')return;
const GREEN='#089981',RED='#f23645',BLUE='#2962ff',GREY='#787b86',MAX=1500;
const P={g:null,on:false,key:'',size:false};
const key=()=>S.ex+'|'+S.sym+'|'+S.tf+'|'+(CUT==null?'':CUT);
const pr=x=>fmt(x),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=x=>x>=1?x.toLocaleString('en',{maximumFractionDigits:2}):x.toPrecision(3);
const STATE={wait:['Wait',GREY],buy:['Buy',GREEN],hold:['Hold',BLUE],exit:['Sell',RED]};

const st=document.createElement('style');
st.textContent='#prop{position:absolute;left:50%;transform:translateX(-50%);z-index:29;display:none;flex-direction:column;gap:9px;width:min(380px,calc(100% - 20px));box-sizing:border-box;max-height:calc(100% - 60px);overflow:auto;padding:12px 14px;background:var(--pan);color:var(--txt);border:1px solid var(--line);border-radius:16px;box-shadow:var(--sh);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);font-size:13px;line-height:1.4}'+
'#prop.open{display:flex}'+
'#prop .h{display:flex;align-items:center;gap:8px}#prop .h i{width:10px;height:10px;border-radius:50%;flex:none}#prop .h b{font-size:15px;font-weight:700}#prop .h span{color:var(--mut);font-size:12px}#prop .h .sp{flex:1}'+
'#prop .s{font-size:14px;font-weight:600}#prop .s small{display:block;font-weight:400;color:var(--mut);font-size:12.5px;margin-top:1px}'+
'#prop .g{display:grid;grid-template-columns:auto 1fr;gap:5px 12px;padding:9px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}#prop .g span{color:var(--mut)}#prop .g b{font-weight:600;text-align:right}'+
'#prop .n{color:var(--mut);font-size:12.5px}#prop .n b{color:var(--txt);font-weight:600}'+
'#prop .ex{display:flex;flex-direction:column;gap:6px;color:var(--mut);font-size:12.5px}#prop .ex b{color:var(--txt);font-weight:600}'+
'#prop .ex .in{display:flex;gap:8px;align-items:center;flex-wrap:wrap}#prop input{width:84px;height:28px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--txt);padding:0 8px;font-size:12.5px}'+
'#prop .pf{font-size:11px;font-weight:700;color:#e08a00}#prop .pf.ok{color:#089981}'+
'#prop .r3{display:flex;gap:6px}#prop button{height:28px;padding:0 11px;border-radius:9px;border:1px solid var(--line);background:transparent;color:var(--txt);cursor:pointer;font-size:12px;font-weight:600}'+
'#prop button:hover{background:var(--hi)}#prop button.on{background:var(--hi);color:var(--acc);border-color:var(--acc)}#prop button.x{width:28px;padding:0}#prop .r3 .sp{flex:1}';
st.textContent+='#prop .g b small{display:block;font-weight:400;color:var(--mut);font-size:11.5px;margin-top:1px}#prop select{height:28px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--txt);padding:0 6px;font-size:12.5px;max-width:100%}';
document.head.appendChild(st);
const mb=$('#mainBox'),pp=document.createElement('div');pp.id='prop';$('#stack').appendChild(pp);
const place=()=>{pp.style.top=Math.max(8,mb.offsetTop+mb.offsetHeight-pp.offsetHeight-42)+'px'};
['pointerdown','mousedown','touchstart'].forEach(ev=>pp.addEventListener(ev,e=>e.stopPropagation()));

/* ----- every pop-up on the chart can fold down to one line; the choice is remembered ----- */
const fs=document.createElement('style');
fs.textContent='#prop button.fold,#ewp button.fold{width:28px;height:28px;padding:0;flex:none}#ewp .r1 i+button.fold{margin-left:0}#ewp .r1 button.fold{margin-left:auto}#ewp .r1 i~button.fold{margin-left:0}'+
 '#prop.min,#ewp.min{left:10px;transform:none;width:auto;min-width:0;padding:6px 8px 6px 12px}#prop.min>:not(.h),#ewp.min>:not(.r1){display:none}#ewp.min .r1 span,#ewp.min .r1 i,#prop.min .h span,#prop.min .h .sp{display:none}#ewp.min .r1 button.fold{margin-left:4px}';
document.head.appendChild(fs);
function foldable(el,headSel,id){
  if(!el)return;let min=false;try{min=localStorage.getItem(id)==='1'}catch(e){}
  const set=()=>{el.classList.toggle('min',min);const b=el.querySelector('button.fold');
    if(b){b.textContent=min?'▴':'▾';b.title=min?'Open':'Collapse'}};
  const add=()=>{const h=el.querySelector(headSel);if(!h||h.querySelector('button.fold'))return;
    const b=document.createElement('button');b.className='fold';b.type='button';
    b.onclick=e=>{e.stopPropagation();min=!min;try{localStorage.setItem(id,min?'1':'0')}catch(x){}set();
      if(el.id==='ewp'&&window.placeEW)placeEW();else el.style.top=Math.max(8,mb.offsetTop+mb.offsetHeight-el.offsetHeight-42)+'px'};
    h.insertBefore(b,h.querySelector('button.x'));set()};
  new MutationObserver(add).observe(el,{childList:true});set();add();
}
foldable(pp,'.h','fold_pro');foldable($('#ewp'),'.r1','fold_ew');

/* chart drawings (auto drawings are never saved and go when symbol / timeframe change) */
let extra=null;
const clearDraw=()=>{DR=DR.filter(d=>d.au!=='pro');extra=null;candle.applyOptions({autoscaleInfoProvider:undefined});NEED=1};
function draw(g){
  DR=DR.filter(d=>d.au!=='pro');
  const n0=BARS.length-1,t0=lToT(Math.max(0,n0-70)),tx=lToT(Math.max(0,n0-26)),add=d=>DR.push(Object.assign(d,{au:'pro'}));
  const ray=(price,col,ds)=>add(Object.assign(newD('hray',[{t:t0,p:price}]),{c:col,w:1,ds}));
  const lab=(s,price,col,t)=>add(Object.assign(newD('text',[{t:t==null?tx:t,p:price}]),{c:col,s}));
  const lv=[g.cur];
  if(g.stop!=null&&g.entry){ray(g.stop,RED,0);lab('Stop',g.stop,RED);lv.push(g.stop)}
  if(g.state==='wait'&&g.up){
    const gc=g.weak?GREY:GREEN,wk=g.weak?'Weak: ':'';
    if(!g.hard){
    if(g.buyAt!=null){ray(g.buyAt,gc,1);lab(wk+'Buy on dip',g.buyAt,gc);lv.push(g.buyAt)}
    if(g.trigger!=null){ray(g.trigger,gc,0);lab(wk+'Buy above',g.trigger,gc);lv.push(g.trigger)}}
  }
  if(g.state==='wait'&&(!g.up||g.hard))lab('Stay out',g.ema50,GREY);
  (g.trades||[]).slice(-10).forEach(t=>{add(Object.assign(newD('text',[{t:t.t0,p:t.entry}]),{c:GREEN,s:'Buy'}));add(Object.assign(newD('text',[{t:t.t1,p:t.xp}]),{c:RED,s:'Sell'}))});
  if(g.entry&&g.at!=null&&(g.state==='buy'||g.state==='hold')&&!(g.trades||[]).some(t=>t.t0===g.at))add(Object.assign(newD('text',[{t:g.at,p:g.entry}]),{c:GREEN,s:'Buy'}));
  extra={lo:Math.min(...lv),hi:Math.max(...lv)};
  candle.applyOptions({autoscaleInfoProvider:(base)=>{const r=base();if(!r||!extra)return r;
    const pad=(extra.hi-extra.lo)*.06;return{priceRange:{minValue:Math.min(r.priceRange.minValue,extra.lo-pad),maxValue:Math.max(r.priceRange.maxValue,extra.hi+pad)},margins:r.margins}}});
  setAuto(true);NEED=1;
}

function words(g){
  const tf=esc(S.tf),ago=g.age?` (${g.age} candle${g.age>1?'s':''} ago)`:'';
  if(g.state==='buy')return['Buy',`Buy near ${pr(g.entry)}${ago}. Sell all if a ${tf} candle closes below ${pr(g.stop)}. The stop moves up as price rises.`];
  if(g.state==='hold')return['Hold',`Stay in. Sell all if a ${tf} candle closes below ${pr(g.stop)}. No new buy here.`];
  if(g.state==='exit')return['Sell',`The stop was broken${ago}. If you hold, sell. Wait for the next buy in an uptrend.`];
  if(g.hard){const k=g.blk[0],why=({reg:'Price is under its 200-candle average',mom:'Price is under its level 60 days ago',ar:'The trend is getting weaker (ADX falling)',vx:'The coin is moving much wilder than usual'})[k]||`The market is moving sideways (ADX ${g.adx.toFixed(0)})`;return['Uptrend, but stay out',why+', so the tested rules do not buy here.']}
  if(g.weak)return['Weak: against the '+esc(g.big)+' trend',`The ${tf} chart is up but the ${esc(g.big)} chart is not. The tested rules skip this. If you still take it: `+(g.buyAt!=null?`dip to ${pr(g.buyAt)}`:'')+(g.trigger!=null?`${g.buyAt!=null?', or ':''}a close above ${pr(g.trigger)}`:'')+'.'];
  if(g.up)return['Uptrend: wait for a buy',(g.buyAt!=null?`Buy on a dip to ${pr(g.buyAt)}`:'Price is on its average')+(g.trigger!=null?`, or after a ${tf} candle closes above ${pr(g.trigger)}.`:'.')+(g.ext?' Price is far above its average now, so do not chase.':'')];
  if(g.cur<g.ema50)return['Downtrend: stay out',`Do not buy. Wait until a ${tf} candle closes above ${pr(g.ema50)} and the trend turns up.`];
  return['No clear uptrend: stay out',`Wait until price stays above ${pr(g.ema50)} and the average turns up.`];
}
const pc=x=>(x>=0?'+':'')+x.toFixed(1)+'%';
/* the panel */
function panel(){
  const g=P.g;let [name,col]=STATE[g.state];const [h,t]=words(g);
  if(g.state==='wait'){name=g.hard?'Stay out':g.weak?'Weak':g.up?'Wait':'Stay out';col=g.hard||!g.up?RED:GREY}
  const base=S.sym.replace(/(USDT|USDC|FDUSD|BUSD|USD|EUR|GBP|BTC|ETH)$/,'')||'units';
  const rw=[];
  if(g.entry)rw.push(['Bought at',pr(g.entry),''],['Sell if price closes below',pr(g.stop),RED],['Now',pc((g.cur/g.entry-1)*100),g.cur>=g.entry?GREEN:RED]);
  else if(g.hard)rw.push(['Blocked by',({reg:'price under 200 avg',mom:'under its 60-day level',ar:'trend weakening',vx:'too wild right now'})[g.blk[0]]||'sideways market','']);
  else if(g.up){const c=g.weak?'':GREEN,w=g.weak?'Weak: ':'';if(g.buyAt!=null)rw.push([w+'Buy on a dip to',pr(g.buyAt),c]);if(g.trigger!=null)rw.push([w+'Or buy above',pr(g.trigger),c])}
  else rw.push(['Buy only above',pr(g.ema50),'']);
  rw.push(['Trend',g.up?'up':g.trend<0?'down':'sideways','']);
  const grid=`<div class="g">${rw.map(r=>`<span>${r[0]}</span><b${r[2]?` style="color:${r[2]}"`:''}>${r[1]}</b>`).join('')}</div>`;
  const s=SPOT.stats(g.trades||[]),hist=s.n?`<div class="n">On this chart's history: <b>${s.n}</b> trades, <b>${s.win.toFixed(0)}%</b> won, <b>${pc(s.ret)}</b> average per trade after fees.</div>`:'';
  /* what the tests say about THIS timeframe (js/26-spot-results.js) */
  const R=(window.SPOT_RESULTS||{})[Math.round(IV/1000)],ok=R&&R.n>=30&&R.low>0;
  const proof=`<div class="n" style="margin-top:6px">${!R?'<b style="color:'+RED+'">Not tested</b> on this timeframe yet. Treat the signals as a guess.':ok?'<b style="color:'+GREEN+'">Tested</b> on '+R.markets+' markets: '+R.n+' trades, '+pc(R.ret)+' per trade after fees.':'<b style="color:'+RED+'">Not proven</b> here: '+R.n+' unseen trades across '+R.markets+' markets averaged '+pc(R.ret)+' per trade after fees.'}</div>`;
  const size=g.state==='buy'&&g.stop<g.entry;
  let ex='';
  if(P.size&&size){
    let A=1000,R=1;try{A=+localStorage.getItem('pro_acc')||1000;R=+localStorage.getItem('pro_rk')||1}catch(e){}
    ex=`<div class="ex"><div class="in">My money <input id="pa" type="number" min="0" value="${A}"> Risk % <input id="pk" type="number" min="0" step="0.1" value="${R}"></div><div id="po"></div></div>`;
  }
  pp.innerHTML=`<div class="h"><i style="background:${col}"></i><b>${name}</b><span>${esc(S.sym)} · ${esc(S.tf)}</span><span class="sp"></span><button class="x" data-a="x" title="Close">✕</button></div>`+
    `<div class="s">${h}<small>${t}</small></div>`+grid+hist+proof+ex+
    (size?`<div class="r3"><button data-a="size" class="${P.size?'on':''}">Size</button></div>`:'');
  if(P.size&&size){
    const calc=()=>{const A=+$('#pa').value,R=+$('#pk').value,E=g.entry,d=E-g.stop+SPOT.FEE*(E+g.stop),o=$('#po');
      try{localStorage.setItem('pro_acc',A);localStorage.setItem('pro_rk',R)}catch(e){}
      if(!(A>0&&R>0&&d>0)){o.textContent='Enter your money and risk.';return}
      const u=Math.min(A*R/100/d,A/(E*(1+SPOT.FEE)));   /* spot: never more than the money you have */
      o.innerHTML=`Buy about <b>${num(u)} ${esc(base)}</b> at ${pr(E)} (costs ${num(u*E)}). If the stop is hit near ${pr(g.stop)} you lose about <b>${num(u*d)}</b>.`};
    $('#pa').oninput=$('#pk').oninput=calc;calc();
  }
}
function show(){panel();pp.classList.add('open');place();draw(P.g);btn.classList.add('on')}
function close(){P.size=false;P.on=false;P.g=null;pp.classList.remove('open');btn.classList.remove('on');clearDraw()}
const note=(a,b)=>{pp.innerHTML=`<div class="h"><i style="background:${GREY}"></i><b>${a}</b><span class="sp"></span><button class="x" data-a="x" title="Close">✕</button></div><div class="n">${b}</div>`;pp.classList.add('open');place()};

pp.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
  if(a==='x')close();
  else if(a==='size'){P.size=!P.size;panel();place()}
});

/* signals use closed candles only */
function compute(){
  let b=BARS.slice(-MAX-1);if(b.length&&b[b.length-1].t+IV>Date.now())b.pop();else b=b.slice(-MAX);
  if(b.length<SPOT.WARM+20)return null;
  const g=SPOT.signal(b);g.last=BARS[BARS.length-1].t;
  if(g.i!=null&&g.entry)g.at=b[g.i].t;
  return g;
}
async function run(){
  if(!BARS.length)return;
  P.on=true;P.key=key();btn.classList.add('on');note('Reading the chart…','This takes a moment.');
  const k0=P.key;
  if(typeof DEFER!=='undefined')for(let t=0;DEFER&&t<150;t++)await new Promise(r=>setTimeout(r,200));
  await new Promise(r=>setTimeout(r,30));
  if(key()!==k0||!BARS.length||!P.on)return;
  try{P.g=compute()}catch(e){note('No reading','The reading failed.');return}
  if(!P.g){note('No reading','Needs at least 140 candles.');return}
  P.size=false;show();
}
btn.onclick=()=>P.on?close():run();

/* symbol or timeframe changed: remove it. A new candle: read again */
setInterval(()=>{
  if(!P.on)return;
  if(P.key!==key())return close();
  if(P.g&&BARS.length&&BARS[BARS.length-1].t!==P.g.last){const g=compute();if(g){P.g=g;show()}}
},1000);
setInterval(()=>{if(P.on&&pp.classList.contains('open'))place()},800);
addEventListener('keydown',e=>{if(e.key==='Escape'&&P.on)close()});
})();
