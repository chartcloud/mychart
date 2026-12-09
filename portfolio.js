"use strict";
/* PORTFOLIO TEST: one account, all coins together, like real trading. Never touches the app.
   Runs by itself at the end of tools/spot-backtest.js (the normal Backtest button), or:  node tools/portfolio.js
   Steps are fixed BEFORE running (no searching for the best number), each step adds ONE idea to the one before:
     A fixed 10% of the account per trade, no limit        (the naive way)
     B risk 1% of the account per trade (size set by the stop distance)
     C B + at most 5 trades open at once
     D C + buy only while Bitcoin is above its 200 average
     E D + a small dip-buy sleeve (RSI(2) under 30 inside an uptrend, sells when price is back over the 20 average, stop 3 ATR, risk 0.5%)
   Honest fills: buy and sell at the NEXT candle's open, 0.1% fee + 0.1% slippage per side.
   Compared with: just holding Bitcoin, and the simplest rule (hold Bitcoin only while it is above its 200 average).
   Timeframes: 1d, 6h (downloaded here if missing; uses the 4h rules), 4h. */
const fs=require('fs'),path=require('path');
const DAY=864e5,SLIP=0.001,WANT6=7000,HOSTS=['https://data-api.binance.vision','https://api.binance.com','https://api1.binance.com'];
const TFS=['1d','6h','4h'],MSF={'1d':DAY,'6h':216e5,'4h':144e5};
const dirOf=(tf,extra)=>tf==='6h'?path.join(__dirname,'portfolio-data','6h',extra?'extra':'main'):path.join(__dirname,extra?'data-extra':'data',tf);   /* 6h lives in its own folder so tools/spot-backtest.js never scans it */
const rows=a=>a.map(r=>({t:r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4],v:+r[5]}));
const load=dir=>fs.existsSync(dir)?fs.readdirSync(dir).filter(f=>f.endsWith('.json')).sort().map(f=>({sym:f.replace('.json',''),bars:rows(JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')))})):[];
async function get(p){let err;for(const h of HOSTS){try{const r=await fetch(h+p);if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}catch(e){err=e}}throw err}
/* 6h candles are not in tools/download.js, so they are fetched here (same coins as the 4h folders) */
async function need6h(log){
  for(const ex of[false,true]){
    const dn=ex?'data-extra':'data',d6=dirOf('6h',ex),d4=dirOf('4h',ex);
    if(!fs.existsSync(d4))continue;
    if(fs.existsSync(d6)&&fs.readdirSync(d6).some(f=>f.endsWith('.json')))continue;
    fs.mkdirSync(d6,{recursive:true});let ok=0;
    for(const f of fs.readdirSync(d4).filter(f=>f.endsWith('.json'))){
      const sym=f.replace('.json','');let out=[],end=Date.now();
      try{while(out.length<WANT6){const a=await get(`/api/v3/klines?symbol=${sym}&interval=6h&limit=1000&endTime=${end}`);if(!a.length)break;out=a.concat(out);end=a[0][0]-1;if(a.length<1000)break}}
      catch(e){log('  6h '+sym+' failed: '+e.message);continue}
      const now=Date.now();out=out.filter(k=>k[6]<now).map(k=>k.slice(0,6));
      if(out.length<400)continue;fs.writeFileSync(path.join(d6,f),JSON.stringify(out));ok++;
    }
    log('  6h candles downloaded for '+ok+' coins ('+dn+')');
  }
}
/* dip-buy sleeve trades for one coin: RSI(2) under 30 while price is over its 50 and 200 averages */
function dips(b,P,ci){
  const n=b.length,R2=[];let ag=0,al=0;
  for(let i=0;i<n;i++){const d=i?b[i].c-b[i-1].c:0,g=d>0?d:0,l=d<0?-d:0;ag=i?(ag+g)/2:0;al=i?(al+l)/2:0;R2[i]=al===0?(ag===0?50:100):100-100/(1+ag/al)}
  const out=[];
  for(let i=205;i<n-1;i++){
    if(!(R2[i]<30&&b[i].c>P.E50[i]&&b[i].c>P.E200[i]))continue;
    const stop=b[i].c-3*P.A[i];let ex=-1;
    for(let j=i+1;j<n;j++)if(b[j].c<stop||b[j].c>P.E20[j]||j-i>=10){ex=j;break}
    out.push({c:ci,i0:i,i1:ex,stop0:stop,kind:'dip'});
    if(ex<0)break;i=ex;
  }
  return out;
}
/* one account, marked to market on every candle */
function sim(U,cands,cfg,from,FEE){
  const ent=new Map(),ext=new Map();
  for(const k of cands){
    if(k.kind==='dip'&&!cfg.dip)continue;
    const b=U.coins[k.c].bars;if(k.i0+1>=b.length)continue;
    if(cfg.btc&&!U.btcUp(b[k.i0].t))continue;
    const te=b[k.i0+1].t;if(te<from)continue;
    if(!ent.has(te))ent.set(te,[]);ent.get(te).push(k);
    if(k.i1>=0&&k.i1+1<b.length){const tx=b[k.i1+1].t;if(!ext.has(tx))ext.set(tx,[]);ext.get(tx).push(k)}
  }
  let cash=1,closed=0,wins=0,expo=0,m=0;const pos=new Map(),S=[];let started=false;
  for(const ts of U.ts){
    if(ts<from)continue;
    if(!started){S.push([ts-1,1]);started=true}
    const ex=ext.get(ts);
    if(ex)for(const k of ex){const p=pos.get(k.c);if(p&&p.k===k){const o=U.coins[k.c].bars[k.i1+1].o,v=p.q*o*(1-SLIP-FEE);cash+=v;closed++;if(v>p.cost)wins++;pos.delete(k.c)}}
    const en=ent.get(ts);
    if(en)for(const k of en){
      if(pos.has(k.c)||pos.size>=cfg.max)continue;
      const b=U.coins[k.c].bars,pe=b[k.i0+1].o,px=pe*(1+SLIP);
      let eq=cash;for(const p of pos.values())eq+=p.q*p.last;
      const d=Math.max((pe-k.stop0)/pe,.01);
      let v=cfg.fixed?eq*cfg.fixed:eq*(k.kind==='dip'?cfg.riskDip:cfg.risk)/d;
      v=Math.min(v,eq*.25,cash);
      if(v<eq*.005)continue;
      cash-=v;pos.set(k.c,{q:v/(px*(1+FEE)),k,last:pe,cost:v});
    }
    let eq=cash,inv=0;
    for(const [c,p] of pos){const i=U.coins[c].idx.get(ts);if(i!=null)p.last=U.coins[c].bars[i].c;eq+=p.q*p.last;inv+=p.q*p.last}
    S.push([ts,eq]);expo+=inv/eq;m++;
  }
  return{S,closed,wins,inv:m?expo/m:0};
}
const btcHold=(bars,from)=>{const b=bars.filter(x=>x.t>=from);if(!b.length)return null;const S=b.map(x=>[x.t,x.c/b[0].o]);S.unshift([b[0].t-1,1]);return S};
function btcTrend(bars,P,from,FEE){
  let eq=1,flag=false,st=false;const S=[];
  for(let i=1;i<bars.length;i++){
    const up=i>=200&&bars[i].c>P.E200[i];
    if(bars[i].t<from){flag=up;continue}
    if(!st){S.push([bars[i].t-1,1]);st=true}
    if(flag)eq*=bars[i].c/bars[i-1].c;
    if(up!==flag)eq*=1-FEE-SLIP;
    flag=up;S.push([bars[i].t,eq]);
  }
  return S;
}
function metrics(S){
  const t0=S[0][0],t1=S[S.length-1][0],yrs=Math.max(.1,(t1-t0)/(365.25*DAY)),e1=S[S.length-1][1];
  let pk=0,dd=0;for(const x of S){if(x[1]>pk)pk=x[1];const d=1-x[1]/pk;if(d>dd)dd=d}
  const D=new Map();for(const x of S)D.set(Math.floor(x[0]/DAY),x[1]);
  const ks=[...D.keys()].sort((a,b)=>a-b),r=[];for(let k=1;k<ks.length;k++)r.push(D.get(ks[k])/D.get(ks[k-1])-1);
  const mu=r.reduce((s,x)=>s+x,0)/r.length,sd=Math.sqrt(r.reduce((s,x)=>s+(x-mu)**2,0)/Math.max(1,r.length-1));
  return{fin:e1,cagr:Math.pow(e1,1/yrs)-1,dd,sharpe:sd?mu/sd*Math.sqrt(365):0};
}
function by(S,keyf){const M=new Map();for(const x of S)M.set(keyf(x[0]),x[1]);return M}
const yearOf=t=>new Date(t).getUTCFullYear(),monOf=t=>{const d=new Date(t);return d.getUTCFullYear()*12+d.getUTCMonth()};
function periodRets(S,keyf){const M=by(S,keyf),ks=[...M.keys()].sort((a,b)=>a-b),o={};let prev=S[0][1];for(const k of ks){o[k]=M.get(k)/prev-1;prev=M.get(k)}return o}
/* chance the result is luck: resample whole months with replacement 3000 times, paired with Bitcoin's same months.
   [chance the average month is not above 0, chance the risk-adjusted result is not better than Bitcoin hold] */
function luck(S,B){
  const a=periodRets(S,monOf),b=periodRets(B,monOf),ks=Object.keys(a).filter(k=>k in b);if(ks.length<12)return null;
  const A=ks.map(k=>a[k]),Bn=ks.map(k=>b[k]),n=ks.length;let seed=777,p1=0,p2=0;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const ms=x=>{const m=x.reduce((s,v)=>s+v,0)/x.length,sd=Math.sqrt(x.reduce((s,v)=>s+(v-m)**2,0)/Math.max(1,x.length-1));return[m,sd]};
  for(let it=0;it<3000;it++){const x=[],y=[];for(let j=0;j<n;j++){const q=rnd()*n|0;x.push(A[q]);y.push(Bn[q])}
    const[m1,s1]=ms(x),[m2,s2]=ms(y);if(m1<=0)p1++;if((s1?m1/s1:0)<=(s2?m2/s2:0))p2++}
  return[p1/3000,p2/3000];
}
const LADDER=[['A fixed 10% per trade, no limit',{fixed:.10,max:99}],
  ['B risk 1% per trade',{risk:.01,max:99}],
  ['C B + max 5 open trades',{risk:.01,max:5}],
  ['D C + only if BTC over 200 avg',{risk:.01,max:5,btc:1}],
  ['E D + dip-buy sleeve',{risk:.01,max:5,btc:1,dip:1,riskDip:.005}]];
const pc=x=>(x>=0?'+':'')+(100*x).toFixed(0)+'%';
module.exports=async function(SPOT,log){
  log('\n\n################ PORTFOLIO TEST (one account, all coins together, honest fills) ################');
  try{await need6h(log)}catch(e){log('  6h download skipped: '+e.message)}
  const FEE=SPOT.FEE,T={};
  for(const tf of TFS){
    const main=load(dirOf(tf,false)),extra=load(dirOf(tf,true));
    if(!main.length){log('  no '+tf+' data, skipped');continue}
    const coins=main.concat(extra).map(c=>({sym:c.sym,bars:c.bars,idx:new Map(c.bars.map((b,i)=>[b.t,i])),cache:{},ex:extra.indexOf(c)>=0}));
    const cands=[];
    coins.forEach((c,ci)=>{
      const R=SPOT.replay(c.bars,SPOT.optFor(c.bars),c.cache);
      for(const t of R.trades)cands.push({c:ci,i0:t.i,i1:t.end,stop0:t.stop0,kind:'trend'});
      if(R.open)cands.push({c:ci,i0:R.open.i,i1:-1,stop0:R.open.stop0,kind:'trend'});
      for(const d of dips(c.bars,c.cache.P,ci))cands.push(d);
    });
    cands.sort((a,b)=>(a.kind==='dip')-(b.kind==='dip')||a.c-b.c);
    const ts=[...new Set(coins.flatMap(c=>c.bars.map(b=>b.t)))].sort((a,b)=>a-b);
    const bi=coins.findIndex(c=>c.sym==='BTCUSDT'),B=bi>=0?coins[bi]:null;
    const btcUp=B?t=>{const i=B.idx.get(t);return i!=null&&i>=200&&B.bars[i].c>B.cache.P.E200[i]}:()=>true;
    T[tf]={coins,cands,ts,B,btcUp,first:B?B.bars[0].t+200*MSF[tf]:ts[0]+200*MSF[tf]};
  }
  const tfs=TFS.filter(t=>T[t]&&T[t].B);
  if(!tfs.length){log('  no data with Bitcoin, nothing to test');return}
  const common=Math.max(...tfs.map(t=>T[t].first)),dstr=t=>new Date(t).toISOString().slice(0,10);
  const head='  step                                final   per year   worst fall   Sharpe   invested   trades  won   luck(>0 / not better than BTC)';
  const run=(tf,from,only)=>{
    const u=T[tf],U=only?{coins:u.coins,ts:u.ts,btcUp:u.btcUp}:u,idxs=u.coins.map((c,i)=>i).filter(i=>!only||u.coins[i].ex);
    const keep=new Set(idxs),cs=only?u.cands.filter(k=>keep.has(k.c)):u.cands;
    const res=LADDER.map(([nm,cfg])=>{const r=sim(U,cs,cfg,from,FEE);return{nm,r,m:metrics(r.S)}});
    const H=btcHold(u.B.bars,from),Tr=btcTrend(u.B.bars,u.B.cache.P,from,FEE);
    return{res,H,Tr,hm:metrics(H),tm:metrics(Tr)};
  };
  const show=(label,tf,from,only)=>{
    const o=run(tf,from,only);
    log('\n  == '+label+' | '+tf+' | from '+dstr(from)+' | '+(only?T[tf].coins.filter(c=>c.ex).length:T[tf].coins.length)+' coins');log(head);
    for(const x of o.res){const l=luck(x.r.S,o.H);
      log('  '+x.nm.padEnd(32)+x.m.fin.toFixed(2).padStart(6)+'x'+pc(x.m.cagr).padStart(10)+pc(-x.m.dd).padStart(13)+x.m.sharpe.toFixed(2).padStart(9)+(100*x.r.inv).toFixed(0).padStart(8)+'%'+String(x.r.closed).padStart(9)+(x.r.closed?(100*x.r.wins/x.r.closed).toFixed(0):'-').padStart(5)+'%   '+(l?(100*l[0]).toFixed(0)+'% / '+(100*l[1]).toFixed(0)+'%':'-'))}
    log('  '+'hold Bitcoin'.padEnd(32)+o.hm.fin.toFixed(2).padStart(6)+'x'+pc(o.hm.cagr).padStart(10)+pc(-o.hm.dd).padStart(13)+o.hm.sharpe.toFixed(2).padStart(9));
    log('  '+'Bitcoin only while over 200 avg'.padEnd(32)+o.tm.fin.toFixed(2).padStart(6)+'x'+pc(o.tm.cagr).padStart(10)+pc(-o.tm.dd).padStart(13)+o.tm.sharpe.toFixed(2).padStart(9));
    return o;
  };
  log('  How to read: "final" = 1.00x is the start money. "worst fall" = biggest drop from a peak. "Sharpe" = return per unit of risk (higher is better).');
  log('  "luck": first number = chance the average month is not above 0, second = chance it is not better than just holding Bitcoin (low is good).');
  const V={};
  for(const tf of tfs)V[tf]=show('COMMON WINDOW, all coins',tf,common,false);
  for(const tf of tfs.filter(t=>t!=='4h'))show('WHOLE HISTORY, all coins',tf,T[tf].first,false);
  for(const tf of tfs)show('ONLY THE 24 EXTRA COINS (never used to tune)',tf,common,true);
  log('\n  == YEAR BY YEAR (whole history, all coins): a real edge should not live in one year only');
  for(const tf of tfs){
    const from=T[tf].first,o=run(tf,from,false),pick=[['B',o.res[1]],['C',o.res[2]],['E',o.res[4]]],yrs={};
    const Y=[['hold BTC',periodRets(o.H,yearOf)],['BTC>200',periodRets(o.Tr,yearOf)]].concat(pick.map(([n,x])=>['step '+n,periodRets(x.r.S,yearOf)]));
    for(const[,r] of Y)for(const k of Object.keys(r))yrs[k]=1;const ks=Object.keys(yrs).sort();
    log('  '+tf+'           '+ks.map(k=>k.padStart(6)).join(' '));
    for(const[n,r] of Y)log('  '+n.padEnd(12)+ks.map(k=>(k in r?pc(r[k]):'-').padStart(6)).join(' '));
  }
  log('\n  == VERDICT (common window, step E vs holding Bitcoin and vs the simple Bitcoin 200-average rule)');
  for(const tf of tfs){
    const o=V[tf],e=o.res[4],l=luck(e.r.S,o.H),beatH=e.m.sharpe>o.hm.sharpe&&e.m.dd<o.hm.dd,beatT=e.m.sharpe>o.tm.sharpe;
    log('  '+tf+': Sharpe '+e.m.sharpe.toFixed(2)+' (hold BTC '+o.hm.sharpe.toFixed(2)+', BTC>200 rule '+o.tm.sharpe.toFixed(2)+'), worst fall '+pc(-e.m.dd)+' (hold BTC '+pc(-o.hm.dd)+')  => '
      +(e.m.sharpe<=0?'NO CLEAR EDGE (the account did not make money per unit of risk)'
        :beatH&&beatT&&l&&l[0]<.1?'WORTH PAPER TRADING (still not proven)'
        :beatH&&beatT?'better than both, but it could be luck (luck chance '+(l?(100*l[0]).toFixed(0)+'%':'-')+')'
        :beatH?'better than holding BTC, but the simple BTC rule is as good or better'
        :'NO CLEAR EDGE over holding Bitcoin'));
  }
  log('  Note: all coins here are still listed today (survivorship), so real results will be a little worse. The only fully clean test is paper trading going forward.');
};
if(require.main===module)module.exports(require('../js/25-spot.js'),console.log).catch(e=>console.log('portfolio test failed:',e.message));
