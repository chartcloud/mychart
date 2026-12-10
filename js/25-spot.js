"use strict";
/* Spot rules, trend rider. Used by the Pro button AND by tools/*.js, so what is tested is what is shown. Feed CLOSED candles only. No wave count.
   UPTREND = price above its 50-candle average, the 20 average above the 50 average, and the 50 average rising.
   BUY (only in an uptrend):
     pullback = price dipped to the 20-candle average in the last 3 candles and a green candle closed back above it;
     breakout = a close above the highest high of the last 20 candles (so a strong run is never skipped).
   NOW OFF (kept as option bot:1): BUY AT A BOTTOM (also allowed in a downtrend, strict): RSI was 30 or lower in the last 6 candles, the last 6 candles made the lowest low of
     the last 30, and a green candle closed above the previous candle's high with RSI turning up, no more than 2.5 ATR above that low.
   SELL: a stop under the last 10 candles' low (2.5 to 6 ATR under the buy). Once price is 2 ATR above the buy it trails 3 ATR behind the highest close. It never moves down.
   Also: buys only while price is above its 200-candle average (reg), and sells when a candle closes under the 50 average (xe). Never buys in a downtrend. After a stop it waits 3 candles, then may buy again if the uptrend is still on. */
const SPOT=(function(){
const DEFAULT={trail:1,pull:1,brk:1,bot:1},   /* the old rules, kept so tools/spot-backtest.js can compare against them */
  BEST=Object.assign({},DEFAULT,{bot:0,reg:1,xe:1}),   /* variant M, kept as the base for the tests: no bottom buys, only above the 200 average, also sell under the 50 average (variant M, best on unseen 1d and 4h) */
  LIVE=Object.assign({},BEST,{adx:20}),   /* what the Pro button uses now: M plus no buys while the market is chopping sideways (ADX 14 at or under 20). Variant W in the backtest. */
  SPOT_OPT={o:Object.assign({marks:1},LIVE)},FEE=.001,WARM=120,FRESH=3,COOL=3,TRAIL=3,BRK=20,MINB=5,MINS=5,LOOK=50;

function prep(b){
  const n=b.length,A=[],R=[],E20=[],E50=[],E200=[],VA=[],HH=[],ADX=[];let a=0,ag=0,al=0,e20=0,e50=0,e200=0,sp=0,sm=0,st=0,adx=0;
  for(let i=0;i<n;i++){
    const q=i?b[i-1].c:b[i].c,tr=Math.max(b[i].h-b[i].l,Math.abs(b[i].h-q),Math.abs(b[i].l-q));
    a=i<14?(a*i+tr)/(i+1):(a*13+tr)/14;A[i]=a;
    /* ADX(14), Wilder: how strongly the market trends (low = sideways chop) */
    let pdm=0,mdm=0;if(i){const up=b[i].h-b[i-1].h,dn=b[i-1].l-b[i].l;pdm=up>dn&&up>0?up:0;mdm=dn>up&&dn>0?dn:0}
    if(i<14){sp+=pdm;sm+=mdm;st+=tr}else{sp=sp-sp/14+pdm;sm=sm-sm/14+mdm;st=st-st/14+tr}
    const pdi=st?100*sp/st:0,mdi=st?100*sm/st:0,dx=pdi+mdi?100*Math.abs(pdi-mdi)/(pdi+mdi):0;
    adx=i<28?(adx*i+dx)/(i+1):(adx*13+dx)/14;ADX[i]=adx;
    const d=i?b[i].c-b[i-1].c:0,g=d>0?d:0,l=d<0?-d:0;
    if(i<=14){ag=(ag*i+g)/(i+1);al=(al*i+l)/(i+1)}else{ag=(ag*13+g)/14;al=(al*13+l)/14}
    R[i]=i<14?50:al===0?100:100-100/(1+ag/al);
    e20=i?e20+(b[i].c-e20)*2/21:b[i].c;e50=i?e50+(b[i].c-e50)*2/51:b[i].c;E20[i]=e20;E50[i]=e50;
    e200=i?e200+(b[i].c-e200)*2/201:b[i].c;E200[i]=e200;
    let vs=0,vn=0;for(let k=Math.max(0,i-20);k<i;k++){vs+=b[k].v||0;vn++}VA[i]=vn?vs/vn:0;   /* average volume of the 20 candles BEFORE this one */
    let h=-Infinity;for(let k=Math.max(0,i-BRK);k<i;k++)if(b[k].h>h)h=b[k].h;HH[i]=h;   /* highest high of the 20 candles BEFORE this one */
  }
  return{A,R,E20,E50,E200,VA,HH,ADX,HU:htfUp(b),TF:tfOf(b)};
}
/* candle length in ms (middle of the last gaps) */
function tfOf(b){const d=[];for(let i=Math.max(1,b.length-60);i<b.length;i++)d.push(b[i].t-b[i-1].t);d.sort((x,y)=>x-y);return d[d.length>>1]||864e5}
/* next bigger timeframe: 30m/1h -> 4h, 4h -> 1d, 1d -> 1w */
const bigMs=tf=>tf<144e5?144e5:tf<864e5?864e5:6048e5,bigName=ms=>ms===144e5?'4h':ms===864e5?'1d':'1w';
/* HU[i] = true when the LAST CLOSED bigger-timeframe candle (before candle i) is in an uptrend: close over its 50 average, 20 over 50, 50 rising. Looks back only, so no peeking. */
function htfUp(b){
  const n=b.length,U=new Array(n).fill(false);if(n<2)return U;
  const W=bigMs(tfOf(b)),C=[],e20=[],e50=[];let cur=null,up=false;
  const close=()=>{const c=cur.c,k=C.length;C.push(c);e20.push(k?e20[k-1]+(c-e20[k-1])*2/21:c);e50.push(k?e50[k-1]+(c-e50[k-1])*2/51:c);
    up=k>=60&&c>e50[k]&&e20[k]>e50[k]&&e50[k]>e50[k-10]};
  for(let i=0;i<n;i++){
    const k=Math.floor(b[i].t/W);
    if(cur&&cur.k!==k){close();cur=null}
    if(!cur)cur={k,c:b[i].c};else cur.c=b[i].c;
    U[i]=up;   /* up = state of the last bigger candle that closed BEFORE this candle's bucket */
  }
  return U;
}
const upAt=(b,P,i)=>i>=10&&b[i].c>P.E50[i]&&P.E20[i]>P.E50[i]&&P.E50[i]>P.E50[i-10];
/* buy test for candle i: returns {kind,stop} or null */
function bottomAt(b,P,i){
  if(i<30)return false;
  const x=b[i],q=b[i-1],a=P.A[i];let rmin=100,L=Infinity,older=Infinity;
  for(let k=i-6;k<i;k++)if(P.R[k]<rmin)rmin=P.R[k];
  for(let k=i-5;k<=i;k++)if(b[k].l<L)L=b[k].l;
  for(let k=i-30;k<i-5;k++)if(b[k].l<older)older=b[k].l;
  return rmin<=30&&L<=older&&x.c>x.o&&x.c>q.h&&P.R[i]>P.R[i-1]&&x.c-L<=2.5*a;
}
function buyAt(b,P,i,opt){
  /* test options: low = bottom buys even under the averages; ext = no buy further than this many ATR above the 20 average */
  if(opt.low&&!upAt(b,P,i)&&bottomAt(b,P,i)){const a=P.A[i],c=b[i].c;let m=Infinity;for(let k=i-5;k<=i;k++)if(b[k].l<m)m=b[k].l;const stop=Math.max(Math.min(m-.5*a,c-1.5*a),c-4.5*a);return stop<c?{kind:'bottom',stop}:null}
  if(opt.ext&&b[i].c-P.E20[i]>opt.ext*P.A[i])return null;
  if(opt.adx&&!(i>=28&&P.ADX[i]>opt.adx))return null;   /* adx: no buy while the market is just chopping sideways (ADX at or under this) */
  if(opt.reg&&(i<200||b[i].c<=P.E200[i]))return null;   /* reg: only buy while price is above its 200-candle average (big-picture uptrend) */
  /* test options, all off in the app: s200 = the 200 average itself must be rising; mom = price above its price N days ago; rb = RSI between 50 and 75 (strong, not overheated); ar = ADX rising (trend getting stronger); vx = skip when volatility (ATR/price) is vx times above its 100-candle normal (panic bounces) */
  if(opt.s200&&!(i>=20&&P.E200[i]>P.E200[i-20]))return null;
  if(opt.mom){const nb=Math.round(opt.mom*864e5/P.TF);if(!(i>=nb&&b[i].c>b[i-nb].c))return null}
  if(opt.rb&&!(P.R[i]>=50&&P.R[i]<=75))return null;
  if(opt.ar){const k=opt.ar>1?opt.ar:5;if(!(i>=k&&P.ADX[i]>P.ADX[i-k]))return null}
  if(opt.vx&&i>=100){let s=0;for(let k=i-100;k<i;k++)s+=P.A[k]/b[k].c;if(P.A[i]/b[i].c>opt.vx*s/100)return null}
  if(opt.htf&&!P.HU[i])return null;   /* htf: the next bigger timeframe must be in an uptrend too (stops buys inside a bigger fall or sideways chop) */
  if(!upAt(b,P,i)){
    if(!opt.bot||!bottomAt(b,P,i))return null;
    const x=b[i],a=P.A[i];let low=Infinity;for(let k=i-5;k<=i;k++)if(b[k].l<low)low=b[k].l;
    let stop=Math.min(low-.5*a,x.c-1.5*a);stop=Math.max(stop,x.c-4.5*a);
    return stop<x.c?{kind:'bottom',stop}:null;
  }
  const x=b[i],q=b[i-1],a=P.A[i];let kind=null;
  if(opt.brk&&x.c>P.HH[i]&&x.c-P.E20[i]<=4*a&&(!opt.vol||!P.VA[i]||x.v>=(opt.vm||1.3)*P.VA[i])&&(!opt.cl||x.h<=x.l||(x.c-x.l)>=opt.cl*(x.h-x.l)))kind='breakout';   /* test options (off by default): vm = volume must be vm times the usual (1.3 if off); cl = the breakout candle must close in its top part, e.g. cl:0.7 = in the top 30% of its range (fewer fake breakouts) */   /* vol: a breakout needs 30% more volume than usual */
  if(!kind&&opt.pull){
    let touch=false;for(let k=Math.max(1,i-2);k<=i;k++)if(b[k].l<=P.E20[k]+.25*a)touch=true;
    if(touch&&x.c>P.E20[i]&&x.c>x.o&&x.c>q.c)kind='pullback';
  }
  if(!kind)return null;
  const lb=opt.lb||10,sa=opt.sa==null?1:opt.sa,smin=opt.smin||2.5,smax=opt.smax||6;
  let low=Infinity;for(let k=Math.max(0,i-lb+1);k<=i;k++)if(b[k].l<low)low=b[k].l;
  let stop=low-sa*a;stop=Math.min(stop,x.c-smin*a);stop=Math.max(stop,x.c-smax*a);   /* under the last 10 candles' low, between 2.5 and 6 ATR under the price: room for normal noise */
  return stop<x.c?{kind,stop}:null;
}
/* mean-reversion buy (test option mr): buy a washed-out bottom, sell near the top. reg:1 keeps it to dips inside a bigger uptrend */
function mrBuyAt(b,P,i,opt){
  if(opt.reg&&(i<200||b[i].c<=P.E200[i]))return null;
  if(!bottomAt(b,P,i))return null;
  const x=b[i],a=P.A[i];let low=Infinity;for(let k=i-5;k<=i;k++)if(b[k].l<low)low=b[k].l;
  let stop=Math.min(low-.5*a,x.c-1.5*a);stop=Math.max(stop,x.c-4.5*a);
  return stop<x.c?{kind:'bottom',stop}:null;
}
/* the rules the app uses, picked from the backtest (each beat the old rules on BOTH the tuning and the unseen part):
   1d and up: + ADX rising (ar)  -> unseen 5.33% vs 3.06% per trade;  4h: + price above its level 60 days ago (mom) -> unseen -0.01% vs -0.26%;
   4h now also: stop 4 ATR (tr), stop to buy price after 1 ATR profit (be), sell on 2 closes under the 50 average (x2), no buy in a volatility spike (vx 1.25), ADX rising (ar): lab, 4h unseen +1.83% vs -0.24% per trade, extra coins +2.21% vs +0.73%.
   Under 4h nothing is proven, so those keep the old rules. The bigger-timeframe filter (htf) stays a test option only: it made 4h worse. */
/* 4h now uses the final code B (Lab, 121 coins, 4 years, after fees, best on top 20 coins by volume): adx:31, pull:0, xe:0, tr:9, be:4, smax:1.1, ext:3.25, mom:90, vol:1, ts:10, ar:6, cool:6.
   So there are no dip buys on 4h, only breakouts with 30% more volume. */
const B4={adx:31,pull:0,xe:0,tr:9,be:4,smax:1.1,ext:3.25,mom:90,vol:1,ts:10,ar:6,cool:6};
const optFor=b=>{const tf=tfOf(b);return tf>=864e5?Object.assign({},LIVE,{ar:1}):tf>=144e5?Object.assign({},LIVE,{mom:60,tr:4,be:1,x2:1,vx:1.25,ar:1},B4):LIVE};
/* options: trail (always on), pull / brk = which buys are allowed, btc = function(time)->true when Bitcoin is in an uptrend */
const VARIANTS=[['Trend rider: pullbacks + breakouts',DEFAULT],['Pullbacks only',{trail:1,pull:1}],['Breakouts only',{trail:1,brk:1}],['Only when Bitcoin is rising',Object.assign({btc:1},DEFAULT)]];
function replay(bars,opt,cache){
  opt=opt||DEFAULT;cache=cache||{};const n=bars.length,P=cache.P||(cache.P=prep(bars)),trades=[];let T=null,lastB=null,cool=-1,done=null;const tops=[];
  for(let i=Math.min(WARM,n-1);i<n;i++){
    const b=bars[i];
    if(T){
      if(opt.hs&&b.l<=T.stop){   /* hs (test only): sell at the stop price as soon as a candle's low touches it, like a real exchange stop order. A gap down under the stop sells at the open */
        const px=Math.min(b.o,T.stop);
        T.out+=T.left*px;T.left=0;T.end=i;T.how='stop';T.xp=px;T.t1=b.t;
        T.ret=(T.out*(1-FEE)-T.entry*(1+FEE))/(T.entry*(1+FEE));const d=(T.entry-T.stop0)/T.entry;T.R=d>.002?T.ret/d:T.ret;
        trades.push(T);done=T;T=null;cool=i+(opt.cool||COOL);
        continue;
      }
      T.hc=Math.max(T.hc,b.c);if(T.hc>=T.entry+(opt.td==null?2:opt.td)*T.a0)T.stop=Math.max(T.stop,T.hc-((opt.tt&&T.hc>=T.entry+(opt.tb||6)*T.a0)?opt.tt:(opt.tr||TRAIL))*P.A[i]);   /* the stop only starts rising once price is 2 ATR in profit, so a normal pullback right after the buy does not sell */
      if(opt.be&&T.hc>=T.entry+opt.be*T.a0)T.stop=Math.max(T.stop,T.entry*1.003);   /* be: once price is this many ATR in profit, the stop moves up to the buy price (plus fees) so a winner cannot turn into a loser */
      if(b.c>P.E50[i])T.armed=1;
      T.under=b.c<P.E50[i]?(T.under||0)+1:0;
      const xe=!opt.dx&&!opt.mr&&opt.xe&&T.under>=(opt.x2?2:1)&&(!opt.low||T.kind!=='bottom'||T.armed);   /* x2: needs 2 closes under the 50 average. A low buy starts under it, so it waits until price has been above */
      let dn=false;if(opt.dx){let L=Infinity;for(let k=Math.max(0,i-opt.dx);k<i;k++)if(bars[k].l<L)L=bars[k].l;dn=b.c<L}   /* dx: sell when a candle closes under the lowest low of the last N candles */
      const topx=opt.mr&&(P.R[i]>=70||b.c>=P.HH[i]);   /* mr: sell near a top: RSI 70+ or a new 20-candle high */
      if(opt.tp&&T.left===1&&!(b.c<T.stop||xe||dn||topx)&&b.c>=T.entry+opt.tp*T.a0){T.out+=.5*b.c;T.left=.5}   /* test option tp: sell half once price is this many ATR above the buy */
      const tsx=opt.ts&&i-T.i>=opt.ts&&T.hc<T.entry+(opt.tsp||1)*T.a0;   /* ts: time stop, sell if after this many candles price never got tsp (default 1) ATR above the buy */
      const mx=typeof opt.exf==='function'&&opt.exf(b.t);   /* exf (test only): a function(time)->true sells the open trade, used by the Lab market exit bx */
      if(b.c<T.stop||xe||dn||topx||tsx||mx){   /* xe: also sell when a candle closes under the 50 average */
        T.out+=T.left*b.c;T.left=0;T.end=i;T.how=b.c<T.stop?'stop':topx?'top':tsx&&!xe?'time':'trend';T.xp=b.c;T.t1=b.t;
        T.ret=(T.out*(1-FEE)-T.entry*(1+FEE))/(T.entry*(1+FEE));const d=(T.entry-T.stop0)/T.entry;T.R=d>.002?T.ret/d:T.ret;
        trades.push(T);done=T;T=null;cool=i+(opt.cool||COOL);
      }
      continue;
    }
    if(i<cool)continue;
    if(typeof opt.btc==='function'&&!opt.btc(b.t))continue;
    const s=opt.mr?mrBuyAt(bars,P,i,opt):buyAt(bars,P,i,opt);
    if(s){T={i,t0:b.t,a0:P.A[i],entry:b.c,stop:s.stop,stop0:s.stop,hc:b.c,left:1,out:0,kind:s.kind,score:null,top:P.HH[i]};lastB={i,kind:s.kind}}
  }
  return{trades,open:T,done,lastB,lastS:null,P,tops};
}
/* one state for the screen */
function signal(bars){
  const opt=optFor(bars),r=replay(bars,opt),n=bars.length-1,P=r.P,b=bars[n],cur=b.c,a=P.A[n],T=r.open,D=r.done,base={trades:r.trades,tops:[]};
  const lo=Math.max(0,n-LOOK);let H=-Infinity,L=Infinity;for(let k=lo;k<=n;k++){if(bars[k].h>H)H=bars[k].h;if(bars[k].l<L)L=bars[k].l}
  const up=upAt(bars,P,n),c0={cur,rsi:P.R[n],atr:a,hi:H,lo:L,up,trend:up?1:cur<P.E50[n]?-1:0,ema20:P.E20[n],ema50:P.E50[n],brk:P.HH[n]};
  const lv=t=>({entry:t.entry,stop:t.stop,top:t.top,at:t.t0,i:t.i,kind:t.kind,hc:t.hc});
  if(T&&n-T.i<FRESH)return Object.assign(base,c0,lv(T),{state:'buy',age:n-T.i});
  if(D&&n-D.end<FRESH)return Object.assign(base,c0,lv(D),{state:'exit',age:n-D.end,xp:D.xp});
  if(T)return Object.assign(base,c0,lv(T),{state:'hold'});
  /* waiting: say exactly what would trigger a buy */
  const ext=cur-P.E20[n]>(opt.ext||4)*a,blk=[];
  /* same gates the buy test uses, so the screen never promises a buy the rules would skip */
  if(opt.reg&&(n<200||cur<=P.E200[n]))blk.push('reg');
  if(opt.adx&&!(n>=28&&P.ADX[n]>opt.adx))blk.push('chop');
  if(opt.mom){const nb=Math.round(opt.mom*864e5/P.TF);if(!(n>=nb&&cur>bars[n-nb].c))blk.push('mom')}
  if(opt.ar){const k=opt.ar>1?opt.ar:5;if(!(n>=k&&P.ADX[n]>P.ADX[n-k]))blk.push('ar')}
  if(opt.htf&&!P.HU[n])blk.push('htf');
  if(opt.vx&&n>=100){let s=0;for(let k=n-100;k<n;k++)s+=P.A[k]/bars[k].c;if(P.A[n]/cur>opt.vx*s/100)blk.push('vx')}
  const hard=up&&blk.some(x=>x!=='htf'),weak=up&&!hard&&blk.length>0;
  return Object.assign(base,c0,{state:'wait',blk,hard,weak,adx:P.ADX[n],big:bigName(bigMs(tfOf(bars))),buyAt:up&&opt.pull!==0?(cur>P.E20[n]?P.E20[n]:null):null,trigger:up&&!ext?P.HH[n]:null,ext});
}
/* "proven" only when unseen trades made money by more than luck would explain */
function stats(trades){
  const n=trades.length;if(!n)return{n:0};
  const m=trades.reduce((s,t)=>s+t.R,0)/n,sd=Math.sqrt(trades.reduce((s,t)=>s+(t.R-m)**2,0)/Math.max(1,n-1));
  const rs=trades.map(t=>t.ret).sort((a,b)=>a-b),h=n>>1,med=100*(n%2?rs[h]:(rs[h-1]+rs[h])/2);
  let gp=0,gl=0;for(const x of rs){if(x>0)gp+=x;else gl-=x}
  const pf=gl>0?Math.min(99,gp/gl):gp>0?99:0;   /* money won / money lost, capped at 99 */
  return{n,win:100*trades.filter(t=>t.ret>0).length/n,avgR:m,low:m-1.96*sd/Math.sqrt(n),ret:100*trades.reduce((s,t)=>s+t.ret,0)/n,med,pf};
}
/* biggest fall of the money after a peak, trading one coin with all the money (trades in time order) */
function drawdown(trades){let e=1,pk=1,dd=0;for(const t of trades){e*=1+t.ret;if(e>pk)pk=e;const d=(pk-e)/pk;if(d>dd)dd=d}return dd}
return{signal,replay,stats,drawdown,optFor,FEE,WARM,MINB,MINS,VARIANTS,DEFAULT,BEST,LIVE};
})();
if(typeof module!=='undefined')module.exports=SPOT;
