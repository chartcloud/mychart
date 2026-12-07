"use strict";
/* Spot rules: BUY at bottoms, SELL at tops. Used by the Pro button AND by tools/spot-backtest.js, so what is tested is what is shown.
   Feed CLOSED candles only.
   A bottom is a sharp drop from the recent high, with RSI low, that has just turned up (a candle closed above the previous high).
   A top is the mirror image. Each gets points; the wave count adds 2 points when it also says "a wave is ending here".
   The wave count is a helper, never a gate, so the screen is not stuck on "cash". */
const SPOT=(function(){
const E=typeof EWE!=='undefined'?EWE:require('./22-elliott-auto.js');
/* DEFAULT is what the screen uses: no buys while price is under a FALLING 100-candle average, wait for a candle that proves the turn, score 7+ of 10, pause 10 candles after a stop */
const DEFAULT={trend:1,rise:1,cap:1,confirm:1,min:7,pause:10,xtop:1,trail:1},SPOT_OPT={o:Object.assign({marks:1},DEFAULT)},FEE=.001,WARM=120,FRESH=3,WIN=600,LOOK=50,MINB=5,MINS=5,COOL=3,DEPTH=3;

function prep(b){
  const n=b.length,A=[],R=[],S=[],VA=[],C=[],V=[];let a=0,ag=0,al=0,cs=0,cv=0;
  for(let i=0;i<n;i++){
    const q=i?b[i-1].c:b[i].c,tr=Math.max(b[i].h-b[i].l,Math.abs(b[i].h-q),Math.abs(b[i].l-q));
    a=i<14?(a*i+tr)/(i+1):(a*13+tr)/14;A[i]=a;
    const d=i?b[i].c-b[i-1].c:0,g=d>0?d:0,l=d<0?-d:0;
    if(i<=14){ag=(ag*i+g)/(i+1);al=(al*i+l)/(i+1)}else{ag=(ag*13+g)/14;al=(al*13+l)/14}
    R[i]=i<14?50:al===0?100:100-100/(1+ag/al);
    cs+=b[i].c;cv+=b[i].v||0;C[i]=cs;V[i]=cv;
    S[i]=i>=99?(C[i]-(i>=100?C[i-100]:0))/100:null;
    VA[i]=i>=19?(V[i]-(i>=20?V[i-20]:0))/20:null;
  }
  return{A,R,S,VA};
}
/* points for a bottom (side +1) or a top (side -1), before the turn candle and the wave count */
function look(b,P,i,side){
  const a=P.A[i],lo=Math.max(0,i-LOOK);let H=-Infinity,L=Infinity,h8=-Infinity,l8=Infinity,rmin=100,rmax=0,vmax=0;
  for(let k=lo;k<=i;k++){if(b[k].h>H)H=b[k].h;if(b[k].l<L)L=b[k].l}
  for(let k=Math.max(0,i-7);k<=i;k++){if(b[k].h>h8)h8=b[k].h;if(b[k].l<l8)l8=b[k].l;if(P.R[k]<rmin)rmin=P.R[k];if(P.R[k]>rmax)rmax=P.R[k]}
  for(let k=Math.max(0,i-2);k<=i;k++)if((b[k].v||0)>vmax)vmax=b[k].v||0;
  const depth=side>0?(H-l8)/a:(h8-L)/a,x=b[i],S=P.S[i];
  let pts=0;
  if(depth>=DEPTH)pts+=depth>=6?3:depth>=4.5?2:1;
  const rs=side>0?(rmin<=30?2:rmin<=38?1:0):(rmax>=70?2:rmax>=62?1:0);pts+=rs;
  if(P.VA[i]&&vmax>=1.3*P.VA[i])pts++;
  if(S!=null&&(side>0?x.c>S:x.c<S))pts++;
  const rg=x.h-x.l,cq=rg>0&&(side>0?(x.c-x.l)/rg>=.6&&x.c>x.o:(x.h-x.c)/rg>=.6&&x.c<x.o)?1:0;
  return{depth,pts,cq,rsi:side>0?rmin:rmax,H,L,ext:side>0?l8:h8,ok:depth>=DEPTH};
}
/* is a wave ending here? wave 4 or 5, or the C of a correction, that finishes on a low (bottom) or a high (top) */
function ewConf(w,side){
  let r;try{r=E.run(w,{})}catch(e){return 0}
  for(const c of r.counts){
    const q=c.pts,L=q[q.length-1],Pv=q[q.length-2];if(!Pv||w.length-1-L.i>6)continue;
    const low=L.v<Pv.v,term=c.kind==='impulse'?(c.phase==='4'||c.phase==='5'):c.phase==='C';
    if(term&&(side>0?low:!low))return 1;
  }
  return 0;
}
/* full score of candle i for one side. 0 = no signal */
function score(bars,P,i,side){
  const x=look(bars,P,i,side);if(!x.ok||i<1)return{s:0,x};
  const q=bars[i-1],b=bars[i],turn=side>0?b.c>q.h:b.c<q.l;if(!turn)return{s:0,x};
  let s=x.pts+x.cq,ew=0;
  if(s>=MINB-2){ew=ewConf(bars.slice(Math.max(0,i+1-WIN),i+1),side);s+=2*ew}
  return{s,x,ew};
}
/* a top signal that closes a trade. xtop = only a real top: score 6+, a rise of 6+ ATR, RSI 70 or more. Without it any score of 5+ sells. */
function strongTop(x,opt){return opt.xtop?x.s>=6&&x.x.depth>=6&&x.x.rsi>=70:x.s>=MINS}
/* options: trend = no buys while price is under its 100-candle average; trail = in an uptrend ignore top signals and sell only on a trailing stop (highest close minus 3 ATR).
   The cache lets several variants share the same wave-count work. */
/* xtop = sell only at a real top. trail (above) also moves the stop up behind the highest close. cap = a falling market may still buy a deep capitulation bottom. rise = the 100-candle average must not be lower than 20 candles ago. more options: pause = after a STOP wait this many candles before buying again; confirm = after a bottom signal wait (up to 8 candles) for a candle that closes above the signal candle's high without making a new low;
   min = only signals with this score or more (of 10). Variant 0 is what the screen shows now. */
const VARIANTS=[['As shown now: rising trend or deep bottom, with proof',DEFAULT],['Old exits: sell on any top signal',Object.assign({},DEFAULT,{xtop:0,trail:0})],['Strict: rising trend only',{trend:1,rise:1,confirm:1,min:7,pause:10}],['Before: skip falling markets only',{trend:1}],['Old way: buy in any market',{}],['Stay in rising markets',{trail:1}],['Skip falling + stay in rising',{trend:1,trail:1}],['Only when Bitcoin is rising',{btc:1}],['All three together',{trend:1,trail:1,btc:1}],
  ['Skip falling + pause after a stop',{trend:1,pause:10}],['Skip falling + wait for proof',{trend:1,confirm:1}],['Skip falling + strong signals only',{trend:1,min:8}],['All four fixes',{trend:1,trail:1,pause:10,confirm:1,min:8}]];
function replay(bars,opt,cache){
  opt=opt||{};cache=cache||{};const n=bars.length,P=cache.P||(cache.P=prep(bars)),sm=cache.sm||(cache.sm=new Map()),trades=[];let T=null,lastB=null,lastS=null,cool=-1,done=null,pend=null;const tops=[];
  const sc=(i,side)=>{const k=i*2+(side>0?1:0);let v=sm.get(k);if(!v){v=score(bars,P,i,side);sm.set(k,v)}return v};
  for(let i=Math.min(WARM,n-1);i<n;i++){
    const b=bars[i],near=i>=n-FRESH;
    if(T){
      let how=null;
      if(opt.trail){T.hc=Math.max(T.hc,b.c);T.stop=Math.max(T.stop,T.hc-3*P.A[i])}
      if(b.c<T.stop)how='stop';
      else{const x=sc(i,-1);if(strongTop(x,opt)){lastS={i,s:x.s,ew:x.ew};if(!(opt.trail&&P.S[i]!=null&&b.c>P.S[i]))how='top'}}
      if(how){T.out+=T.left*b.c;T.left=0;T.end=i;T.how=how;T.xp=b.c;T.t1=b.t;
        T.ret=(T.out*(1-FEE)-T.entry*(1+FEE))/(T.entry*(1+FEE));const d=(T.entry-T.stop)/T.entry;T.R=d>.002?T.ret/d:T.ret;
        trades.push(T);done=T;T=null;cool=i+(how==='stop'&&opt.pause?opt.pause:COOL)}
      continue;
    }
    if(near){const x=sc(i,-1);if(x.s>=MINS)lastS={i,s:x.s,ew:x.ew}}
    if(opt.marks&&i>=n-WIN/2){const x=sc(i,-1);if(strongTop(x,opt)&&(!tops.length||i-tops[tops.length-1].i>3))tops.push({i,t:b.t,p:b.h,s:x.s})}   /* top warnings for the chart */
    if(pend&&(i>pend.i+8||b.l<pend.L))pend=null;
    if(i<cool)continue;
    if(typeof opt.btc==='function'&&!opt.btc(b.t))continue;   /* Bitcoin must be in an uptrend (same candle, no peeking ahead) */
    if(pend&&b.c>bars[pend.i].h&&pend.stop<b.c){   /* proof: closed above the signal candle's high, no new low since */
      T={i,t0:b.t,entry:b.c,stop:pend.stop,hc:b.c,left:1,out:0,score:pend.s,ew:pend.ew,top:pend.top};lastB={i,s:pend.s,ew:pend.ew};pend=null;continue;
    }
    if(pend)continue;
    const x=sc(i,1);
    /* falling market: only a real capitulation bottom may pass (6+ ATR drop, RSI 30 or less); the 6-point minimum then applies */
    const fall=(opt.trend&&!(P.S[i]!=null&&b.c>P.S[i]))||(opt.rise&&!(P.S[i]!=null&&P.S[i-20]!=null&&P.S[i]>=P.S[i-20])),cap=!!(opt.cap&&x.x.depth>=6&&x.x.rsi<=30);
    if(fall&&!cap)continue;
    if(x.s>=(fall?Math.min(6,opt.min||MINB):(opt.min||MINB))){
      const stop=x.x.ext-.5*P.A[i];if(!(stop<b.c))continue;
      if(opt.confirm){pend={i,L:x.x.ext,stop,s:x.s,ew:x.ew,top:x.x.H};continue}
      T={i,t0:b.t,entry:b.c,stop,hc:b.c,left:1,out:0,score:x.s,ew:x.ew,top:x.x.H};lastB={i,s:x.s,ew:x.ew};
    }
  }
  return{trades,open:T,done,lastB,lastS,P,tops};
}
/* one state for the screen */
function signal(bars){
  const r=replay(bars,SPOT_OPT.o),n=bars.length-1,P=r.P,b=bars[n],cur=b.c,a=P.A[n],T=r.open,D=r.done,base={trades:r.trades,tops:r.tops};
  const lo=Math.max(0,n-LOOK);let H=-Infinity,L=Infinity;for(let k=lo;k<=n;k++){if(bars[k].h>H)H=bars[k].h;if(bars[k].l<L)L=bars[k].l}
  const c0={cur,rsi:P.R[n],atr:a,hi:H,lo:L,trend:P.S[n]==null?0:cur>P.S[n]?1:-1,buyAt:H-DEPTH*a<cur?H-DEPTH*a:null,sellAt:L+DEPTH*a>cur?L+DEPTH*a:null};
  const lv=t=>({entry:t.entry,stop:t.stop,top:t.top,at:t.t0,i:t.i,score:t.score,ew:t.ew});
  if(T&&n-T.i<FRESH)return Object.assign(base,c0,lv(T),{state:'buy',age:n-T.i});
  if(r.lastS&&n-r.lastS.i<FRESH)return Object.assign(base,c0,{state:'sell',held:!!(D&&D.how==='top'&&D.end===r.lastS.i),score:r.lastS.s,ew:r.lastS.ew,age:n-r.lastS.i},D&&D.end===r.lastS.i?{entry:D.entry,stop:D.stop,xp:D.xp,at:D.t0}:{});
  if(D&&D.how==='stop'&&n-D.end<FRESH)return Object.assign(base,c0,lv(D),{state:'exit'});
  if(T)return Object.assign(base,c0,lv(T),{state:'hold'});
  const bl=look(bars,P,n,1),sl=look(bars,P,n,-1),lb=bl.ok?bl.pts:0,ls=sl.ok?sl.pts:0,lean=Math.max(lb,ls)>=3?(lb>=ls?1:-1):0;
  return Object.assign(base,c0,{state:'wait',lean,lscore:Math.max(lb,ls),trigger:lean>0?b.h:b.l,ext:lean>0?bl.ext:sl.ext});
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
return{signal,replay,stats,drawdown,FEE,WARM,MINB,MINS,VARIANTS,DEFAULT};
})();
if(typeof module!=='undefined')module.exports=SPOT;
