"use strict";
/* ---------- Elliott Pro: spot buy / sell levels on the chart (rules in 25-spot.js) + collapsible pop-ups ---------- */
(function(){
const btn=$('#pro');if(!btn||typeof SPOT==='undefined')return;
const GREEN='#089981',RED='#f23645',BLUE='#2962ff',GREY='#787b86',MAX=1500;
const P={g:null,on:false,key:'',size:false,why:false,test:false,auto:false,help:false,log:false};
const T={w:null,step:'',res:null,err:''},A={w:null,step:'',res:null,err:''};
const key=()=>S.ex+'|'+S.sym+'|'+S.tf+'|'+(CUT==null?'':CUT);
const pr=x=>fmt(x),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=x=>x>=1?x.toLocaleString('en',{maximumFractionDigits:2}):x.toPrecision(3);
const STATE={wait:['Wait',GREY],buy:['Buy',GREEN],hold:['Hold',BLUE],sell:['Sell',RED],exit:['Exit',RED]};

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
  const lab=(s,price,col,t)=>add(Object.assign(newD('text',[{t:t==null?tx:t,p:price}]),{c:col,s}));
  const lv=[g.hi,g.lo];
  ray(g.hi,RED,1);lab('Top area',g.hi,RED);ray(g.lo,GREEN,1);lab('Bottom area',g.lo,GREEN);
  if(g.stop!=null&&g.state!=='sell'){ray(g.stop,RED,0);lab('Stop',g.stop,RED);lv.push(g.stop)}
  if(g.state==='wait'){if(g.buyAt!=null){ray(g.buyAt,GREEN,0);lab('Buy watch',g.buyAt,GREEN);lv.push(g.buyAt)}if(g.sellAt!=null){ray(g.sellAt,RED,0);lab('Sell watch',g.sellAt,RED);lv.push(g.sellAt)}}
  if(g.at!=null&&g.entry)add(Object.assign(newD('text',[{t:g.at,p:g.entry}]),{c:BLUE,s:'Bought'}));
  if(g.state==='sell')lab('Top',g.cur,RED,BARS[n0].t);
  (g.tops||[]).slice(-8).forEach(k=>{if(!(g.trades||[]).some(t=>t.t1===k.t))add(Object.assign(newD('text',[{t:k.t,p:k.p}]),{c:RED,s:'Top'}))});
  (g.trades||[]).slice(-10).forEach(t=>{add(Object.assign(newD('text',[{t:t.t0,p:t.entry}]),{c:GREEN,s:'Buy'}));add(Object.assign(newD('text',[{t:t.t1,p:t.xp}]),{c:RED,s:t.how==='top'?'Sell':'Stop'}))});
  extra={lo:Math.min(...lv),hi:Math.max(...lv)};
  candle.applyOptions({autoscaleInfoProvider:(base)=>{const r=base();if(!r||!extra)return r;
    const pad=(extra.hi-extra.lo)*.06;return{priceRange:{minValue:Math.min(r.priceRange.minValue,extra.lo-pad),maxValue:Math.max(r.priceRange.maxValue,extra.hi+pad)},margins:r.margins}}});
  setAuto(true);NEED=1;
}

/* have these exact rules made money on data they were not tuned on? */
function proof(){
  const m=window.SPOT_RESULTS,s=m&&m[IV/1000];
  if(!s||!s.n)return{ok:false,text:'These buy and sell rules are not tested on this timeframe yet. Press Test.'};
  return{ok:s.n>=30&&s.low>0,text:`On unseen data: ${s.n} trades, ${s.win.toFixed(0)}% winners, ${s.ret.toFixed(2)}% average per trade after fees.`};
}
function words(g){
  const tf=esc(S.tf),ago=g.age?` (signal ${g.age} candle${g.age>1?'s':''} ago)`:'';
  if(g.state==='buy')return['Bottom: buy',`Buy near ${pr(g.entry)}${ago}. Sell all if a ${tf} candle closes below ${pr(g.stop)}. Otherwise hold until a top signal.`];
  if(g.state==='hold')return['Holding from a bottom',`Sell at the next top signal, or all if a ${tf} candle closes below ${pr(g.stop)}. No new buy here.`];
  if(g.state==='sell')return g.held?['Top: sell what you hold',`A top signal fired${ago}. Do not buy here. Wait for the next bottom.`]:['Top: do not buy',`A top signal fired${ago}. If you hold, sell. Wait for the next bottom.`];
  if(g.state==='exit')return['The stop was broken',`A ${tf} candle closed below ${pr(g.stop)}. Sell what you hold. Wait for the next bottom.`];
  if(g.lean>0)return['Near a bottom',`Not confirmed yet. Buy only after a ${tf} candle closes above ${pr(g.trigger)}.`];
  if(g.lean<0)return['Near a top',`Not confirmed yet. If you hold, sell after a ${tf} candle closes below ${pr(g.trigger)}. Do not buy here.`];
  return['Mid-range: wait',`No bottom or top now.${g.buyAt!=null?` Buy watch at ${pr(g.buyAt)} or lower.`:''}${g.sellAt!=null?` Sell watch at ${pr(g.sellAt)} or higher.`:''}`];
}
/* ----- Test: the same rules on real past prices of several coins ----- */
const BIV={6048e5:'1w',9e5:'15m',18e5:'30m',36e5:'1h',72e5:'2h',144e5:'4h',216e5:'6h',288e5:'8h',432e5:'12h',864e5:'1d',6e4:'1m',18e4:'3m',3e5:'5m'};
function helpView(){
  const w=[['Trade','one buy, then one sell.'],['Average per trade','all results added up, divided by the number of trades. A few big wins can make it look better than it is.'],['Usual trade','the middle result. Shows what a normal trade does.'],['Wins vs losses','money won divided by money lost. Below 1 = you lose. 1.5 or more = good.'],['Worst loss streak','the biggest fall your money took from a high point. -40% means 100 became 60.'],['Old / new prices','first half and second half of the history. Both should win.'],['New prices','prices the app did not use to choose. This is the honest test.'],['Just holding','buy once, never sell.'],['Sell if price closes below','your safety exit. It limits the loss when you are wrong.'],['Heat (0-100)','how stretched the price is. Low = beaten down, high = overheated.'],['Bitcoin rising','Bitcoin is above its recent average price.']];
  return`<div class="ex">${w.map(x=>`<div><b>${x[0]}:</b> ${x[1]}</div>`).join('')}</div>`;
}
/* ----- saved history: every test / auto result, and a paper log of live buy signals (kept on this device, synced with your account) ----- */
const jget=k=>{try{return JSON.parse(localStorage.getItem(k)||'[]')}catch(e){return[]}};
const jset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));if(window.cloudDirty)window.cloudDirty()}catch(e){}};
const ago=t=>{const d=Math.floor((Date.now()-t)/864e5);return d<1?'today':d===1?'yesterday':d+' days ago'};
const dshort=t=>new Date(t).toLocaleDateString('en',{day:'numeric',month:'short'});
function saveTest(r){
  const a=r.all,ok=a.n>=30&&a.low>0&&r.early.ret>0&&r.late.ret>0&&a.pf>=1.3;
  jset('pro_hist',jget('pro_hist').concat([{t:Date.now(),k:'Test',sym:S.sym,tf:S.tf,coins:r.coins.length,v:a.n<30?'Too few trades':ok?'Passed':'Failed',n:a.n,ret:a.ret,med:a.med,pf:a.pf,dd:r.dd.worst}]).slice(-40));
}
function saveAuto(r){
  const u=r.unSel,ok=u.n>=30&&u.ret>0&&u.pf>=1.3;
  jset('pro_hist',jget('pro_hist').concat([{t:Date.now(),k:'Auto',sym:S.sym,tf:S.tf,coins:r.coins,v:!r.picked.length?'Nothing worked':u.n<30?'Too few trades':ok?'Passed':'Failed',n:u.n,ret:u.ret,med:u.med,pf:u.pf,dd:r.unDD}]).slice(-40));
}
function lastNote(){
  const h=jget('pro_hist').filter(x=>x.tf===S.tf).pop();if(!h)return'<div class="n">Not tested on this timeframe yet. Press Test.</div>';
  const d=Math.floor((Date.now()-h.t)/864e5);
  return`<div class="n">Last ${h.k.toLowerCase()} on ${esc(S.tf)}: <b>${h.v}</b> (${ago(h.t)})${d>60?'. That is old, test again.':''}</div>`;
}
/* paper log: follows the same rules, no money. A buy signal is logged when you open this panel; it closes by itself when the rules say sell. */
function paper(g){
  try{
    const L=jget('pro_paper'),sym=S.sym,tf=S.tf;let ch=false;
    if(g.state==='buy'&&g.at!=null&&g.entry&&!L.some(x=>x.sym===sym&&x.tf===tf&&x.t0===g.at)){L.push({sym,tf,t0:g.at,entry:g.entry,stop:g.stop,open:1});ch=true}
    for(const x of L){if(!x.open||x.sym!==sym||x.tf!==tf)continue;
      const t=(g.trades||[]).find(q=>q.t0===x.t0&&q.how);
      if(t){x.open=0;x.xp=t.xp;x.t1=t.t1;x.how=t.how;x.ret=t.ret;ch=true}}
    if(ch)jset('pro_paper',L.slice(-200));
  }catch(e){}
}
function cloudView(){
  const D=window.DAILY;if(!D||!D.updated||D.updated<1e12)return`<div class="ex"><div><b>Runs by itself in the cloud</b></div><div>Not running yet. Add the daily.yml file on GitHub (see the steps) and results will appear here.</div></div>`;
  const pc=x=>(x>=0?'+':'')+x.toFixed(1)+'%',P=(D.paper&&D.paper.trades)||[],cl=P.filter(x=>!x.open),op=P.filter(x=>x.open),won=cl.filter(x=>x.ret>0).length;
  const avg=cl.length?100*cl.reduce((a,x)=>a+x.ret,0)/cl.length:0,day=Math.min(90,Math.floor((Date.now()-D.paper.start)/864e5)+1),sc=D.scan;
  const stale=Date.now()-D.updated>3*864e5?'<div style="color:#e08a00">This is more than 3 days old. The daily run may have stopped.</div>':'';
  const op2=op.slice(0,5).map(x=>`<div>${esc(x.sym)} · bought ${dshort(x.t0)} at ${pr(x.entry)}${x.last?` · now ${pc((x.last/x.entry-1)*100)}`:''}</div>`).join('');
  return`<div class="ex"><div><b>Runs by itself in the cloud</b> · updated ${ago(D.updated)}</div>${stale}`+
    `<div>Paper log: ${esc(D.paper.rule)}, ${D.paper.coins} coins, 1D, no money. Day ${day} of 90.</div>`+
    `<div>${cl.length} closed, ${won} won${cl.length?`, average ${pc(avg)}`:''}. ${op.length} open.</div>${op2}`+
    (sc?(sc.none?'<div>Weekly Auto: too few trades to pick.</div>':`<div style="margin-top:4px"><b>Weekly Auto</b> (${ago(sc.at)}): <b style="color:${sc.verdict==='Passed'?GREEN:sc.verdict==='Failed'?RED:'#e08a00'}">${sc.verdict}</b><br><span style="margin-left:8px">${esc(sc.variant)} · ${sc.picked.length} coins · new prices ${sc.unseen.n?pc(sc.unseen.ret):'–'} · wins vs losses ${sc.unseen.n?(sc.unseen.pf>=99?'99+':sc.unseen.pf.toFixed(2)):'–'}</span></div>`):'')+(sc&&sc.variants?`<div style="margin-top:4px"><b>Weekly Test, all ways</b> (${sc.coins} coins, 1D, ${ago(sc.at)})</div>`+sc.variants.map(v=>`<div style="margin-left:8px">${esc(v.name)}<br><span style="margin-left:8px">average ${pc(v.ret)} · new prices ${v.newRet==null?'–':pc(v.newRet)} · wins vs losses ${v.pf>=99?'99+':v.pf.toFixed(2)} · usual ${pc(v.med)}</span></div>`).join(''):'')+`</div>`;
}
function ewView(){
  const H=window.EW_HIST||[];
  if(!H.length)return`<div class="ex"><div><b>Elliott accuracy, month by month</b></div><div>No monthly check yet. It runs by itself on the 1st of each month once monthly.yml is added on GitHub.</div></div>`;
  const a=H[H.length-1],b=H[H.length-2],f=x=>x.unRight==null?'–':x.unRight.toFixed(0)+'% (chance '+x.unChance.toFixed(0)+'%)';
  const trend=!b||b.unRight==null||a.unRight==null?'':a.unRight>b.unRight+2?'Better than last month.':a.unRight<b.unRight-2?'Worse than last month.':'About the same as last month.';
  return`<div class="ex"><div><b>Elliott accuracy, month by month</b></div>`+
   `<div>${esc(a.built)}: right ${f(a)} on new prices, ${a.unN} cases${a.used?'':' · <b style="color:#e08a00">not used: '+esc(a.why)+'</b>'}</div>`+
   (b?`<div>${esc(b.built)}: right ${f(b)}</div>`:'')+(trend?`<div>${trend}</div>`:'')+
   `<div>Near chance means no edge. The wave rules never change by themselves.</div></div>`;
}
function logView(){
  const L=jget('pro_paper'),H=jget('pro_hist'),cl=L.filter(x=>!x.open),op=L.filter(x=>x.open),won=cl.filter(x=>x.ret>0).length;
  const avg=cl.length?100*cl.reduce((a,x)=>a+x.ret,0)/cl.length:0,first=L.length?Math.min(...L.map(x=>x.t0)):0,day=first?Math.min(90,Math.floor((Date.now()-first)/864e5)+1):0;
  const pc=x=>(x>=0?'+':'')+x.toFixed(1)+'%';
  const pl=L.slice(-6).reverse().map(x=>`<div>${esc(x.sym)} ${esc(x.tf)} · ${dshort(x.t0)} · buy ${pr(x.entry)} → ${x.open?'<b>still open</b>':`<b style="color:${x.ret>0?GREEN:RED}">${pc(x.ret*100)}</b> (${x.how==='top'?'sell signal':'stop hit'})`}</div>`).join('')||'<div>No paper trades yet. When a Buy signal shows while this panel is open, it is logged here.</div>';
  const hl=H.slice(-5).reverse().map(x=>`<div>${dshort(x.t)} · ${x.k} · ${esc(x.tf)} · ${x.coins} coins · <b style="color:${x.v==='Passed'?GREEN:x.v==='Failed'?RED:'#e08a00'}">${x.v}</b><br><span style="margin-left:8px">average ${pc(x.ret)} · usual ${pc(x.med)} · wins vs losses ${x.pf>=99?'99+':x.pf.toFixed(2)} · worst loss streak -${(x.dd*100).toFixed(0)}%</span></div>`).join('')||'<div>No saved tests yet.</div>';
  return cloudView()+ewView()+`<div class="ex"><div><b>Paper log on this phone (only while the panel is open)</b>${day?` · day ${day} of 90`:''}</div>`+
   (L.length?`<div>${cl.length} closed, ${won} won${cl.length?`, average ${pc(avg)}`:''}. ${op.length} still open.</div>`:'')+pl+
   `<div style="margin-top:4px"><b>Saved tests</b> (last 5)</div>${hl}`+
   `<div class="in"><button data-a="clearlog">Clear log</button></div></div>`;
}
/* ----- Auto scan: pick rules + coins on old data only, then judge the pick on data it never saw ----- */
const SCAN='BTC ETH BNB SOL XRP ADA DOGE AVAX LINK DOT LTC TRX ATOM UNI NEAR BCH ETC XLM GALA SAND MANA APE LUNC FTT AXS ICP FIL EOS SHIB MATIC ALGO VET THETA CHZ ENJ FTM EGLD AAVE'.split(' ').map(x=>x+'USDT');
function stopScan(){if(A.w){A.w.terminate();A.w=null}A.step='';A.res=null;A.err=''}
function startScan(){
  stopScan();const iv=BIV[IV];if(!iv){A.err='Pick 1h, 4h, 1D or 1W to run the scan.';return}
  const own=S.sym.toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/USD$/,'USDT');
  A.step='Loading past prices…';A.w=new Worker('js/27-test-worker.js?v=20270207');
  A.w.onmessage=e=>{const m=e.data;
    if(m.step)A.step=m.step;
    else{A.w.terminate();A.w=null;A.step='';if(m.done.none)A.err='Too few trades to pick anything. Try 1D, or the Test with more coins.';else{A.res=m.done;saveAuto(A.res)}}
    if(P.on&&P.g){panel();place()}};
  A.w.onerror=()=>{stopScan();A.err='The scan could not run.';if(P.on&&P.g){panel();place()}};
  A.w.postMessage({scan:1,syms:[...new Set([own].concat(SCAN))],iv});
}
function autoView(){
  if(A.err)return`<div class="ex">${A.err}</div><div class="r3"><button data-a="rescan">Scan again</button></div>`;
  const r=A.res;if(!r)return`<div class="ex"><div>${A.step}</div><div>Testing about 40 coins. This can take many minutes on 1h. Keep this open.</div></div>`;
  const u=r.unSel,t=r.tuneSel,ok=u.n>=30&&u.ret>0&&u.pf>=1.3;
  const [v,col,next]=!r.picked.length?['No coin worked on old prices','#e08a00','Do not trade this.']
    :u.n<30?['Too few trades to judge','#e08a00','Try the 1D timeframe.']
    :ok?['The pick passed on new prices',GREEN,'Still practice 90 days with no real money.']
    :['The pick failed on new prices',RED,'It only looked good on old prices. That was luck.'];
  const pcx=x=>(x>=0?'+':'')+x.toFixed(2)+'%',f=x=>x.n?pcx(x.ret):'–';
  const chips=r.picked.map(x=>x.replace('USDT','')).join(', ')||'none';
  return`<div class="s" style="color:${col}">${v}<small>${next}</small></div>`+
   `<div class="g"><span>Best way (on old prices)</span><b>${esc(r.variant)}</b><span>Coins that worked before</span><b>${r.picked.length} of ${r.coins}</b>`+
   `<span>Old prices (where it was picked)</span><b>${f(t)}</b><span>NEW prices (the real test)</span><b style="color:${u.n&&u.ret>0?GREEN:RED}">${f(u)}</b>`+
   (u.n?`<span>Usual trade, new prices</span><b>${pcx(u.med)}</b><span>Wins vs losses, new prices</span><b>${u.pf>=99?'99+':u.pf.toFixed(2)}</b><span>Worst loss streak, new prices</span><b>-${(r.unDD*100).toFixed(0)}%</b><span>Beat holding</span><b>${r.beat} of ${r.picked.length}</b>`:'')+
   `<span>Same way on ALL coins, new prices</span><b>${f(r.unAll)}</b></div>`+
   `<div class="n"><b>Coins picked:</b> ${esc(chips)}${r.skipped.length?`<br>Not on Binance, skipped: ${esc(r.skipped.join(', ').replace(/USDT/g,''))}`:''}</div>`+
   `<div class="n">Picking the best from old prices always looks great on old prices. Only the NEW prices line counts.</div>`+
   `<div class="r3">${r.picked.length?'<button data-a="usecoins">Use these coins in Test</button>':''}<button data-a="rescan">Scan again</button></div>`;
}
/* coins to test: your own chart's coin always comes first. Coins Binance no longer has are skipped and listed. */
const BIG='BTC ETH BNB SOL XRP'.split(' '),MID='ADA DOGE AVAX LINK DOT LTC'.split(' '),REST='TRX ATOM UNI NEAR BCH ETC XLM'.split(' '),WEAK='GALA SAND MANA APE LUNC FTT AXS ICP FIL EOS'.split(' ');
const SETS={6:BIG,12:BIG.concat(MID),20:BIG.concat(MID,REST),30:BIG.concat(MID,REST,WEAK)};
const LBL={6:'6 coins (fast)',12:'12 coins',20:'20 coins',30:'30 coins incl. weak ones (slow, most honest)',custom:'My own list'};
const pick=()=>{let c='12',t='';try{c=localStorage.getItem('pro_coins')||'12';t=localStorage.getItem('pro_coins_txt')||''}catch(e){}return{c,t}};
function coinList(own){
  const{c,t}=pick(),clean=x=>x.toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/USD$/,'').replace(/USDT$/,'')+'USDT';
  const base=c==='custom'?t.split(/[\s,;]+/).filter(Boolean).map(x=>clean(x).replace(/^USDT$/,'')).filter(Boolean):(SETS[c]||SETS[12]).map(x=>x+'USDT');
  return[...new Set([own].concat(base))].slice(0,40);
}
function stopTest(){if(T.w){T.w.terminate();T.w=null}T.step='';T.res=null;T.err=''}
function startTest(){
  stopTest();
  const iv=BIV[IV];if(!iv){T.err='Pick 1h, 4h, 1D or 1W to run the test.';return}
  const own=S.sym.toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/USD$/,'USDT');
  const syms=coinList(own);
  T.step='Loading past prices…';
  T.w=new Worker('js/27-test-worker.js?v=20270207');
  T.w.onmessage=e=>{const m=e.data;
    if(m.step)T.step=m.step;
    else{T.w.terminate();T.w=null;T.step='';if(m.done.coins.length){T.res=m.done;saveTest(T.res)}else T.err='Could not load past prices. Check your connection and try again.'}
    if(P.on&&P.g){panel();place()}};
  T.w.onerror=()=>{stopTest();T.err='The test could not run.';if(P.on&&P.g){panel();place()}};
  T.w.postMessage({syms,iv});
}
const sg=x=>(x>=0?'+':'')+(x*100).toFixed(0)+'%',pc=x=>(x>=0?'+':'')+x.toFixed(2)+'%';
function picker(){
  const{c,t}=pick();
  return`<div class="ex"><div class="in">Coins to test <select id="pc">${Object.keys(LBL).map(k=>`<option value="${k}"${k===c?' selected':''}>${LBL[k]}</option>`).join('')}</select></div>`+
    `<div class="in" id="pcw" style="${c==='custom'?'':'display:none'}"><input id="pt" style="width:100%" placeholder="e.g. ADA, DOGE, SHIB" value="${esc(t)}"></div>`+
    `<div class="in"><button data-a="rerun">Run again</button></div></div>`;
}
function testView(){
  if(T.err)return`<div class="ex">${T.err}</div>`+picker();
  const r=T.res;if(!r)return`<div class="ex"><div>${T.step}</div><div>This can take a few minutes with many coins.</div></div>`;
  const a=r.all,n=a.n,d=t=>new Date(t).toLocaleDateString('en',{month:'short',year:'numeric'});
  const good=n>=30&&a.low>0&&r.early.ret>0&&r.late.ret>0&&a.pf>=1.3;
  const [v,col,next]=n<30?['Not enough trades to judge','#e08a00','Don\'t trade real money on it. Try another timeframe, such as 1h.']
    :good?['Passed the test',GREEN,'Next: practice with no real money first.']
    :['Failed the test',RED,'Don\'t trade real money on these signals.'];
  const rows=r.coins.map(c=>`<span>${esc(c.sym)} · ${c.n} trades</span><b>${sg(c.sys)} vs ${sg(c.hold)}</b>`).join('');
  const luck=n&&a.ret>0&&a.med<=0?'The average looks good only because a few big wins hide many small losses. A normal trade loses.':
    n&&a.ret<=0?'':n&&a.pf<1.3?'Wins are not much bigger than losses. Too thin to trust.':'';
  const vt=x=>x.all.n?`<small>usual trade ${pc(x.all.med)} · wins vs losses ${x.all.pf>=99?'99+':x.all.pf.toFixed(2)} · worst loss streak ${(x.dd.worst*100).toFixed(0)}%</small>`:'';
  const brief=n?`<div class="n"><b>In short:</b> out of 100 trades, about ${Math.round(a.win)} win. The average trade ${a.ret>=0?'gains':'loses'} ${Math.abs(a.ret).toFixed(1)}%. A usual trade ${a.med>=0?'gains':'loses'} ${Math.abs(a.med).toFixed(1)}%.</div>`:'';
  return`<div class="s" style="color:${col}">${v}<small>${next}</small></div>`+brief+
    `<div class="g"><span>Trades tested</span><b>${n}</b>${n?`<span>Trades that won</span><b>${r.won} of ${n} (${a.win.toFixed(0)}%)</b><span>Average per trade</span><b>${pc(a.ret)}</b><span>Usual trade</span><b style="color:${a.med>=0?GREEN:RED}">${pc(a.med)}</b><span>Wins vs losses (want 1.5+)</span><b style="color:${a.pf>=1.5?GREEN:a.pf>=1?'#e08a00':RED}">${a.pf>=99?'99+':a.pf.toFixed(2)}</b><span>Worst loss streak</span><b style="color:${r.dd.worst>.4?RED:r.dd.worst>.2?'#e08a00':GREEN}">-${(r.dd.worst*100).toFixed(0)}%</b><span>Old prices / new prices</span><b>${r.early.n?r.early.ret.toFixed(2)+'%':'–'} / ${r.late.n?r.late.ret.toFixed(2)+'%':'–'}</b>`:''}</div>`+
    (luck?`<div class="n"><b>Careful:</b> ${luck}</div>`:'')+
    `<div class="n"><b>App signals vs just holding</b> (${r.coins.length} coins)</div><div class="g">${rows}</div>`+
    (r.skipped&&r.skipped.length?`<div class="n">Not on Binance, skipped: ${esc(r.skipped.join(', '))}</div>`:'')+
    (r.variants?`<div class="n"><b>Other ways to use the signals</b></div><div class="g">${r.variants.map(v=>`<span>${esc(v.name)} · ${v.all.n} trades</span><b>${v.all.n?(v.all.ret>=0?'+':'')+v.all.ret.toFixed(2)+'% · newest prices: '+(v.new.n?(v.new.ret>=0?'+':'')+v.new.ret.toFixed(2)+'%':'–')+' · beat holding in '+v.beat+' of '+r.coins.length+vt(v):'–'}</b>`).join('')}</div>`:'')+
    `<div class="n">Real Binance prices, ${esc(S.tf)}, ${d(Math.min(...r.coins.map(c=>c.from)))} to ${d(Math.max(...r.coins.map(c=>c.to)))}. Past results don't promise the future. Results include trading costs.</div>`+picker();
}
/* the panel */
function panel(){
  const g=P.g,p=proof();let [name,col]=STATE[g.state];const [h,t]=words(g);
  if(g.state==='wait'&&g.lean){name=g.lean>0?'Near a bottom':'Near a top';col=g.lean>0?GREEN:RED}
  const base=S.sym.replace(/(USDT|USDC|FDUSD|BUSD|USD|EUR|GBP|BTC|ETH)$/,'')||'units';
  const rw=[];
  if(g.entry)rw.push(['Bought at',pr(g.entry),''],['Sell if price closes below',pr(g.stop),RED],['Recent high',pr(g.top||g.hi),GREEN]);
  else{if(g.buyAt!=null)rw.push(['Buy watch (at or below)',pr(g.buyAt),GREEN]);if(g.sellAt!=null)rw.push(['Sell watch (at or above)',pr(g.sellAt),RED])}
  rw.push(['Heat (0-100) / direction',g.rsi.toFixed(0)+' / '+(g.trend>0?'up':g.trend<0?'down':'–'),'']);
  if(g.score!=null)rw.push(['Signal strength',g.score+' of 10'+(g.ew?' · waves agree':''),'']);
  const grid=`<div class="g">${rw.map(r=>`<span>${r[0]}</span><b${r[2]?` style="color:${r[2]}"`:''}>${r[1]}</b>`).join('')}</div>`;
  const sz=g.state==='buy'||g.state==='hold'?g:g.state==='wait'&&g.lean>0&&g.ext!=null?{entry:g.cur,stop:g.ext-.5*g.atr}:null,size=!!(sz&&sz.stop<sz.entry);
  let ex='';
  if(P.help)ex=helpView();
  else if(P.log)ex=logView();
  else if(P.auto)ex=autoView();
  else if(P.test)ex=testView();
  else if(P.size&&size){
    let A=1000,R=1;try{A=+localStorage.getItem('pro_acc')||1000;R=+localStorage.getItem('pro_rk')||1}catch(e){}
    ex=`<div class="ex"><div class="in">My money <input id="pa" type="number" min="0" value="${A}"> Risk % <input id="pk" type="number" min="0" step="0.1" value="${R}"></div><div id="po"></div></div>`;
  }else if(P.why){
    const s=SPOT.stats(g.trades);
    ex=`<div class="ex"><div>${p.text}</div><div>On this chart: ${s.n?`<b>${s.n}</b> past trades, ${s.win.toFixed(0)}% winners, ${s.ret.toFixed(2)}% average after fees.${s.n<30?' Too few to prove anything.':''}`:'no closed trades in the loaded history.'}</div><div>Rules: a bottom is a sharp drop from the 50-candle high, RSI low, then a candle closes above the previous high. A top is the mirror image. A wave 4 / wave 5 / C ending at the same spot adds points. Sell on a top signal or if a candle closes below the stop. Not financial advice.</div></div>`;
  }
  pp.innerHTML=`<div class="h"><i style="background:${col}"></i><b>${name}</b><span>${esc(S.sym)} · ${esc(S.tf)}</span><span class="sp"></span><em class="pf ${p.ok?'ok':''}" style="font-style:normal">${p.ok?'Tested':'Unproven'}</em><button class="x" data-a="x" title="Close">✕</button></div>`+
    `<div class="s">${h}<small>${t}</small></div>`+grid+(P.test||P.auto||P.help||P.log?'':lastNote())+ex+
    `<div class="r3">${size?`<button data-a="size" class="${P.size?'on':''}">Size</button>`:''}<button data-a="why" class="${P.why?'on':''}">Why</button><button data-a="test" class="${P.test?'on':''}">Test</button><button data-a="auto" class="${P.auto?'on':''}">Auto</button><span class="sp"></span><button data-a="log" class="${P.log?'on':''}">Log</button><button data-a="help" class="${P.help?'on':''}">Words</button></div>`;
  if(P.size&&size&&!P.test){
    const calc=()=>{const A=+$('#pa').value,R=+$('#pk').value,E=sz.entry,d=E-sz.stop+SPOT.FEE*(E+sz.stop),o=$('#po');
      try{localStorage.setItem('pro_acc',A);localStorage.setItem('pro_rk',R)}catch(e){}
      if(!(A>0&&R>0&&d>0)){o.textContent='Enter your money and risk.';return}
      const u=Math.min(A*R/100/d,A/(E*(1+SPOT.FEE)));   /* spot: never more than the money you have */
      o.innerHTML=`Buy about <b>${num(u)} ${esc(base)}</b> at ${pr(E)} (costs ${num(u*E)}). If the stop is hit near ${pr(sz.stop)} you lose about <b>${num(u*d)}</b>.`};
    $('#pa').oninput=$('#pk').oninput=calc;calc();
  }
}
function show(){panel();pp.classList.add('open');place();draw(P.g);btn.classList.add('on')}
function close(){stopTest();stopScan();P.help=false;P.log=false;P.auto=false;P.test=false;P.on=false;P.g=null;pp.classList.remove('open');btn.classList.remove('on');clearDraw()}
const note=(a,b)=>{pp.innerHTML=`<div class="h"><i style="background:${GREY}"></i><b>${a}</b><span class="sp"></span><button class="x" data-a="x" title="Close">✕</button></div><div class="n">${b}</div>`;pp.classList.add('open');place()};

pp.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;if(['test','size','why','auto'].includes(a))P.log=false;
  if(a==='x')close();
  else if(a==='log'){P.log=!P.log;P.help=false;panel();place()}
  else if(a==='clearlog'){if(confirm('Delete the paper log and saved test history?')){jset('pro_paper',[]);jset('pro_hist',[]);panel();place()}}
  else if(a==='help'){P.log=false;P.help=!P.help;panel();place()}
  else if(a==='auto'){P.help=false;P.auto=!P.auto;P.test=P.size=P.why=false;if(P.auto&&!A.w&&!A.res)startScan();panel();place()}
  else if(a==='rescan'){startScan();panel();place()}
  else if(a==='usecoins'){try{localStorage.setItem('pro_coins','custom');localStorage.setItem('pro_coins_txt',A.res.picked.map(x=>x.replace('USDT','')).join(', '))}catch(x){}P.auto=false;P.test=true;startTest();panel();place()}
  else if(a==='test'){P.help=false;P.auto=false;P.test=!P.test;P.size=P.why=false;if(P.test&&!T.w&&!T.res)startTest();panel();place()}
  else if(a==='rerun'){const c=$('#pc').value,t=$('#pt')?$('#pt').value:'';try{localStorage.setItem('pro_coins',c);localStorage.setItem('pro_coins_txt',t)}catch(x){}startTest();panel();place()}
  else if(a==='size'){P.help=false;P.size=!P.size;P.why=P.test=P.auto=false;panel();place()}
  else if(a==='why'){P.help=false;P.why=!P.why;P.size=P.test=P.auto=false;panel();place()}
});

pp.addEventListener('change',e=>{if(e.target.id==='pc'){const w=$('#pcw');if(w)w.style.display=e.target.value==='custom'?'':'none'}});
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
  try{P.g=compute()}catch(e){note('No reading','The count failed.');return}
  if(!P.g){note('No reading','Needs at least 140 candles.');return}
  P.why=false;P.size=false;paper(P.g);show();
}
btn.onclick=()=>P.on?close():run();

/* symbol or timeframe changed: remove it. A new candle: read again */
setInterval(()=>{
  if(!P.on)return;
  if(P.key!==key())return close();
  if(P.g&&BARS.length&&BARS[BARS.length-1].t!==P.g.last){const g=compute();if(g){P.g=g;paper(g);show()}}
},1000);
setInterval(()=>{if(P.on&&pp.classList.contains('open'))place()},800);
addEventListener('keydown',e=>{if(e.key==='Escape'&&P.on)close()});
})();
