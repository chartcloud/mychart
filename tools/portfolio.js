"use strict";
/* PORTFOLIO TEST: one account, all coins together, like real trading. Never touches the app.
   Runs by itself at the end of tools/spot-backtest.js (the normal Backtest button), or:  node tools/portfolio.js
   Everything is fixed BEFORE running (no searching for the best number). Each new idea is added ALONE on top of step C.
     B  risk 1% of the account per trade (size set by the stop distance)                       [worked]
     C  B + buy only while Bitcoin is above its 200 average                                     [worked on 4h and 6h]
     D  C + buy a coin only if it is stronger than Bitcoin (coin/BTC ratio over its 50-day average)
     E  C + at most 10 trades open, picked in plain order (control: tests the cap itself)
     F  C + at most 10 trades open, the STRONGEST coins first (strength = gain over the last 90 days)
     G  C + half size while the small coins are weak against Bitcoin (average of the coins / BTC under its 50-day average)
   Honest fills: buy and sell at the NEXT candle's open, 0.1% fee + 0.1% slippage per side.
   Compared with what you actually could do instead: hold the same small coins equally (rebalanced monthly, BTC left out),
   and the same coins only while Bitcoin is above its 200 average.
   Timeframes: 1d, 6h (downloaded here if missing; uses the 4h rules), 4h. */
const fs=require('fs'),path=require('path');
const DAY=864e5,SLIP=0.001,WANT6=7000,HOSTS=['https://data-api.binance.vision','https://api.binance.com','https://api1.binance.com'];
const TFS=process.env.QUICK?['1d','4h']:['1d','6h','4h'],MSF={'1d':DAY,'6h':216e5,'4h':144e5};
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
const yearOf=t=>new Date(t).getUTCFullYear(),monOf=t=>{const d=new Date(t);return d.getUTCFullYear()*12+d.getUTCMonth()};
/* equal-weight "hold these coins" value on every candle, rebalanced once a month (a coin joins at the next month start) */
function eqIndex(coins,ts){
  const V=new Map(),last=new Array(coins.length).fill(null);let eq=1,eqM=1,mon=-1,base=last.slice();
  for(const t of ts){
    const m=monOf(t);if(m!==mon){mon=m;eqM=eq;base=last.slice()}
    let s=0,n=0;
    coins.forEach((c,ci)=>{const i=c.idx.get(t);if(i!=null&&base[ci]!=null){s+=c.bars[i].c/base[ci];n++}});
    if(n)eq=eqM*s/n;V.set(t,eq);
    coins.forEach((c,ci)=>{const i=c.idx.get(t);if(i!=null)last[ci]=c.bars[i].c});
  }
  return V;
}
/* coin/BTC ratio over its own average: true when the coin is stronger than Bitcoin (looks back only) */
function rsOk(c,B,n){
  const ok=new Array(c.bars.length).fill(false);if(c===B){ok.fill(true);return ok}
  let ema=null,cnt=0;const a=2/(n+1);
  for(let i=0;i<c.bars.length;i++){const bi=B.idx.get(c.bars[i].t);if(bi==null)continue;const r=c.bars[i].c/B.bars[bi].c;ema=ema==null?r:ema+(r-ema)*a;cnt++;ok[i]=cnt>n&&r>ema}
  return ok;
}
/* one account, marked to market on every candle */
function sim(U,cands,cfg,from,FEE){
  const ent=new Map(),ext=new Map();
  for(const k of cands){
    const b=U.coins[k.c].bars;if(k.i0+1>=b.length)continue;
    if(cfg.btc&&!U.btcUp(b[k.i0].t))continue;
    if(cfg.rs&&!k.rs)continue;
    const te=b[k.i0+1].t;if(te<from)continue;
    if(!ent.has(te))ent.set(te,[]);ent.get(te).push(k);
    if(k.i1>=0&&k.i1+1<b.length){const tx=b[k.i1+1].t;if(!ext.has(tx))ext.set(tx,[]);ext.get(tx).push(k)}
  }
  let cash=1,closed=0,wins=0,expo=0,m=0,started=false;const pos=new Map(),S=[];
  for(const ts of U.ts){
    if(ts<from)continue;
    if(!started){S.push([ts-1,1]);started=true}
    const ex=ext.get(ts);
    if(ex)for(const k of ex){const p=pos.get(k.c);if(p&&p.k===k){const o=U.coins[k.c].bars[k.i1+1].o,v=p.q*o*(1-(k.slip==null?SLIP:k.slip)-FEE);cash+=v;closed++;if(v>p.cost)wins++;pos.delete(k.c)}}
    let en=ent.get(ts);
    if(en&&cfg.rank)en=en.slice().sort((a,b)=>b.str-a.str);   /* strongest coin first when several signals come together */
    if(en)for(const k of en){
      if(pos.has(k.c)||pos.size>=cfg.max)continue;
      const b=U.coins[k.c].bars,pe=b[k.i0+1].o,px=pe*(1+(k.slip==null?SLIP:k.slip));
      let eq=cash;for(const p of pos.values())eq+=p.q*p.last;
      const d=Math.max((pe-k.stop0)/pe,.01);
      let v=eq*cfg.risk/d;
      if(cfg.sw&&!U.altOn(b[k.i0].t))v*=.5;
      if(cfg.mult&&k.mult)v*=k.mult;   /* step H: size by trend agreement */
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
function seriesFrom(V,ts,from){
  const t0=ts.find(t=>t>=from);if(t0==null)return null;const v0=V.get(t0),S=[[t0-1,1]];
  for(const t of ts)if(t>=from)S.push([t,V.get(t)/v0]);return S;
}
/* the simple rule with the same coins: hold them equally only while Bitcoin is above its 200 average */
function indexRule(V,ts,from,B,FEE){
  let eq=1,flag=false,prev=null,st=false;const S=[];
  for(const t of ts){
    const v=V.get(t),i=B.idx.get(t),up=i!=null&&i>=200&&B.bars[i].c>B.cache.P.E200[i];
    if(t<from){flag=up;prev=v;continue}
    if(!st){S.push([t-1,1]);st=true}
    if(flag&&prev!=null)eq*=v/prev;
    if(up!==flag)eq*=1-FEE-SLIP;
    flag=up;prev=v;S.push([t,eq]);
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
function periodRets(S,keyf){const M=new Map();for(const x of S)M.set(keyf(x[0]),x[1]);const ks=[...M.keys()].sort((a,b)=>a-b),o={};let prev=S[0][1];for(const k of ks){o[k]=M.get(k)/prev-1;prev=M.get(k)}return o}
/* chance the result is luck: resample whole months with replacement 3000 times, paired with the "hold the coins" months.
   [chance the average month is not above 0, chance the risk-adjusted result is not better than holding the coins] */
function luck(S,B){
  const a=periodRets(S,monOf),b=periodRets(B,monOf),ks=Object.keys(a).filter(k=>k in b);if(ks.length<12)return null;
  const A=ks.map(k=>a[k]),Bn=ks.map(k=>b[k]),n=ks.length;let seed=777,p1=0,p2=0;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const ms=x=>{const m=x.reduce((s,v)=>s+v,0)/x.length,sd=Math.sqrt(x.reduce((s,v)=>s+(v-m)**2,0)/Math.max(1,x.length-1));return[m,sd]};
  for(let it=0;it<3000;it++){const x=[],y=[];for(let j=0;j<n;j++){const q=rnd()*n|0;x.push(A[q]);y.push(Bn[q])}
    const[m1,s1]=ms(x),[m2,s2]=ms(y);if(m1<=0)p1++;if((s1?m1/s1:0)<=(s2?m2/s2:0))p2++}
  return[p1/3000,p2/3000];
}
const LADDER=[['B risk 1% per trade',{risk:.01,max:99}],
  ['C B + BTC over 200 avg',{risk:.01,max:99,btc:1}],
  ['D C + coin stronger than BTC',{risk:.01,max:99,btc:1,rs:1}],
  ['E C + max 10 trades, plain order',{risk:.01,max:10,btc:1}],
  ['F C + max 10, strongest first',{risk:.01,max:10,btc:1,rank:1}],
  ['G C + half size if coins weak',{risk:.01,max:99,btc:1,sw:1}]];
const pc=x=>(x>=0?'+':'')+(100*x).toFixed(0)+'%';
module.exports=async function(SPOT,log){
  log('\n\n################ PORTFOLIO TEST (one account, all coins together, honest fills) ################');
  if(!process.env.QUICK)try{await need6h(log)}catch(e){log('  6h download skipped: '+e.message)}
  const FEE=SPOT.FEE,T={};
  for(const tf of TFS){
    const main=load(dirOf(tf,false)),extra=load(dirOf(tf,true));
    if(!main.length){log('  no '+tf+' data, skipped');continue}
    const coins=main.concat(extra).map(c=>({sym:c.sym,bars:c.bars,idx:new Map(c.bars.map((b,i)=>[b.t,i])),cache:{},ex:extra.indexOf(c)>=0}));
    for(const c of coins)c.R=SPOT.replay(c.bars,SPOT.optFor(c.bars),c.cache);
    const B=coins.find(c=>c.sym==='BTCUSDT');if(!B){log('  no Bitcoin in '+tf+' data, skipped');continue}
    const n50=Math.round(50*DAY/MSF[tf]),n90=Math.round(90*DAY/MSF[tf]),ts=[...new Set(coins.flatMap(c=>c.bars.map(b=>b.t)))].sort((a,b)=>a-b);
    const cands=[];
    coins.forEach((c,ci)=>{
      const ok=rsOk(c,B,n50),mk=(i0,i1,stop0)=>({c:ci,i0,i1,stop0,str:i0>=n90?c.bars[i0].c/c.bars[i0-n90].c-1:-9,rs:ok[i0]});
      for(const t of c.R.trades)cands.push(mk(t.i,t.end,t.stop0));
      if(c.R.open)cands.push(mk(c.R.open.i,-1,c.R.open.stop0));
    });
    cands.sort((a,b)=>a.c-b.c);
    const alts=coins.filter(c=>c!==B),Vall=eqIndex(alts,ts),Vext=eqIndex(coins.filter(c=>c.ex),ts);
    /* are the small coins strong against Bitcoin right now? (their average / BTC over its 50-day average; neutral while warming up) */
    const altOnMap=new Map();let ema=null,cnt=0;const al=2/(n50+1);
    for(const t of ts){const bi=B.idx.get(t);if(bi==null)continue;const r=Vall.get(t)/B.bars[bi].c;ema=ema==null?r:ema+(r-ema)*al;cnt++;altOnMap.set(t,cnt<=n50||r>ema)}
    const btcUp=t=>{const i=B.idx.get(t);return i!=null&&i>=200&&B.bars[i].c>B.cache.P.E200[i]};
    const warm=Math.max(200,n50+Math.round(31*DAY/MSF[tf]));
    T[tf]={coins,cands,ts,B,btcUp,altOn:t=>altOnMap.get(t)!==false,Vall,Vext,first:B.bars[0].t+warm*MSF[tf]};
  }
  const tfs=TFS.filter(t=>T[t]);
  if(!tfs.length){log('  no data, nothing to test');return}
  const common=Math.max(...tfs.map(t=>T[t].first)),dstr=t=>new Date(t).toISOString().slice(0,10);
  const head='  step                                  final   per year   worst fall   Sharpe   invested   trades  won   luck(>0 / not better than holding)';
  const run=(tf,from,only)=>{
    const u=T[tf],keep=new Set(u.coins.map((c,i)=>i).filter(i=>!only||u.coins[i].ex)),cs=only?u.cands.filter(k=>keep.has(k.c)):u.cands,V=only?u.Vext:u.Vall;
    const res=LADDER.map(([nm,cfg])=>{const r=sim(u,cs,cfg,from,FEE);return{nm,r,m:metrics(r.S)}});
    const H=seriesFrom(V,u.ts,from),Tr=indexRule(V,u.ts,from,u.B,FEE);
    return{res,H,Tr,hm:metrics(H),tm:metrics(Tr)};
  };
  const fmt=(nm,m,x,l)=>'  '+nm.padEnd(36)+m.fin.toFixed(2).padStart(6)+'x'+pc(m.cagr).padStart(10)+pc(-m.dd).padStart(13)+m.sharpe.toFixed(2).padStart(9)+(x?(100*x.inv).toFixed(0).padStart(8)+'%'+String(x.closed).padStart(9)+(x.closed?(100*x.wins/x.closed).toFixed(0):'-').padStart(5)+'%   '+(l?(100*l[0]).toFixed(0)+'% / '+(100*l[1]).toFixed(0)+'%':'-'):'');
  const show=(label,tf,from,only)=>{
    const o=run(tf,from,only);
    log('\n  == '+label+' | '+tf+' | from '+dstr(from)+' | '+(only?T[tf].coins.filter(c=>c.ex).length:T[tf].coins.length-1)+' small coins');log(head);
    for(const x of o.res)log(fmt(x.nm,x.m,x.r,luck(x.r.S,o.H)));
    log(fmt('hold the same coins equally',o.hm));log(fmt('same coins only while BTC over 200',o.tm));
    return o;
  };
  log('  How to read: "final" 1.00x = start money. "worst fall" = biggest drop from a peak. "Sharpe" = return per unit of risk (higher is better).');
  log('  "hold the same coins" = the small coins bought equally and kept (BTC left out), the thing you could do instead.');
  log('  "luck": first = chance the average month is not above 0, second = chance it is not better than holding the coins (low is good).');
  const V={};
  for(const tf of tfs)V[tf]=show('COMMON WINDOW, all small coins',tf,common,false);
  for(const tf of tfs.filter(t=>t!=='4h'))show('WHOLE HISTORY, all small coins',tf,T[tf].first,false);
  for(const tf of tfs)show('ONLY THE 24 EXTRA COINS (never used to tune)',tf,common,true);
  log('\n  == YEAR BY YEAR (whole history, all small coins): a real edge should not live in one year only');
  for(const tf of tfs){
    const o=run(tf,T[tf].first,false),Y=[['hold coins',periodRets(o.H,yearOf)],['coins>BTC200',periodRets(o.Tr,yearOf)]].concat(o.res.map(x=>['step '+x.nm[0],periodRets(x.r.S,yearOf)])),yrs={};
    for(const[,r] of Y)for(const k of Object.keys(r))yrs[k]=1;const ks=Object.keys(yrs).sort();
    log('  '+tf.padEnd(13)+ks.map(k=>k.padStart(6)).join(' '));
    for(const[n,r] of Y)log('  '+n.padEnd(13)+ks.map(k=>(k in r?pc(r[k]):'-').padStart(6)).join(' '));
  }
  log('\n  == NEW IDEAS vs step C (common window): "yes" = higher Sharpe AND not a deeper worst fall');
  for(const tf of tfs){
    const o=V[tf],c=o.res[1].m;
    log('  '+tf+':  '+o.res.slice(2).map(x=>x.nm[0]+' '+(x.m.sharpe>c.sharpe&&x.m.dd<=c.dd?'yes':'no ')+' (Sharpe '+x.m.sharpe.toFixed(2)+', fall '+pc(-x.m.dd)+')').join('   |   ')+'   [C: Sharpe '+c.sharpe.toFixed(2)+', fall '+pc(-c.dd)+']');
  }
  log('\n  == VERDICT (common window, best step by Sharpe vs holding the same coins and vs the simple BTC-200 rule)');
  for(const tf of tfs){
    const o=V[tf],e=o.res.reduce((a,b)=>b.m.sharpe>a.m.sharpe?b:a),l=luck(e.r.S,o.H),betterH=e.m.sharpe>o.hm.sharpe,betterT=e.m.sharpe>o.tm.sharpe;
    log('  '+tf+': best = step '+e.nm[0]+', Sharpe '+e.m.sharpe.toFixed(2)+' (hold coins '+o.hm.sharpe.toFixed(2)+', BTC-200 rule '+o.tm.sharpe.toFixed(2)+'), worst fall '+pc(-e.m.dd)+' (hold coins '+pc(-o.hm.dd)+')  => '
      +(e.m.sharpe<=0?'NO CLEAR EDGE (no profit per unit of risk)'
        :betterH&&betterT&&l&&l[1]<.1?'WORTH PAPER TRADING (still not proven)'
        :betterH&&betterT?'better than both, but it could be luck (chance '+(l?(100*l[1]).toFixed(0)+'%':'-')+')'
        :betterH?'better than holding the coins, but the simple BTC-200 rule is as good or better'
        :'not better than holding the coins per unit of risk'));
  }

  /* ===== IDEAS ON TOP OF THE BEST STEP (F on 1d, G on 4h). From the trend-following papers; every rule and number is fixed BEFORE the run, each idea is added on its own. =====
       H  size each trade by how many of 9 trend windows (5,10,20,30,60,90,150,250,360 days) agree: close above the middle of that window's high-low channel. Size x(0.5 + share that agree).
       I  F + after +2 ATR profit the stop also rises to the middle of the last 20 days' high-low channel (never moves down).
       J0 control: F with realistic slippage by liquidity (30-day median daily money traded: 0.10% at $10M+, 0.25% at $2M-$10M, 0.50% under $2M). These tiers are my assumption.
       J  J0 + only coins with at least $2M median daily money traded at the buy.
       K  H + I + J together.  Money traded is estimated as close x volume. */
  for(const [TF,F0,BN] of [['1d',{risk:.01,max:10,btc:1,rank:1},'F'],['4h',{risk:.01,max:99,btc:1,sw:1},'G']])if(T[TF]){   /* reference = the best step of that timeframe in the ladder above: F on 1d, G on 4h */
    const u=T[TF],bpd=DAY/MSF[TF],LB=[5,10,20,30,60,90,150,250,360].map(d=>Math.round(d*bpd)),W20=Math.round(20*bpd);
    /* typical money traded per day: median candle money over the last 30 days, times candles per day (computed only where a buy happens) */
    const med30=(c,i)=>{const n=Math.round(30*bpd);if(i<n)return 0;const w=[];for(let q=i-n+1;q<=i;q++)w.push(c.bars[q].c*c.bars[q].v);w.sort((x,y)=>x-y);return(w[(n>>1)-1]+w[n>>1])/2*bpd};
    const slipOf=d=>d>=1e7?.001:d>=2e6?.0025:.005;
    /* my own copy of the app's exit rules (stop, 3 ATR trail after +2 ATR, sell under the 50 average) so idea I can change one thing; checked against the app below */
    const walk=(c,k,mid)=>{
      const b=c.bars,P=c.cache.P,a0=P.A[k.i0],en=b[k.i0].c;let stop=k.stop0,hc=en,under=0;
      for(let i=k.i0+1;i<b.length;i++){
        hc=Math.max(hc,b[i].c);
        if(hc>=en+2*a0){stop=Math.max(stop,hc-3*P.A[i]);
          if(mid&&i>=W20){let H=-Infinity,L=Infinity;for(let q=i-W20+1;q<=i;q++){if(b[q].h>H)H=b[q].h;if(b[q].l<L)L=b[q].l}stop=Math.max(stop,(H+L)/2)}}
        under=b[i].c<P.E50[i]?under+1:0;
        if(b[i].c<stop||under>=1)return i;
      }
      return -1;
    };
    let same=0;for(const k of u.cands)if(walk(u.coins[k.c],k,false)===k.i1)same++;
    log('\n\n  ===== IDEAS ON TOP OF STEP '+BN+' ('+TF+'): trend agreement (H), channel stop (I), liquidity (J) =====');
    log('  check: my copy of the exit rules gives the same sell candle as the app on '+same+' of '+u.cands.length+' trades'+(same<u.cands.length*.98?'   <-- NOT the same, read idea I with care':''));
    const derive=o=>u.cands.map(k=>{
      const c=u.coins[k.c],b=c.bars,n=Object.assign({},k);
      if(o.i)n.i1=walk(c,k,true);
      if(o.h){let s=0,m=0;for(const N of LB){if(k.i0<N)continue;let H=-Infinity,L=Infinity;for(let q=k.i0-N;q<k.i0;q++){if(b[q].h>H)H=b[q].h;if(b[q].l<L)L=b[q].l}m++;if(b[k.i0].c>(H+L)/2)s++}n.mult=.5+(m?s/m:.5)}
      if(o.slip){const d=med30(c,k.i0);n.slip=slipOf(d);n.liq=d>=2e6}
      return n}).filter(k=>!o.liq||k.liq);
    const STEPS=[[BN+'  (reference)',u.cands,F0,null],
      ['H  '+BN+' + size by trend agreement',derive({h:1}),Object.assign({mult:1},F0),BN],
      ['I  '+BN+' + channel-middle stop',derive({i:1}),F0,BN],
      ['J0 '+BN+' + realistic slippage (control)',derive({slip:1}),F0,BN],
      ['J  J0 + only $2M+ coins',derive({slip:1,liq:1}),F0,'J0'],
      ['K  H + I + J together',derive({h:1,i:1,slip:1,liq:1}),Object.assign({mult:1},F0),'J0']];
    const M={};
    for(const [label,from,only] of [['COMMON WINDOW, all small coins',common,false],['WHOLE HISTORY, all small coins',u.first,false],['ONLY THE 24 EXTRA COINS (never used to tune)',common,true]]){
      const V=only?u.Vext:u.Vall,H=seriesFrom(V,u.ts,from),Tr=indexRule(V,u.ts,from,u.B,FEE);
      log('\n  == '+label+' | '+TF+' | from '+dstr(from));log(head);
      for(const [nm,cs,cfg] of STEPS){
        const list=only?cs.filter(k=>u.coins[k.c].ex):cs,r=sim(u,list,cfg,from,FEE),m=metrics(r.S);
        (M[label]=M[label]||{})[nm[0]+(nm[1]==='0'&&nm[0]!==BN?'0':'')]=m;
        log(fmt(nm,m,r,luck(r.S,H)));
      }
      log(fmt('hold the same coins equally',metrics(H)));log(fmt('same coins only while BTC over 200',metrics(Tr)));
    }
    log('\n  == VERDICT for each idea ("yes" = higher Sharpe AND not a deeper worst fall than its reference, in ALL THREE windows above)');
    for(const [nm,,,ref] of STEPS.slice(1)){
      const id=nm[0]+(nm[1]==='0'&&nm[0]!==BN?'0':''),parts=Object.keys(M).map(w=>{const a=M[w][id],b=M[w][ref];return{ok:a.sharpe>b.sharpe&&a.dd<=b.dd,s:a.sharpe.toFixed(2)+' vs '+b.sharpe.toFixed(2)}});
      log('   '+nm.padEnd(38)+'vs '+ref.padEnd(3)+(parts.every(p=>p.ok)?'yes':parts.some(p=>p.ok)?'mixed':'no ')+'   (Sharpe '+parts.map(p=>p.s).join(' | ')+')');
    }
    log('  Same warnings as above: still-listed coins only, same data used for many comparisons, slippage tiers are my assumption. "yes" means worth paper trading, not proven.');
  }
  log('  Note: all coins here are still listed today (survivorship), so real results will be a little worse. The only fully clean test is paper trading going forward.');
};
if(require.main===module&&process.env.QUICK)require('./calm.js')(console.log);   /* the quick button now runs the strong-in-fear test */
else if(require.main===module)module.exports(require('../js/25-spot.js'),console.log).catch(e=>console.log('portfolio test failed:',e.message));
