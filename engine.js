"use strict";
/* ---------- Elliott auto count (rules-first search, graded confidence) + Cut ---------- */
const EWE=(function(){
const TH=80;
const med=a=>{const s=a.slice().sort((x,y)=>x-y),n=s.length;return n?(n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2):0};
const pc=x=>(x*100).toFixed(0)+'%';

function prep(bars,log){
  const f=log?Math.log:(x=>x),H=bars.map(b=>f(b.h)),L=bars.map(b=>f(b.l)),C=bars.map(b=>f(b.c)),n=H.length,A=new Array(n).fill(0),tr=[];
  for(let i=0;i<n;i++){const q=i?C[i-1]:C[i];tr[i]=Math.max(H[i]-L[i],Math.abs(H[i]-q),Math.abs(L[i]-q))}
  const N=14;let s=0;for(let i=0;i<N&&i<n;i++)s+=tr[i];let a=s/Math.min(N,n);
  for(let i=0;i<n;i++){if(i>=N)a=(a*(N-1)+tr[i])/N;A[i]=a}
  return{H,L,C,A,f,inv:log?Math.exp:(x=>x)};
}
/* swings sized by volatility (ATR); the last point is provisional (still moving) */
function zigzag(pre,mult,a0,b0){
  const{H,L,A}=pre,s0=a0==null?0:a0,n=b0==null?H.length:b0+1,P=[];let dir=0,hi=s0,lo=s0,ext=s0;
  for(let i=s0+1;i<n;i++){
    const th=mult*A[i];
    if(dir===0){
      if(H[i]>H[hi])hi=i;if(L[i]<L[lo])lo=i;
      const up=H[i]-L[lo]>=th,dn=H[hi]-L[i]>=th;
      if(up&&(!dn||lo<hi)){P.push({i:lo,v:L[lo],h:0});dir=1;ext=lo;for(let k=lo;k<=i;k++)if(H[k]>=H[ext])ext=k}
      else if(dn){P.push({i:hi,v:H[hi],h:1});dir=-1;ext=hi;for(let k=hi;k<=i;k++)if(L[k]<=L[ext])ext=k}
    }else if(dir===1){
      if(H[i]>=H[ext])ext=i;
      else if(H[ext]-L[i]>=th){P.push({i:ext,v:H[ext],h:1});dir=-1;ext=i}
    }else{
      if(L[i]<=L[ext])ext=i;
      else if(H[i]-L[ext]>=th){P.push({i:ext,v:L[ext],h:0});dir=1;ext=i}
    }
  }
  if(dir!==0)P.push({i:ext,v:dir===1?H[ext]:L[ext],h:dir===1?1:0,prov:true});
  return P;
}
function rng(arr,a,b,dir){let m=null;for(let i=a;i<=b;i++){const x=arr[i];if(x==null)continue;const y=dir>0?x:100-x;if(m==null||y>m)m=y}return m}
function avgV(bars,a,b){let s=0,c=0;for(let i=a+1;i<=b;i++){s+=bars[i].v;c++}return c?s/c:0}

/* a wave is only counted if it is built like one: motive waves must hold a valid 5-wave structure at a smaller size, corrections at least 3 swings */
function subMotive(pre,a,b,dir,mult){
  if(b-a<9)return false;
  for(const f of[.55,.4,.3]){
    const P=zigzag(pre,mult*f,a,b);if(P.length<6||P.length>8)continue;if(P.length>6)return P[0].h!==(dir>0?1:0);
    if(P[0].h===(dir>0?1:0))continue;
    if(evalImpulse(P,dir,true,{bars:null,pre,rsi:null},null,true))return true;
  }
  return false;
}
function subCorr(pre,a,b,mult){
  if(b-a<4)return false;
  for(const f of[.55,.4,.3]){const P=zigzag(pre,mult*f,a,b);if(P.length>=4)return true}
  return false;
}
/* hard rules first; null = rejected. Then guideline score (earned / possible) */
function evalImpulse(Q,dir,full,X,prevSame,hardOnly,tr){
  const k=Q.length-1,v=Q.map(q=>q.v*dir),L1=v[1]-v[0];
  if(!(L1>0)||!(v[2]>v[0])||!(v[2]<v[1]))return null;                 /* wave 2 never beyond start of wave 1 */
  let L3=0,L5=0,trunc=false;
  if(k>=3){if(!(v[3]>v[1]))return null;L3=v[3]-v[2]}                  /* wave 3 goes beyond wave 1 */
  if(k>=4){if(!(v[4]>v[1])||!(v[4]<v[3]))return null}                 /* wave 4 never overlaps wave 1 */
  if(k>=5){L5=v[5]-v[4];
    if(full&&!(v[5]>v[3])){                                            /* truncated fifth: only after a clearly extended wave 3, and wave 5 must still retrace over half of wave 4 */
      if(!tr||!(L3>=1.618*L1)||!(L5>=.5*(v[3]-v[4])))return null;trunc=true}
    if(L3<L1&&L3<L5)return null}  /* wave 3 never the shortest */
  if(hardOnly)return{e:1,p:1,trunc};
  let e=0,p=0;const add=(a,b)=>{e+=a;p+=b};
  const r2=(v[1]-v[2])/L1;add(r2>=.5&&r2<=.65?15:r2>=.382&&r2<=.786?11:r2>=.236&&r2<=.9?6:2,15);
  const r3=L3/L1;add(r3>=1.5&&r3<=2.7?20:r3>=1&&r3<1.5?13:r3>2.7&&r3<=4.3?14:r3>4.3?8:4,20);
  let r4=null;
  if(k>=4){r4=(v[3]-v[4])/L3;add(r4>=.236&&r4<=.5?15:r4>.5&&r4<=.618?9:r4>=.1&&r4<.236?8:r4>.618?2:4,15);
    const dd=r2-r4,t2=Q[2].i-Q[1].i,t4=Math.max(1,Q[4].i-Q[3].i),tr=t2/t4;
    add((dd>=.2?6:dd>=.1?4:dd<=-.1?1:2)+(tr>=1.5||tr<=.67?4:2),10)}
  if(k>=5&&full){const r5=L5/L1;add(r5>=.618&&r5<=1.0?10:r5>=.382&&r5<=1.618?8:3,10)}
  if(X.mult){
    const mot=[[0,1,4]];if(k>=4)mot.push([2,3,8]);if(k>=5&&full)mot.push([4,5,4]);
    for(const[a,b,w]of mot)add(subMotive(X.pre,Q[a].i,Q[b].i,dir,X.mult)?w:0,w);
  }
  if(X.mult){add(subCorr(X.pre,Q[1].i,Q[2].i,X.mult)?4:0,4);if(k>=5)add(subCorr(X.pre,Q[3].i,Q[4].i,X.mult)?4:0,4)}
  if(X.rsi){const a=rng(X.rsi,Q[0].i,Q[1].i,dir),b=rng(X.rsi,Q[2].i,Q[3].i,dir);if(a!=null&&b!=null&&k>=3)add(b>=a?5:1,5);
    if(full){const c=rng(X.rsi,Q[4].i,Q[5].i,dir);if(b!=null&&c!=null)add(c<b?5:1,5)}}
  if(k>=3){const a=avgV(X.bars,Q[0].i,Q[1].i),b=avgV(X.bars,Q[2].i,Q[3].i);if(a>0&&b>0){add(b>=a?3:1,3);if(full){const c=avgV(X.bars,Q[4].i,Q[5].i);if(c>0)add(b>=c?2:1,2)}}}
  if(k>=3){let path=0;for(let i=Q[2].i;i<=Q[3].i;i++)path+=X.pre.H[i]-X.pre.L[i];const ef=path>0?L3/path:0;add(ef>=.45?5:ef>=.3?3:1,5)}
  if(k>=4){const sl=(v[2]-v[0])/Math.max(1,Q[2].i-Q[0].i);add(v[4]>=v[0]+sl*(Q[4].i-Q[0].i)-.05*L1?4:1,4)}      /* wave 4 holds the 0-2 trendline */
  if(k>=5&&full){const sl=(v[4]-v[2])/Math.max(1,Q[4].i-Q[2].i);add(v[5]<=v[3]+sl*(Q[5].i-Q[3].i)+.15*L3?4:1,4)}   /* wave 5 ends inside the wave 3 parallel of the 2-4 channel */
  if(prevSame)add(v[0]<prevSame.v*dir?5:2,5);
  return{e,p,r2,r3,r4,trunc};
}
function evalCorr(Qi,Qc,dir){
  const v0=Qi[0].v*dir,v5=Qi[5].v*dir,c=Qc.map(q=>q.v*dir),R=v5-v0,j=Qc.length-1,vA=c[1];
  if(!(vA<v5)||!(vA>v0))return null;
  let e=0,p=0;const add=(a,b)=>{e+=a;p+=b};
  const rA=(v5-vA)/R;add(rA>=.236&&rA<=.618?8:rA>.618&&rA<=.786?5:rA>=.1&&rA<.236?4:1,8);
  if(j>=2){const vB=c[2];if(!(vB>vA)||!(vB<v5))return null;const rB=(vB-vA)/(v5-vA);add(rB>=.382&&rB<=.786?8:rB>.786?6:3,8)}
  if(j>=3){const vB=c[2],vC=c[3];if(!(vC<vB)||!(vC>v0))return null;if(vC<vA){const rC=(vB-vC)/(v5-vA);add(rC>=.9&&rC<=1.15?8:(rC>=.58&&rC<.9)||(rC>1.15&&rC<=1.7)?6:2,8)}}
  return{e,p};
}

/* what is most likely next: the standard Fibonacci target, the move after it, and the level that kills the count */
function project(c,pre,bars){
  const dir=c.dir,Q=c.pts,v=Q.map(q=>q.v*dir),mk=x=>pre.inv(x*dir),legs=[],alts=[];let inv=null;
  const push=(x,l,a)=>{const y=mk(x),c0=mk(v[v.length-1]);if(!(y>0)||!isFinite(y)||y/c0<.2||y/c0>5)return;(a?alts:legs).push({v:x,p:y,l})};
  const L1=v[1]-v[0],cur=v[v.length-1];
  const first=(list,test)=>list.find(test)||null;
  if(c.kind==='impulse'){
    const k=Q.length-1;
    if(k===3){
      const T=[1,1.618,2.618,4.236].map(r=>({r,x:v[2]+r*L1})),pr=first(T,t=>t.x>cur+.02*L1)||T[3];
      push(pr.x,pr.r+'×W1');T.filter(t=>t!==pr&&t.x>cur).slice(0,2).forEach(t=>push(t.x,t.r+'×W1',1));
      const top=pr.x,len=top-v[2],w4=[.382,.236].map(r=>({r,x:top-r*len})).find(t=>t.x>v[1]);
      if(w4)push(w4.x,w4.r+' W3 pullback');
      inv={v:v[0],l:'Wave 1 start'};
    }else if(k===4){
      const L3=v[3]-v[2],T=[.236,.382,.5,.618].map(r=>({r,x:v[3]-r*L3})).filter(t=>t.x>v[1]),pref=(v[1]-v[2])/L1>=.5?.382:.5,   /* alternation: deep wave 2 -> shallow wave 4, shallow wave 2 -> deeper wave 4 */
        pr=T.find(t=>t.r===pref&&t.x<cur-1e-12)||first(T,t=>t.x<cur-1e-12)||null;
      if(pr){push(pr.x,pr.r+' of W3');T.filter(t=>t!==pr&&t.x<cur).slice(0,2).forEach(t=>push(t.x,t.r+' of W3',1));
        const r31=L3/L1,C=[r31>=1.618?{l:'1.0×W1',x:pr.x+L1}:{l:'0.618×(0→3)',x:pr.x+.618*(v[3]-v[0])},{l:'1.0×W1',x:pr.x+L1},{l:'1.618×W1',x:pr.x+1.618*L1}],w5=first(C,t=>t.x>v[3]);
        if(w5)push(w5.x,'W5 '+w5.l)}
      inv={v:v[1],l:'Wave 1 end'};
    }else{
      const r31=(v[3]-v[2])/L1,base=v[4],pref=r31>=1.618?{l:'1.0×W1',x:base+L1}:{l:'0.618×(0→3)',x:base+.618*(v[3]-v[0])},
        C=[{l:'0.618×W1',x:base+.618*L1},{l:'1.0×W1',x:base+L1},{l:'1.618×W1',x:base+1.618*L1},{l:'0.618×(0→3)',x:base+.618*(v[3]-v[0])}].filter(t=>t.x>cur+.02*L1).sort((a,b)=>a.x-b.x),
        pr=pref.x>cur+.02*L1?pref:(C[0]||null);
      if(pr){push(pr.x,pr.l);C.filter(t=>t.l!==pr.l).slice(0,2).forEach(t=>push(t.x,t.l,1))}
      const top=pr?pr.x:cur;push(top-.382*(top-v[0]),'0.382 correction');alts.push({v:top-.618*(top-v[0]),p:mk(top-.618*(top-v[0])),l:'0.618 correction'});
      inv={v:v[1],l:'Wave 1 end'};
    }
  }else{
    const v0=v[0],v5=v[5],R=v5-v0,j=Q.length-6;
    if(j===1){
      const T=[.236,.382,.5,.618,.786].map(r=>({r,x:v5-r*R})),pr=first(T,t=>t.x<cur-1e-12);
      if(pr){push(pr.x,pr.r+' of impulse');T.filter(t=>t!==pr&&t.x<cur).slice(0,2).forEach(t=>push(t.x,t.r+' of impulse',1));push(pr.x+.5*(v5-pr.x),'B 0.5 of A')}
      inv={v:v5,l:'Impulse end'};
    }else if(j===2){
      const vA=v[6],T=[.382,.5,.618,.786].map(r=>({r,x:vA+r*(v5-vA)})),pr=first(T,t=>t.x>cur+1e-12);
      if(pr){push(pr.x,'B '+pr.r+' of A');T.filter(t=>t!==pr&&t.x>cur).slice(0,2).forEach(t=>push(t.x,'B '+t.r+' of A',1));
        const cx=pr.x-(v5-vA);push(cx>v0?cx:pr.x-.618*(v5-vA),'C 1.0×A')}
      inv={v:v5,l:'Impulse end'};
    }else{
      const vA=v[6],vB=v[7],lenA=v5-vA,T=[.618,1,1.618].map(r=>({r,x:vB-r*lenA})).filter(t=>t.x>v0),pr=first(T,t=>t.x<cur-1e-12);
      if(pr){push(pr.x,'C '+pr.r+'×A');T.filter(t=>t!==pr&&t.x<cur).slice(0,2).forEach(t=>push(t.x,'C '+t.r+'×A',1))}
      push(v5,'Impulse high retest');
      inv={v:v0,l:'Impulse start'};
    }
  }
  const idx=Q.map(q=>q.i),dur=[];for(let i=1;i<idx.length;i++)dur.push(Math.max(1,idx[i]-idx[i-1]));
  const md=Math.max(3,Math.round(med(dur)));
  return{legs,alts,inv:inv&&{v:inv.v,p:mk(inv.v),l:inv.l},md,curDir:legs.length?(legs[0].v>cur?1:-1)*dir:0};
}

/* Search every rule-valid wave sequence that ends on the latest swing, at any start and any size, then grade it.
   Pivots come from one fine ATR zigzag; a wave may skip minor pivots as long as its end is the true extreme of that leg. */
const FINE=1.6,SPAN=450,CAP=400000,FLOOR=48,KEEP=36;
function grade(s){return s>=75?'High':s>=62?'Medium':'Low'}
function degree(Q,A){const g=[];for(let i=1;i<Q.length;i++)g.push(Math.abs(Q[i].v-Q[i-1].v)/Math.max(1e-12,A[Q[i].i]));const m=med(g);const mot=g.filter((x,i)=>i%2===0);return{m,name:'',min:Math.min.apply(null,mot)}}
let LB=.8,START=null;
function isExtreme(pre,Q,dir){                 /* wave 0 must be a real swing: nothing more extreme for a good stretch before it (80% of the count's own length) or inside wave 1 */
  const a=Q[0],w1=Math.max(3,Q[1].i-a.i),w=Math.max(w1,Math.round((Q[Q.length-1].i-a.i)*LB)),arr=dir>0?pre.L:pre.H,lo=Math.max(0,a.i-w),hi=Math.min(arr.length-1,a.i+w1);
  for(let i=lo;i<=hi;i++)if(dir>0?arr[i]<a.v:arr[i]>a.v)return false;return true;
}
function snapStart(pre,Q,dir){                   /* re-anchor wave 0 on the most extreme candle in the look-back window (and before wave 1's end) */
  const a=Q[0],w=Math.max(3,Math.round((Q[Q.length-1].i-a.i)*.8)),arr=dir>0?pre.L:pre.H,lo=Math.max(0,a.i-w),hi=Math.min(Q[1].i-4,a.i+Math.max(3,Q[1].i-a.i));
  let b=a.i;for(let i=lo;i<=hi;i++)if(dir>0?arr[i]<arr[b]:arr[i]>arr[b])b=i;
  if(b!==a.i)Q[0]={i:b,v:arr[b],h:a.h};
}
function search(pre,U,n,sp){
  const m=U.length,last=m-1,out=[],lo=n-1-sp;let nodes=0;
  function rec(seq,dir){
    if(++nodes>CAP)return;
    const len=seq.length,lj=seq[len-1],Q=seq.map(j=>U[j]);
    let canExtend=true;
    if(len<=6){
      if(len>=3&&!evalImpulse(Q,dir,false,null,null,true))return;
      if(len===6)canExtend=!!evalImpulse(Q,dir,true,null,null,true,true);
      if(len>=4&&lj===last)out.push({kind:'impulse',dir,seq:seq.slice()});
    }else{
      if(!evalCorr(Q.slice(0,6),Q.slice(5),dir))return;
      if(lj===last)out.push({kind:'abc',dir,seq:seq.slice()});
    }
    if(!canExtend||len>=9||lj>=last)return;
    const a=U[lj];let ext=a.h?Infinity:-Infinity;
    for(let j=lj+1;j<m;j+=2){
      if(j-1>lj){const x=U[j-1];if(a.h?x.v>a.v:x.v<a.v)break}      /* leg already broke past its own start */
      const b=U[j],ok=a.h?b.v<=ext:b.v>=ext;
      ext=a.h?Math.min(ext,b.v):Math.max(ext,b.v);
      if(!ok)continue;
      seq.push(j);rec(seq,dir);seq.pop();
    }
  }
  const tol=START!=null?Math.max(3,Math.round((n-1-START)*.03)):0;
  for(let s=0;s<=last-3;s++){if(U[s].i<lo)continue;if(START!=null&&Math.abs(U[s].i-START)>tol)continue;rec([s],U[s].h?-1:1)}
  return out;
}
/* a driving wave is one move: no counter-move inside it may undo more than 40% of it */
function counterRatio(U,ja,jb){
  const a=U[ja],b=U[jb],up=!a.h,len=Math.abs(b.v-a.v);if(!(len>0))return 0;
  let run=a.v,worst=0;
  for(let j=ja+1;j<=jb;j++){const x=U[j].v;
    if(up){if(x>run)run=x;else worst=Math.max(worst,run-x)}
    else{if(x<run)run=x;else worst=Math.max(worst,x-run)}}
  return worst/len;
}
const MAXCTR=.4;
/* waves 1, 3 and 5 must be of comparable duration and size: a 2-day wave 1 followed by a 30-day wave 3 is not one structure */
function proportion(Q,full){
  const k=Q.length-1;if(k<3)return{e:0,p:0};
  const d=(a,b)=>Math.max(1,Q[b].i-Q[a].i),d1=d(0,1),d3=d(2,3),L1=Math.abs(Q[1].v-Q[0].v),L3=Math.abs(Q[3].v-Q[2].v);
  if(d3/d1>12||L3/L1>10)return null;
  if(k>=4&&(d1/d3>12))return null;
  let r=Math.max(d3/d1,d1/d3);
  if(k>=5){const d5=d(4,5);if(full&&(d5/d3>12||d3/d5>12||d5/d1>12||d1/d5>12))return null;if(full)r=Math.max(r,d5/d1,d1/d5,d5/d3,d3/d5)}
  if(k===3)r=d3/d1;
  return{e:r<=3?5:r<=6?3:1,p:5};
}
/* remember why candidates are thrown out, so "no clean count" can say the real reason */
let RJ={};const rj=k=>{RJ[k]=(RJ[k]||0)+1;return null};
const WHY={counter:'Price is too choppy: no clean one-direction moves to build waves from',short:'Swings are too short (under 4 candles) to count as waves',noise:'Swings are too small compared with normal price noise',prop:'Waves are too uneven in time or size',extreme:'Rule-valid swings found, but none starts at a clear swing high/low'};
function whyNone(){let b=null,m=0;for(const k in RJ)if(RJ[k]>m){m=RJ[k];b=k}return b&&WHY[b]||WHY.extreme}
function rate(c,U,pre,bars,rsi,deep){
  const Q=c.seq.map(j=>U[j]),dir=c.dir,s0=c.seq[0],prev=s0>=2?U[s0-2]:null;
  if(START!=null){if(START>=Q[1].i-3)return null;Q[0]={i:START,v:(dir>0?pre.L:pre.H)[START],h:dir>0?0:1}}   /* start picked by the user: used exactly as chosen */
  else snapStart(pre,Q,dir);                          /* wave 0 moves to the true high/low around it, so the count never starts mid-range */
  const iq=Q.slice(0,Math.min(6,Q.length)),k=iq.length-1;
  const dg=degree(iq,pre.A);
  for(let i=0;i<c.seq.length-1;i+=2)if(counterRatio(U,c.seq[i],c.seq[i+1])>MAXCTR)return rj('counter');
  for(let i=0;i+1<iq.length;i+=2)if(iq[i+1].i-iq[i].i<4)return rj('short');   /* waves 1, 3, 5 must each last 4+ candles: a 2-3 candle spike is not a wave */
  if(dg.min<3)return rj('noise');                                               /* every driving wave must be a real swing, not noise */
  const tp=proportion(iq,c.kind==='abc');if(!tp)return rj('prop');
  const X={bars,pre,rsi};if(deep)X.mult=Math.max(1.2,Math.min(8,dg.m*.35));
  const ei=evalImpulse(iq,dir,c.kind==='abc',X,prev,false,true);if(!ei)return null;
  if(ei.trunc&&deep&&!subMotive(pre,Q[4].i,Q[5].i,dir,X.mult))return null;      /* a truncated fifth must still hold its own 5-wave structure */
  let e=ei.e,p=ei.p;
  let combo=false;
  if(c.kind==='abc'){const ec=evalCorr(iq,Q.slice(5),dir);if(!ec)return null;e+=ec.e;p+=ec.p;
    /* W-X-Y (double three) instead of A-B-C: the first leg is itself a 3-wave correction, not a 5-wave motive, and so is the last leg if it exists.
       Legs under 9 candles can't be judged, so they never flip the label. */
    if(X.mult&&Q.length>=8&&Q[6].i-Q[5].i>=9){
      const wM=subMotive(pre,Q[5].i,Q[6].i,-dir,X.mult),yM=Q.length>8&&Q[8].i-Q[7].i>=9?subMotive(pre,Q[7].i,Q[8].i,-dir,X.mult):false;
      combo=!wM&&!yM}}
  e+=tp.e;p+=tp.p;
  if(START==null&&LB>=0&&!isExtreme(pre,iq,dir))return rj('extreme');e+=LB>=0?4:0;p+=4;
  let sc=e/p*100;if(ei.trunc)sc*=.92;if(c.kind==='impulse')sc*=k===3?.94:k===4?.98:1;
  const span=Q[Q.length-1].i-Q[0].i;dg.name=span<45?'small':span<130?'medium':'large';const size=Math.max(0,Math.min(5,Math.log2(span/25)*2));
  return{Q,dg,score:sc,rank:sc+size,combo,trunc:!!ei.trunc};
}
function run(bars,o){
  o=o||{};
  if(!bars||bars.length<80)return{counts:[],why:'Not enough candles (need 80+)'};
  RJ={};START=o.start==null?null:Math.max(0,Math.min(bars.length-5,Math.round(o.start)));
  const pre=prep(bars,!!o.log),n=bars.length,rsi=o.rsi||null,U=zigzag(pre,FINE);
  if(U.length<5)return{counts:[],why:'Price is too flat for a swing structure'};
  /* count the recent structure first (about the width of the screen); only reach further back if nothing fits */
  const sp0=Math.min(SPAN,Math.max(120,Math.round(o.span||SPAN))),sp=START!=null?Math.max(sp0,n-START+10):sp0,more=()=>START==null&&sp<SPAN?run(bars,Object.assign({},o,{span:sp*2})):null;
  const raw=search(pre,U,n,sp);
  if(!raw.length)return more()||{counts:[],why:'No swing sequence ending at the latest candle obeys the three rules'};
  /* strictest start rule first; looser tiers only fill the list up to 3 alternatives, so a long one-way trend still gets counts */
  let last=null;const ph=['','','','3','4','5'],counts=[],seenS=new Set(),pool=[];
  const mk=c=>{const Q=c.Q,q=Q.length-1,cnt={scale:c.dg.name,kind:c.kind,dir:c.dir,pts:Q.map(x=>({i:x.i,v:x.v,p:pre.inv(x.v),prov:!!x.prov})),
    phase:c.kind==='impulse'?ph[q]:(c.combo?'WXY':'ABC')[q-6],combo:!!c.combo,trunc:!!c.trunc,loose:!!c.loose,man:START!=null,score:c.score,need:FLOOR,conf:grade(c.score)};cnt.next=project(cnt,pre,bars);return cnt};
  for(const lb of[.8]){
    if(counts.length>=3)break;
    LB=lb;
    let cand=[];for(const c of raw){const r=rate(c,U,pre,bars,rsi,false);if(r)cand.push(Object.assign(c,r))}
    if(!cand.length)continue;
    cand.sort((a,b)=>b.rank-a.rank);cand=cand.slice(0,KEEP);
    const deep=[];for(const c of cand){const r=rate(c,U,pre,bars,rsi,true);if(r)deep.push(Object.assign(c,r))}
    const pen=lb>=.8?0:lb>=.5?3:lb>=.3?6:lb>=0?20:24;      /* a start that is not the clear high/low before it can never grade as a good fit */
    if(pen)for(const c of deep){c.score-=pen;c.rank-=pen;c.loose=pen>=20}      /* the warning shows only when the start is really not a swing */
    deep.sort((a,b)=>b.rank-a.rank);
    if(deep[0]&&(!last||deep[0].score>last.score))last=deep[0];
    for(const c of deep){
      if(c.score<FLOOR)continue;pool.push(Object.assign({},c));
      const k=c.kind+c.Q[0].i;if(seenS.has(k))continue;seenS.add(k);
      counts.push(mk(c));if(counts.length>=3)break;
    }
  }
  if(counts.length<3){                               /* still short: same start but a different wave 1 is a real alternative */
    const seen2=new Set(counts.map(c=>c.kind+c.pts[0].i+'|'+c.pts[1].i));
    for(const c of pool){const k=c.kind+c.Q[0].i+'|'+c.Q[1].i;if(seen2.has(k))continue;seen2.add(k);counts.push(mk(c));if(counts.length>=3)break}
  }
  const hb=o.htf&&o.htf.score>=62?o.htf.dir:0,key=c=>c.score+(hb?(c.dir===hb?4:-4):0);   /* a Fair+ higher-timeframe count nudges same-direction counts up */
  counts.sort((x,y)=>key(y)-key(x));                  /* Alt 1 = best fit, then lower and lower */
  if(counts.length)return{counts,why:''};
  const mr=more();if(mr)return mr;
  if(!last)return{counts:[],why:whyNone()};
  return{counts:[],why:'Best rule-valid candidate scored '+Math.round(last.score)+' (needs '+FLOOR+')'};
}
/* higher timeframe built from the loaded candles: groups of k bars counted back from the newest one */
function htf(b,k){const n=b.length,out=[];let g=null,cur=null;
  for(let i=0;i<n;i++){const gi=Math.floor((n-1-i)/k);
    if(gi!==g){g=gi;cur={t:b[i].t,o:b[i].o,h:b[i].h,l:b[i].l,c:b[i].c,v:b[i].v};out.push(cur)}
    else{cur.h=Math.max(cur.h,b[i].h);cur.l=Math.min(cur.l,b[i].l);cur.c=b[i].c;cur.v+=b[i].v}}
  return out}
const hk=iv=>iv<=36e5?4:iv<=144e5?6:iv<=288e5?3:iv<=864e5?7:4;
const lbl=ms=>ms>=6048e5?Math.round(ms/6048e5)+'W':ms>=864e5?Math.round(ms/864e5)+'D':ms>=36e5?Math.round(ms/36e5)+'h':Math.round(ms/6e4)+'m';
return{run,zigzag,prep,TH,htf,hk,lbl};
})();
if(typeof module!=='undefined')module.exports=EWE;
