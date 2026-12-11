"use strict";
/* Runs the Test button off the screen thread: real past Binance prices, the same rules as the Pro panel, after fees. */
importScripts('22-elliott-auto.js?v=202612111400','25-spot.js?v=20270207');
const HOSTS=['https://data-api.binance.vision','https://api.binance.com','https://api1.binance.com'],COUNT=5000,WARM=SPOT.WARM;
async function get(path){let err;for(const h of HOSTS){try{const r=await fetch(h+path);if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}catch(e){err=e}}throw err}
async function history(sym,iv){
  let out=[],end=Date.now();
  while(out.length<COUNT){
    const a=await get(`/api/v3/klines?symbol=${sym}&interval=${iv}&limit=1000&endTime=${end}`);
    if(!a.length)break;out=a.concat(out);end=a[0][0]-1;if(a.length<1000)break;
  }
  const now=Date.now();
  return out.filter(k=>k[6]<now).map(k=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}));   /* closed candles only */
}
/* all the money goes into each trade; an open trade is valued at the last price */
function money(r,bars){
  const F=SPOT.FEE;let m=1;for(const t of r.trades)m*=1+t.ret;
  const o=r.open;if(o)m*=(o.out+o.left*bars[bars.length-1].c)*(1-F)/(o.entry*(1+F));
  return m-1;
}
/* Bitcoin uptrend lookup: is BTC above its 100-candle average at that candle? (same candle, so nothing is peeked) */
function btcGate(b){
  const T=[],U=[];let c=0;
  for(let i=0;i<b.length;i++){c+=b[i].c;if(i>=100)c-=b[i-100].c;T.push(b[i].t);U.push(i>=99&&b[i].c>c/(i>=100?100:i+1))}
  return t=>{let lo=0,hi=T.length-1,r=-1;while(lo<=hi){const m=(lo+hi)>>1;if(T[m]<=t){r=m;lo=m+1}else hi=m-1}return r>=0&&U[r]}
}
async function runTest(D){
  const{syms,iv}=D,cacheBars={},skipped=[];
  const V=SPOT.VARIANTS.map(v=>({name:v[0],opt:v[1],all:[],early:[],late:[],nw:[],beat:0,dd:[],skip:false})),coins=[];
  let gate=null;
  postMessage({step:'Loading Bitcoin for the Bitcoin filter…'});
  try{const bb=await history('BTCUSDT',iv);cacheBars.BTCUSDT=bb;if(bb.length>=WARM+100)gate=btcGate(bb)}catch(x){}
  if(!gate)V.forEach(v=>{if(v.opt.btc)v.skip=true});
  for(let k=0;k<syms.length;k++){
    postMessage({step:`Testing ${syms[k]} (${k+1} of ${syms.length})…`});
    try{
      const bars=cacheBars[syms[k]]||await history(syms[k],iv);if(bars.length<WARM+100){skipped.push(syms[k]);continue}
      const mid=(WARM+bars.length)/2,cut=bars.length*.7,cache={},hold=bars[bars.length-1].c*(1-SPOT.FEE)/(bars[WARM].c*(1+SPOT.FEE))-1;
      V.forEach((v,j)=>{
        if(v.skip)return;
        const opt=v.opt.btc?Object.assign({},v.opt,{btc:gate}):v.opt;
        const r=SPOT.replay(bars,opt,cache),m=money(r,bars);
        for(const t of r.trades){v.all.push(t);(t.i<mid?v.early:v.late).push(t);if(t.i>=cut)v.nw.push(t)}
        if(r.trades.length)v.dd.push(SPOT.drawdown(r.trades));
        if(m>hold)v.beat++;
        if(j===0)coins.push({sym:syms[k],n:r.trades.length,sys:m,hold,from:bars[WARM].t,to:bars[bars.length-1].t});
      });
    }catch(x){skipped.push(syms[k])}
  }
  const b=V[0],dd=a=>a.length?{worst:Math.max(...a),avg:a.reduce((s,x)=>s+x,0)/a.length}:{worst:0,avg:0};
  postMessage({done:{coins,skipped,all:SPOT.stats(b.all),early:SPOT.stats(b.early),late:SPOT.stats(b.late),won:b.all.filter(t=>t.ret>0).length,dd:dd(b.dd),
    variants:V.filter(v=>!v.skip).map(v=>({name:v.name,all:SPOT.stats(v.all),new:SPOT.stats(v.nw),beat:v.beat,dd:dd(v.dd)}))}});
}

/* AUTO SCAN: tune on the older 70% only, pick the best rule set and the coins that worked there,
   then show how that exact pick did on the newest 30% it never saw. If the pick fails there, the "improvement" was luck. */
async function runScan(D){
  const{syms,iv}=D,skipped=[];
  const V=SPOT.VARIANTS.map(v=>({name:v[0],opt:v[1],skip:false,by:{}}));
  let gate=null;postMessage({step:'Loading Bitcoin…'});
  const cacheBars={};
  try{const bb=await history('BTCUSDT',iv);cacheBars.BTCUSDT=bb;if(bb.length>=WARM+100)gate=btcGate(bb)}catch(x){}
  if(!gate)V.forEach(v=>{if(v.opt.btc)v.skip=true});
  let used=0;
  for(let k=0;k<syms.length;k++){
    postMessage({step:`Scanning ${syms[k]} (${k+1} of ${syms.length})…`});
    try{
      const bars=cacheBars[syms[k]]||await history(syms[k],iv);if(bars.length<WARM+100){skipped.push(syms[k]);continue}
      const cut=Math.floor(bars.length*.7),cache={},hold=bars[bars.length-1].c/bars[cut].c-1;used++;
      V.forEach(v=>{
        if(v.skip)return;
        const opt=v.opt.btc?Object.assign({},v.opt,{btc:gate}):v.opt,r=SPOT.replay(bars,opt,cache);
        const tune=r.trades.filter(t=>t.i<cut),un=r.trades.filter(t=>t.i>=cut);
        v.by[syms[k]]={tune,un,hold,sys:un.reduce((m,t)=>m*(1+t.ret),1)-1};
      });
    }catch(x){skipped.push(syms[k])}
  }
  const live=V.filter(v=>!v.skip),pool=(v,key,list)=>[].concat(...(list||Object.keys(v.by)).map(c=>v.by[c][key]));
  const rank=live.map(v=>({v,t:SPOT.stats(pool(v,'tune'))})).filter(x=>x.t.n>=30).sort((a,b)=>b.t.ret-a.t.ret);
  if(!rank.length){postMessage({done:{none:true,coins:used,skipped}});return}
  const best=rank[0].v,names=Object.keys(best.by);
  const good=names.filter(c=>best.by[c].tune.length>=4&&SPOT.stats(best.by[c].tune).ret>0);
  const pickSet=good.length?good:[];
  const rows=names.map(c=>({sym:c,chosen:pickSet.includes(c),tune:SPOT.stats(best.by[c].tune),un:SPOT.stats(best.by[c].un)}));
  const dd=a=>a.length?Math.max(...a):0,sel=pickSet;
  postMessage({done:{coins:used,skipped,variant:best.name,
    ranking:rank.map(x=>({name:x.v.name,tune:x.t,un:SPOT.stats(pool(x.v,'un'))})),
    picked:sel,
    tuneSel:SPOT.stats(pool(best,'tune',sel)),
    unSel:SPOT.stats(pool(best,'un',sel)),unAll:SPOT.stats(pool(best,'un')),
    unDD:dd(sel.map(c=>SPOT.drawdown(best.by[c].un))),
    beat:sel.filter(c=>best.by[c].sys>best.by[c].hold).length,
    avgSys:sel.length?sel.reduce((a,c)=>a+best.by[c].sys,0)/sel.length:0,avgHold:sel.length?sel.reduce((a,c)=>a+best.by[c].hold,0)/sel.length:0,
    rows}});
}
onmessage=e=>e.data.scan?runScan(e.data):runTest(e.data);
