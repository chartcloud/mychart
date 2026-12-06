"use strict";
/* Spot rules, buy side only. Used by the Pro button AND by tools/spot-backtest.js, so what is tested is what is shown.
   Feed CLOSED candles only. */
const SPOT=(function(){
const E=typeof EWE!=='undefined'?EWE:require('./22-elliott-auto.js');
const FEE=.001,MINRR=2,WIN=600,WARM=250,FRESH=3;
const atr=(b,i)=>{let a=0,n=0;for(let k=Math.max(1,i-13);k<=i;k++){const q=b[k-1].c;a+=Math.max(b[k].h-b[k].l,Math.abs(b[k].h-q),Math.abs(b[k].l-q));n++}return a/n};
/* reward (half sold at each target) against risk, both after fees */
const rr=(e,s,t1,t2)=>((t1+t2)/2*(1-FEE)-e*(1+FEE))/(e*(1+FEE)-s*(1-FEE));

/* a pullback in an uptrend, from the best count: wave 4, or the end of an A-B-C */
function setup(w){
  const n=w.length,cur=w[n-1].c;
  let s=0;const m=Math.min(200,n);for(let i=n-m;i<n;i++)s+=w[i].c;
  if(cur<s/m)return{why:'Price is below its 200-candle average: downtrend.'};
  const r=E.run(w,{}),c=r.counts[0];
  if(!c)return{why:'No clear wave count.'};
  if(c.dir<0)return{why:'The best wave count points down.',c};
  const p=c.pts.map(x=>x.p);
  let z,stop,t1,t2,name,from;
  if(c.kind==='impulse'&&c.phase==='4'){
    const len=p[3]-p[2];z=[Math.max(p[1],p[3]-.5*len),p[3]-.236*len];stop=p[1];t1=p[3];
    t2=Math.max(z[1]+(p[1]-p[0]),p[3]+.618*(p[1]-p[0]));name='Wave 4 pullback';from=c.pts[3].i;
  }else if(c.kind==='abc'&&c.phase==='C'){
    const len=p[5]-p[0];z=[p[5]-.618*len,p[5]-.382*len];stop=p[5]-.786*len;t1=p[5];t2=p[5]+.382*len;name='End of an A-B-C pullback';from=c.pts[7].i;
  }else return{why:'No pullback to buy at this stage of the count.',c};
  if(!(z[1]>z[0]&&z[0]>=stop&&t2>t1))return{why:'The levels do not form a clean setup.',c};
  return{c,z,stop,t1,t2,name,from};
}
/* the buy trigger: the pullback reached the zone, then a candle closed above the previous high */
function check(w){
  const x=setup(w);if(!x.z)return x;
  const n=w.length,b=w[n-1],cur=b.c;
  let low=Infinity;for(let i=Math.max(0,x.from);i<n;i++)low=Math.min(low,w[i].l);
  if(low<=x.stop)return{why:'The pullback already broke the stop level.',c:x.c};
  if(cur>=x.t1)return{why:'Price already passed the first target.',c:x.c};
  x.touched=low<=x.z[1];
  x.trigger=b.h;
  const turned=b.c>w[n-2].h&&cur<=x.z[1]+.5*atr(w,n-1)&&cur>x.stop;
  x.rr=rr(turned?cur:Math.min(cur,x.z[1]),x.stop,x.t1,x.t2);
  if(x.rr<MINRR)return{why:'Reward is less than twice the risk after fees.',c:x.c};
  x.buy=x.touched&&turned;
  return x;
}
/* walk through history candle by candle; one position at a time */
function replay(bars){
  const trades=[];let T=null,last=null;
  for(let i=Math.min(WARM,bars.length-1);i<bars.length;i++){
    const b=bars[i];
    if(T){
      if(b.c<T.stop){T.out+=T.left*b.c;T.left=0;T.end=i;T.how='stop'}   /* checked first: the cautious reading of one wide candle */
      else{
        if(!T.hit1&&b.h>=T.t1){T.out+=.5*T.t1;T.left=.5;T.hit1=i}
        if(T.hit1!=null&&b.h>=T.t2){T.out+=T.left*T.t2;T.left=0;T.end=i;T.how='target'}
      }
      if(!T.left){T.ret=(T.out*(1-FEE)-T.entry*(1+FEE))/(T.entry*(1+FEE));T.R=T.ret/((T.entry-T.stop)/T.entry);trades.push(T);last=T;T=null}
      continue;
    }
    const x=check(bars.slice(Math.max(0,i+1-WIN),i+1));
    if(x.buy){const off=Math.max(0,i+1-WIN);
      T={i,entry:b.c,stop:x.stop,t1:x.t1,t2:x.t2,z:x.z,name:x.name,hit1:null,left:1,out:0,pts:x.c.pts.map(p=>({i:p.i+off,p:p.p}))}}
    if(i===bars.length-1)last={now:x,done:last};
  }
  return{trades,open:T,now:last&&last.now||null,done:trades[trades.length-1]||null};
}
/* one state for the screen */
function signal(bars){
  const r=replay(bars),n=bars.length-1,cur=bars[n].c,T=r.open,D=r.done;
  const base={trades:r.trades};
  if(T){
    const lv={z:T.z,entry:T.entry,stop:T.stop,t1:T.t1,t2:T.t2,pts:T.pts,i:T.i,name:T.name};
    if(T.i===n)return Object.assign(base,lv,{state:'buy'});
    if(T.hit1!=null&&n-T.hit1<FRESH)return Object.assign(base,lv,{state:'profit1'});
    return Object.assign(base,lv,{state:'hold',half:T.hit1!=null});
  }
  if(D&&n-D.end<FRESH)return Object.assign(base,{state:D.how==='stop'?'exit':'profit2',z:D.z,entry:D.entry,stop:D.stop,t1:D.t1,t2:D.t2,pts:D.pts,i:D.i,name:D.name});
  const x=r.now||check(bars.slice(Math.max(0,n+1-WIN)));
  const off=Math.max(0,n+1-WIN),pts=x.c?x.c.pts.map(p=>({i:p.i+off,p:p.p})):[];
  return Object.assign(base,{state:'wait',why:x.why,z:x.z,stop:x.stop,t1:x.t1,t2:x.t2,touched:x.touched,trigger:x.trigger,name:x.name,pts,cur});
}
/* "proven" only when unseen trades made money by more than luck would explain */
function stats(trades){
  const n=trades.length;if(!n)return{n:0};
  const m=trades.reduce((s,t)=>s+t.R,0)/n,sd=Math.sqrt(trades.reduce((s,t)=>s+(t.R-m)**2,0)/Math.max(1,n-1));
  return{n,win:100*trades.filter(t=>t.ret>0).length/n,avgR:m,low:m-1.96*sd/Math.sqrt(n),ret:100*trades.reduce((s,t)=>s+t.ret,0)/n};
}
return{signal,replay,stats,check,FEE};
})();
if(typeof module!=='undefined')module.exports=SPOT;
