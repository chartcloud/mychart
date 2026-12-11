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
  const dir=c.dir,Q=c.pts,v=Q.map(q=>q.v*dir),mk=x=>pre.inv(x*dir),legs=[],alts=[];let inv=null,zone=null;
  /* reality check: a target more than 8 ATR from where price is (or from the previous target) is dropped. The measured odds of touching a level that far away are about 14% even over 48 candles */
  const AT=pre.A[pre.A.length-1]||0,CAPK=8;let dead=false,far=null;
  const push=(x,l,a)=>{const y=mk(x),c0=mk(v[v.length-1]);if(!(y>0)||!isFinite(y)||y/c0<.2||y/c0>5)return;
    if(!a){if(dead)return;const ref=legs.length?legs[legs.length-1].v:v[v.length-1];
      if(AT>0&&Math.abs(x-ref)>CAPK*AT){if(!legs.length)far={p:y,l,k:Math.abs(x-ref)/AT};dead=true;return}}
    else if(AT>0&&Math.abs(x-v[v.length-1])>CAPK*AT)return;
    (a?alts:legs).push({v:x,p:y,l})};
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
      const T=[.236,.382,.5,.618,.786].map(r=>({r,x:v5-r*R})),pr=first(T,t=>t.r>=.382&&t.x<cur-1e-12);   /* 0.236 is only a checkpoint: the usual first correction is 0.382-0.5 */
      if(pr){push(pr.x,pr.r+' of impulse');T.filter(t=>t!==pr&&t.x<cur).slice(0,2).forEach(t=>push(t.x,t.r+' of impulse',1));push(pr.x+.5*(v5-pr.x),'B 0.5 of A');
        if(pr.r<=.5)zone={a:mk(T[1].x),b:mk(T[2].x),cp:T[0].x<cur-1e-12?mk(T[0].x):null}}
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
  return{legs,alts,zone,far,inv:inv&&{v:inv.v,p:mk(inv.v),l:inv.l},md,curDir:legs.length?(legs[0].v>cur?1:-1)*dir:0};
}

/* Search every rule-valid wave sequence that ends on the latest swing, at any start and any size, then grade it.
   Pivots come from one fine ATR zigzag; a wave may skip minor pivots as long as its end is the true extreme of that leg. */
let FINE=1.6,BRMIN=4,BRF=.1,RELAX=false;const SPAN=450,CAP=400000,FLOOR=48,KEEP=36;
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
let MAXCTR=.4,DRAFT=false;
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
const WHY={brief:'Waves 2 or 4 are only brief spikes',counter:'Price is too choppy: no clean one-direction moves to build waves from',short:'Swings are too short (under 4 candles) to count as waves',noise:'Swings are too small compared with normal price noise',prop:'Waves are too uneven in time or size',extreme:'Rule-valid swings found, but none starts at a clear swing high/low'};
function whyNone(){let b=null,m=0;for(const k in RJ)if(RJ[k]>m){m=RJ[k];b=k}return b&&WHY[b]||WHY.extreme}
function rate(c,U,pre,bars,rsi,deep){
  const Q=c.seq.map(j=>U[j]),dir=c.dir,s0=c.seq[0],prev=s0>=2?U[s0-2]:null;
  if(START!=null){if(START>=Q[1].i-3)return null;Q[0]={i:START,v:(dir>0?pre.L:pre.H)[START],h:dir>0?0:1}}   /* start picked by the user: used exactly as chosen */
  else snapStart(pre,Q,dir);                          /* wave 0 moves to the true high/low around it, so the count never starts mid-range */
  const iq=Q.slice(0,Math.min(6,Q.length)),k=iq.length-1;
  const dg=degree(iq,pre.A);
  for(let i=0;i<c.seq.length-1;i+=2)if(counterRatio(U,c.seq[i],c.seq[i+1])>MAXCTR)return rj('counter');
  for(let i=0;i+1<iq.length;i+=2)if(iq[i+1].i-iq[i].i<BRMIN)return rj('short');   /* waves 1, 3, 5 must each last 4+ candles: a 2-3 candle spike is not a wave */
  for(const j of DRAFT?[]:[1,3])if(j+2<Q.length&&Q[j+1].i-Q[j].i<Math.max(BRMIN,Math.round((Q[j].i-Q[j-1].i)*BRF)))return rj('brief');   /* a finished wave 2 or 4 must last 4+ candles and 10%+ of the wave before it */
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
function runOne(bars,o){
  o=o||{};
  if(!bars||bars.length<80)return{counts:[],why:'Not enough candles (need 80+)'};
  RJ={};START=o.start==null?null:Math.max(0,Math.min(bars.length-5,Math.round(o.start)));
  const pre=prep(bars,!!o.log),n=bars.length,rsi=o.rsi||null,U=zigzag(pre,FINE);
  if(U.length<5)return{counts:[],why:'Price is too flat for a swing structure'};
  /* count the recent structure first (about the width of the screen); only reach further back if nothing fits */
  const sp0=Math.min(SPAN,Math.max(120,Math.round(o.span||SPAN))),sp=START!=null?Math.max(sp0,n-START+10):sp0,more=()=>START==null&&sp<SPAN?runOne(bars,Object.assign({},o,{span:sp*2})):null;
  const raw=search(pre,U,n,sp);
  if(!raw.length)return more()||{counts:[],why:'No swing sequence ending at the latest candle obeys the three rules'};
  /* strictest start rule first; looser tiers only fill the list up to 3 alternatives, so a long one-way trend still gets counts */
  let last=null;const ph=['','','','3','4','5'],counts=[],seenS=new Set(),pool=[];
  const mk=c=>{const Q=c.Q,q=Q.length-1,cnt={scale:c.dg.name,kind:c.kind,dir:c.dir,pts:Q.map(x=>({i:x.i,v:x.v,p:pre.inv(x.v),prov:!!x.prov})),
    phase:c.kind==='impulse'?ph[q]:(c.combo?'WXY':'ABC')[q-6],combo:!!c.combo,trunc:!!c.trunc,loose:!!c.loose,man:START!=null,relaxed:RELAX,fine:FINE,score:c.score,need:FLOOR,conf:grade(c.score)};cnt.next=project(cnt,pre,bars);return cnt};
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
/* ---- more counts, more solid ----
   1) the same search runs at several swing sizes (small, normal, big, huge), so a chart that has no clean count at one size still gets one at another
   2) if still nothing, the "brief wave" rule is loosened one step (flagged "relaxed")
   3) every count then gets a direction vote: trend, bigger chart and the other counts must agree before it is called "confirmed" */
const SCALES=[1.6,2.6,1.0,4.0];
function trendDir(bars){
  const n=bars.length,m=Math.min(100,n-20);if(m<30)return 0;
  const sma=e=>{let s=0;for(let i=e-m+1;i<=e;i++)s+=bars[i].c;return s/m};
  const a=sma(n-1),b=sma(n-21),c=bars[n-1].c;
  return c>a&&a>b?1:c<a&&a<b?-1:0;
}
function scales(bars,o){
  const all=[],seen=new Set();let why='';
  for(const f of SCALES){
    FINE=f;let r;try{r=runOne(bars,o)}finally{FINE=1.6}
    if(r.counts.length){for(const c of r.counts){const k=c.kind+c.pts[0].i+'|'+c.pts[1].i;if(seen.has(k))continue;seen.add(k);all.push(c)}}
    else if(!why)why=r.why;
  }
  return{all,why};
}
function vote(c,counts,tr,hn){
  const d=c.next.curDir,ok=[],miss=[];
  if(!d)return{d:0,yes:0,no:0,total:0,label:'none',ok,miss:['no level ahead of price']};
  (tr===d?ok:miss).push(tr===0?'no clear trend':tr===d?'trend':'against the trend');
  if(hn)(hn===d?ok:miss).push(hn===d?'bigger chart':'bigger chart disagrees');
  if(counts.length>1){const dis=counts.filter(x=>x.next.curDir&&x.next.curDir!==d).length;(dis?miss:ok).push(dis?'other counts disagree':'all counts agree')}
  const yes=ok.length,no=miss.length,total=yes+no;
  return{d,yes,no,total,label:no===0&&total>=2?'confirmed':yes>no?'lean':'mixed',ok,miss};
}
function runMulti(bars,o){
  o=o||{};
  if(!bars||bars.length<80)return{counts:[],why:'Not enough candles (need 80+)'};
  let{all,why}=scales(bars,o);
  if(!all.length&&o.start==null){                      /* nothing at any size: loosen the brief-wave rule one step */
    BRMIN=3;BRF=.03;RELAX=true;
    try{const r=scales(bars,o);all=r.all;if(!all.length&&r.why)why=r.why}finally{BRMIN=4;BRF=.1;RELAX=false}
  }
  if(!all.length&&o.draft){                            /* only when asked and nothing passes: allow deeper counter-moves. Three Elliott rules still apply. Never used for tests */
    MAXCTR=.7;DRAFT=true;BRMIN=3;BRF=.03;
    try{const r=scales(bars,o);all=r.all;all.forEach(c=>c.draft=true)}finally{MAXCTR=.4;DRAFT=false;BRMIN=4;BRF=.1}
  }
  if(!all.length)return{counts:[],why};
  const hb=o.htf&&o.htf.score>=62?o.htf.dir:0,key=c=>c.score+(hb?(c.dir===hb?4:-4):0)-(c.relaxed?3:0);
  all.sort((x,y)=>key(y)-key(x));
  const counts=all.slice(0,3),tr=trendDir(bars),hn=o.htf&&o.htf.score>=62?o.htf.next||0:0;
  counts.forEach(c=>{c.vote=vote(c,counts,tr,hn);c.trend=tr});
  return{counts,why:''};
}

/* higher timeframe built from the loaded candles: groups of k bars counted back from the newest one */
function htf(b,k){const n=b.length,out=[];let g=null,cur=null;
  for(let i=0;i<n;i++){const gi=Math.floor((n-1-i)/k);
    if(gi!==g){g=gi;cur={t:b[i].t,o:b[i].o,h:b[i].h,l:b[i].l,c:b[i].c,v:b[i].v};out.push(cur)}
    else{cur.h=Math.max(cur.h,b[i].h);cur.l=Math.min(cur.l,b[i].l);cur.c=b[i].c;cur.v+=b[i].v}}
  return out}
const hk=iv=>iv<=36e5?4:iv<=144e5?6:iv<=288e5?3:iv<=864e5?7:4;
const lbl=ms=>ms>=6048e5?Math.round(ms/6048e5)+'W':ms>=864e5?Math.round(ms/864e5)+'D':ms>=36e5?Math.round(ms/36e5)+'h':Math.round(ms/6e4)+'m';
return{run:runMulti,project,trendDir,zigzag,prep,TH,htf,hk,lbl};
})();
if(typeof module!=='undefined')module.exports=EWE;

/* ---------- UI ---------- */
(function(){
if(typeof document==='undefined'||typeof chart==='undefined')return;
const EW={list:[],idx:0,next:false,key:'',tOn:false,T:{w:null,step:'',res:null,err:''}};
const CAL=()=>{let l=null;try{l=JSON.parse(localStorage.getItem('ewCal_'+IV/1000)||'null')}catch(e){}return l?Object.assign({},window.EW_CAL||{},l):window.EW_CAL};   /* your own test on this timeframe wins over the built-in file */
const BIV={36e5:'1h',144e5:'4h',864e5:'1d',6048e5:'1w'};
function stopT(){if(EW.T.w){EW.T.w.terminate();EW.T.w=null}}
function startT(){
  stopT();const T=EW.T,iv=BIV[IV];T.res=null;T.err='';
  if(!iv){T.err='Pick 1h, 4h, 1D or 1W to run the test.';return}
  const own=S.sym.toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/USD$/,'USDT'),syms=[...new Set([own,'BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT','ADAUSDT','DOGEUSDT'])].slice(0,8);
  T.step='Loading past prices…';
  try{T.w=new Worker('js/28-ew-test-worker.js?v=20270114')}catch(e){T.err='The test could not start.';return}
  T.w.onmessage=e=>{const m=e.data;
    if(m.step)T.step=m.step;
    else{stopT();T.step='';if(m.done.all){T.res=m.done;try{localStorage.setItem('ewCal_'+IV/1000,JSON.stringify({by:m.done.by,vote:m.done.vote,all:m.done.all,built:m.done.built}))}catch(x){}}else T.err='Could not load past prices or find counts. Check your connection and try again.'}
    if(EW.tOn)panel()};
  T.w.onerror=()=>{stopT();T.err='The test could not run.';if(EW.tOn)panel()};
  T.w.postMessage({syms,iv});
}
function testBox(){
  const T=EW.T;if(T.err)return`<div class="r2">${T.err}</div>`;
  const r=T.res;if(!r)return`<div class="r2">${T.step||'Starting…'}<br>This can take a minute or two. You can close this and come back.</div>`;
  const line=(nm,s)=>s?`${nm}: right <b>${Math.round(s.right)}%</b> vs ${Math.round(s.chance)}% by chance (${s.n} cases)`:`${nm}: no cases`;
  const cv=r.vote.confirmed,good=cv&&cv.n>=30&&cv.right-cv.chance>1.5*cv.moe,tiny=!cv||cv.n<30;
  return`<div class="r2"><b class="fit ${good?'g':tiny?'a':'w'}">${good?'Confirmed calls beat chance':tiny?'Too few confirmed calls to judge':'No proven edge: do not trade on direction'}</b></div>`+
   `<div class="r2">${line('All counts',r.all)}<br>${line('Confirmed',r.vote.confirmed)}<br>${line('Leaning',r.vote.lean)}<br>${line('No call',r.vote.mixed)}<br>New engine: count found at <b>${Math.round(100*r.got/Math.max(1,r.tried))}%</b> of tested moments.${r.old?`<br>Old engine (before the updates): count found at <b>${Math.round(100*r.old.got/Math.max(1,r.tried))}%</b>, direction ${r.old.all?`right <b>${Math.round(r.old.all.right)}%</b> vs ${Math.round(r.old.all.chance)}% by chance (${r.old.all.n} cases)`:'no cases'}.`:''} ${r.coins.length} coins, next ${r.horizon} candles after each prediction, only past candles used. Saved on this device for this timeframe.</div>`;
}
const key=()=>S.ex+'|'+S.sym+'|'+S.tf+'|'+(CUT==null?'':CUT);
const pr=x=>fmt(x);
const st=document.createElement('style');
st.textContent='#ewp,#cutp{position:absolute;left:50%;transform:translateX(-50%);z-index:29;display:none;max-width:calc(100% - 20px);box-sizing:border-box;background:var(--pan);color:var(--txt);border:1px solid var(--line);border-radius:14px;box-shadow:var(--sh);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);font-size:12.5px;line-height:1.35}'+
 '#ewp{padding:8px 10px;flex-direction:column;gap:6px;min-width:min(340px,calc(100% - 20px))}#ewp.open,#cutp.open{display:flex}'+
 '#cutp{top:52px;padding:6px 8px 6px 12px;align-items:center;gap:8px;white-space:nowrap}'+
 '#ewp .r1{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#ewp .r1 b{font-weight:700}#ewp .r1 span{color:var(--mut)}#ewp .r1 i{margin-left:auto;font-style:normal;color:var(--mut);font-size:11.5px}'+
 '#ewp .r1{cursor:move;touch-action:none;user-select:none;-webkit-user-select:none}#ewp .r1::before{content:"⠿";color:var(--mut)}#ewp .r1 em{font-style:normal;font-weight:600}#ewp .r1 .mx{display:none}#ewp.min .r1 .mx{display:inline-block}'+
 '#ewp .r2{color:var(--mut);font-size:12px}#ewp .r2 b{color:var(--txt);font-weight:600}#ewp .r3{display:flex;gap:6px}'+
 '#ewp button,#cutp button{height:28px;padding:0 11px;border-radius:9px;border:1px solid var(--line);background:transparent;color:var(--txt);cursor:pointer;font-size:12px;font-weight:600}'+
 '#ewp button:hover,#cutp button:hover{background:var(--hi)}#ewp button.on{background:var(--hi);color:var(--acc);border-color:var(--acc)}#ewp .r3 .sp{flex:1}#ewp button.x{width:28px;padding:0}#ewp .r1 i b.fit{color:var(--mut)}#ewp .r1 i b.fit.g{color:#089981}#ewp .r1 i b.fit.a{color:#e08a00}#ewp .r1 i b.fit.w{color:#f23645}#ewp .r2 b.fit{color:var(--mut)}#ewp .r2 b.fit.g{color:#089981}#ewp .r2 b.fit.a{color:#e08a00}#ewp .r2 b.fit.w{color:#f23645}'+
 '#ewp{width:min(370px,calc(100% - 20px));padding:8px 10px;gap:6px}#ewp .r1{flex-wrap:nowrap;gap:6px}'+
 '#ewp .ew-dir{font-size:15px;font-weight:800;white-space:nowrap}#ewp .ew-dir.ew-u{color:#089981}#ewp .ew-dir.ew-d{color:#f23645}'+
 '#ewp .r1 span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}#ewp .r1 i{margin-left:0;flex:none}'+
 '#ewp .ew-bd{display:inline-block;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:600;white-space:nowrap}#ewp .ew-bd.ew-bw{background:rgba(242,54,69,.13);color:#f23645}#ewp .ew-bd.ew-ba{background:rgba(255,152,0,.16);color:#e08a00}'+
 '#ewp .r2.ew-vt{font-size:12px;line-height:1.3}#ewp .r2.ew-vt b.fit{font-weight:700;font-size:12.5px}'+
 '#ewp .ew-box,#ewp .ew-t{background:var(--hi);border-radius:10px}#ewp .ew-box{padding:5px 10px}'+
 '#ewp .ew-hd{color:var(--mut);font-size:11.5px;padding-bottom:3px;border-bottom:1px solid var(--line)}'+
 '#ewp .ew-row{display:flex;align-items:center;gap:6px;padding:4px 0;font-size:13px;color:var(--txt)}#ewp .ew-row+.ew-row{border-top:1px solid var(--line)}'+
 '#ewp .ew-tg{color:var(--mut);font-size:12px;min-width:26px}#ewp .ew-ar{font-size:10px}#ewp .ew-ar.ew-u{color:#089981}#ewp .ew-ar.ew-d{color:#f23645}'+
 '#ewp .ew-row b{font-weight:500;white-space:nowrap}#ewp .ew-pc{margin-left:auto;font-style:normal;font-size:14px;color:var(--mut)}#ewp .ew-pc.ew-hi{color:var(--acc);font-weight:700}#ewp .ew-pc2{font-size:11px}'+
 '#ewp .ew-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}#ewp .ew-t{padding:5px 9px;min-width:0}#ewp .ew-t small{display:block;color:var(--mut);font-size:11px;line-height:1.25}'+
 '#ewp .ew-t strong{display:block;font-size:13px;font-weight:600;margin:0;white-space:nowrap}#ewp .ew-t strong.ew-cg{color:#089981}#ewp .ew-t strong.ew-ca{color:#e08a00}#ewp .ew-t strong.ew-cw{color:#f23645}'+
 '#ewp .ew-note{color:var(--mut);font-size:11px}#ewp .r3{flex-wrap:wrap;gap:5px}#ewp .r3 button{height:30px;min-width:0;padding:0 8px;font-size:11.5px}#ewp .r3 button.x{width:30px;min-width:30px;padding:0}'+
 '#cutp.rp{flex-direction:column;align-items:stretch;gap:8px;white-space:normal;width:min(350px,calc(100% - 20px));padding:10px 12px;border-radius:16px;font-size:13px}#cutp.rp.cu-min{width:auto;min-width:220px}'+
 '#cutp .cu-h{display:flex;align-items:center;gap:8px;cursor:move;touch-action:none;user-select:none;-webkit-user-select:none}#cutp .cu-h::before{content:"⠿";color:var(--mut)}'+
 '#cutp .cu-i{color:var(--acc);display:flex}#cutp .cu-i svg{width:22px;height:22px}#cutp .cu-t{flex:1;min-width:0}#cutp .cu-t b{display:block;font-size:16px;font-weight:600;line-height:1.2}#cutp .cu-t small{color:var(--mut);font-size:12px}'+
 '#cutp button.cu-sq{width:36px;height:36px;min-width:36px;padding:0;border-radius:10px;font-size:17px;line-height:1}#cutp button.cu-fold{width:30px;min-width:30px;height:30px;font-size:14px}#cutp button.cu-wide{height:36px;padding:0 12px;border-radius:10px;font-size:13.5px;font-weight:500}'+
 '#cutp button.on{background:var(--hi);color:var(--acc);border-color:var(--acc)}#cutp .cu-b{display:flex;align-items:center;gap:6px;flex-wrap:wrap}#cutp .cu-sp{flex:1}'+
 '#cutp input[type=range]{width:100%;margin:0;height:22px;accent-color:var(--acc);background:transparent;touch-action:none}#cutp .cu-l{display:flex;justify-content:space-between;color:var(--mut);font-size:12px}'+
 '#cutp input[type=date]{height:28px;border-radius:8px;border:1px solid var(--line);background:transparent;color:var(--txt);padding:0 6px;font-size:12.5px}'+
 '#cutp.cu-min .cu-s,#cutp.cu-min .cu-ctl,#cutp.cu-min .cu-res,#cutp.cu-min .cu-t small{display:none}'+
 '#cutp .cu-res{border-top:1px solid var(--line);padding-top:8px;display:flex;flex-direction:column;gap:6px;font-size:13.5px;max-height:min(40vh,260px);overflow-y:auto}#cutp .cu-rr{display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer}'+
 '#cutp .cu-rr button{height:28px;border-radius:8px}#cutp .cu-pill{font-style:normal;font-size:12px;padding:4px 9px;border-radius:8px;white-space:nowrap}#cutp .cu-pt{background:rgba(8,153,129,.16);color:#089981}#cutp .cu-pf{background:rgba(242,54,69,.15);color:#f23645}#cutp .cu-pn{background:var(--hi);color:var(--mut)}'+
 '#cutp .cu-tl{color:var(--mut);font-size:12px}#cutp .cu-det{color:var(--mut);font-size:12px;line-height:1.55}#cutp .cu-det b{color:var(--txt)}#cutp .cu-det b.ok{color:#089981}#cutp .cu-det b.no{color:#f23645}'+
 '#cutp .cu-mn{display:flex;flex-direction:column}#cutp .cu-mi{display:flex;align-items:center;gap:10px;padding:8px 0;font-size:13.5px;cursor:pointer}#cutp .cu-mi+.cu-mi{border-top:1px solid var(--line)}#cutp .cu-mi i{font-style:normal;width:18px;text-align:center;color:var(--mut)}#cutp .cu-mi b{font-weight:500;flex:1}#cutp .cu-mi>span{color:var(--mut);font-size:12.5px}'+
 '#cutp .cu-tgl{width:38px;height:22px;border-radius:11px;background:var(--line);position:relative;flex:none}#cutp .cu-tgl::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:left .15s}#cutp .cu-tgl.on{background:var(--acc)}#cutp .cu-tgl.on::after{left:19px}'+
 '#cutp .cu-sbt{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:6px;font-size:13px}#cutp .cu-h2{color:var(--mut);font-size:11.5px}'+
 '#cutfl{position:absolute;z-index:28;touch-action:none;display:none;width:52px;height:52px}#cutfl .b{width:52px;height:52px;min-width:52px;padding:0;border-radius:50%;background:var(--pan);color:var(--txt);border:1px solid var(--line);box-shadow:var(--sh);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}'+
 '#cutfl .b.on{color:var(--acc);border-color:var(--acc)}#cutfl .b svg{width:26px;height:26px}#cutfl .lbl,#side #cut .lbl{display:none}'+
 '#cutpl{position:fixed;z-index:60;display:none;box-sizing:border-box;width:min(300px,calc(100% - 16px));padding:12px;border-radius:16px;background:var(--pan);color:var(--txt);border:1px solid var(--line);box-shadow:var(--sh);font-size:13px}#cutpl.open{display:block}'+
 '#cutpl small{display:block;color:var(--mut);margin-bottom:8px}#cutpl small.h2{margin:8px 0 0}#cutpl .cu-sg{display:flex;border:1px solid var(--line);border-radius:12px;overflow:hidden}#cutpl .cu-sg button{flex:1;height:40px;border:0;background:transparent;color:var(--txt);font-size:13.5px;cursor:pointer}#cutpl .cu-sg button.on{background:var(--hi);color:var(--acc);font-weight:600}';
document.head.appendChild(st);
const mb=$('#mainBox'),ewp=document.createElement('div'),cutp=document.createElement('div');ewp.id='ewp';cutp.id='cutp';$('#stack').appendChild(ewp);$('#stack').appendChild(cutp);
/* the panel can be dragged by its title; the spot is remembered */
let POS=null;try{POS=JSON.parse(localStorage.getItem('pos_ew'))}catch(e){}
function placeEW(){
  if(!POS){ewp.style.left=ewp.style.transform='';ewp.style.top=Math.max(8,mb.offsetTop+mb.offsetHeight-ewp.offsetHeight-42)+'px';return}
  ewp.style.transform='none';ewp.style.left='0px';
  const x=Math.max(0,Math.min(POS.x,$('#stack').clientWidth-ewp.offsetWidth)),y=Math.max(mb.offsetTop,Math.min(POS.y,mb.offsetTop+mb.offsetHeight-ewp.offsetHeight));
  ewp.style.transform='none';ewp.style.left=x+'px';ewp.style.top=y+'px'}
window.placeEW=placeEW;
function place(){placeEW();placeCut()}
{let dg=null;
 ewp.addEventListener('pointerdown',e=>{if(!e.target.closest('.r1')||e.target.closest('button'))return;dg={x:e.clientX-ewp.offsetLeft,y:e.clientY-ewp.offsetTop,l:ewp.offsetLeft,t:ewp.offsetTop};
   if(getComputedStyle(ewp).transform!=='none'){const r=ewp.getBoundingClientRect(),s=$('#stack').getBoundingClientRect();dg={x:e.clientX-(r.left-s.left),y:e.clientY-(r.top-s.top)}}
   try{ewp.setPointerCapture(e.pointerId)}catch(x){}e.preventDefault()});
 ewp.addEventListener('pointermove',e=>{if(dg){POS={x:e.clientX-dg.x,y:e.clientY-dg.y};placeEW()}});
 const up=()=>{if(!dg)return;dg=null;if(POS){POS={x:ewp.offsetLeft,y:ewp.offsetTop};try{localStorage.setItem('pos_ew',JSON.stringify(POS))}catch(x){}}};
 ewp.addEventListener('pointerup',up);ewp.addEventListener('pointercancel',up)}
['pointerdown','mousedown','touchstart'].forEach(ev=>{ewp.addEventListener(ev,e=>e.stopPropagation());cutp.addEventListener(ev,e=>e.stopPropagation())});

/* ----- drawings ----- */
const isAuto=d=>d.au==='ew'||d.au==='ewn';
function clearDr(only){const n=DR.length;DR=DR.filter(d=>!(isAuto(d)&&(!only||d.au===only)));return n!==DR.length}
const wl=(c,l)=>c.combo?l.replace(/^B /,'X ').replace(/^C /,'Y ').replace(' of A',' of W').replace('×A','×W'):l;   /* A-B-C wording -> W-X-Y wording */
const T=q=>({t:q.t,p:q.p});                          /* counts are pinned to candle TIMES: older candles loading in later shifts every index */
function idxOf(t){let a=0,b=BARS.length-1;while(a<b){const m=(a+b)>>1;if(BARS[m].t<t)a=m+1;else b=m}return a}
function countDr(c){
  const pts=c.pts.map(T),o=[],imp=pts.slice(0,6);
  const live=c.pts[c.pts.length-1].prov,abc=c.kind==='abc';   /* a still-moving last point is drawn dashed with a '?' */
  const q=l=>{l=l.slice();l[l.length-1]+='?';return l};
  o.push(Object.assign(newD('ew1',imp),{c:'#2962ff',w:2,au:'ew'},live&&!abc?{dl:1,lb:q(['0','1','2','3','4','5'].slice(0,imp.length))}:{}));
  if(abc){const cp=pts.slice(5),lb=(c.combo?['','W','X','Y']:['','A','B','C']).slice(0,cp.length);o.push(Object.assign(newD('ew2',cp),{c:'#ff9800',w:2,au:'ew',lb:live?q(lb):lb},live?{dl:1}:{}))}
  return o;
}
function legHits(c){                              /* targets price already touched since the last pivot: candle index of each, in order */
  const n=c.next,a=atr14(),o=[];if(!n||!a||!c.pts.length)return o;const i0=idxOf(c.pts[c.pts.length-1].t);
  for(const g of n.legs){let h=-1;for(let q=i0;q<BARS.length;q++){if(BARS[q].h>=g.p-a/2&&BARS[q].l<=g.p+a/2){h=q;break}}if(h<0)break;o.push(h)}
  return o}
const actLegs=c=>c.next.legs.slice(legHits(c).length);
/* fast trend: wave 3 already 1.618x wave 1. Lab tests: no direction is reliable here (about 46% right), so show both sides */
const pv=q=>q.v!=null?q.v:q.p,isFast=c=>!!(c&&c.kind==='impulse'&&c.pts&&c.pts.length>=4&&Math.abs(pv(c.pts[3])-pv(c.pts[2]))>=1.618*Math.abs(pv(c.pts[1])-pv(c.pts[0])));
const sides=c=>{const cur=BARS[BARS.length-1].c,g=actLegs(c);return{u:g.find(x=>x.p>cur)||null,d:g.find(x=>x.p<cur)||null}};
function tChance(c){                              /* % chance price reaches the target range within 48 candles; null = not measured */
  const K=CAL(),L=K&&K.lv,g=c.next&&actLegs(c)[0];if(!g)return null;const r=tRng(g.p);if(!r)return null;
  if(rIn(r))return 100;return L?lvP(L.h48,L.ks,r.k):null}
const unlikely=c=>{const p=tChance(c);return p!=null&&p<30?`<em class="tu">Target unlikely (${lvT(p)})</em>`:''};
const mx='<button class="x mx" data-a="x" title="Remove count">✕</button>';
function nextDr(c){
  const n=c.next,o=[],last=c.pts[c.pts.length-1],n0=BARS.length-1;if(!n.legs.length&&!n.inv)return o;
  const hits=legHits(c),AL=n.legs.slice(hits.length),cur0=BARS[n0].c,up=AL.length?AL[0].p>cur0:n.curDir>=0;
  hits.forEach((i,k)=>{const a=atr14(),p=n.legs[k].p;
    o.push(Object.assign(newD('box',[{t:lToT(i-2),p:p-a/2},{t:lToT(i+2),p:p+a/2}]),{c:'#787b86',w:1,fa:.08,au:'ewn'}));
    o.push(Object.assign(newD('text',[{t:lToT(i),p:p+a/2}]),{c:'#787b86',s:'Reached ✓',au:'ewn'}))});
  const F=isFast(c)&&AL.length;
  if(F){const p=[hits.length?{t:BARS[n0].t,p:cur0}:{t:last.t,p:last.p}];let at=n0+Math.max(2,Math.round(n.md*.5));
    AL.forEach(g=>{p.push({t:lToT(at),p:g.p});at+=n.md});
    o.push(Object.assign(newD('ew2',p),{c:'#787b8699',w:1,ds:1,au:'ewn',lb:p.map(()=>'')}));
    const S=sides(c),at0=n0+Math.max(2,Math.round(n.md*.5));
    [[S.u,'#089981','▲ If it continues'],[S.d,'#f23645','▼ If it turns']].forEach(([g,col,tx])=>{if(!g)return;const r=tRng(g.p);if(!r)return;
      o.push(Object.assign(newD('box',[{t:lToT(at0-2),p:r.lo},{t:lToT(at0+6),p:r.hi}]),{c:col,w:1,fa:.18,au:'ewn',tags:[r.lo,r.hi]}));
      o.push(Object.assign(newD('text',[{t:lToT(at0+2),p:g.p>cur0?r.hi:r.lo}]),{c:col,s:tx,au:'ewn'}))});
  }
  if(AL.length&&!F){
    const lb=[''],p=hits.length?[{t:BARS[n0].t,p:cur0}]:[{t:last.t,p:last.p}];let at=n0+Math.max(2,Math.round(n.md*.5));
    AL.forEach((g,j)=>{p.push({t:lToT(at),p:g.p});lb.push(j?'Then':'Target');at+=n.md});
    o.push(Object.assign(newD('ew2',p),{c:up?'#089981':'#f23645',w:2,ds:1,au:'ewn',lb}));
  }
  if(n.inv){
    const t0=c.pts[0].t;
    o.push(Object.assign(newD('hray',[{t:t0,p:n.inv.p}]),{c:'#f23645',w:1,ds:1,au:'ewn'}));
    o.push(Object.assign(newD('text',[{t:lToT(Math.max(0,n0-Math.round(n.md))),p:n.inv.p}]),{c:'#f23645',s:'Invalid',au:'ewn'}));
  }
  /* small target box: strong, faded or hidden by the chance of reaching it within 48 candles */
  const ch=tChance(c);
  if(F)return o;
  AL.forEach((g,j)=>{
    if(!j&&!(ch==null||ch>=30))return;
    const r=tRng(g.p),at=n0+Math.max(2,Math.round(n.md*.5))+j*n.md,strong=!j&&(ch==null||ch>=50),col=g.p>(j?AL[j-1].p:cur0)?'#089981':'#f23645';
    if(r)o.push(Object.assign(newD('box',[{t:lToT(at-2),p:r.lo},{t:lToT(at+2),p:r.hi}]),{c:strong?col:col+'59',w:strong?2:1,fa:strong?.35:.1,au:'ewn'},strong?{tags:[r.lo,r.hi]}:{}))});
  return o;
}
function reveal(c){                                /* make sure the whole count is on screen, so a new count never looks like "nothing appeared" */
  const lr=chart.timeScale().getVisibleLogicalRange(),n=BARS.length;if(!c||!lr||!n)return;
  const a=idxOf(c.pts[0].t),b=idxOf(c.pts[c.pts.length-1].t);
  if(a>=lr.from+1&&b<=lr.to-1)return;
  chart.timeScale().setVisibleLogicalRange({from:Math.min(lr.from,a-Math.max(6,Math.round((n-a)*.06))),to:Math.max(lr.to,n+11)});setAuto(true);NEED=1;
}
function paint(){
  const c=EW.list[EW.idx];snap();clearDr();
  if(c){DR=DR.concat(countDr(c));if(EW.next)DR=DR.concat(nextDr(c))}
  if(S.hide){S.hide=false;saveS();sideIcons()}
  saveDR();select(null);NEED=1;panel();
}
const farTxt=(c,n)=>`No realistic target: the usual level (${wl(c,n.far.l)} at ${pr(n.far.p)}) is ${Math.round(n.far.k)} ATR away, too far to expect`;
function voteRow(c){                              /* direction is only called when trend, bigger chart and the other counts agree */
  const v=c.vote,K=CAL(),b=K&&K.by&&K.by[c.kind+'-'+c.phase];let out;
  const a=v&&v.d?(v.d>0?'▲':'▼'):'';
  if(!v||!v.d)out='<b class="fit w">No direction call</b>: no level ahead of price';
  else if(v.label==='confirmed')out=`<b class="fit g">Trend agrees ${a}</b>: ${v.ok.join(', ')}`;
  else if(v.label==='lean')out=`<b class="fit a">Leaning ${a}</b> (${v.yes} of ${v.total} checks agree): ${v.miss.join(', ')}`;
  else out=`<b class="fit w">No direction call</b>: ${v.miss.join(', ')}`;
  if(b&&b.n>=30&&b.chance-b.right>1.5*b.moe&&b.h1<b.chance&&b.h2<b.chance&&v&&v.d)out+=`<br><b class="fit w">Past tests:</b> at this stage price went the other way ${Math.round(100-b.right)}% of the time (${b.n} cases). Expect ${v.d>0?'▼':'▲'} more than ${a}`;
  const cv=K&&K.vote&&K.vote.confirmed;if(v&&v.label==='confirmed'&&cv&&cv.n>=30)out+=`<br><span style="opacity:.8">Past tests: confirmed calls were right ${Math.round(cv.right)}% (${cv.n} cases), chance ${Math.round(cv.chance)}%</span>`;
  return out}
function panelDetail(){
  const c=EW.list[EW.idx];
  if(!c){const w=EW.why,tr=EWE.trendDir(BARS),sl=BARS.slice(-50),hi=Math.max.apply(null,sl.map(b=>b.h)),lo=Math.min.apply(null,sl.map(b=>b.l));
    ewp.innerHTML=`<div class="r1"><b>No clean count</b><span>${w||''}</span><button class="x" data-a="x" title="Close">✕</button></div><div class="r2">Meanwhile: trend <b>${tr>0?'▲ up':tr<0?'▼ down':'sideways'}</b> · last 50 candles: support <b>${pr(lo)}</b>, resistance <b>${pr(hi)}</b></div><div class="r2" style="opacity:.75">Try Set 0 on a swing low or high you trust, or another timeframe.</div><div class="r3"><button data-a="s0" class="${pick0?'on':''}" title="Tap a candle to use it as wave 0">Set 0</button></div>`;ewp.classList.add('open');place();return}
  const arrow=c.dir>0?'▲':'▼',nm=c.kind==='impulse'?'Impulse':c.combo?'Impulse + W-X-Y':'Impulse + A-B-C',ph=c.kind==='impulse'?'wave '+c.phase:'wave '+c.phase+' (correction)',
    sc=c.scale[0].toUpperCase()+c.scale.slice(1);
  let r2='';const lk0=likeRng(c);
  if(EW.next){const n=c.next;
    const AL=actLegs(c),cu=BARS[BARS.length-1].c,nh=legHits(c).length,parts=AL.map((g,j)=>`<b>${g.p>(j?AL[j-1].p:cu)?'▲':'▼'} ${wl(c,g.l)} ${rngT(tRng(g.p))}</b>`);
    r2=`<div class="r2">${parts.length?(nh?'Reached ✓ · ':'')+'Next: '+parts.join(' → '):nh?'Target reached, no further target':n.far?farTxt(c,n):'No standard target ahead of price'}${n.alts.length?'<br>Alt: '+n.alts.map(g=>wl(c,g.l)+' '+pr(g.p)).join(' · '):''}${n.inv?`<br>Count invalid beyond <b>${pr(n.inv.p)}</b> (${wl(c,n.inv.l)})`:''}</div>${lvRow(c)}`}
  ewp.innerHTML=`<div class="r1"><b>${nm} ${arrow}</b><span>${ph} in progress</span><i>${EW.list.length>1&&EW.idx===0?'Best match · ':''}${sc} · <b class="fit ${c.score>=75?'g':c.score>=62?'a':'w'}">${c.score>=75?'Clean shape':c.score>=62?'Fair shape':'Loose shape'}</b> · ${Math.round(c.score)}</i>${unlikely(c)}${mx}</div>${r2}`+(c.draft?'<div class="r2" style="color:#f23645">Draft count: low confidence, not tested</div>':calRow(c))+(c.trunc?'<div class="r2">Wave 5 is truncated: it ends below wave 3</div>':'')+(c.loose?'<div class="r2" style="color:#f23645">Wave 0 is not the clear high/low before it: use with caution</div>':'')+`<div class="r2">${voteRow(c)}</div>`+(waveNote(c)?`<div class="r2">${waveNote(c)}</div>`:'')+(lk0?`<div class="r2"><b style="color:#2962ff">Likely range</b> (next 12 candles): <b>${pr(lk0.lo)} – ${pr(lk0.hi)}</b> · price stayed inside about half the time</div>`:'')+dirRow()+htfRow(c)+(EW.tOn?testBox():'')+
    `<div class="r3"><button data-a="next" class="${EW.next?'on':''}">Next move</button>${EW.list.length>1?`<button data-a="alt" title="Next best count">Alt ${EW.idx+1}/${EW.list.length}</button>`:''}<button data-a="s0" class="${pick0?'on':''}" title="Tap a candle to use it as wave 0">Set 0</button><button data-a="etest" class="${EW.tOn?'on':''}" title="Check on real past prices whether the direction is right">Test</button><button data-a="det" title="Back to the simple view">Simple</button><span class="sp"></span><button class="x" data-a="x" title="Remove count">✕</button></div>`;
  ewp.classList.add('open');place();
}
function atr14(){const n=BARS.length;let a=0,c=0;for(let i=Math.max(1,n-14);i<n;i++){const b=BARS[i],q=BARS[i-1].c;a+=Math.max(b.h-b.l,Math.abs(b.h-q),Math.abs(b.l-q));c++}return c?a/c:0}
function lvP(arr,ks,k){if(k<=0)return 100;if(k>ks[ks.length-1])return 0;if(k<=ks[0])return 100-(100-arr[0])*k/ks[0];let i=1;while(ks[i]<k)i++;const t=(k-ks[i-1])/(ks[i]-ks[i-1]);return arr[i-1]+(arr[i]-arr[i-1])*t}
const lvT=p=>p<1?'under 1%':Math.round(p)+'%';
/* target shown as a narrow range: target ± half an ATR, because price rarely hits one exact number */
function tRng(p){const a=atr14(),cur=BARS[BARS.length-1].c;if(!a)return null;const lo=p-a/2,hi=p+a/2,near=p>cur?lo:hi;return{lo,hi,k:Math.max(0,(near-cur)*(p>cur?1:-1))/a}}
let LKC={k:'',v:null};
function likeRng(c){                              /* half of past 12-candle windows on this chart stayed within k ATR of their start, both sides */
  const n=BARS.length,h=12;if(n<200)return null;
  const key=n+'|'+BARS[n-1].c+'|'+IV;let k;
  if(LKC.k===key)k=LKC.v;else{const A=[];let a=0;
    for(let i=0;i<n;i++){const b=BARS[i],q=i?BARS[i-1].c:b.c,t=Math.max(b.h-b.l,Math.abs(b.h-q),Math.abs(b.l-q));a=i<14?(a*i+t)/(i+1):(a*13+t)/14;A[i]=a}
    const ms=[];for(let i=Math.max(20,n-1500);i<n-h;i++){let hi=-1e300,lo=1e300;for(let j=i+1;j<=i+h;j++){if(BARS[j].h>hi)hi=BARS[j].h;if(BARS[j].l<lo)lo=BARS[j].l}if(A[i]>0)ms.push(Math.max(hi-BARS[i].c,BARS[i].c-lo)/A[i])}
    if(ms.length<100)return null;ms.sort((x,y)=>x-y);k=ms[Math.floor(ms.length*.5)];k={k,a:A[n-1]};LKC={k:key,v:k}}
  /* wave 3 swings more, wave 5 moves less: only where this held in tests (1h and 1d) */
  const m=c&&c.kind==='impulse'&&(IV===36e5||IV===864e5)?(c.phase==='3'?1.1:c.phase==='5'?.9:1):1,cur=BARS[n-1].c,w=k.k*k.a*m;
  return{lo:Math.max(cur-w,cur*.01),hi:cur+w,h}}
const rngT=r=>`${pr(r.lo)} – ${pr(r.hi)}`,rIn=r=>{const cur=BARS[BARS.length-1].c;return cur>=r.lo&&cur<=r.hi};
/* only what held in old AND unseen tests, after matching momentum and volatility: 1h and 1d only */
function waveNote(c){if(c.kind!=='impulse'||(IV!==36e5&&IV!==864e5))return'';
  if(c.phase==='5')return'<span style="opacity:.8">Past tests: in wave 5 the next moves are often <b>smaller than usual</b></span>';
  if(c.phase==='3')return'<span style="opacity:.8">Past tests: in wave 3 price often <b>swings more than usual, both ways</b></span>';return''}
function lvRow(c){                                  /* how often price reaches a level that far away: measured on past candles, no direction guess */
  const K=CAL(),L=K&&K.lv,n=c.next,a=atr14(),cur=BARS[BARS.length-1].c;
  if(!L||!a||!n)return'';
  const one=(nm,p,r)=>{if(r&&rIn(r))return`${nm} ${rngT(r)}: <b>price is inside the range now</b>`;const k=r?r.k:Math.abs(p-cur)/a;return`${nm} ${r?rngT(r):pr(p)} (${k.toFixed(1)} ATR away): <b>${lvT(lvP(L.h12,L.ks,k))}</b> within 12 candles · <b>${lvT(lvP(L.h48,L.ks,k))}</b> within 48`};
  const rows=[],AL=actLegs(c);if(AL.length)rows.push(one('Target',AL[0].p,tRng(AL[0].p)));if(n.inv)rows.push(one('Invalid level',n.inv.p));
  return rows.length?`<div class="r2" style="opacity:.85">Chance price touches the level, from ${K.markets} past markets:<br>${rows.join('<br>')}</div>`:''}
function calRow(c){                                /* direction: measured results of past predictions of this kind; never a promise */
  const K=CAL(),b=K&&K.by&&K.by[c.kind+'-'+c.phase];
  if(!b||b.n<30)return'<div class="r2" style="opacity:.7">Shape quality only, not a forecast. Not enough past tests for this setup.</div>';
  const edge=b.right-b.chance>1.5*b.moe,ok=edge?'g':'w';
  return`<div class="r2" style="opacity:.85">Direction in past tests (${b.n} cases): predicted way <b class="fit ${ok}">${Math.round(b.right)}%</b> vs ${Math.round(b.chance)}% by chance · <b class="fit ${ok}">${edge?'better than chance':'no proven edge'}</b></div>`}
/* ----- risk helper: how much to buy so that a stop-out costs only what you accept to lose. It sizes risk; it never predicts direction ----- */
const RK=(()=>{let o={acct:1000,pct:1,side:1,ks:1.5};try{Object.assign(o,JSON.parse(localStorage.getItem('ewRisk')||'{}'))}catch(e){}return o})();
const money=x=>x.toLocaleString(undefined,{maximumFractionDigits:2});
function riskCalc(){
  const a=atr14(),cur=BARS[BARS.length-1].c;if(!a)return'<div class="r2">Not enough candles.</div>';
  const acct=+RK.acct,pct=+RK.pct,ks=+RK.ks,side=+RK.side;
  if(!(acct>0)||!(pct>0)||pct>100)return'<div class="r2">Enter your money and a risk between 0 and 100%.</div>';
  const risk=acct*pct/100,dist=ks*a,units=risk/dist,val=units*cur,stop=cur-side*dist,tgt=cur+side*2*dist,big=val>acct;
  return`<div class="r2"><b>${side>0?'Buy':'Sell'} at about ${pr(cur)}</b><br>Stop: <b>${pr(stop)}</b> (${ks} ATR = ${(100*dist/cur).toFixed(1)}% away)<br>Target: <b>${pr(tgt)}</b> (2× the stop distance)<br>`+
    `Amount to trade: <b>${units<1?units.toPrecision(3):money(units)}</b> units, worth about <b>${money(val)}</b>${big?' <span style="color:#f23645">(more than your money: needs leverage, which adds risk)</span>':''}<br>`+
    `If the stop is hit you lose about <b>${money(risk)}</b>. If the target is hit you gain about <b>${money(2*risk)}</b>, before fees.</div>`+
    `<div class="r2" style="opacity:.8">In past tests a 1 : 2 stop/target was hit at the target first about <b>1 time in 3</b> and at the stop first about <b>2 times in 3</b>. This only sizes your risk. It does not predict direction and is not advice.</div>`}
function riskBox(){
  const i=(k,w,st)=>`<input data-k="${k}" value="${RK[k]}" inputmode="decimal" style="width:${w}px;background:var(--bg,transparent);color:inherit;border:1px solid var(--line);border-radius:8px;padding:3px 6px;font:inherit"${st||''}>`;
  return`<div class="r2"><b>Risk helper</b></div><div class="r2">My money ${i('acct',80)} · Accept to lose ${i('pct',44)} %<br>Side <select data-k="side" style="background:transparent;color:inherit;border:1px solid var(--line);border-radius:8px;padding:3px"><option value="1"${RK.side>0?' selected':''}>Buy</option><option value="-1"${RK.side<0?' selected':''}>Sell</option></select> · Stop distance <select data-k="ks" style="background:transparent;color:inherit;border:1px solid var(--line);border-radius:8px;padding:3px">${[1,1.5,2].map(v=>`<option value="${v}"${+RK.ks===v?' selected':''}>${v} ATR</option>`).join('')}</select></div><div id="rkout">${riskCalc()}</div>`}
ewp.addEventListener('input',e=>{const k=e.target.dataset&&e.target.dataset.k;if(!k)return;RK[k]=e.target.value;try{localStorage.setItem('ewRisk',JSON.stringify(RK))}catch(x){}const o=ewp.querySelector('#rkout');if(o)o.innerHTML=riskCalc()});
['keydown','keyup','keypress'].forEach(ev=>ewp.addEventListener(ev,e=>e.stopPropagation()));
/* ----- simple view: plain words, no jargon. The technical view stays one tap away under "Details" ----- */
function panel(){
  const c=EW.list[EW.idx];
  if(!c||EW.det)return panelDetail();
  const n=c.next,up=c.dir>0,K=CAL(),a=atr14(),cur=BARS[BARS.length-1].c,L=K&&K.lv,tf=k=>EWE.lbl(IV*k);
  const f=c.draft?['','w']:fitW(c.score),pat=c.draft?'Draft · low confidence':c.score>=75?'Clean pattern':c.score>=62?'Fair pattern':'Loose pattern';
  let what,ph=c.phase;
  if(c.kind==='impulse')what=ph==='3'?'Strong push '+(up?'up':'down'):ph==='4'?(up?'A dip':'A bounce')+' before one more push '+(up?'up':'down'):'Last push '+(up?'up':'down')+', a reversal may follow';
  else what='A pullback after a '+(up?'rise':'fall')+' (stage '+ph+')';
  const nh=legHits(c).length,vl=c.vote&&c.vote.label,ex=vl==='confirmed'||vl==='lean'?'Expected':'If the count is right';
  const dist=k=>k<1?'close':k<2.5?'medium':'far';
  const pcOf=g=>{const r=tRng(g.p);if(!r)return{r:null,t:'',v:null};if(rIn(r))return{r,t:'now',v:100,now:1};const v=L?lvP(L.h12,L.ks,r.k):null;return{r,v,t:v==null?'':lvT(v)}};
  const row=(tag,tcol,arrow,g,right)=>{const q=pcOf(g);const rr=right!=null?`<span class="ew-pc ew-pc2">${right}</span>`:q.t?`<em class="ew-pc${q.v>=50?' ew-hi':''}"${q.now?' title="Price is inside this range now"':''}>${q.t}</em>`:'';
    return`<div class="ew-row"><span class="ew-tg"${tcol?` style="color:${tcol}"`:''}>${tag}</span>${arrow?`<span class="ew-ar ${arrow==='▲'?'ew-u':'ew-d'}">${arrow}</span>`:''}<b>${q.r?rngT(q.r):pr(g.p)}</b>${rr}</div>`};
  let head,body='',pcShown=false;const cg=actLegs(c);
  if(isFast(c)&&cg.length){const S=sides(c);head='Expected · fast trend, may go either way';
    if(S.u){body+=row('▲ If it continues','#089981','',S.u);pcShown=true}
    if(S.d){body+=row('▼ If it turns','#f23645','',S.d);pcShown=true}}
  else if(cg.length){head=(nh?'Reached ✓ · ':'')+ex;
    body+=row('1st','',cg[0].p>cur?'▲':'▼',cg[0]);pcShown=true;
    if(cg[1])body+=row('then','',cg[1].p>cg[0].p?'▲':'▼',cg[1],'after the 1st')}
  else{head=nh?'Target reached':ex;body=`<div class="ew-row"><span style="color:var(--mut)">${nh?'No further target':n.far?farTxt(c,n):'No clear level ahead of price'}</span></div>`}
  const box=`<div class="ew-box"><div class="ew-hd">${head}</div>${body}${pcShown?`<div class="ew-note">Small % = chance in the next ${tf(12)}, counted from today's price.</div>`:''}</div>`;
  /* four tiles */
  const tiles=[];
  if(n.inv){const k=a?Math.abs(n.inv.p-cur)/a:null,pc=k!=null&&L?lvP(L.h12,L.ks,k):null;
    tiles.push(['Idea fails '+(n.inv.p>cur?'above':'below'),pr(n.inv.p),'',k!=null?dist(k)+(pc!=null?` · ${lvT(pc)} in ${tf(12)}`:''):''])}
  {const lk=likeRng(c);if(lk)tiles.push(['Likely range',`${pr(lk.lo)} – ${pr(lk.hi)}`,'',`next ${tf(12)}, half the time`])}
  const b=K&&K.by&&K.by[c.kind+'-'+c.phase];
  if(c.draft)tiles.push(['Reliability','Not tested','a',"draft counts aren't tested"]);
  else if(b&&b.n>=30){const edge=b.right-b.chance>1.5*b.moe;tiles.push(['Reliability',edge?'Slight edge':'No proven edge',edge?'g':'a',`${Math.round(b.right)}% vs ${Math.round(b.chance)}% chance`])}
  else tiles.push(['Reliability','Not enough tests','a','a map, not a prediction']);
  tiles.push(['Pattern score',`${Math.round(c.score)} / 100`,'',pat.replace(/^Draft · /,'')]);
  const grid=`<div class="ew-grid">${tiles.map(t=>`<div class="ew-t"><small>${t[0]}</small><strong class="ew-c${t[2]}">${t[1]}</strong><small>${t[3]}</small></div>`).join('')}</div>`;
  /* small notes under the tiles */
  const notes=[];
  if(waveNote(c))notes.push(waveNote(c));
  if(c.draft)notes.push('<span style="color:#f23645">Choppy price: this is a rough count, not a signal</span>');
  if(c.loose)notes.push('<span style="color:#f23645">Start point is unclear: use with caution</span>');
  if(c.relaxed)notes.push('Relaxed count: short corrections allowed, check it by eye');
  if(c.man)notes.push('Wave 0 is the candle you picked');
  const more=[];
  if(c.trunc)more.push('The last wave is cut short: a sign of weakness');
  const ds=EW.list.map(x=>x.next.curDir),dis=EW.list.length>1&&!ds.every(d=>d&&d===ds[0]);
  if(EW.list.length>1)more.push(dis?'The pattern options point different ways: less clear':'All '+EW.list.length+' pattern options point the same way');
  const h=EW.htf;if(h&&!h.short&&h.c)more.push(`Bigger chart (${h.l.replace(/^Higher TF \(|\)$/g,'')}): ${h.c.dir===c.dir?'same direction':'opposite direction'}`);
  more.push('Pattern score = how neatly the waves match the rules. It is not a forecast');
  /* badge, top right: most important warning first */
  const tp=tChance(c);let bd='';
  if(tp!=null&&tp<30)bd=`<span class="ew-bd ew-bw">Target unlikely (${lvT(tp)})</span>`;
  else if(dis)bd=`<span class="ew-bd ew-ba">${EW.list.length>2?EW.list.length+' options disagree':'Options disagree'}</span>`;
  else if(c.draft||f[1]==='w')bd=`<span class="ew-bd ew-bw">${c.draft?'Draft':'Loose pattern'}</span>`;
  const vts=voteRow(c).split('<br>'),vt=vts[0].replace('</b>: ','</b> · ');vts.slice(1).forEach(x=>more.unshift(x));
  ewp.innerHTML=`<div class="r1"><b class="ew-dir ${up?'ew-u':'ew-d'}">${up?'Rising ▲':'Falling ▼'}</b><span>${what}</span><i>${bd}</i>${mx}</div>`+
    `<div class="r2 ew-vt">${vt}</div>`+box+grid+
    notes.map(x=>`<div class="ew-note">${x}</div>`).join('')+
    (EW.more?more.map(x=>`<div class="ew-note">${x}</div>`).join('')+`<div class="ew-note"><a data-a="det" style="cursor:pointer;text-decoration:underline">Technical view</a></div>`:'')+
    (EW.risk?riskBox():'')+(EW.tOn?testBox():'')+
    `<div class="r3"><button data-a="next" class="${EW.next?'on':''}" title="Show the levels on the chart">Show levels</button>${EW.list.length>1?`<button data-a="alt" title="Next best pattern">Option ${EW.idx+1}/${EW.list.length}</button>`:''}<button data-a="s0" class="${pick0?'on':''}" title="Tap a candle to use it as wave 0">Set 0</button><button data-a="risk" class="${EW.risk?'on':''}" title="How much to buy so a stop-out costs only what you accept">Risk</button><button data-a="more" class="${EW.more?'on':''}" title="More information">More</button><button data-a="etest" class="${EW.tOn?'on':''}" title="Check on real past prices whether the direction is right">Test</button><span class="sp"></span><button class="x" data-a="x" title="Remove count">✕</button></div>`;
  ewp.classList.add('open');place();
}
const fitW=s=>s>=75?['Clean shape','g']:s>=62?['Fair shape','a']:['Loose shape','w'];
function htfRow(c){
  const h=EW.htf;if(!h)return'';
  if(h.short)return`<div class="r2">Higher timeframe: not enough history to check</div>`;
  const t=h.c;if(!t)return`<div class="r2">${h.l}: no clean count</div>`;
  const ok=t.dir===c.dir,f=fitW(t.score),nm=(t.kind==='impulse'?'Impulse':t.combo?'W-X-Y':'A-B-C')+' '+(t.dir>0?'▲':'▼')+' wave '+t.phase;
  return`<div class="r2">${h.l}: ${nm} · <b class="fit ${f[1]}">${f[0]}</b> · <b class="fit ${ok?'g':'w'}">${ok?'Same direction':'Opposite direction'}</b></div>`;
}
function dirRow(){                                 /* do the counts agree on where price goes next? */
  if(EW.list.length<2)return'';
  const ds=EW.list.map(x=>x.next.curDir),ok=ds.every(d=>d&&d===ds[0]);
  return`<div class="r2">Next move by count: ${ds.map(d=>d>0?'▲':d<0?'▼':'–').join(' ')} · <b class="fit ${ok?'g':'w'}">${ok?'All counts agree':'Counts disagree'}</b></div>`;
}
function closeEW(){EW.list=[];EW.next=false;ewp.classList.remove('open')}
ewp.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
  if(a==='x'){if(DR.some(isAuto)){snap();clearDr();saveDR();NEED=1}closeEW()}
  else if(a==='next'){EW.next=!EW.next;paint()}
  else if(a==='det'){EW.det=!EW.det;panel()}
  else if(a==='etest'){EW.tOn=!EW.tOn;if(EW.tOn&&!EW.T.w&&!EW.T.res)startT();panel()}
  else if(a==='risk'){EW.risk=!EW.risk;panel()}
  else if(a==='more'){EW.more=!EW.more;panel()}
  else if(a==='s0'){pick0=!pick0;if(pick0&&pick)pick=false;cutUI();panel()}
  else if(a==='alt'){EW.idx=(EW.idx+1)%EW.list.length;paint();reveal(EW.list[EW.idx])}
});
async function countEW(st){
  if(!BARS.length)return;
  if(DEFER){                                       /* older candles are still loading: count only once the full data is in */
    EW.list=[];EW.key=key();const k0=EW.key;
    ewp.innerHTML='<div class="r1"><b>Loading history…</b><span>the count starts when all candles are in</span></div>';ewp.classList.add('open');place();
    for(let t=0;DEFER&&t<150;t++)await new Promise(r=>setTimeout(r,200));
    if(key()!==k0||!BARS.length)return;
  }
  const lr=chart.timeScale().getVisibleLogicalRange();
  EW.htf=null;let ht=null;
  {const k=EWE.hk(IV),hb=EWE.htf(BARS,k);                  /* same count on a higher timeframe, built from the loaded candles */
    if(hb.length<80)EW.htf={short:true};
    else{const hr=EWE.run(hb,{log:S.log,rsi:rsiCalc(hb,14)}),t=hr.counts[0]||null;EW.htf={l:'Higher TF ('+EWE.lbl(IV*k)+')',c:t};if(t)ht={dir:t.dir,score:t.score,next:t.next.curDir}}}
  const r=EWE.run(BARS,{log:S.log,rsi:rsiCalc(BARS,14),span:lr?(lr.to-lr.from)*1.3:SPAN,htf:ht,start:st,draft:true});
  r.counts.forEach(c=>c.pts.forEach(q=>q.t=BARS[q.i].t));EW.list=r.counts;EW.idx=0;EW.next=false;EW.why=r.why;EW.key=key();paint();reveal(EW.list[0]);
}
$('#ewa').onclick=()=>countEW(null);
/* dragging point 0 of a drawn count: recount from the new start; if nothing valid starts there, the old count comes back */
window.EW_MOVED=async(d,i)=>{
  if(d.k!=='ew1'||i!==0||!EW.list.length)return;
  const j=Math.max(0,Math.min(BARS.length-5,idxOf(d.p[0].t))),prev={l:EW.list,i:EW.idx,n:EW.next};
  await countEW(j);
  if(!EW.list.length){EW.list=prev.l;EW.idx=prev.i;EW.next=prev.n;paint();
    const r3=ewp.querySelector('.r3');if(r3)r3.insertAdjacentHTML('beforebegin','<div class="r2" style="color:#f23645">No valid count from that candle: kept the previous one</div>');place()}
};

/* ----- an auto count is never moved by accident: tap it to select, then drag one of its points ----- */
let tp=null;
mainBox.addEventListener('pointerdown',e=>{tp=(tool||e.button>0)?null:Object.assign(rel(e),{t:Date.now()})},true);
addEventListener('pointerup',e=>{
  const s=tp;tp=null;if(!s||tool||pick||pick0)return;const r=rel(e);
  if(Math.hypot(r.x-s.x,r.y-s.y)>6||Date.now()-s.t>500||!(r.x<W&&r.y<H)||S.hide)return;
  const h=hit(r.x,r.y,e.pointerType==='touch',true);if(h&&h.d.au&&h.d!==SEL){select(h.d);NEED=1}
});

/* ----- cut: hide every candle after the chosen one ----- */
/* ----- replay tools for testing counts on history ----- */
const RP={play:false,speed:1,auto:true,res:null,log:[],tm:null,fk:'',fb:null,menu:false,sb:false,det:false,walk:false,wn:0,ghost:true,gk:''};
try{RP.log=JSON.parse(localStorage.getItem('ewLog')||'[]')||[];RP.ghost=localStorage.getItem('ewGhost')!=='0';RP.fold=localStorage.getItem('cutFold')==='1'}catch(x){}
const saveLog=()=>{try{localStorage.setItem('ewLog',JSON.stringify(RP.log.slice(-500)))}catch(x){}};
function fullBars(){                              /* every candle, including the hidden ones after the cut */
  const k=S.ex+'|'+S.sym+'|'+S.tf+'|'+BASE.length+'|'+(BASE.length?BASE[0].t:0);
  if(RP.fk!==k){RP.fk=k;RP.fb=TFD.agg?agg(BASE,TFD.ms,TFD.w):BASE}
  return RP.fb}
const fmtD=t=>{const d=new Date(t);return d.toLocaleString([], {year:d.getFullYear()!==new Date().getFullYear()?'numeric':undefined,month:'short',day:'numeric',hour:IV<864e5?'2-digit':undefined,minute:IV<864e5?'2-digit':undefined})};
const fmtS=t=>new Date(t).toLocaleDateString([], {year:'2-digit',month:'short',day:'numeric'});
const lastIdx=(FB,t)=>{let lo=0,hi=FB.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(FB[m].t<=t)lo=m;else hi=m-1}return lo};
const OC=x=>x.tHit>=0&&(x.iHit<0||x.tHit<x.iHit)?'t':x.iHit>=0&&(x.tHit<0||x.iHit<x.tHit)?'f':'n';
let rpBusy=false;
/* hidden candles drawn faded after the cut */
let ghost=null;
function ghostUpdate(){
  if(CUT==null||!RP.ghost){if(ghost)ghost.setData([]);return}
  if(!ghost){ghost=chart.addCandlestickSeries({upColor:'rgba(38,166,154,.32)',downColor:'rgba(239,83,80,.32)',borderUpColor:'rgba(38,166,154,.5)',borderDownColor:'rgba(239,83,80,.5)',wickUpColor:'rgba(38,166,154,.5)',wickDownColor:'rgba(239,83,80,.5)',lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false,autoscaleInfoProvider:()=>null})}
  try{ghost.applyOptions({priceFormat:candle.options().priceFormat})}catch(x){}
  const FB=fullBars(),i=lastIdx(FB,CUT);
  ghost.setData(FB.slice(i+1,i+121).map(b=>({time:b.t/1000,open:b.o,high:b.h,low:b.l,close:b.c})))}
async function cutTo(ni){                         /* move the cut to candle ni; keep the count alive if one was open */
  if(rpBusy)return false;rpBusy=true;
  try{const FB=fullBars();ni=Math.max(2,Math.min(FB.length-1,ni));
    const had=EW.list.length>0,nx=EW.next;RP.res=null;
    setCut(ni<FB.length-1?FB[ni+1].t-1:FB[ni].t+IV-1);
    if(RP.auto&&had){await countEW(null);if(nx&&EW.list.length){EW.next=true;paint()}}
    return ni<FB.length-1}
  finally{rpBusy=false}}
async function stepCut(k){
  if(CUT==null)return false;const FB=fullBars(),i=lastIdx(FB,CUT);
  if(Math.max(2,Math.min(FB.length-1,i+k))===i)return false;
  return cutTo(i+k)}
function rpStop(){RP.play=false;clearTimeout(RP.tm);RP.tm=null}
function rpPlay(){
  if(RP.play){rpStop();cutUI();return}
  if(CUT==null||RP.walk)return;RP.play=true;cutUI();
  const tick=async()=>{if(!RP.play)return;const more=await stepCut(1);if(!more||CUT==null){rpStop();cutUI()}else RP.tm=setTimeout(tick,1100/RP.speed)};
  RP.tm=setTimeout(tick,300)}
function rpCheck(save){                           /* compare the open count with what price really did next */
  const c=EW.list[EW.idx];if(!c)return{none:1};
  const FB=fullBars(),H=12,i0=lastIdx(FB,CUT),fut=FB.slice(i0+1,i0+1+H);
  if(fut.length<3)return{short:1};
  const cur=BARS[BARS.length-1].c,n=c.next,v=c.vote,g=actLegs(c)[0],r=g&&tRng(g.p),ip=n.inv&&n.inv.p,dir=n.curDir||0;
  let tHit=-1,iHit=-1;
  fut.forEach((b,i)=>{if(r&&tHit<0&&b.h>=r.lo&&b.l<=r.hi)tHit=i;if(ip!=null&&iHit<0&&(ip<cur?b.l<=ip:b.h>=ip))iHit=i});
  const end=fut[fut.length-1].c,mv=(end-cur)/cur*100,right=dir?((end>cur)===(dir>0)):null,lk=likeRng(c),inR=lk?end>=lk.lo&&end<=lk.hi:null,nm=fut.length;
  const o=OC({tHit,iHit}),ok=t=>`<b class="ok">${t}</b>`,no=t=>`<b class="no">${t}</b>`;
  const txt=o==='t'?`Target hit, +${tHit+1} candle${tHit?'s':''}`:o==='f'?`Failed first, +${iHit+1} candle${iHit?'s':''}`:`Neither in ${nm} candles`;
  const lines=[
    `Next ${nm} candles: price moved <b>${mv>=0?'▲ +':'▼ '}${mv.toFixed(1)}%</b>`,
    right==null?'Count gave no direction':`Direction ${dir>0?'▲':'▼'}: ${right?ok('right ✓'):no('wrong ✗')}${v&&v.label?' ('+(v.label==='confirmed'?'confirmed call':v.label==='lean'?'leaning call':'no call')+')':''}`,
    r?`Target ${pr(g.p)}: ${tHit>=0?ok('hit ✓ after '+(tHit+1)):no('not hit')}`:'No target to check',
    ip!=null?`Failure level ${pr(ip)}: ${iHit>=0?no('touched ✗ after '+(iHit+1)):ok('not touched ✓')}`:'',
    inR==null?'':`Likely range: price ended ${inR?ok('inside ✓'):no('outside ✗')}`].filter(Boolean);
  const R={arrow:(g?g.p>cur:c.dir>0)?'▲':'▼',tg:g?g.p:null,o,txt,lines,tHit,iHit,right,mv};
  if(save){const k=S.ex+'|'+S.sym+'|'+S.tf+'|'+CUT;
    RP.log=RP.log.filter(x=>x.k!==k);
    RP.log.push({k,ex:S.ex,sym:S.sym,tf:S.tf,t:BARS[BARS.length-1].t,lab:v&&v.label||'',dir,tg:R.tg,ip:ip==null?null:ip,tHit,iHit,right,mv:+mv.toFixed(2),o});saveLog()}
  return R}
async function rpCount(){
  if(CUT==null||rpBusy||RP.walk)return;rpStop();rpBusy=true;RP.menu=false;RP.sb=false;
  try{RP.res=null;await countEW(null);RP.res=rpCheck(true)}finally{rpBusy=false}
  cutUI()}
async function rpWalk(){                          /* count and check every 10 candles back through history */
  if(RP.walk){RP.walk=false;cutUI();return}
  if(CUT==null||rpBusy)return;rpStop();RP.walk=true;RP.wn=0;RP.menu=false;RP.sb=false;RP.res=null;cutUI();
  const FB=fullBars();let i=lastIdx(FB,CUT);
  while(RP.walk&&i-10>=120&&RP.wn<60){
    i-=10;rpBusy=true;
    try{setCut(FB[i+1].t-1);await countEW(null);if(!RP.walk)break;const R=rpCheck(true);if(R.o)RP.wn++;RP.res=R}finally{rpBusy=false}
    cutUI();await new Promise(r=>setTimeout(r,60))}
  RP.walk=false;cutUI()}
function rpCsv(){
  const q=v=>{v=v==null?'':String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const hd=['exchange','symbol','timeframe','cut_time_utc','call','direction','target','failure_level','outcome','target_after_candles','fail_after_candles','direction_right','move_pct_12'];
  const rows=RP.log.map(x=>[x.ex,x.sym,x.tf,new Date(x.t).toISOString(),x.lab||'none',x.dir>0?'up':x.dir<0?'down':'',x.tg,x.ip,{t:'target first',f:'fails first',n:'neither'}[OC(x)],x.tHit>=0?x.tHit+1:'',x.iHit>=0?x.iHit+1:'',x.right==null?'':x.right?'yes':'no',x.mv].map(q).join(','));
  const blob=new Blob([[hd.join(',')].concat(rows).join('\n')],{type:'text/csv'}),u=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=u;a.download='elliott-tests.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
const SCIS='<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5a3 3 0 1 0 0 6a3 3 0 1 0 0-6M8 17a3 3 0 1 0 0 6a3 3 0 1 0 0-6M10.5 9.5L23 21M10.5 18.5L23 7"/></svg>';
function cutRes(){
  const L=RP.log;let h='';
  if(RP.walk)h=`<div class="cu-rr" style="cursor:default"><span>Walking back… <b>${RP.wn}</b> tests so far</span><button data-a="wk">Stop</button></div>`;
  else if(RP.res){const R=RP.res;
    if(R.none)h='<div class="cu-rr" style="cursor:default"><span>No clean count at this point</span></div>';
    else if(R.short)h='<div class="cu-rr" style="cursor:default"><span>Not enough candles after this point</span></div>';
    else h=`<div class="cu-rr" data-a="det" title="Tap for details"><span>Count ${R.arrow} · ${R.tg!=null?'target '+pr(R.tg):'no target'}</span><em class="cu-pill cu-p${R.o}">${R.txt}</em></div>`+(RP.det?`<div class="cu-det">${R.lines.join('<br>')}</div>`:'')}
  else h='<div class="cu-tl">Press Count to count Elliott here and see what price did next.</div>';
  if(L.length){const c=L.reduce((m,x)=>(m[OC(x)]++,m),{t:0,f:0,n:0});h+=`<div class="cu-tl">${L.length} test${L.length>1?'s':''} · target first ${c.t} · fails first ${c.f} · neither ${c.n}</div>`}
  return h}
function cutSb(){
  const L=RP.log,gr=[['All',()=>true],['Confirmed',x=>x.lab==='confirmed'],['Leaning',x=>x.lab==='lean'],['No call',x=>x.lab!=='confirmed'&&x.lab!=='lean']];
  let g='<span class="cu-h2"></span><span class="cu-h2">Tests</span><span class="cu-h2">Target</span><span class="cu-h2">Fails</span>';
  gr.forEach(([nm,fn])=>{const a=L.filter(fn),n=a.length,pc=k=>n?Math.round(100*a.filter(x=>OC(x)===k).length/n)+'%':'–';g+=`<span>${nm}</span><span>${n}</span><span>${pc('t')}</span><span>${pc('f')}</span>`});
  return`<div class="cu-sbt">${g}</div><div class="cu-tl">Target = target reached before the failure level, within 12 candles. Both near 50% means the count adds nothing.</div><div class="cu-b"><button class="cu-wide" data-a="csv">Export CSV</button><button class="cu-wide" data-a="clr">Clear</button><span class="cu-sp"></span><button class="cu-wide" data-a="sbx">Back</button></div>`}
function cutMenu(){
  const dt=new Date(BARS[BARS.length-1].t),z=x=>String(x).padStart(2,'0'),dv=dt.getFullYear()+'-'+z(dt.getMonth()+1)+'-'+z(dt.getDate());
  const row=(a,i,t,r)=>`<div class="cu-mi" data-a="${a}"><i>${i}</i><b>${t}</b>${r}</div>`,tg=on=>`<span class="cu-tgl${on?' on':''}"></span>`;
  return`<div class="cu-mn"><label class="cu-mi"><i>◷</i><b>Go to date</b><input type="date" id="cutdate" value="${dv}"></label>`+
   row('wk','⟲','Auto walk-back','<span>every 10 candles</span>')+row('sb','▥','Scoreboard and export','<span>CSV</span>')+
   row('gh','◉','Show hidden candles faded',tg(RP.ghost))+row('au','↻','Recount after each step',tg(RP.auto))+
   row('sp','»','Play speed',`<span>${RP.speed}×</span>`)+row('cp','⌖','Cut button location',`<span>${CB_NAMES[CPL]}</span>`)+`</div>`}
function cutBar(){
  const FB=fullBars(),i=lastIdx(FB,CUT),last=BARS[BARS.length-1],hid=Math.max(0,FB.length-1-i);
  return`<div class="cu-h" title="Drag to move · double-tap to reset"><span class="cu-i">${SCIS}</span><div class="cu-t"><b id="cutt">${fmtD(last.t)}</b><small id="cuts">${S.sym} ${S.tf} · ${hid} candles hidden</small></div><button class="cu-sq cu-fold" data-a="fold" title="Collapse / open">${RP.fold?'▴':'▾'}</button><button class="cu-sq" data-a="r" title="Restore all candles">✕</button></div>`+
   `<div class="cu-s"><input type="range" id="cutsl" min="2" max="${Math.max(3,FB.length-1)}" value="${i}"><div class="cu-l"><span>${fmtS(FB[Math.min(2,FB.length-1)].t)}</span><span>Now</span></div></div>`+
   `<div class="cu-b cu-ctl"><button class="cu-sq" data-a="b1" title="Back 1 candle">‹</button><button class="cu-sq" data-a="f1" title="Forward 1 candle">›</button><button class="cu-sq${RP.play?' on':''}" data-a="pl" title="Play / pause">${RP.play?'❚❚':'▷'}</button><span class="cu-sp"></span><button class="cu-wide" data-a="cnt" title="Count Elliott here and check what happened next">✦ Count</button><button class="cu-sq${RP.menu?' on':''}" data-a="mn" title="More">⋯</button></div>`+
   `<div class="cu-res">${RP.menu?cutMenu():RP.sb?cutSb():cutRes()}</div>`}
let pick=false,pick0=false;
function cutUI(){
  cutp.classList.remove('rp','cu-min');
  $('#cut').classList.toggle('on',pick||CUT!=null);
  if(pick){cutp.innerHTML='Tap the last candle to keep <button data-a="c">Cancel</button>';cutp.classList.add('open')}
  else if(pick0){cutp.innerHTML='Tap the candle where wave 0 should start <button data-a="c0">Cancel</button>';cutp.classList.add('open')}
  else if(CUT!=null&&BARS.length){cutp.classList.add('rp');cutp.classList.toggle('cu-min',!!RP.fold);cutp.innerHTML=cutBar();cutp.classList.add('open')}
  else cutp.classList.remove('open');
  place();
}
function setCut(t){
  const vr=chart.timeScale().getVisibleLogicalRange(),w=vr?vr.to-vr.from:182;
  pick=false;CUT=t;CUTK=S.ex+'|'+S.sym;
  if(DR.some(isAuto)){snap();clearDr();saveDR()}closeEW();
  rebuild(false);
  const n=BARS.length;if(t!=null&&n)chart.timeScale().setVisibleLogicalRange({from:n-1+12-w,to:n-1+12});
  NEED=1;ghostUpdate();cutUI();
}
$('#cut').onclick=()=>{if(CUT!=null){setCut(null);return}if(tool)setTool(null);pick=!pick;cutUI()};
cutp.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
  if(a==='r'){rpStop();RP.walk=false;RP.res=null;RP.menu=RP.sb=false;setCut(null)}
  else if(a==='b1'){rpStop();stepCut(-1)}else if(a==='f1'){rpStop();stepCut(1)}
  else if(a==='pl')rpPlay();
  else if(a==='cnt')rpCount();
  else if(a==='mn'){RP.menu=!RP.menu;RP.sb=false;cutUI()}
  else if(a==='sp'){RP.speed=RP.speed>=4?1:RP.speed*2;cutUI()}
  else if(a==='au'){RP.auto=!RP.auto;cutUI()}
  else if(a==='gh'){RP.ghost=!RP.ghost;try{localStorage.setItem('ewGhost',RP.ghost?'1':'0')}catch(x){}ghostUpdate();cutUI()}
  else if(a==='wk')rpWalk();
  else if(a==='sb'){RP.sb=true;RP.menu=false;cutUI()}
  else if(a==='sbx'){RP.sb=false;cutUI()}
  else if(a==='csv')rpCsv();
  else if(a==='clr'){RP.log=[];saveLog();cutUI()}
  else if(a==='det'){RP.det=!RP.det;cutUI()}
  else if(a==='fold'){RP.fold=!RP.fold;try{localStorage.setItem('cutFold',RP.fold?'1':'0')}catch(x){}cutUI()}
  else if(a==='cp'){cutMove({float:'left',left:'top',top:'float'}[CPL]);cutUI()}
  else{pick=false;pick0=false;cutUI();if(EW.list.length)panel()}});
cutp.addEventListener('input',e=>{if(e.target.id!=='cutsl')return;const FB=fullBars(),v=+e.target.value;               /* dragging: update the labels only, cut when released */
  const t=$('#cutt'),m=$('#cuts');if(t&&FB[v])t.textContent=fmtD(FB[v].t);if(m)m.textContent=S.sym+' '+S.tf+' · '+Math.max(0,FB.length-1-v)+' candles hidden'});
cutp.addEventListener('change',e=>{if(CUT==null)return;const id=e.target.id;
  if(id==='cutsl'){rpStop();cutTo(+e.target.value)}
  else if(id==='cutdate'&&e.target.value){rpStop();const t=new Date(e.target.value+'T23:59:59').getTime();RP.menu=false;cutTo(lastIdx(fullBars(),t))}});
addEventListener('keydown',e=>{if(CUT==null||pick||pick0||e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target;if(t&&/INPUT|SELECT|TEXTAREA/.test(t.tagName))return;
  if(e.key==='ArrowLeft'){e.preventDefault();rpStop();stepCut(e.shiftKey?-10:-1)}else if(e.key==='ArrowRight'){e.preventDefault();rpStop();stepCut(e.shiftKey?10:1)}});
chart.subscribeClick(p=>{
  if(pick0){let j=null;if(p.logical!=null)j=Math.round(p.logical);else if(p.time!=null)j=IDX.get(p.time);
    if(j==null||!BARS.length)return;j=Math.max(0,Math.min(BARS.length-5,j));pick0=false;cutUI();countEW(j);return}
  if(!pick)return;let i=null;
  if(p.logical!=null)i=Math.round(p.logical);else if(p.time!=null)i=IDX.get(p.time);
  if(i==null||!BARS.length)return;i=Math.max(0,Math.min(BARS.length-1,i));if(i<2)return;
  setCut(i<BARS.length-1?BARS[i+1].t-1:BARS[i].t+IV-1);
});
addEventListener('keydown',e=>{if(e.key==='Escape'&&(pick||pick0)){pick=false;pick0=false;cutUI()}});
/* ----- where the Cut button lives: left bar, top bar or a floating button you can drag (long-press the button to choose) ----- */
const CB=$('#cut'),CB_HOME=CB.nextElementSibling,CB_NAMES={left:'Left bar',top:'Top bar',float:'Floating'};
let CPL='float',FP={x:.96,y:.58},lpT=null,lpX=0,lpY=0,cd=null;
try{CPL=localStorage.getItem('cutPlace')||'float';FP=JSON.parse(localStorage.getItem('cutPos'))||FP}catch(x){}
const CFL=document.createElement('div');CFL.id='cutfl';$('#stack').appendChild(CFL);
const CPOP=document.createElement('div');CPOP.id='cutpl';document.body.appendChild(CPOP);
function flPos(){const st=$('#stack'),w=Math.max(0,st.clientWidth-52),h=Math.max(0,st.clientHeight-52);
  CFL.style.left=Math.round(Math.max(0,Math.min(1,FP.x))*w)+'px';CFL.style.top=Math.round(Math.max(0,Math.min(1,FP.y))*h)+'px'}
function cutMove(m){
  if(!CB_NAMES[m])m='float';CPL=m;try{localStorage.setItem('cutPlace',m)}catch(x){}
  CB.classList.toggle('t',m==='left');CB.classList.toggle('b',m!=='left');
  if(m==='left')side.insertBefore(CB,side.querySelector('hr'));
  else if(m==='top')CB_HOME.parentNode.insertBefore(CB,CB_HOME);
  else CFL.appendChild(CB);
  CFL.style.display=m==='float'?'block':'none';if(m==='float')flPos()}
function cutPop(){
  CPOP.innerHTML='<small>Cut button goes to</small><div class="cu-sg">'+Object.keys(CB_NAMES).map(k=>`<button data-m="${k}"${k===CPL?' class="on"':''}>${CB_NAMES[k]}</button>`).join('')+'</div><small class="h2">Drag the floating button to move it</small>';
  CPOP.classList.add('open');
  const r=CB.getBoundingClientRect(),w=CPOP.offsetWidth,h=CPOP.offsetHeight;
  let l=Math.min(innerWidth-w-8,Math.max(8,r.left+r.width/2-w/2)),t=r.bottom+8;if(t+h>innerHeight-8)t=Math.max(8,r.top-h-8);
  CPOP.style.left=l+'px';CPOP.style.top=t+'px'}
CPOP.addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b)return;cutMove(b.dataset.m);CPOP.classList.remove('open');if(CUT!=null)cutUI()});
document.addEventListener('pointerdown',e=>{if(CPOP.classList.contains('open')&&!e.target.closest('#cutpl'))CPOP.classList.remove('open')},true);
/* a drag or a long-press must not also count as a tap on Cut */
const cutTap=CB.onclick;CB.onclick=function(e){if(CB._sup){CB._sup=false;return}return cutTap.call(this,e)};
CB.addEventListener('pointerdown',e=>{lpX=e.clientX;lpY=e.clientY;clearTimeout(lpT);lpT=setTimeout(()=>{if(cd&&cd.m)return;CB._sup=true;cutPop()},520)});
['pointerup','pointercancel'].forEach(ev=>addEventListener(ev,()=>{clearTimeout(lpT);if(CB._sup)setTimeout(()=>{CB._sup=false},400)}));
addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-lpX,e.clientY-lpY)>8)clearTimeout(lpT);
  if(!cd)return;const dx=e.clientX-cd.sx,dy=e.clientY-cd.sy;if(!cd.m&&Math.hypot(dx,dy)<8)return;cd.m=true;clearTimeout(lpT);
  const st=$('#stack'),w=Math.max(1,st.clientWidth-52),h=Math.max(1,st.clientHeight-52);
  FP={x:Math.max(0,Math.min(1,(cd.l+dx)/w)),y:Math.max(0,Math.min(1,(cd.t+dy)/h))};flPos()});
CFL.addEventListener('pointerdown',e=>{cd={sx:e.clientX,sy:e.clientY,l:CFL.offsetLeft,t:CFL.offsetTop,m:false}});
['pointerup','pointercancel'].forEach(ev=>addEventListener(ev,()=>{if(!cd)return;if(cd.m){CB._sup=true;setTimeout(()=>{CB._sup=false},400);try{localStorage.setItem('cutPos',JSON.stringify(FP))}catch(x){}}cd=null}));
['pointerdown','mousedown','touchstart'].forEach(ev=>CFL.addEventListener(ev,e=>e.stopPropagation()));
addEventListener('resize',()=>{if(CPL==='float')flPos()});
cutMove(CPL);setTimeout(()=>{if(CPL==='float')flPos()},600);
/* the cut panel can be dragged by its header; double-tap the header to put it back */
var CPOS=null,cd2=null;try{CPOS=JSON.parse(localStorage.getItem('pos_cut'))}catch(x){}
function placeCut(){
  if(!CPOS||!cutp.classList.contains('rp')){cutp.style.left=cutp.style.transform='';cutp.style.top=(mb.offsetTop+52)+'px';return}
  const st=$('#stack'),x=Math.max(0,Math.min(CPOS.x,st.clientWidth-cutp.offsetWidth)),y=Math.max(0,Math.min(CPOS.y,st.clientHeight-60));
  CPOS={x,y};cutp.style.transform='none';cutp.style.left=x+'px';cutp.style.top=y+'px'}
cutp.addEventListener('pointerdown',e=>{if(!e.target.closest('.cu-h')||e.target.closest('button,input'))return;
  const r=cutp.getBoundingClientRect(),s0=$('#stack').getBoundingClientRect();cd2={sx:e.clientX,sy:e.clientY,l:r.left-s0.left,t:r.top-s0.top};e.preventDefault()});
addEventListener('pointermove',e=>{if(!cd2)return;CPOS={x:cd2.l+e.clientX-cd2.sx,y:cd2.t+e.clientY-cd2.sy};placeCut()});
['pointerup','pointercancel'].forEach(ev=>addEventListener(ev,()=>{if(!cd2)return;cd2=null;if(CPOS)try{localStorage.setItem('pos_cut',JSON.stringify(CPOS))}catch(x){}}));
cutp.addEventListener('dblclick',e=>{if(!e.target.closest('.cu-h')||e.target.closest('button,input'))return;CPOS=null;try{localStorage.removeItem('pos_cut')}catch(x){}placeCut()});
setInterval(()=>{const gk=CUT==null?'':key()+'|'+BARS.length+'|'+RP.ghost;if(gk!==RP.gk){RP.gk=gk;ghostUpdate()}},300);
setInterval(()=>{                                 /* symbol, exchange, timeframe or cut changed: the old count no longer fits, remove it at once */
  if(EW.list.length&&EW.key!==key()||ewp.classList.contains('open')&&!EW.list.length&&EW.key!==key()){if(DR.some(isAuto)){clearDr();NEED=1}closeEW()}
},120);
setInterval(()=>{
  if(CUT==null&&cutp.classList.contains('open')&&!pick&&!pick0)cutUI();
  if(EW.list.length&&EW.key!==key()||ewp.classList.contains('open')&&!EW.list.length&&EW.key!==key())closeEW();
  if(ewp.classList.contains('open')||cutp.classList.contains('open'))place();
},800);
})();
