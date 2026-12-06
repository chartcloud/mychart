"use strict";
/* ---------- Elliott Pro: spot buy / sell levels on the chart (rules in 25-spot.js) + collapsible pop-ups ---------- */
(function(){
const btn=$('#pro');if(!btn||typeof SPOT==='undefined')return;
const GREEN='#089981',RED='#f23645',BLUE='#2962ff',GREY='#787b86',MAX=1500;
const P={g:null,on:false,key:'',size:false,why:false,test:false};
const T={w:null,step:'',res:null,err:''};
const key=()=>S.ex+'|'+S.sym+'|'+S.tf+'|'+(CUT==null?'':CUT);
const pr=x=>fmt(x),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=x=>x>=1?x.toLocaleString('en',{maximumFractionDigits:2}):x.toPrecision(3);
const STATE={wait:['Wait',GREY],buy:['Buy',GREEN],hold:['Hold',BLUE],profit1:['Take profit',GREEN],profit2:['Take profit',GREEN],exit:['Exit',RED]};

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
      el.style.top=Math.max(8,mb.offsetTop+mb.offsetHeight-el.offsetHeight-42)+'px'};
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
  const lab=(s,price,col)=>add(Object.assign(newD('text',[{t:tx,p:price}]),{c:col,s}));
  const lv=[];
  if(g.z){
    add(Object.assign(newD('box',[{t:lToT(n0-3),p:g.z[1]},{t:lToT(n0+11),p:g.z[0]}]),{c:BLUE,w:1}));
    lab('Buy zone',g.z[1],BLUE);
    ray(g.stop,RED,1);lab('Stop',g.stop,RED);
    ray(g.t1,GREEN,0);lab('Target 1',g.t1,GREEN);
    ray(g.t2,GREEN,1);lab('Target 2',g.t2,GREEN);
    if(g.at!=null){add(Object.assign(newD('hray',[{t:g.at,p:g.entry}]),{c:BLUE,w:1}));add(Object.assign(newD('text',[{t:g.at,p:g.entry}]),{c:BLUE,s:'Bought'}))}
    lv.push(g.stop,g.t1,g.t2,g.z[0],g.z[1]);
  }
  extra=lv.length?{lo:Math.min(...lv),hi:Math.max(...lv)}:null;
  candle.applyOptions({autoscaleInfoProvider:extra?(base)=>{const r=base();if(!r||!extra)return r;
    const pad=(extra.hi-extra.lo)*.06;return{priceRange:{minValue:Math.min(r.priceRange.minValue,extra.lo-pad),maxValue:Math.max(r.priceRange.maxValue,extra.hi+pad)},margins:r.margins}}:undefined});
  setAuto(true);NEED=1;
}

/* have these exact rules made money on data they were not tuned on? */
function proof(){
  const s=window.SPOT_RESULTS;
  if(!s||!s.n||s.tf!==IV/1000)return{ok:false,text:'These buy and sell rules are not tested on this timeframe yet.'};
  return{ok:s.n>=30&&s.low>0,text:`On unseen data: ${s.n} trades, ${s.win.toFixed(0)}% winners, ${s.ret.toFixed(2)}% average per trade after fees.`};
}
function words(g){
  const tf=esc(S.tf);
  if(g.state==='buy')return['The pullback turned up',`Buy near ${pr(g.entry)}. Sell all if a ${tf} candle closes below the stop.`];
  if(g.state==='hold')return['The trade is open',g.half?`Half is sold. Sell the rest at ${pr(g.t2)}.`:`Sell half at ${pr(g.t1)}. No new buy here.`];
  if(g.state==='profit1')return['Target 1 reached',`Sell half of what you hold. Sell the rest at ${pr(g.t2)}.`];
  if(g.state==='profit2')return['Target 2 reached','Sell the rest of what you hold.'];
  if(g.state==='exit')return['The stop was broken',`A ${tf} candle closed below ${pr(g.stop)}. Sell what you hold.`];
  if(!g.z)return['Stay in cash',esc(g.why||'No setup.')];
  return['Stay in cash for now',g.touched?`Buy only after a ${tf} candle closes above the one before it (now above ${pr(g.trigger)}).`
    :`Wait for price to fall to ${pr(g.z[1])} or lower, then for a ${tf} candle to close back up.`];
}
/* ----- Test: the same rules on real past prices of several coins ----- */
const BIV={9e5:'15m',18e5:'30m',36e5:'1h',72e5:'2h',144e5:'4h',216e5:'6h',288e5:'8h',432e5:'12h',864e5:'1d',6e4:'1m',18e4:'3m',3e5:'5m'};
function stopTest(){if(T.w){T.w.terminate();T.w=null}T.step='';T.res=null;T.err=''}
function startTest(){
  stopTest();
  const iv=BIV[IV];if(!iv){T.err='Pick 15m, 1h, 4h or 1D to run the test.';return}
  const own=S.sym.toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/USD$/,'USDT');
  const syms=[...new Set([own,'BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT'])].slice(0,6);
  T.step='Loading past prices…';
  T.w=new Worker('js/27-test-worker.js?v=20270101');
  T.w.onmessage=e=>{const m=e.data;
    if(m.step)T.step=m.step;
    else{T.w.terminate();T.w=null;T.step='';if(m.done.coins.length)T.res=m.done;else T.err='Could not load past prices. Check your connection and try again.'}
    if(P.on&&P.g){panel();place()}};
  T.w.onerror=()=>{stopTest();T.err='The test could not run.';if(P.on&&P.g){panel();place()}};
  T.w.postMessage({syms,iv});
}
const sg=x=>(x>=0?'+':'')+(x*100).toFixed(0)+'%';
function testView(){
  if(T.err)return`<div class="ex">${T.err}</div>`;
  const r=T.res;if(!r)return`<div class="ex"><div>${T.step}</div><div>This can take a minute or two.</div></div>`;
  const a=r.all,n=a.n,d=t=>new Date(t).toLocaleDateString('en',{month:'short',year:'numeric'});
  const good=n>=30&&a.low>0&&r.early.ret>0&&r.late.ret>0;
  const [v,col,next]=n<30?['Not enough trades to judge','#e08a00','Don\'t trade real money on it. Try another timeframe, such as 1h.']
    :good?['Held up in this test',GREEN,'Next: try it on paper before using money.']
    :['Did not hold up',RED,'Don\'t trade on these signals.'];
  const rows=r.coins.map(c=>`<span>${esc(c.sym)} · ${c.n} trades</span><b>${sg(c.sys)} vs ${sg(c.hold)}</b>`).join('');
  return`<div class="s" style="color:${col}">${v}<small>${next}</small></div>`+
    `<div class="g"><span>Buy signals closed</span><b>${n}</b>${n?`<span>Made money</span><b>${r.won} of ${n} (${a.win.toFixed(0)}%)</b><span>Average per trade, after fees</span><b>${a.ret>=0?'+':''}${a.ret.toFixed(2)}%</b><span>Older half / newer half</span><b>${r.early.n?r.early.ret.toFixed(2)+'%':'–'} / ${r.late.n?r.late.ret.toFixed(2)+'%':'–'}</b>`:''}</div>`+
    `<div class="n"><b>Following signals vs buy and hold</b></div><div class="g">${rows}</div>`+
    `<div class="n">Binance prices, ${esc(S.tf)}, ${d(Math.min(...r.coins.map(c=>c.from)))} to ${d(Math.max(...r.coins.map(c=>c.to)))}. Past results don't promise future ones.</div>`;
}
/* the panel */
function panel(){
  const g=P.g,p=proof(),[name,col]=STATE[g.state],[h,t]=words(g);
  const base=S.sym.replace(/(USDT|USDC|FDUSD|BUSD|USD|EUR|GBP|BTC|ETH)$/,'')||'units';
  const grid=g.z?`<div class="g"><span>${g.entry?'Bought at':'Buy zone'}</span><b>${g.entry?pr(g.entry):pr(g.z[0])+' – '+pr(g.z[1])}</b><span>Sell half</span><b style="color:${GREEN}">${pr(g.t1)}</b><span>Sell rest</span><b style="color:${GREEN}">${pr(g.t2)}</b><span>Stop (candle close)</span><b style="color:${RED}">${pr(g.stop)}</b></div>`:'';
  const size=g.z&&(g.state==='buy'||g.state==='wait');
  let ex='';
  if(P.test)ex=testView();
  else if(P.size&&size){
    let A=1000,R=1;try{A=+localStorage.getItem('pro_acc')||1000;R=+localStorage.getItem('pro_rk')||1}catch(e){}
    ex=`<div class="ex"><div class="in">My money <input id="pa" type="number" min="0" value="${A}"> Risk % <input id="pk" type="number" min="0" step="0.1" value="${R}"></div><div id="po"></div></div>`;
  }else if(P.why){
    const s=SPOT.stats(g.trades);
    ex=`<div class="ex"><div>${p.text}</div><div>On this chart: ${s.n?`<b>${s.n}</b> past trades, ${s.win.toFixed(0)}% winners, ${s.ret.toFixed(2)}% average after fees. Too few to prove anything.`:'no closed trades in the loaded history.'}</div><div>Rules: uptrend only; a wave 4 or A-B-C pullback reaches its zone, then a candle closes above the previous high; reward at least twice the risk after fees. Not financial advice.</div></div>`;
  }
  pp.innerHTML=`<div class="h"><i style="background:${col}"></i><b>${name}</b><span>${esc(S.sym)} · ${esc(S.tf)}</span><span class="sp"></span><em class="pf ${p.ok?'ok':''}" style="font-style:normal">${p.ok?'Tested':'Unproven'}</em><button class="x" data-a="x" title="Close">✕</button></div>`+
    `<div class="s">${h}<small>${t}</small></div>`+grid+ex+
    `<div class="r3">${size?`<button data-a="size" class="${P.size?'on':''}">Size</button>`:''}<button data-a="why" class="${P.why?'on':''}">Why</button><button data-a="test" class="${P.test?'on':''}">Test</button></div>`;
  if(P.size&&size&&!P.test){
    const calc=()=>{const A=+$('#pa').value,R=+$('#pk').value,E=g.entry||Math.min(BARS[BARS.length-1].c,g.z[1]),d=E-g.stop+SPOT.FEE*(E+g.stop),o=$('#po');
      try{localStorage.setItem('pro_acc',A);localStorage.setItem('pro_rk',R)}catch(e){}
      if(!(A>0&&R>0&&d>0)){o.textContent='Enter your money and risk.';return}
      const u=Math.min(A*R/100/d,A/(E*(1+SPOT.FEE)));   /* spot: never more than the money you have */
      o.innerHTML=`Buy about <b>${num(u)} ${esc(base)}</b> at ${pr(E)} (costs ${num(u*E)}). If the stop is hit near its level you lose about <b>${num(u*d)}</b>.`};
    $('#pa').oninput=$('#pk').oninput=calc;calc();
  }
}
function show(){panel();pp.classList.add('open');place();draw(P.g);btn.classList.add('on')}
function close(){stopTest();P.test=false;P.on=false;P.g=null;pp.classList.remove('open');btn.classList.remove('on');clearDraw()}
const note=(a,b)=>{pp.innerHTML=`<div class="h"><i style="background:${GREY}"></i><b>${a}</b><span class="sp"></span><button class="x" data-a="x" title="Close">✕</button></div><div class="n">${b}</div>`;pp.classList.add('open');place()};

pp.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
  if(a==='x')close();
  else if(a==='test'){P.test=!P.test;P.size=P.why=false;if(P.test&&!T.w&&!T.res)startTest();panel();place()}
  else if(a==='size'){P.size=!P.size;P.why=P.test=false;panel();place()}
  else if(a==='why'){P.why=!P.why;P.size=P.test=false;panel();place()}
});

/* signals use closed candles only */
function compute(){
  let b=BARS.slice(-MAX-1);if(b.length&&b[b.length-1].t+IV>Date.now())b.pop();else b=b.slice(-MAX);
  if(b.length<260)return null;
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
  try{P.g=compute()}catch(e){note('No reading','The count failed.');return}
  if(!P.g){note('No reading','Needs at least 260 candles.');return}
  P.why=false;P.size=false;show();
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
