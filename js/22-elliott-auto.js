"use strict";
const UNLIKELY=10;   /* first target under this % = "Unlikely scenario" (Lab: under 10% really happens 0-6%; try 15 or 20) */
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
  let e=0,p=0;const P={},add=(a,b,n)=>{e+=a;p+=b;if(n){const q=P[n]||(P[n]=[0,0]);q[0]+=a;q[1]+=b}};   /* P: each score part (earned, possible), so tests can check which parts help */
  const r2=(v[1]-v[2])/L1;add(r2>=.5&&r2<=.65?15:r2>=.382&&r2<=.786?11:r2>=.236&&r2<=.9?6:2,15,'w2 depth');
  const r3=L3/L1;add(r3>=1.5&&r3<=2.7?20:r3>=1&&r3<1.5?13:r3>2.7&&r3<=4.3?14:r3>4.3?8:4,20,'w3 length');
  let r4=null;
  if(k>=4){r4=(v[3]-v[4])/L3;add(r4>=.236&&r4<=.5?15:r4>.5&&r4<=.618?9:r4>=.1&&r4<.236?8:r4>.618?2:4,15,'w4 depth');
    const dd=r2-r4,t2=Q[2].i-Q[1].i,t4=Math.max(1,Q[4].i-Q[3].i),tr=t2/t4;
    add((dd>=.2?6:dd>=.1?4:dd<=-.1?1:2)+(tr>=1.5||tr<=.67?4:2),10,'alternation')}
  if(k>=5&&full){const r5=L5/L1;add(r5>=.618&&r5<=1.0?10:r5>=.382&&r5<=1.618?8:3,10,'w5 length')}
  if(X.mult){
    const mot=[[0,1,4]];if(k>=4)mot.push([2,3,8]);if(k>=5&&full)mot.push([4,5,4]);
    for(const[a,b,w]of mot)add(subMotive(X.pre,Q[a].i,Q[b].i,dir,X.mult)?w:0,w,'inner 5 waves');
  }
  if(X.mult){add(subCorr(X.pre,Q[1].i,Q[2].i,X.mult)?4:0,4,'inner 3 waves');if(k>=5)add(subCorr(X.pre,Q[3].i,Q[4].i,X.mult)?4:0,4,'inner 3 waves')}
  if(X.rsi){const a=rng(X.rsi,Q[0].i,Q[1].i,dir),b=rng(X.rsi,Q[2].i,Q[3].i,dir);if(a!=null&&b!=null&&k>=3)add(b>=a?5:1,5,'rsi');
    if(full){const c=rng(X.rsi,Q[4].i,Q[5].i,dir);if(b!=null&&c!=null)add(c<b?5:1,5,'rsi')}}
  if(k>=3){const a=avgV(X.bars,Q[0].i,Q[1].i),b=avgV(X.bars,Q[2].i,Q[3].i);if(a>0&&b>0){add(b>=a?3:1,3,'volume');if(full){const c=avgV(X.bars,Q[4].i,Q[5].i);if(c>0)add(b>=c?2:1,2,'volume')}}}
  if(k>=3){let path=0;for(let i=Q[2].i;i<=Q[3].i;i++)path+=X.pre.H[i]-X.pre.L[i];const ef=path>0?L3/path:0;add(ef>=.45?5:ef>=.3?3:1,5,'w3 straight')}
  if(k>=4){const sl=(v[2]-v[0])/Math.max(1,Q[2].i-Q[0].i);add(v[4]>=v[0]+sl*(Q[4].i-Q[0].i)-.05*L1?4:1,4,'channel')}      /* wave 4 holds the 0-2 trendline */
  if(k>=5&&full){const sl=(v[4]-v[2])/Math.max(1,Q[4].i-Q[2].i);add(v[5]<=v[3]+sl*(Q[5].i-Q[3].i)+.15*L3?4:1,4,'channel')}   /* wave 5 ends inside the wave 3 parallel of the 2-4 channel */
  if(prevSame)add(v[0]<prevSame.v*dir?5:2,5,'prev swing');
  return{e,p,P,r2,r3,r4,trunc};
}
function evalCorr(Qi,Qc,dir){
  const v0=Qi[0].v*dir,v5=Qi[5].v*dir,c=Qc.map(q=>q.v*dir),R=v5-v0,j=Qc.length-1,vA=c[1];
  if(!(vA<v5)||!(vA>v0))return null;
  let e=0,p=0;const P={},add=(a,b,n)=>{e+=a;p+=b;if(n){const q=P[n]||(P[n]=[0,0]);q[0]+=a;q[1]+=b}};
  const rA=(v5-vA)/R;add(rA>=.236&&rA<=.618?8:rA>.618&&rA<=.786?5:rA>=.1&&rA<.236?4:1,8,'A depth');
  if(j>=2){const vB=c[2];if(!(vB>vA)||!(vB<v5))return null;const rB=(vB-vA)/(v5-vA);add(rB>=.382&&rB<=.786?8:rB>.786?6:3,8,'B depth')}
  if(j>=3){const vB=c[2],vC=c[3];if(!(vC<vB)||!(vC>v0))return null;if(vC<vA){const rC=(vB-vC)/(v5-vA);add(rC>=.9&&rC<=1.15?8:(rC>=.58&&rC<.9)||(rC>1.15&&rC<=1.7)?6:2,8,'C length')}}
  return{e,p,P};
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
        const r31=L3/L1,C=[r31>=1.618?{l:'1.272×W1',x:pr.x+1.272*L1}:{l:'0.786×(0→3)',x:pr.x+.786*(v[3]-v[0])},{l:'1.272×W1',x:pr.x+1.272*L1},{l:'1.618×W1',x:pr.x+1.618*L1}],w5=first(C,t=>t.x>v[3]);   /* tests: wave 5 ran past the old (smaller) targets too often */
        if(w5)push(w5.x,'W5 '+w5.l)}
      inv={v:v[1],l:'Wave 1 end'};
    }else{
      const r31=(v[3]-v[2])/L1,base=v[4],pref=r31>=1.618?{l:'1.272×W1',x:base+1.272*L1}:{l:'0.786×(0→3)',x:base+.786*(v[3]-v[0])},
        C=[{l:'1.0×W1',x:base+L1},{l:'1.272×W1',x:base+1.272*L1},{l:'1.618×W1',x:base+1.618*L1},{l:'0.786×(0→3)',x:base+.786*(v[3]-v[0])}].filter(t=>t.x>cur+.02*L1).sort((a,b)=>a.x-b.x),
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
      inv={v:v5+AT,l:'Impulse end'};                  /* 1 ATR beyond the impulse end: tests showed A failed 33% with the level right on it */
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
let MAXCTR=.4,DRAFT=false,ROUGH=false,NOISEMIN=3,PROPK=12;   /* ROUGH = last-resort tier (only on a request for a draft): looser swing-size, proportion and start rules, every count flagged draft */
/* waves 1, 3 and 5 must be of comparable duration and size: a 2-day wave 1 followed by a 30-day wave 3 is not one structure */
function proportion(Q,full){
  const k=Q.length-1;if(k<3)return{e:0,p:0};
  const d=(a,b)=>Math.max(1,Q[b].i-Q[a].i),d1=d(0,1),d3=d(2,3),L1=Math.abs(Q[1].v-Q[0].v),L3=Math.abs(Q[3].v-Q[2].v);
  if(d3/d1>PROPK||L3/L1>10)return null;
  if(k>=4&&(d1/d3>PROPK))return null;
  let r=Math.max(d3/d1,d1/d3);
  if(k>=5){const d5=d(4,5);if(full&&(d5/d3>PROPK||d3/d5>PROPK||d5/d1>PROPK||d1/d5>PROPK))return null;if(full)r=Math.max(r,d5/d1,d1/d5,d5/d3,d3/d5)}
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
  if(dg.min<NOISEMIN)return rj('noise');                                               /* every driving wave must be a real swing, not noise */
  const tp=proportion(iq,c.kind==='abc');if(!tp)return rj('prop');
  const X={bars,pre,rsi};if(deep)X.mult=Math.max(1.2,Math.min(8,dg.m*.35));
  const ei=evalImpulse(iq,dir,c.kind==='abc',X,prev,false,true);if(!ei)return null;
  if(ei.trunc&&deep&&!subMotive(pre,Q[4].i,Q[5].i,dir,X.mult))return null;      /* a truncated fifth must still hold its own 5-wave structure */
  let e=ei.e,p=ei.p;const parts=Object.assign({},ei.P);
  let combo=false;
  if(c.kind==='abc'){const ec=evalCorr(iq,Q.slice(5),dir);if(!ec)return null;e+=ec.e;p+=ec.p;Object.assign(parts,ec.P);
    /* W-X-Y (double three) instead of A-B-C: the first leg is itself a 3-wave correction, not a 5-wave motive, and so is the last leg if it exists.
       Legs under 9 candles can't be judged, so they never flip the label. */
    if(X.mult&&Q.length>=8&&Q[6].i-Q[5].i>=9){
      const wM=subMotive(pre,Q[5].i,Q[6].i,-dir,X.mult),yM=Q.length>8&&Q[8].i-Q[7].i>=9?subMotive(pre,Q[7].i,Q[8].i,-dir,X.mult):false;
      combo=!wM&&!yM}}
  e+=tp.e;p+=tp.p;parts.proportion=[tp.e,tp.p];
  let ext=true;if(START==null&&LB>=0&&!isExtreme(pre,iq,dir)){if(!ROUGH)return rj('extreme');ext=false}
  e+=ext&&LB>=0?4:0;p+=4;
  let sc=e/p*100;if(ei.trunc)sc*=.92;
  /* Lab test (4h, 1h, 30m; past and unseen agree): while the correction is at wave A or B/X, a first leg under 24% or over 79% of the impulse breaks about twice as often at the same score. Not on 1d (no effect there) and not at wave C/Y (rarely breaks) */
  if(c.kind==='abc'&&Q.length<=8&&bars.length>1&&bars[bars.length-1].t-bars[bars.length-2].t<=144e5){const A0=Math.abs(pre.inv(Q[5].v)-pre.inv(Q[0].v)),dp=A0>0?Math.abs(pre.inv(Q[5].v)-pre.inv(Q[6].v))/A0:0;if(dp<.236||dp>.786)sc-=10}if(c.kind==='impulse')sc*=k===3?.94:k===4?.98:1;
  const span=Q[Q.length-1].i-Q[0].i;dg.name=span<45?'small':span<130?'medium':'large';const size=Math.max(0,Math.min(5,Math.log2(span/25)*2));
  return{Q,dg,score:sc,rank:sc+size,combo,trunc:!!ei.trunc,parts,loose:!ext};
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
    phase:c.kind==='impulse'?ph[q]:(c.combo?'WXY':'ABC')[q-6],combo:!!c.combo,trunc:!!c.trunc,loose:!!c.loose,man:START!=null,relaxed:RELAX,fine:FINE,score:c.score,parts:c.parts,need:FLOOR,conf:grade(c.score)};cnt.next=project(cnt,pre,bars);return cnt};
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
      if(c.score<(ROUGH?38:FLOOR))continue;pool.push(Object.assign({},c));
      const k=c.kind+c.Q[0].i;if(seenS.has(k))continue;seenS.add(k);
      counts.push(mk(c));if(counts.length>=3)break;
    }
  }
  if(counts.length<3){                               /* still short: same start but a different wave 1 is a real alternative */
    const seen2=new Set(counts.map(c=>c.kind+c.pts[0].i+'|'+c.pts[1].i));
    for(const c of pool){const k=c.kind+c.Q[0].i+'|'+c.Q[1].i;if(seen2.has(k))continue;seen2.add(k);counts.push(mk(c));if(counts.length>=3)break}
  }
  const key=c=>c.score;                               /* no higher-timeframe nudge: tests showed agreement adds no edge */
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
function scales(bars,o,list){
  const all=[],seen=new Set();let why='';
  for(const f of list||SCALES){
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
  if(!all.length&&o.draft){                            /* still nothing: last tier, flagged draft + rough. Swings may be smaller (down to 2 ATR legs), uneven in time (25x), and wave 0 need not be the clear extreme. The three hard Elliott rules always stay */
    MAXCTR=.9;DRAFT=true;BRMIN=2;BRF=0;ROUGH=true;NOISEMIN=2;PROPK=25;
    try{const r=scales(bars,o,[1.6,2.6,1.0,4.0,.7,6.0]);all=r.all;all.forEach(c=>{c.draft=true;c.rough=true})}finally{MAXCTR=.4;DRAFT=false;BRMIN=4;BRF=.1;ROUGH=false;NOISEMIN=3;PROPK=12}
  }
  if(!all.length)return{counts:[],why};
  const key=c=>c.score-(c.relaxed?3:0);
  all.sort((x,y)=>key(y)-key(x));
  const counts=all.slice(0,3),tr=trendDir(bars),hn=o.htf&&o.htf.score>=62?o.htf.next||0:0;
  const iv=bars[bars.length-1].t-bars[bars.length-2].t;
  const off=(c,why)=>{c.next.legs=[];c.next.alts=[];c.next.zone=null;c.next.curDir=0;c.next.off=why};
  counts.forEach(c=>{if(c.kind==='impulse'&&c.phase==='5'&&iv<=36e5)off(c,'wave 5 targets are not used on 1h and lower (no edge in tests)');   /* tests: below luck */
    else if(c.kind!=='impulse'&&c.phase==='B')off(c,'wave B targets are not used (below luck in tests)');
    else if(c.kind!=='impulse'&&c.phase==='A'&&iv<=36e5)off(c,'wave A targets are not used on 1h and lower (lost money in tests)')});
  /* direction signal only where tests beat luck more than once: impulse wave 3 on 4h, impulse wave 5 on 4h and 1d */
  const cur=bars[bars.length-1].c,back=c=>c.kind==='impulse'&&c.phase==='3'&&(cur-c.pts[1].p)*c.dir<0;   /* wave 3 with price back below the wave 1 end: fails 20% in tests */
  const edge=c=>c.kind==='impulse'&&((c.phase==='3'&&iv===144e5&&!back(c))||(c.phase==='5'&&(iv===144e5||iv===864e5)));
  counts.forEach(c=>{c.edge=edge(c);c.vote=c.edge?vote(c,counts,tr,hn):{d:0,yes:0,no:0,total:0,label:'none',ok:[],miss:[back(c)?'price is back past the wave 1 end':'no edge in tests for this pattern']};c.trend=tr});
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
/* The Test button reads the Lab results saved in this browser (the Lab page is on the same site). A new Lab run shows up here by itself. Without one, the built-in Lab numbers are shown; a timeframe Lab does not cover says "Not applicable". */
const LTF={18e5:'30m',36e5:'1h',144e5:'4h',864e5:'1d',6048e5:'1w'};
let LAB={rel:{},rz:{},st:{},at:{}};
function labLoad(){
  const o={rel:{},rz:{},st:{},at:{}};
  try{const m=JSON.parse(localStorage.getItem('lab:mres')||'null')||{},st=JSON.parse(localStorage.getItem('lab:mst')||'null')||{};
    for(const tf in m){for(const id in m[tf]){const r=m[tf][id],ln=r&&r.res&&r.res.lines;if(!ln)continue;
      for(const x of ln){let q=/^\s*(\S+)\s+n=(\d+)\s+direction right\s+(\d+)% \(chance\s+(\d+)%, ±(\d+)%\)/.exec(x);
        if(q&&q[1]!=='all'&&+q[2]>=30){(o.rel[tf]=o.rel[tf]||{})[q[1]]=[+q[2],+q[3],+q[4],+q[5]];o.at[tf]=Math.max(o.at[tf]||0,r.at||0)}
        q=/ZONE\s+([\d.]+) to ([\d.]+) ATR · unseen n=(\d+)\s+reached R65\s+(\d+)%/.exec(x);
        if(q){o.rz[tf]={lo:+q[1],hi:+q[2],p:+q[4]};o.at[tf]=Math.max(o.at[tf]||0,r.at||0)}}}
      o.st[tf]=st[tf]||''}}catch(e){}
  LAB=o}
labLoad();
try{window.addEventListener('storage',e=>{if(e.key==='lab:mres'||e.key===null){labLoad();if(EW.tOn)panel()}})}catch(e){}
function startT(){labLoad()}
function testBox(){
  labLoad();const tf=LTF[IV],c=EW.list[EW.idx],lab='<a href="tools/lab.html" target="_blank" rel="noopener" style="text-decoration:underline">Open Lab</a>';
  if(!tf)return`<div class="r2"><b class="fit a">Not applicable</b> Lab has no data for ${EWE.lbl(IV)}. Use 30m, 1h, 4h, 1D or 1W. ${lab}</div>`;
  const rel=Object.assign({},REL[IV],LAB.rel[tf]),z=LAB.rz[tf]||RZ[IV],ks=Object.keys(rel);
  if(!ks.length&&!z)return`<div class="r2"><b class="fit a">Not applicable</b> No Lab results for ${tf} yet. Run the Lab tests on ${tf}. ${lab}</div>`;
  const cur=c?c.kind+'-'+c.phase:'',nm=k=>k.replace('abc-','Correction wave ').replace('impulse-','Impulse wave '),ed=r=>r[1]-r[2]>1.5*r[3];
  ks.sort((x,y)=>(y===cur)-(x===cur)||x.localeCompare(y));
  const any=ks.some(k=>ed(rel[k])),fresh=LAB.rel[tf]||LAB.rz[tf];
  const src=fresh?'Lab run on this device'+(LAB.st[tf]?' · '+LAB.st[tf]:''):'Built-in Lab numbers (run 2026-12-09). Run the Lab to update them.';
  return`<div class="r2"><b class="fit ${any?'g':'w'}">${any?'Some patterns beat chance':'No proven edge: do not trade on direction'}</b></div>`+
   `<div class="r2">${ks.map(k=>{const r=rel[k],e=ed(r);return`${k===cur?'<b>':''}${nm(k)}${k===cur?'</b>':''}: <b class="fit ${e?'g':'w'}">${r[1]}% right</b> vs ${r[2]}% by chance (${r[0]} cases) · ${e?'Edge':'No edge'}`}).join('<br>')}</div>`+
   (z?`<div class="r2">Realistic zone on ${tf}: <b>${z.lo} to ${z.hi} ATR</b>, reached ${z.p}% on unseen data</div>`:'')+
   `<div class="r2" style="opacity:.75">${src} · ${lab}</div>`}
let RUN=null;                                    /* a cut test in progress: the count stays while candles are revealed */
const key=()=>S.ex+'|'+S.sym+'|'+S.tf+'|'+(RUN?RUN.t0:CUT==null?'':CUT);
const pr=x=>fmt(x);
const st=document.createElement('style');
st.textContent='#ewp,#cutp{position:absolute;left:50%;transform:translateX(-50%);z-index:29;display:none;max-width:calc(100% - 20px);box-sizing:border-box;background:var(--pan);color:var(--txt);border:1px solid var(--line);border-radius:12px;box-shadow:var(--sh);font-size:12px;line-height:1.3;touch-action:manipulation;-webkit-tap-highlight-color:transparent;overscroll-behavior:contain}'+
 '#ewp{padding:6px 8px;flex-direction:column;gap:5px;min-width:min(300px,calc(100% - 20px));max-height:calc(100% - 70px);overflow-y:auto}#ewp.open,#cutp.open{display:flex}'+
 '#cutp{top:52px;padding:6px 8px 6px 12px;align-items:center;gap:8px;white-space:nowrap}'+
 '#ewp .r1{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#ewp .r1 b{font-weight:700}#ewp .r1 span{color:var(--mut)}#ewp .r1 i{margin-left:auto;font-style:normal;color:var(--mut);font-size:11.5px}'+
 '#ewp .r1{cursor:move;touch-action:none;user-select:none;-webkit-user-select:none}#ewp .r1::before{content:"⠿";color:var(--mut)}#ewp .r1 em{font-style:normal;font-weight:600}#ewp .r1 .mx{display:none}#ewp.min .r1 .mx{display:inline-block}'+
 '#ewp .r2{color:var(--mut);font-size:12px}#ewp .r2 b{color:var(--txt);font-weight:600}#ewp .r3{display:flex;flex-wrap:wrap;gap:5px}'+
 '#ewp button,#cutp button{height:30px;padding:0 9px;border-radius:9px;white-space:nowrap;border:1px solid var(--line);background:transparent;color:var(--txt);cursor:pointer;font-size:12px;font-weight:600}'+
 '#ewp button:hover,#cutp button:hover{background:var(--hi)}#ewp button.on,#cutp button.on{background:var(--hi);color:var(--acc);border-color:var(--acc)}#ewp .r3 .sp{flex:1}#ewp button.x{width:28px;padding:0}#ewp .r1 i b.fit{color:var(--mut)}#ewp .r1 i b.fit.g{color:#089981}#ewp .r1 i b.fit.a{color:#e08a00}#ewp .r1 i b.fit.w{color:#f23645}#ewp .r2 b.fit{color:var(--mut)}#ewp .r2 b.fit.g{color:#089981}#ewp .r2 b.fit.a{color:#e08a00}#ewp .r2 b.fit.w{color:#f23645}';
st.textContent+='#ewp .r1,#cutp .dgh{touch-action:none}#ewp.pdragging,#cutp.pdragging{box-shadow:none!important;transition:none!important;contain:layout paint;-webkit-user-select:none;user-select:none}#ewp.pdragging *,#cutp.pdragging *{pointer-events:none}';
st.textContent+='#ewp.stale{opacity:.6;transition:opacity .15s}#ewp.stale button{pointer-events:none}';
st.textContent+='#cutp .dgh{touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}#cutp .gr{padding:4px 2px}';
document.head.appendChild(st);
const mb=$('#mainBox'),ewp=document.createElement('div'),cutp=document.createElement('div');ewp.id='ewp';cutp.id='cutp';$('#stack').appendChild(ewp);$('#stack').appendChild(cutp);
let DRAG=0,LAST=null,PSIG='';                                /* DRAG: a panel is being dragged now; LAST: the one touched last */
/* the panel can be dragged by its title; the spot is remembered */
let POS=null;try{POS=JSON.parse(localStorage.getItem('pos_ew'))}catch(e){}
function placeEW(){
  if(DRAG&&LAST==='ew')return;
  if(!POS){ewp.style.left=ewp.style.transform='';ewp.style.top=Math.max(8,mb.offsetTop+mb.offsetHeight-ewp.offsetHeight-42)+'px';return}
  ewp.style.transform='none';ewp.style.left='0px';
  const x=Math.max(0,Math.min(POS.x,$('#stack').clientWidth-ewp.offsetWidth)),y=Math.max(mb.offsetTop,Math.min(POS.y,mb.offsetTop+mb.offsetHeight-ewp.offsetHeight));
  ewp.style.transform='none';ewp.style.left=x+'px';ewp.style.top=y+'px'}
window.placeEW=placeEW;
let POSC=null;try{POSC=JSON.parse(localStorage.getItem('pos_cut'))}catch(e){}
function placeCut(){
  if(DRAG&&LAST==='cut')return;
  if(!POSC){cutp.style.left=cutp.style.transform='';cutp.style.top=(mb.offsetTop+52)+'px';return}
  const x=Math.max(0,Math.min(POSC.x,$('#stack').clientWidth-cutp.offsetWidth)),y=Math.max(mb.offsetTop,Math.min(POSC.y,mb.offsetTop+mb.offsetHeight-cutp.offsetHeight));
  cutp.style.transform='none';cutp.style.left=x+'px';cutp.style.top=y+'px'}
function place(){placeEW();placeCut();if(!DRAG)apart();
  const c=(getComputedStyle(ewp).backgroundColor.match(/[\d.]+/g)||[255,255,255]).map(Number),dk=.299*c[0]+.587*c[1]+.114*c[2]<128;
  ewp.classList.toggle('dk',dk);cutp.classList.toggle('dk',dk);
  cutp.classList.toggle('up',cutp.offsetTop+cutp.offsetHeight/2>mb.offsetTop+mb.offsetHeight/2)}
function apart(){                                    /* the Elliott and Cut panels never sit on top of each other: the one not touched last moves out of the way */
  if(!ewp.classList.contains('open')||!cutp.classList.contains('open'))return;
  const s=$('#stack').getBoundingClientRect(),R=el=>{const r=el.getBoundingClientRect();return{l:r.left-s.left,r:r.right-s.left,t:r.top-s.top,b:r.bottom-s.top}};
  const a=R(cutp),b=R(ewp);
  if(a.r<=b.l||b.r<=a.l||a.b<=b.t||b.b<=a.t)return;
  const lo=mb.offsetTop,hi=mb.offsetTop+mb.offsetHeight,g=6,mvE=LAST!=='ew',fix=mvE?a:b,mov=mvE?b:a,me=mvE?ewp:cutp,h=mov.b-mov.t;
  if(fix.b+g+h<=hi)me.style.top=(fix.b+g)+'px';
  else if(fix.t-g-h>=lo)me.style.top=(fix.t-g-h)+'px'}
/* smooth drag: sizes are measured once when the drag starts, the panel moves with a GPU transform (no layout),
   at most once per frame; left/top and the saved spot are written only when the finger lifts */
function mkDrag(el,grip,who,getPos,setPos,key,placeFn){
 let dg=null,st=null,raf=0,nx=0,ny=0,B=null;
 const frame=()=>{raf=0;if(dg)el.style.transform='translate3d('+nx+'px,'+ny+'px,0)'};
 el.addEventListener('pointerdown',e=>{if(!e.target.closest(grip)||e.target.closest('button'))return;
   const r=el.getBoundingClientRect(),q=$('#stack').getBoundingClientRect();st={x:e.clientX,y:e.clientY,ox:e.clientX-(r.left-q.left),oy:e.clientY-(r.top-q.top),id:e.pointerId};try{el.setPointerCapture(e.pointerId)}catch(x){}});
 el.addEventListener('pointermove',e=>{
   if(st&&!dg&&Math.hypot(e.clientX-st.x,e.clientY-st.y)>5){
     dg={x:st.ox,y:st.oy};DRAG=1;LAST=who;try{el.setPointerCapture(st.id)}catch(x){}
     const lo=mb.offsetTop;B={w:$('#stack').clientWidth-el.offsetWidth,lo:lo,hi:lo+mb.offsetHeight-el.offsetHeight};   /* measured once */
     el.classList.add('pdragging');document.documentElement.classList.add('pdrag');window.PDRAG=1;el.style.willChange='transform';el.style.transition='none';el.style.left='0px';el.style.top='0px';nx=Math.max(0,Math.min(e.clientX-dg.x,B.w));ny=Math.max(B.lo,Math.min(e.clientY-dg.y,Math.max(B.lo,B.hi)));el.style.transform='translate3d('+nx+'px,'+ny+'px,0)'}
   if(dg){nx=Math.max(0,Math.min(e.clientX-dg.x,B.w));ny=Math.max(B.lo,Math.min(e.clientY-dg.y,Math.max(B.lo,B.hi)));
     if(!raf)raf=requestAnimationFrame(frame)}});
 const up=()=>{st=null;if(!dg)return;dg=null;DRAG=0;if(raf){cancelAnimationFrame(raf);raf=0}
   setPos({x:nx,y:ny});el.classList.remove('pdragging');document.documentElement.classList.remove('pdrag');window.PDRAG=0;el.style.willChange='';try{localStorage.setItem(key,JSON.stringify(getPos()))}catch(x){}placeFn();place()};
 ['pointerup','pointercancel'].forEach(ev=>el.addEventListener(ev,up));el.addEventListener('lostpointercapture',e=>{if(e.target===el)up()})}
mkDrag(cutp,'.dgh','cut',()=>POSC,v=>{POSC=v},'pos_cut',placeCut);
mkDrag(ewp,'.r1','ew',()=>POS,v=>{POS=v},'pos_ew',placeEW);
['pointerdown','mousedown','touchstart','pointermove','mousemove','touchmove'].forEach(ev=>{ewp.addEventListener(ev,e=>e.stopPropagation());cutp.addEventListener(ev,e=>e.stopPropagation())});   /* the chart never hears what happens on the panels */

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
const FASTGAP=5;   /* fast trend: bold only when the two % differ by at least this many points */
const fastHi=(a,b)=>a==null||b==null||Math.abs(a-b)<FASTGAP?-1:(a>b?0:1);
const sides=c=>{const cur=BARS[BARS.length-1].c,g=actLegs(c);return{u:g.find(x=>x.p>cur)||null,d:g.find(x=>x.p<cur)||null}};
function tChance(c){                              /* % chance price reaches the target range within 48 candles; null = not measured */
  const K=CAL(),L=K&&K.lv,g=c.next&&actLegs(c)[0];if(!g)return null;const r=tRng(g.p);if(!r)return null;
  if(rIn(r))return 100;return L?lvP(L.h48,L.ks,r.k):null}
const unlikely=c=>{const p=tChance(c);return p!=null&&p<30?`<em class="tu">Target unlikely (${lvT(p)})</em>`:''};
const RZMIN={18e5:60,36e5:60,144e5:50,864e5:40};   /* Realistic zone: if both % are below this, both zones are faded (Lab: first level where it really happens) */
function legPs(c){                                /* % of the first target (12 candles) and of the second AFTER the first: P(first) x chance to go on from the first target to the second */
  const K=CAL(),L=K&&K.lv,a=atr14(),cur=BARS[BARS.length-1].c,g=actLegs(c).slice(0,2);if(!L||!a||!g.length)return null;
  const r=g.map(x=>tRng(x.p));if(!r[0])return null;
  const p1=rIn(r[0])?100:lvP(L.h12,L.ks,r[0].k);let p2=null;
  if(g[1]&&r[1]){const n1=g[0].p>cur?r[0].lo:r[0].hi,n2=g[1].p>cur?r[1].lo:r[1].hi;p2=p1<UNLIKELY?(rIn(r[1])?100:lvP(L.h12,L.ks,r[1].k)):p1*lvP(L.h12,L.ks,Math.abs(n2-n1)/a)/100}   /* first unlikely: the second gets its own % from the current price */
  return{p:[p1,p2],unl:p1<UNLIKELY}}
const mx='<button class="x mx" data-a="x" title="Remove count">✕</button>';
function nextDr(c){
  const n=c.next,o=[],last=c.pts[c.pts.length-1],n0=BARS.length-1;const rz=rzone(c);if(!n.legs.length&&!n.inv&&!rz)return o;
  const hits=legHits(c),AL=n.legs.slice(hits.length),cur0=BARS[n0].c,up=AL.length?AL[0].p>cur0:n.curDir>=0;
  hits.forEach((i,k)=>{const a=atr14(),p=n.legs[k].p;
    o.push(Object.assign(newD('box',[{t:lToT(i-2),p:p-a/2},{t:lToT(i+2),p:p+a/2}]),{c:'#787b86',w:1,fa:.08,au:'ewn'}));
    o.push(Object.assign(newD('text',[{t:lToT(i),p:p+a/2}]),{c:'#787b86',s:'Reached ✓',au:'ewn'}))});
  const F=isFast(c)&&AL.length,LP=AL.length&&!F?legPs(c):null,pt=q=>q==null?'':q<1?'<1%':Math.round(q)+'%';
  if(F){const p=[hits.length?{t:BARS[n0].t,p:cur0}:{t:last.t,p:last.p}];let at=n0+Math.max(2,Math.round(n.md*.5));
    AL.forEach(g=>{p.push({t:lToT(at),p:g.p});at+=n.md});
    o.push(Object.assign(newD('ew2',p),{c:'#787b8699',w:1,ds:1,au:'ewn',lb:p.map(()=>'')}));
    const S=sides(c),at0=n0+Math.max(2,Math.round(n.md*.5));
    const K0=CAL(),LL0=K0&&K0.lv,fp=g=>{const r=g&&tRng(g.p);return r&&LL0?(rIn(r)?100:lvP(LL0.h12,LL0.ks,r.k)):null},fh=fastHi(fp(S.u),fp(S.d));
    [[S.u,'#089981','▲ If it continues',0],[S.d,'#f23645','▼ If it turns',1]].forEach(([g,col,tx,si])=>{if(!g)return;const r=tRng(g.p);if(!r)return;const K=CAL(),LL=K&&K.lv,un=LL&&!rIn(r)&&lvP(LL.h12,LL.ks,r.k)<UNLIKELY,st=fh===si&&!un,fd=un||(fh>=0&&fh!==si),cc=fd?col+'59':col;
      o.push(Object.assign(newD('box',[{t:lToT(at0-2),p:r.lo},{t:lToT(at0+6),p:r.hi}]),{c:cc,w:st?2:1,fa:st?.35:fd?.08:.18,au:'ewn',tags:[r.lo,r.hi]}));
      o.push(Object.assign(newD('text',[{t:lToT(at0+2),p:g.p>cur0?r.hi:r.lo}]),{c:cc,s:tx,au:'ewn'}))});
  }
  if(AL.length&&!F){
    const lb=[''],p=hits.length?[{t:BARS[n0].t,p:cur0}]:[{t:last.t,p:last.p}];let at=n0+Math.max(2,Math.round(n.md*.5));
    AL.forEach((g,j)=>{p.push({t:lToT(at),p:g.p});lb.push(LP?(j?(LP.unl?'Second ':'Then ')+pt(LP.p[1]):'Target '+pt(LP.p[0])):j?'Then':'Target');at+=n.md});
    o.push(Object.assign(newD('ew2',p),{c:(up?'#089981':'#f23645')+(LP&&LP.unl?'59':''),w:2,ds:1,au:'ewn',lb}));
    if(LP&&LP.unl)o.push(Object.assign(newD('text',[{t:lToT(n0+Math.max(2,Math.round(n.md*.5))-2),p:(cur0+AL[0].p)/2}]),{c:'#f23645',s:'⚠ Far target',au:'ewn'}));
  }
  if(n.inv){
    const t0=c.pts[0].t;
    o.push(Object.assign(newD('hray',[{t:t0,p:n.inv.p}]),{c:'#f23645',w:1,ds:1,au:'ewn'}));
    o.push(Object.assign(newD('text',[{t:lToT(Math.max(0,n0-Math.round(n.md))),p:n.inv.p}]),{c:'#f23645',s:'Invalid',au:'ewn'}));
  }
  /* small target box: the first (higher %) is strong, the second and an unlikely first are faded */
  if(F)return o;
  AL.forEach((g,j)=>{
    const r=tRng(g.p),at=n0+Math.max(2,Math.round(n.md*.5))+j*n.md,strong=!j&&!(LP&&LP.unl),col=g.p>(j?AL[j-1].p:cur0)?'#089981':'#f23645';
    if(r)o.push(Object.assign(newD('box',[{t:lToT(at-2),p:r.lo},{t:lToT(at+2),p:r.hi}]),{c:strong?col:col+'59',w:strong?2:1,fa:strong?.35:.1,au:'ewn'},strong?{tags:[r.lo,r.hi]}:{}))});
  if(rz&&!AL.length){const M=moveTile();if(M){const at=n0+Math.max(2,Math.round((n.md||6)*.5)),h=atr14()/4;   /* same Buy / Sell targets as the panel; one price tag each, so the price bar stays readable */
    [[1,'#089981'],[-1,'#f23645']].forEach(([k,col])=>{const tp=M.cur+k*M.t;
      o.push(Object.assign(newD('ew2',[{t:BARS[n0].t,p:cur0},{t:lToT(at),p:tp}]),{c:col+'99',w:1,ds:1,au:'ewn'}));
      o.push(Object.assign(newD('box',[{t:lToT(at-2),p:tp-h},{t:lToT(at+2),p:tp+h}]),{c:col,w:1,fa:.18,au:'ewn',tags:[tp]}))})}}
  return o;
}
function reveal(c){                                /* make sure the whole count is on screen, so a new count never looks like "nothing appeared" */
  const lr=chart.timeScale().getVisibleLogicalRange(),n=BARS.length;if(!c||!lr||!n)return;
  const a=idxOf(c.pts[0].t),b=idxOf(c.pts[c.pts.length-1].t);
  NEED=1;   /* the view is never moved: drawings appear where they are */
}
function paint(){
  const c=EW.list[EW.idx];snap();clearDr();
  if(c){DR=DR.concat(countDr(c));if(EW.next)DR=DR.concat(nextDr(c))}
  if(S.hide){S.hide=false;saveS();sideIcons()}
  saveDR();select(null);NEED=1;panel();
}
const farTxt=(c,n)=>`No realistic target: the usual level (${wl(c,n.far.l)} at ${pr(n.far.p)}) is ${Math.round(n.far.k)} ATR away, too far to expect`;
function voteRow(c){                              /* direction is only called when trend, bigger chart and the other counts agree */
  const v=c.vote,K=CAL(),b=relOf(c,K);let out;
  const a=v&&v.d?(v.d>0?'▲':'▼'):'';
  if(!v||!v.d)out='<b class="fit w">No direction call</b>: '+(v&&v.miss&&v.miss[0]||'no level ahead of price');
  else if(v.label==='confirmed')out=`<b class="fit g">Trend agrees ${a}</b>: ${v.ok.join(', ')}`;
  else if(v.label==='lean')out=`<b class="fit a">Leaning ${a}</b> (${v.yes} of ${v.total} checks agree): ${v.miss.join(', ')}`;
  else out=`<b class="fit w">No direction call</b>: ${v.miss.join(', ')}`;
  if(b&&b.n>=30&&b.chance-b.right>1.5*b.moe&&b.h1<b.chance&&b.h2<b.chance&&v&&v.d)out+=`<br><b class="fit w">Past tests:</b> at this stage price went the other way ${Math.round(100-b.right)}% of the time (${b.n} cases). Expect ${v.d>0?'▼':'▲'} more than ${a}`;
  const cv=K&&K.vote&&K.vote.confirmed;if(v&&v.label==='confirmed'&&cv&&cv.n>=30)out+=`<br><span style="opacity:.8">Past tests: confirmed calls were right ${Math.round(cv.right)}% (${cv.n} cases), chance ${Math.round(cv.chance)}%</span>`;
  return out}
function panelDetail(){
  ewp.classList.remove('cl','min');
  const c=EW.list[EW.idx];
  if(!c){const w=EW.why,tr=EWE.trendDir(BARS),sl=BARS.slice(-50),hi=Math.max.apply(null,sl.map(b=>b.h)),lo=Math.min.apply(null,sl.map(b=>b.l));
    ewp.innerHTML=`<div class="r1"><b>No clean count</b><span>${w||''}</span><button class="x" data-a="x" title="Close">✕</button></div><div class="r2">Meanwhile: trend <b>${tr>0?'▲ up':tr<0?'▼ down':'sideways'}</b> · last 50 candles: support <b>${pr(lo)}</b>, resistance <b>${pr(hi)}</b></div><div class="r2" style="opacity:.75">Try Set 0 on a swing low or high you trust, or another timeframe.</div><div class="r3"><button data-a="s0" class="${pick0?'on':''}" title="Tap a candle to use it as wave 0">Set 0</button></div>`;ewp.classList.add('open');place();return}
  const arrow=c.dir>0?'▲':'▼',nm=c.kind==='impulse'?'Impulse':c.combo?'Impulse + W-X-Y':'Impulse + A-B-C',ph=c.kind==='impulse'?'wave '+c.phase:'wave '+c.phase+' (correction)',
    sc=c.scale[0].toUpperCase()+c.scale.slice(1);
  let r2='';const lk0=likeRng(c);
  if(EW.next){const n=c.next;
    const AL=actLegs(c),cu=BARS[BARS.length-1].c,nh=legHits(c).length,parts=AL.map((g,j)=>`<b>${g.p>(j?AL[j-1].p:cu)?'▲':'▼'} ${wl(c,g.l)} ${rngT(tRng(g.p))}</b>`);
    r2=`<div class="r2">${parts.length?(nh?'Reached ✓ · ':'')+'Next: '+parts.join(' → '):n.off?'No target: '+n.off:nh?'Target reached, no further target':n.far?farTxt(c,n):'No standard target ahead of price'}${n.alts.length?'<br>Alt: '+n.alts.map(g=>wl(c,g.l)+' '+pr(g.p)).join(' · '):''}${n.inv?`<br>Count invalid beyond <b>${pr(n.inv.p)}</b> (${wl(c,n.inv.l)})`:''}</div>${lvRow(c)}`}
  ewp.innerHTML=`<div class="r1"><b>${nm} ${arrow}</b><span>${ph} in progress</span><i>${EW.list.length>1&&EW.idx===0?'Best match · ':''}${sc} · <b class="fit ${c.score>=75?'g':c.score>=62?'a':'w'}">${c.score>=75?'Clean shape':c.score>=62?'Fair shape':'Loose shape'}</b> · ${Math.round(c.score)}</i>${unlikely(c)}${mx}</div>${r2}`+(c.draft?'<div class="r2" style="color:#f23645">Draft count: low confidence, not tested</div>':calRow(c))+(c.trunc?'<div class="r2">Wave 5 is truncated: it ends below wave 3</div>':'')+(c.loose?'<div class="r2" style="color:#f23645">Wave 0 is not the clear high/low before it: use with caution</div>':'')+`<div class="r2">${voteRow(c)}</div>`+(waveNote(c)?`<div class="r2">${waveNote(c)}</div>`:'')+(lk0?`<div class="r2"><b style="color:#2962ff">Likely range</b> (next 12 candles): <b>${pr(lk0.lo)} – ${pr(lk0.hi)}</b> · price stayed inside about half the time</div>`:'')+dirRow()+htfRow(c)+(EW.tOn?testBox():'')+
    `<div class="r3"><button data-a="next" class="${EW.next?'on':''}">Next move</button>${EW.list.length>1?`<button data-a="alt" title="Next best count">Alt ${EW.idx+1}/${EW.list.length}</button>`:''}<button data-a="s0" class="${pick0?'on':''}" title="Tap a candle to use it as wave 0">Set 0</button><button data-a="etest" class="${EW.tOn?'on':''}" title="Check on real past prices whether the direction is right">Test</button><button data-a="det" title="Back to the simple view">Simple</button><span class="sp"></span><button class="x" data-a="x" title="Remove count">✕</button></div>`;
  ewp.classList.add('open');place();
}
function atr14(){const n=BARS.length;let a=0,c=0;for(let i=Math.max(1,n-14);i<n;i++){const b=BARS[i],q=BARS[i-1].c;a+=Math.max(b.h-b.l,Math.abs(b.h-q),Math.abs(b.l-q));c++}return c?a/c:0}
function lvP(arr,ks,k){if(k<=0)return 100;if(k>ks[ks.length-1])return 0;if(k<=ks[0])return 100-(100-arr[0])*k/ks[0];let i=1;while(ks[i]<k)i++;const t=(k-ks[i-1])/(ks[i]-ks[i-1]);return arr[i-1]+(arr[i]-arr[i-1])*t}
const lvT=p=>p==null||isNaN(p)?'no data':p<1?'under 1%':Math.round(p)+'%';
/* target shown as a narrow range: target ± half an ATR, because price rarely hits one exact number */
/* realistic zone: how far (in ATR) price moved in the first 65% to 50% of past cases, learned on the first 70% of the data and checked on the unseen 30% (Lab test, all patterns together, 48 candles). p = % that reached it on the unseen part. Shown only where the tool has no target. Only timeframes that were tested. */
const RZ={18e5:{lo:2.2,hi:3.2,p:63},36e5:{lo:1.4,hi:2.2,p:79},144e5:{lo:2,hi:2.8,p:63},864e5:{lo:1.8,hi:2.8,p:63}};
let RPC={k:'',v:null};
function rzProbs(lo){                             /* live %: among past windows on this chart that look like NOW (same 12-candle momentum and same place in the 48-candle range), how many moved at least lo ATR up / down within 12 candles. Returns {u:{p,n},d:{p,n}} or null (then the tested value is used) */
  const n=BARS.length,h=12;if(n<h+150)return null;
  const key=n+'|'+BARS[n-1].c+'|'+IV+'|'+lo;if(RPC.k===key)return RPC.v;
  const A=[];let a=0;for(let i=0;i<n;i++){const b=BARS[i],q=i?BARS[i-1].c:b.c,t=Math.max(b.h-b.l,Math.abs(b.h-q),Math.abs(b.l-q));a=i<14?(a*i+t)/(i+1):(a*13+t)/14;A[i]=a}
  const st=i=>{let hi=-1e300,l=1e300;for(let j=i-47;j<=i;j++){if(BARS[j].h>hi)hi=BARS[j].h;if(BARS[j].l<l)l=BARS[j].l}return{m:(BARS[i].c-BARS[i-12].c)/A[i],r:hi>l?(BARS[i].c-l)/(hi-l):.5}};
  const now=st(n-1),W=[];
  for(let i=Math.max(60,n-1500);i<n-h;i++){if(!(A[i]>0))continue;let hi=-1e300,l=1e300;for(let j=i+1;j<=i+h;j++){if(BARS[j].h>hi)hi=BARS[j].h;if(BARS[j].l<l)l=BARS[j].l}
    const s=st(i);W.push({m:s.m,r:s.r,u:hi-BARS[i].c>=lo*A[i]?1:0,d:BARS[i].c-l>=lo*A[i]?1:0})}
  let v=null;for(const f of[1,1.5,2]){const M=W.filter(w=>Math.abs(w.m-now.m)<=1.5*f&&Math.abs(w.r-now.r)<=.2*f);
    if(M.length>=150){v={u:{p:Math.round(100*M.reduce((x,w)=>x+w.u,0)/M.length),n:M.length},d:{p:Math.round(100*M.reduce((x,w)=>x+w.d,0)/M.length),n:M.length}};break}}
  RPC={k:key,v};return v}
function rzone(c){const z=LAB.rz[LTF[IV]]||RZ[IV],n=c&&c.next;if(!z||!n||!(n.off||n.far)||legHits(c).length)return null;const a=atr14(),cur=BARS[BARS.length-1].c;if(!a)return null;
  const P=rzProbs(z.lo),zs=[true,false].map(u=>{const k=u?1:-1,x=cur+k*z.lo*a,y=cur+k*z.hi*a,q=P&&(u?P.u:P.d);return{up:u,lo:Math.min(x,y),hi:Math.max(x,y),p:q?q.p:z.p,n:q?q.n:0}});return{zs}}
/* expected move: size group (1 small .. 5 big) from the Lab zone-size test (zone up% + down% for a 2 ATR move in 12 candles). c = cut-offs between the 5 groups, t = distance price reached half the time, s = distance reached 7 of 10 times (used for the stop). Size only, not direction. */
const MQ={18e5:{c:[62,67,71,75.8],t:[1.1,1.3,1.4,1.4,1.4],s:[.7,.8,.8,.8,.8]},36e5:{c:[63,67.1,70.8,75.3],t:[1.4,1.4,1.4,1.4,1.5],s:[.7,.7,.8,.8,.8]},144e5:{c:[59.5,64.2,68.4,73.8],t:[1.3,1.4,1.4,1.4,1.5],s:[.7,.7,.8,.8,.9]},864e5:{c:[53.1,59.5,65.8,77.2],t:[1.1,1.1,1.2,1.3,1.6],s:[.7,.6,.7,.8,.9]}};
const MQN=['Very small','Small','Normal','Big','Very big'];
let VC={k:'',v:null};
/* volume cue: volume of the last 3 candles vs the last 100, ranked against this chart's own history. Top 20% = high, bottom 20% = low (Lab: bigger volume goes with a bigger next move on 30m, 1h, 4h and 1d). Size only, not direction. */
function volCue(){const n=BARS.length;if(n<160||BARS[n-1].v==null)return null;const key=n+'|'+BARS[n-1].t+'|'+BARS[n-1].v+'|'+IV;if(VC.k===key)return VC.v;
  const ps=[0];for(let i=0;i<n;i++)ps.push(ps[i]+(BARS[i].v||0));const R=[];for(let i=100;i<n;i++){const a3=(ps[i+1]-ps[i-2])/3,a100=(ps[i+1]-ps[i-99])/100;R.push(a100>0?a3/a100:null)}
  const cur=R[R.length-1];let v=null;if(cur!=null){const w=R.filter(x=>x!=null).sort((a,b)=>a-b);let k=0;while(k<w.length&&w[k]<cur)k++;const p=k/w.length;v=p>=.8?'high':p<=.2?'low':null}
  VC={k:key,v};return v}
function moveTile(){const m=MQ[IV],P=m&&rzProbs(2),a=atr14(),cur=BARS[BARS.length-1].c;if(!m||!P||!a)return null;
  const sum=P.u.p+P.d.p;let q=0;while(q<4&&sum>=m.c[q])q++;const vol=volCue();if(vol==='high'&&q<4)q++;else if(vol==='low'&&q>0)q--;   /* volume moves the size one step, so the label, the gauge, the targets and the volume line always agree */
  return{q,name:MQN[q],t:m.t[q]*a,s:m.s[q]*a,cur,vol}}
/* reliability per timeframe: [cases, % direction right, % by chance, margin] for the next 12 candles, from the Lab tests on 59 coins (last run 2026-12-09). Only patterns with 30 or more cases; the rest use the built-in file. */
const REL={18e5:{'abc-C':[34,47,51,17],'abc-X':[80,55,51,11],'abc-Y':[57,54,50,13],'impulse-3':[249,55,50,6],'impulse-4':[214,49,47,7]},
  36e5:{'abc-C':[77,47,49,11],'abc-X':[76,49,51,11],'abc-Y':[101,50,49,10],'impulse-3':[477,43,50,4],'impulse-4':[369,58,50,5]},
  144e5:{'abc-A':[99,58,53,10],'abc-C':[87,45,50,11],'abc-X':[91,46,50,10],'abc-Y':[76,58,50,11],'impulse-3':[381,48,50,5],'impulse-4':[370,44,50,5],'impulse-5':[110,45,51,9]},
  864e5:{'abc-A':[65,65,60,12],'abc-C':[67,45,51,12],'abc-X':[87,55,52,11],'abc-Y':[59,56,49,13],'impulse-3':[285,46,50,6],'impulse-4':[165,53,50,8],'impulse-5':[133,48,51,8]},
  6048e5:{'impulse-3':[93,53,49,10],'impulse-4':[51,49,49,14]}};
function relOf(c,K){const k=c.kind+'-'+c.phase,t=LAB.rel[LTF[IV]],r=t&&t[k]||REL[IV]&&REL[IV][k];return r?{n:r[0],right:r[1],chance:r[2],moe:r[3]}:K&&K.by&&K.by[k]}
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
  const K=CAL(),b=relOf(c,K);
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
  ewp.classList.remove('stale');
  const c=EW.list[EW.idx];
  if(!c||EW.det)return panelDetail();
  return panelClean(c);
  const n=c.next,up=c.dir>0,K=CAL(),a=atr14(),cur=BARS[BARS.length-1].c,L=K&&K.lv,tf=k=>EWE.lbl(IV*k);
  const f=c.draft?['','w']:fitW(c.score),pat=c.draft?'Draft · low confidence':c.score>=75?'Clean pattern':c.score>=62?'Fair pattern':'Loose pattern';
  let what,ph=c.phase;
  if(c.kind==='impulse')what=ph==='3'?'Strong push '+(up?'up':'down'):ph==='4'?(up?'A dip':'A bounce')+' before one more push '+(up?'up':'down'):'Last push '+(up?'up':'down')+', a reversal may follow';
  else what='A pullback after a '+(up?'rise':'fall')+' (stage '+ph+')';
  const lvl=p=>{if(!L||!a)return'';const k=Math.abs(p-cur)/a,pc=lvP(L.h12,L.ks,k),w=k<1?'close':k<2.5?'medium distance':'far';return` <span style="opacity:.75">(${w}: price gets there within ${tf(12)} about <b>${lvT(pc)}</b> of the time)</span>`};
  const rows=[voteRow(c)],more=[],vl=c.vote&&c.vote.label,ex=vl==='confirmed'||vl==='lean'?'Expected':'If the count is right';
  const nh=legHits(c).length;if(isFast(c)&&actLegs(c).length){const S=sides(c),g=actLegs(c),one=(g0,col,tx)=>{const r=tRng(g0.p),k=r?r.k:0;return`<b style="color:${col}">${tx}:</b> <b>${r?rngT(r):pr(g0.p)}</b>`+(r&&rIn(r)?' <span style="opacity:.8">· <b>price is inside the range now</b></span>':L?` <span style="opacity:.8">· reached within ${tf(12)} about <b>${lvT(lvP(L.h12,L.ks,k))}</b> of the time</span>`:'')};
    rows.push('<span style="background:rgba(255,152,0,.15);border-radius:6px;padding:2px 8px">⚡ <b>Fast trend:</b> no direction call · the move may continue</span>');
    if(S.u)rows.push(one(S.u,'#089981','▲ If it continues'));if(S.d)rows.push(one(S.d,'#f23645','▼ If it turns'));
    rows.push(`<span style="opacity:.55">Count suggests: ${g[0].p>cur?'▲':'▼'} to ${pr(g[0].p)}`+(g[1]?`, then ${g[1].p>g[0].p?'▲':'▼'} to ${pr(g[1].p)}`:'')+` · weak in fast trends (about 46% right in Lab tests)</span>`)}
  else if(actLegs(c).length){const g=actLegs(c),d0=g[0].p>cur?'up':'down';
    const r=tRng(g[0].p),ch=r&&rIn(r)?' <span style="opacity:.8">· <b>price is inside the range now</b></span>':r&&L?` <span style="opacity:.8">· reached within ${tf(12)} about <b>${lvT(lvP(L.h12,L.ks,r.k))}</b> of the time</span>`:'';
    rows.push((nh?'<b>Reached ✓</b> · ':'')+`<b>${ex}:</b> ${d0} to <b>${r?rngT(r):pr(g[0].p)}</b>`+(g[1]?`, then ${g[1].p>g[0].p?'up':'down'} to <b>${rngT(tRng(g[1].p))}</b>`:'')+ch)}
  else rows.push(nh?'<b>Target reached</b>, no further target':n.far?`<b>${ex}:</b> ${farTxt(c,n)}`:`<b>${ex}:</b> no clear level ahead of price`);
  if(n.inv){rows.push(`<b>Idea fails ${(n.inv.p>cur?'above':'below')}</b> <b>${pr(n.inv.p)}</b>`);more.push(`Failure level is ${lvl(n.inv.p).replace(/^ <span[^>]*>\(|\)<\/span>$/g,'')||'unknown'}`)}
  {const lk=likeRng(c);if(lk)rows.push(`<b style="color:#2962ff">Likely range</b> (next ${tf(12)}): <b>${pr(lk.lo)} – ${pr(lk.hi)}</b> <span style="opacity:.8">· price stayed inside about half the time</span>`)}
  if(waveNote(c))rows.push(waveNote(c));
  if(c.draft)rows.push('<span style="color:#f23645">Choppy price: this is a rough count, not a signal</span>');
  if(c.loose)rows.push('<span style="color:#f23645">Start point is unclear: use with caution</span>');
  if(c.relaxed)rows.push('<span style="opacity:.75">Relaxed count: short corrections allowed, check it by eye</span>');
  if(c.man)rows.push('<span style="opacity:.75">Wave 0 is the candle you picked</span>');
  if(c.trunc)more.push('The last wave is cut short: a sign of weakness');
  const ds=EW.list.map(x=>x.next.curDir);if(EW.list.length>1)more.push(ds.every(d=>d&&d===ds[0])?'All '+EW.list.length+' pattern options point the same way':'The pattern options point different ways: less clear');
  const h=EW.htf;if(h&&!h.short&&h.c)more.push(`Bigger chart (${h.l.replace(/^Higher TF \(|\)$/g,'')}): ${h.c.dir===c.dir?'same direction':'opposite direction'}`);
  more.push(`Pattern score ${Math.round(c.score)}/100: how neatly the waves match the rules. It is not a forecast`);
  const b=relOf(c,K);
  if(c.draft)rows.push('<b class="fit w">Reliability:</b> draft counts are not tested.');
  else if(b&&b.n>=30){const edge=b.right-b.chance>1.5*b.moe;rows.push(`<b class="fit ${edge?'g':'w'}">Reliability:</b> ${edge?'slightly better than a coin flip':'not proven better than a coin flip'} (${Math.round(b.right)}% right, chance ${Math.round(b.chance)}%). A map, not a prediction.`)}
  else rows.push('<b class="fit w">Reliability:</b> not enough tests. A map, not a prediction.');
  ewp.innerHTML=`<div class="r1"><b>${up?"Rising":"Falling"} ${up?'▲':'▼'}</b><span>${what}</span><i><b class="fit ${f[1]}">${pat}</b></i>${unlikely(c)}${mx}</div>`+rows.map(x=>`<div class="r2">${x}</div>`).join('')+(EW.more?more.map(x=>`<div class="r2" style="opacity:.75">${x}</div>`).join('')+`<div class="r2"><a data-a="det" style="cursor:pointer;text-decoration:underline;opacity:.75">Technical view</a></div>`:'')+(EW.risk?riskBox():'')+(EW.tOn?testBox():'')+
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
/* ----- compact panel: a header line, five small tiles, one button row; it can fold to a single line and be dragged ----- */
const REASON={'Wave 1 start':"wave 2 can't pass the start of wave 1",'Wave 1 end':"wave 4 can't overlap wave 1",'Impulse end':"the correction can't pass the end of wave 5",'Impulse start':"price can't go back past the start of the move"};
(()=>{const st=document.createElement('style');st.textContent=
'#ewp.cl{width:min(720px,calc(100% - 16px))}#ewp.cl.min{width:auto;min-width:0}#ewp.min>*:not(.r1){display:none}#ewp.min .r1>span{display:none}'+
'#ewp .gd{display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:5px}'+
'#ewp .tl{border-radius:9px;padding:6px 8px;background:rgba(128,128,128,.13);min-width:0}#ewp .tl.t1{grid-row:span 2}'+
'#ewp .tl h6{margin:0 0 2px;font-size:11px;font-weight:500;color:var(--mut)}#ewp .tl h6.ft{font-size:12px;font-weight:700;color:#e8590c}#ewp.dk .tl h6.ft{color:#ff8a4c}#ewp .tl .big{font-size:12.5px;font-weight:600}#ewp .tl .sm{font-size:11px;color:var(--mut);margin-top:2px}'+
'#ewp .tr{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:3px 0;border-top:1px solid var(--line);font-size:12px;font-weight:500}#ewp .tr:first-of-type{border-top:0}#ewp .tr em{font-style:normal;font-size:12px;color:var(--mut);white-space:nowrap;flex:none}#ewp .tr>span{min-width:0}#ewp .tr em.ewpc{font-weight:700;font-size:13px}#ewp .tr em.ewpc.cg{color:#089981}#ewp .tr em.ewpc.cw{color:#f23645}#ewp .ewban{margin:3px 0 4px;padding:3px 9px;border-radius:7px;font-size:11px;font-weight:600;white-space:nowrap;background:rgba(242,54,69,.12);color:#f23645}#ewp.dk .tr em.ewpc.cg{color:#5fcf7a}#ewp.dk .tr em.ewpc.cw{color:#f28b8b}'+
'#ewp.dk .cg,#cutp.dk .cg{color:#5fcf7a}#ewp.dk .cw,#cutp.dk .cw{color:#f28b8b}#ewp.dk .ca,#cutp.dk .ca{color:#e8a317}#ewp.dk .wn.cw{background:rgba(242,139,139,.14)}#ewp.dk .wn.ca{background:rgba(232,163,23,.14)}#ewp .tl .sm b{font-size:12.5px;font-weight:700}#ewp .cg{color:#089981}#ewp .cw{color:#f23645}#ewp .ca{color:#e08a00}'+
'#ewp .r1 i{display:flex;gap:5px;align-items:center;flex-wrap:wrap;justify-content:flex-end}#ewp .wn.cg{background:rgba(8,153,129,.15)}#ewp.dk .wn.cg{background:rgba(95,207,122,.15)}#ewp .wn{font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:8px;white-space:nowrap}#ewp .wn.cw{background:rgba(242,54,69,.14)}#ewp .wn.ca{background:rgba(224,138,0,.15)}'+
'#ewp .r1 button.fold{width:28px;padding:0}'+
'@media(max-width:480px){#ewp .gd{grid-template-columns:1fr 1fr}#ewp .tl.t1{grid-column:1/-1;grid-row:auto}}';
document.head.appendChild(st)})();
function panelClean(c){
  const n=c.next,up=c.dir>0,K=CAL(),a=atr14(),cur=BARS[BARS.length-1].c,L=K&&K.lv,hz=EWE.lbl(IV*12);
  if(EW.fold==null){try{EW.fold=localStorage.getItem('ewFold')==='1'}catch(e){EW.fold=false}}
  const ph=c.kind==='impulse'?(c.phase==='3'?'Strong push '+(up?'up':'down'):c.phase==='4'?(up?'Dip':'Bounce')+', then one more push '+(up?'up':'down'):'Last push '+(up?'up':'down')+', a reversal may follow'):'Correction, wave '+c.phase;
  const ds=EW.list.map(x=>x.next.curDir),dis=EW.list.length>1&&!ds.every(d=>d&&d===ds[0]);
  const wn=c.draft?['cw','Draft · low confidence']:c.score<62?['cw','Loose pattern']:c.loose?['cw','Unclear start']:dis?['ca','Options disagree']:null;
  const v=c.vote,tx=l=>(l||[]).slice(0,2).join(' · ');
  const tr=v&&v.d&&v.label==='confirmed'?`<b class="cg">Trend agrees ${v.d>0?'▲':'▼'}</b>${v.ok&&v.ok.length?' · '+tx(v.ok):''}`:v&&v.d&&v.label==='lean'?`<b class="ca">Leaning ${v.d>0?'▲':'▼'}</b> (${v.yes} of ${v.total})${v.miss&&v.miss.length?' · '+tx(v.miss):''}`:`<b class="cw">No direction call</b> · ${v&&v.miss&&v.miss.length?tx(v.miss):'no level ahead of price'}`;
  const g=actLegs(c).slice(0,2),nh=legHits(c).length,fast=isFast(c),LP=!fast&&g.length?legPs(c):null;let rows='',rzT=null;const fastUnl=fast&&g.length&&L&&g.every(x=>{const r=tRng(x.p);return r&&!rIn(r)&&lvP(L.h12,L.ks,r.k)<UNLIKELY});
  const fRaw=fast?g.map(x=>{const r=tRng(x.p);return r&&L?(rIn(r)?100:lvP(L.h12,L.ks,r.k)):null}):[],fH=fast&&g.length>1?fastHi(fRaw[0],fRaw[1]):-1;
  if(g.length)rows=(LP&&LP.unl?`<div class="ewban">⚠ Far target · under ${UNLIKELY}%</div>`:fastUnl?`<div class="ewban">⚠ Far target · not a wrong call</div>`:'')+g.map((x,j)=>{const r=tRng(x.p),pv=j?g[0].p:cur,pct=LP&&j?(LP.p[1]==null?'then':LP.p[1]<1?'<1%':Math.round(LP.p[1])+'%'):r?(rIn(r)?'in range':L?lvT(lvP(L.h12,L.ks,r.k)):'no data'):'',un=fast&&L&&r&&!rIn(r)&&lvP(L.h12,L.ks,r.k)<UNLIKELY,fd=LP?(j||LP.unl):(un||(fH>=0&&fH!==j)),fb=fast&&fH===j&&!un,rg=r?rngT(r):pr(x.p);
    return`<div class="tr"${fd?' style="opacity:.55"':''}><span><b class="${x.p>pv?'cg':'cw'}">${x.p>pv?'▲':'▼'}</b> ${(LP&&!j)||fb?'<b>'+rg+'</b>':rg}</span><em class="${pct?'ewpc '+(x.p>pv?'cg':'cw'):''}">${pct||(j?'then':'')}</em></div>`}).join('')+(L?`<div class="sm">%${LP&&g.length>1?'':' = chance'} in ${hz}${fH>=0?' · bold = reached first more often':''}${LP&&g.length>1?(LP.unl?' · second row = if the first doesn\'t happen':' · bold = likely first · faded = after the first'):''}</div>`:'<div class="sm">No past-test data for this timeframe: run Test</div>');
  else if(rzT=rzone(c)){const M=moveTile();rows=M?`<div class="big">${M.name} move expected</div><div style="display:flex;gap:3px;margin:3px 0 5px">${[0,1,2,3,4].map(i=>`<i style="flex:1;height:4px;border-radius:2px;background:currentColor;opacity:${i<=M.q?.85:.2}"></i>`).join('')}</div>`+
    `<div class="sm" style="display:flex;justify-content:space-between;margin:0 0 1px"><span>Target</span><span>Stop</span></div>`+
    `<div class="tr"><span style="white-space:nowrap"><b class="cg">▲ Up</b> <b>${pr(M.cur+M.t)}</b></span><em>${pr(M.cur-M.s)}</em></div>`+
    `<div class="tr"><span style="white-space:nowrap"><b class="cw">▼ Down</b> <b>${pr(M.cur-M.t)}</b></span><em>${pr(M.cur+M.s)}</em></div>`+
    (M.vol?`<div class="sm"><b>Volume ${M.vol}</b> · size ${M.vol==='high'?'raised':'lowered'} one step</div>`:`<div class="sm">Target is reached about half the time. Size only, not a forecast.</div>`):`<div class="big">No data</div><div class="sm">needs more history</div>`}
  else rows=`<div class="big">${n.off?'No target (no edge)':nh?'Target reached':n.far?'No realistic target':'No clear level'}</div>`;
  let fl='<div class="tl"><h6>Fails</h6><div class="big">–</div><div class="sm">no level</div></div>',why='';
  if(n.inv){const k=a?Math.abs(n.inv.p-cur)/a:0,close=a&&k<1,pcn=L&&a?lvT(lvP(L.h12,L.ks,k)):'',dr=n.inv.p>cur?'above':'below';why=REASON[n.inv.l]||wl(c,n.inv.l);
    fl=`<div class="tl"><h6>Fails ${dr}</h6><div class="big ${close?'cw':''}">${pr(n.inv.p)}</div><div class="sm ${close?'cw':''}">${pcn?pcn+' in '+hz:''}${close?(pcn?' · ':'')+'too close':''}</div></div>`}
  const lk=likeRng(c),b=relOf(c,K);let rw='Not enough tests',rc='ca',rs='';
  if(c.draft){rw='Not tested';rc='cw';rs='draft count'}
  else if(b&&b.n>=30){const edge=b.right-b.chance>1.5*b.moe;rw=edge?'Edge':'No edge';rc=edge?'cg':b.right<b.chance?'cw':'ca';rs=`<b class="${rc}">${Math.round(b.right)}% right</b> · luck ${Math.round(b.chance)}%`}
  const mo=[];if(EW.more){if(why)mo.push(`<div class="r2">Idea fails because ${why}.</div>`);if(v&&v.d)mo.push(`<div class="r2">${voteRow(c)}</div>`);mo.push(htfRow(c),dirRow());if(waveNote(c))mo.push(`<div class="r2">${waveNote(c)}</div>`);
    if(c.trunc)mo.push('<div class="r2">The last wave is cut short: a sign of weakness</div>');if(c.relaxed)mo.push('<div class="r2" style="opacity:.75">Relaxed count: short corrections allowed, check it by eye</div>');if(c.man)mo.push('<div class="r2" style="opacity:.75">Wave 0 is the candle you picked</div>');
    mo.push(lvRow(c),`<div class="r2"><a data-a="det" style="cursor:pointer;text-decoration:underline;opacity:.75">Technical view</a></div>`)}
  ewp.innerHTML=`<div class="r1">${c.draft?`<b class="wn cw">${wn[1]}</b>`:''}<b class="${up?'cg':'cw'}">${up?'Rising':'Falling'} ${up?'▲':'▼'}</b><span>${ph}</span><i><b class="wn ${c.score>=75?'cg':c.score>=62?'ca':'cw'}">${fitW(c.score)[0].split(' ')[0]}</b>${wn&&!c.draft?`<b class="wn ${wn[0]}">${wn[1]}</b>`:''}</i><button class="x fold" data-a="fold" title="${EW.fold?'Expand':'Collapse'}">${EW.fold?'⌄':'⌃'}</button>${mx}</div>`+
   `<div class="r2">${tr}</div>`+
   `<div class="gd"><div class="tl t1"><h6${fast&&!rzT?' class="ft"':''}>${rzT?'Expected move':fast?'Fast trend: either way':'If the count is right'}</h6>${rows}</div>${fl}`+
   `<div class="tl"><h6>Likely range</h6><div class="big">${lk?rngT(lk):'–'}</div><div class="sm">next ${hz}</div></div>`+
   `<div class="tl"><h6>Reliability</h6><div class="big ${rc}">${rw}</div><div class="sm">${rs}</div></div>`+
   `<div class="tl"><h6>Pattern score</h6><div class="big ${c.score>=75?'cg':c.score>=62?'ca':'cw'}">${Math.round(c.score)} / 100</div><div class="sm">shape fit</div></div></div>`+
   mo.join('')+(EW.risk?riskBox():'')+(EW.tOn?testBox():'')+
   `<div class="r3"><button data-a="next" class="${EW.next?'on':''}" title="Show the levels on the chart">Show levels</button>${EW.list.length>1?`<button data-a="alt" title="Next best pattern">Option ${EW.idx+1}/${EW.list.length}</button>`:''}<button data-a="s0" class="${pick0?'on':''}" title="Tap a candle to use it as wave 0">Set 0</button><button data-a="risk" class="${EW.risk?'on':''}" title="How much to buy so a stop-out costs only what you accept">Risk</button><button data-a="more" class="${EW.more?'on':''}" title="More information">More</button><button data-a="etest" class="${EW.tOn?'on':''}" title="Check on real past prices whether the direction is right">Test</button><span class="sp"></span><button class="x" data-a="x" title="Remove count">✕</button></div>`;
  ewp.classList.add('open','cl');ewp.classList.toggle('min',!!EW.fold);place();
}
function closeEW(){EW.list=[];EW.next=false;ewp.classList.remove('open','stale')}
ewp.addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
  if(a==='x'){REEW=0;if(DR.some(isAuto)){snap();clearDr();saveDR();NEED=1}closeEW()}
  else if(a==='next'){EW.next=!EW.next;paint()}
  else if(a==='det'){EW.det=!EW.det;panel()}
  else if(a==='etest'){EW.tOn=!EW.tOn;if(EW.tOn&&!EW.T.w&&!EW.T.res)startT();panel()}
  else if(a==='risk'){EW.risk=!EW.risk;panel()}
  else if(a==='fold'){EW.fold=!EW.fold;try{localStorage.setItem('ewFold',EW.fold?'1':'0')}catch(x){}panel()}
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
let pick=false,pick0=false;
const HZ=48,LOGK='cutLog_v1';
let FC={k:'',v:[]},MENU=false,PLAY=null,WB=null,REEW=0,RECNT=null;
let PATV=false,CFOLD=false,CAUTO=false,TAPMV=true;try{TAPMV=localStorage.getItem('cutTap')!=='0'}catch(e){}try{CAUTO=localStorage.getItem('cutAuto2')==='1'}catch(e){}try{CFOLD=localStorage.getItem('cutFold')==='1'}catch(e){}
const full=()=>{const k=BASE.length+'|'+S.ex+'|'+S.sym+'|'+S.tf;if(FC.k!==k)FC={k,v:TFD.agg?agg(BASE,TFD.ms,TFD.w):BASE.slice()};return FC.v};
const tAt=(F,i)=>i<F.length-1?F[i+1].t-1:F[i].t+IV-1;
const fdt=t=>new Date(t).toLocaleString([], {year:'numeric',month:'short',day:'numeric',hour:IV<864e5?'2-digit':undefined,minute:IV<864e5?'2-digit':undefined});
const sdt=t=>new Date(t).toLocaleDateString([], {month:'short',day:'numeric'});
const SV=d=>`<svg viewBox="0 0 28 28" aria-hidden="true"><path d="${d}"/></svg>`;
const IC={bk:'M17 6l-8 8 8 8',fw:'M11 6l8 8-8 8',pl:'M9 6l12 8-12 8z',ps:'M10 6v16M18 6v16',dt:'M6 12a2 2 0 1 0 0 4a2 2 0 1 0 0-4M14 12a2 2 0 1 0 0 4a2 2 0 1 0 0-4M22 12a2 2 0 1 0 0 4a2 2 0 1 0 0-4',x:'M8 8l12 12M20 8L8 20',up:'M7 17l7-7 7 7',dn:'M7 11l7 7 7-7'};
(()=>{const st=document.createElement('style');st.textContent=
'#cutp.cutx{flex-wrap:nowrap;align-items:center;white-space:nowrap;gap:5px;padding:4px 8px;width:min(620px,calc(100% - 16px))}#cutp.cutx button{height:28px;padding:0 8px}#cutp.cutx button.ib{width:28px;padding:0}#cutp.cutx button[data-a=bk],#cutp.cutx button[data-a=fw],#cutp.cutx button[data-a=pl]{width:40px;height:34px}#cutp.cutx>*{min-width:0}#cutp.cutx.min{width:auto}#cutp.min .xx{display:none}'+
'#cutp .dgh{cursor:move;touch-action:none;user-select:none;-webkit-user-select:none}#cutp .gr{color:var(--mut)}#cutp .cd{font-weight:600;font-size:13px;white-space:nowrap}'+
'#cutp input[type=range]{flex:1 1 80px;min-width:50px;margin:0;accent-color:var(--acc)}'+
'#cutp button.ib{width:30px;padding:0;display:inline-flex;align-items:center;justify-content:center}#cutp button svg{width:16px;height:16px}#cutp button.on{background:var(--hi);color:var(--acc);border-color:var(--acc)}'+
'#cutp .ch{padding:3px 9px;border-radius:8px;font-size:11.5px;font-weight:600;white-space:nowrap}'+
'#cutp .ch.g{background:rgba(8,153,129,.16);color:#089981}#cutp .ch.w{background:rgba(242,54,69,.16);color:#f23645}#cutp .ch.n{background:rgba(128,128,128,.18);color:var(--mut)}'+
'#cutp .pt{font-size:12px;padding:4px 0}#cutp .pr{display:grid;grid-template-columns:1.6fr .6fr .7fr .7fr .9fr;gap:6px;padding:4px 0;border-top:1px solid var(--line);font-weight:500}#cutp .pr.h{color:var(--mut);font-weight:400;border-top:0}#cutp .pr.b{font-weight:700}#cutp .pr .cw{color:#f23645}#cutp .pr .cg{color:#089981}'+
'#cutp .ln2{flex:1 1 100%;color:var(--mut);font-size:12px}'+
'#cutp .mn{position:absolute;left:0;right:0;top:100%;margin-top:6px;flex:none;white-space:normal;min-width:0;max-height:min(260px,40vh);overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;background:var(--pan);border:1px solid var(--line);border-radius:12px;padding:0 10px;box-shadow:var(--sh)}#cutp.up .mn{top:auto;bottom:100%;margin:0 0 6px}@media(max-width:520px){#cutp .ch{display:none}}#cutp .mn>*{min-width:0}#cutp .mn>*{display:flex;width:100%;justify-content:space-between;align-items:center;min-height:34px;border:0;border-bottom:1px solid var(--line);border-radius:0;background:transparent;color:var(--txt);font-size:13px;box-sizing:border-box}#cutp .mn span,#cutp .mn input{color:var(--mut);font-size:12px}#cutp .mn .sb{display:block;min-height:0;padding:6px 0;color:var(--mut);font-size:12px}#cutp .mn>.pt{display:block;min-height:0;border:0;padding:2px 0 4px}#cutp .pr{font-size:11.5px}#cutp .pr span{min-width:0;overflow-wrap:anywhere}#cutp .mn label input{min-width:0;max-width:55%}';
document.head.appendChild(st)})();
function logGet(){try{return JSON.parse(localStorage.getItem(LOGK)||'[]')}catch(e){return[]}}
function logAdd(e){const a=logGet();if(a.some(x=>x.s===e.s&&x.f===e.f&&x.t===e.t&&x.a===e.a))return;a.push(e);try{localStorage.setItem(LOGK,JSON.stringify(a.slice(-500)))}catch(x){}}
function logStats(){const a=logGet().filter(x=>x.f===S.tf),c={n:a.length,hit:0,fail:0,none:0};a.forEach(x=>c[x.r]++);return c}
/* what happened after the cut: the first target range touched, or the "idea fails" level, whichever came first (same candle = failed, the cautious reading) */
function outcome(s,F,j,hz){let n=0;for(let i=s.i0+1;i<=j&&n<hz;i++){n++;const b=F[i];
  if(s.inv!=null&&(s.invUp?b.h>=s.inv:b.l<=s.inv))return{r:'fail',n};
  if(s.lo!=null&&b.h>=s.lo&&b.l<=s.hi)return{r:'hit',n}}
  return{r:n>=hz?'none':'run',n}}
const patOf=c=>({k:c.kind+'-'+c.phase+(c.combo?'-wxy':''),d:c.dir,sc:Math.round(c.score),fa:isFast(c)?1:0,dr:c.draft?1:0,mn:c.man?1:0});
function snapOf(c){const cur=BARS[BARS.length-1].c,g=actLegs(c)[0],r=g&&tRng(g.p),inv=c.next&&c.next.inv;
  return{t0:CUT,i0:BARS.length-1,lo:r&&!rIn(r)?r.lo:null,hi:r?r.hi:null,inv:inv?inv.p:null,invUp:inv?inv.p>cur:false,txt:'Count '+(c.dir>0?'▲':'▼')+(r?' · target '+rngT(r):''),pt:patOf(c)}}
function patHTML(){                                  /* which kinds of count fail most: only finished tests on this timeframe, grouped by wave type */
  const a=logGet().filter(x=>x.f===S.tf),G={};
  a.forEach(x=>{const k=x.k||'older';(G[k]=G[k]||{n:0,hit:0,fail:0,none:0});const g=G[k];g.n++;g[x.r]++});
  const all=a.reduce((m,x)=>{m.n++;m[x.r]++;return m},{n:0,hit:0,fail:0,none:0});
  if(!a.length)return'<div class="pt"><div class="sb">No finished tests yet. Press Count, then step or play forward until the result shows.</div></div>';
  const nm=k=>k==='older'?'Older (no pattern saved)':(k[0].toUpperCase()+k.slice(1)).replace('-wxy',' W-X-Y').replace('-',' wave '),pc=(x,n)=>Math.round(100*x/n)+'%';
  const row=(t,g,b)=>{const fl=g.n<10?['few tests','']:g.fail>g.hit?['weak','cw']:g.hit>g.fail?['ok','cg']:['even',''];
    return`<div class="pr${b?' b':''}"><span>${t}</span><span>${g.n}</span><span>${pc(g.hit,g.n)}</span><span>${pc(g.fail,g.n)}</span><span class="${fl[1]}">${fl[0]}</span></div>`};
  return`<div class="pt"><div class="pr h"><span>Pattern</span><span>Tests</span><span>Target</span><span>Fails</span><span></span></div>`+
   Object.keys(G).sort((x,y)=>G[y].fail/G[y].n-G[x].fail/G[x].n).map(k=>row(nm(k),G[k])).join('')+row('All patterns',all,1)+
   '<div class="sb">Target = target first, Fails = idea failed first. Under about 30 tests per pattern this is a hint, not proof.</div></div>'}
function runInfo(){
  let ch=null,tx='';
  if(WB)ch=['n','Walk-back '+WB.i+' of '+WB.n];
  else if(RUN&&RUN.s){const q=RUN.s;tx=q.txt;
    if(q.lo==null)ch=['n','no target to score'];
    else{const o=outcome(q,full(),BARS.length-1,HZ);
      if(o.r!=='run'&&!RUN.done){RUN.done=1;logAdd(Object.assign({s:S.sym,f:S.tf,t:q.t0,r:o.r,n:o.n,a:0},q.pt))}
      ch=o.r==='hit'?['g','Target hit +'+o.n]:o.r==='fail'?['w','Idea failed +'+o.n]:o.r==='none'?['n','Neither in '+HZ]:['n','Running +'+o.n+'/'+HZ]}}
  else if(RUN)tx='Counting…';
  const st=logStats();
  return{ch,tx,sb:st.n?`${st.n} tests · target first ${st.hit} · fails first ${st.fail} · neither ${st.none}`:'No scores yet'}}
const menuHTML=(sb,tx)=>`<div class="mn xx">${tx?`<div class="sb">${tx}</div>`:''}<div class="sb">${sb}</div><label>Go to date<input type="date" id="cutd"></label><button data-a="tp">Tap chart to move cut<span>${TAPMV?'on':'off'}</span></button><button data-a="au">Auto-run after cut<span>${CAUTO?'on':'off'}</span></button><button data-a="pt">Pattern results<span>${PATV?'hide':'show'}</span></button>${PATV?patHTML():''}<button data-a="wb">Auto walk-back<span>20 tests</span></button><button data-a="csv">Export CSV</button><button data-a="rs">Reset scores</button></div>`;
function cutUI(){
  $('#cut').classList.toggle('on',pick||CUT!=null);
  cutp.classList.remove('cutx','min');
  if(CUT==null){RUN=null;WB=null;if(PLAY){clearInterval(PLAY);PLAY=null}}
  if(pick){cutp.innerHTML='Tap the last candle to keep <button data-a="c">Cancel</button>';cutp.classList.add('open')}
  else if(pick0){cutp.innerHTML='Tap the candle where wave 0 should start <button data-a="c0">Cancel</button>';cutp.classList.add('open')}
  else if(CUT!=null&&BARS.length){
    const F=full(),j=BARS.length-1,lo=Math.max(0,Math.min(120,F.length-2)),ri=runInfo();
    cutp.classList.add('cutx');cutp.classList.toggle('min',!!CFOLD);
    cutp.innerHTML=`<span class="gr dgh" title="Drag">⠿</span><span class="cd dgh" title="${F.length-1-j} later candles hidden">${fdt(BARS[j].t)}</span>${ri.ch?`<span class="ch ${ri.ch[0]}">${ri.ch[1]}</span>`:''}`+
     `<button class="ib xx" data-a="bk" title="Back one candle">${SV(IC.bk)}</button><button class="ib xx" data-a="fw" title="Forward one candle">${SV(IC.fw)}</button><button class="ib" data-a="pl" title="${PLAY?'Pause':'Play'}">${SV(PLAY?IC.ps:IC.pl)}</button>`+
     `<input class="xx" type="range" id="cutr" min="${lo}" max="${F.length-1}" value="${j}" aria-label="Cut point">`+
     `<button class="xx ${RUN?'on':''}" data-a="cnt" title="Count the waves at this point">Count</button><button class="ib xx" data-a="mn" title="More">${SV(IC.dt)}</button>`+
     `<button class="ib xx ${GON?'on':''}" data-a="gh" title="${GON?'Hide':'Show'} the later candles (faint)">${GON?'◐':'○'}</button><button class="ib" data-a="fold" title="${CFOLD?'Expand':'Collapse'}">${SV(CFOLD?IC.dn:IC.up)}</button><button class="ib" data-a="r" title="Restore">${SV(IC.x)}</button>`+
     (MENU?menuHTML(ri.sb,ri.tx):'');
    cutp.classList.add('open')}
  else cutp.classList.remove('open');
  place();ghostUpd();
}
let GH=null,GK='',GC=null,GON=true;try{GON=localStorage.getItem('cutGhost')!=='0'}catch(e){}
const GCOL=()=>({upColor:'rgba(8,153,129,.32)',downColor:'rgba(242,54,69,.32)',borderUpColor:'rgba(8,153,129,.6)',borderDownColor:'rgba(242,54,69,.6)',wickUpColor:'rgba(8,153,129,.6)',wickDownColor:'rgba(242,54,69,.6)',priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false,autoscaleInfoProvider:()=>null});
function ghostUpd(){                               /* the hidden (later) candles, drawn faint, so you can see what came next; switch it with the eye button on the Cut panel */
  try{let d=[];
    if(GON&&CUT!=null&&BARS.length){
      let u=1;try{if(typeof IDX!=='undefined'&&IDX.has(Math.floor(BARS[0].t/1000)))u=1000}catch(x){}   /* chart time is seconds or ms, like the main series */
      const F=full(),j=BARS.length-1,end=Math.min(F.length,j+1501);
      for(let i=j+1;i<end;i++){const b=F[i];d.push({time:u===1?b.t:Math.floor(b.t/1000),open:b.o,high:b.h,low:b.l,close:b.c})}}
    const k=d.length?d.length+'|'+d[0].time+'|'+d[d.length-1].time:'';
    if(GH&&GC!==chart){GH=null;GK=''}                /* the chart was rebuilt: the old ghost series is gone with it */
    if(!GH&&!d.length)return;if(k===GK&&GH)return;
    if(!GH){GH=chart.addCandlestickSeries(GCOL());GC=chart}
    GK=k;
    try{GH.setData(d)}catch(e){try{chart.removeSeries(GH)}catch(x){}GH=null;GK='';if(d.length){GH=chart.addCandlestickSeries(GCOL());GC=chart;GH.setData(d);GK=k}}
  }catch(e){console.error('ghost',e)}}
function moveCut(t,keep){
  const vr=chart.timeScale().getVisibleLogicalRange(),w=vr?vr.to-vr.from:182;
  pick=false;CUT=t;CUTK=S.ex+'|'+S.sym;
  if(!keep){const was=ewp.classList.contains('open');if(DR.some(isAuto)){snap();clearDr();saveDR()}if(was&&t!=null){REEW=1;EW.next=false;ewp.classList.add('stale')}else closeEW()}   /* the panel stays up (dimmed) until the new count replaces it: no off / on flicker */
  rebuild(false);
  const n=BARS.length;
  if(vr)chart.timeScale().setVisibleLogicalRange({from:vr.from,to:vr.to});   /* the view never moves, even when the cut candle is off screen */
  NEED=1;
  if(keep&&EW.list.length){const c=EW.list[EW.idx];clearDr();DR=DR.concat(countDr(c));if(EW.next)DR=DR.concat(nextDr(c));saveDR();NEED=1;panel()}   /* same count, more candles */
  cutUI();
  if(REEW&&!keep&&t!=null){clearTimeout(RECNT);RECNT=setTimeout(()=>{if(!REEW)return;REEW=0;if(CUT!=null&&!RUN&&!WB)countEW(null);else closeEW()},250)}   /* the Elliott panel was open: count again at the new cut by itself */
}
function setCut(t){stopPlay();RUN=null;WB=null;moveCut(t,false)}
function step(d){const F=full(),j=BARS.length-1,lo=Math.max(0,Math.min(120,F.length-2)),i=Math.max(lo,Math.min(F.length-1,j+d));if(i===j)return false;moveCut(tAt(F,i),!!RUN);return true}
function startPlay(ms){stopPlay();PLAY=setInterval(()=>{const ok=step(1);if(!ok||(RUN&&RUN.done))stopPlay()},ms||450);cutUI()}
function stopPlay(){if(PLAY){clearInterval(PLAY);PLAY=null;if(CUT!=null)cutUI()}}
async function startRun(){
  if(CUT==null||WB)return;
  RUN={t0:CUT};cutUI();                              /* from now on the count is tied to this cut, not to later candles */
  await countEW(null);
  const c=EW.list[0];
  if(!c){RUN=null;cutUI();return}
  RUN.s=snapOf(c);cutUI();
}
function quickCount(b){const iv=b[b.length-1].t-b[b.length-2].t,hb=EWE.htf(b,EWE.hk(iv));let ht=null;
  if(hb.length>=80){const t=EWE.run(hb,{log:S.log,rsi:rsiCalc(hb,14)}).counts[0];if(t)ht={dir:t.dir,score:t.score,next:t.next.curDir}}
  return EWE.run(b,{log:S.log,rsi:rsiCalc(b,14),span:182*1.3,htf:ht}).counts[0]||null}
function atrOf(b){const n=b.length;let a=0,k=0;for(let i=Math.max(1,n-14);i<n;i++){const x=b[i],q=b[i-1].c;a+=Math.max(x.h-x.l,Math.abs(x.h-q),Math.abs(x.l-q));k++}return k?a/k:0}
async function walkBack(){                           /* cut at many past points, count, score what followed: same rules as the Test button, on this chart */
  if(CUT==null||WB)return;stopPlay();
  const F=full(),idx=[];for(let i=F.length-HZ-2;i>=250&&idx.length<20;i-=20)idx.push(i);
  if(!idx.length){WB=null;return}
  const me={i:0,n:idx.length};WB=me;
  for(const i of idx){
    if(WB!==me)return;me.i++;cutUI();await new Promise(r=>setTimeout(r,30));
    const w=F.slice(Math.max(0,i+1-1000),i+1);let c=null;try{c=quickCount(w)}catch(e){}
    const g=c&&c.next&&c.next.legs[0],a=atrOf(w);if(!g||!a)continue;
    const cur=w[w.length-1].c,lo=g.p-a/2,hi=g.p+a/2,inv=c.next.inv?c.next.inv.p:null;
    if(cur>=lo&&cur<=hi)continue;
    const o=outcome({i0:i,lo,hi,inv,invUp:inv!=null&&inv>cur},F,Math.min(F.length-1,i+HZ),HZ);
    logAdd(Object.assign({s:S.sym,f:S.tf,t:F[i].t,r:o.r==='run'?'none':o.r,n:o.n,a:1},patOf(c)));
  }
  if(WB===me){WB=null;cutUI()}
}
function exportCsv(){const a=logGet(),txt=['symbol,tf,cut_time,result,candles,auto,pattern,dir,score,fast,draft,manual'].concat(a.map(x=>[x.s,x.f,new Date(x.t).toISOString(),x.r,x.n,x.a?1:0,x.k||'',x.d||'',x.sc||'',x.fa||0,x.dr||0,x.mn||0].join(','))).join('\n');
  try{const u=URL.createObjectURL(new Blob([txt],{type:'text/csv'})),l=document.createElement('a');l.href=u;l.download='cut-tests.csv';document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}catch(e){try{navigator.clipboard.writeText(txt)}catch(x){}}}
$('#cut').onclick=()=>{if(CUT!=null){setCut(null);return}if(tool)setTool(null);pick=!pick;cutUI()};
cutp.addEventListener('click',async e=>{
  const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
  if(a==='r'){setCut(null)}
  else if(a==='bk'||a==='fw'){}   /* handled on touch-down, see below */
  else if(a==='pl'){PLAY?stopPlay():startPlay()}
  else if(a==='cnt'){stopPlay();await startRun()}
  else if(a==='mn'){MENU=!MENU;cutUI()}
  else if(a==='pt'){PATV=!PATV;cutUI()}
  else if(a==='tp'){TAPMV=!TAPMV;try{localStorage.setItem('cutTap',TAPMV?'1':'0')}catch(x){}cutUI()}
  else if(a==='au'){CAUTO=!CAUTO;try{localStorage.setItem('cutAuto2',CAUTO?'1':'0')}catch(x){}cutUI()}
  else if(a==='gh'){GON=!GON;try{localStorage.setItem('cutGhost',GON?'1':'0')}catch(x){}cutUI()}
  else if(a==='fold'){CFOLD=!CFOLD;try{localStorage.setItem('cutFold',CFOLD?'1':'0')}catch(x){}cutUI()}
  else if(a==='wb'){MENU=false;walkBack()}
  else if(a==='csv'){exportCsv()}
  else if(a==='rs'){try{localStorage.removeItem(LOGK)}catch(x){}cutUI()}
  else{pick=false;pick0=false;cutUI();if(EW.list.length)panel()}
});
{let rt=null,rp=null;                              /* back / forward act the moment the finger lands, and repeat while it is held */
 const stopRep=()=>{clearTimeout(rt);clearInterval(rp);rt=rp=null};
 cutp.addEventListener('pointerdown',e=>{const b=e.target.closest('button[data-a="bk"],button[data-a="fw"]');if(!b)return;stopRep();stopPlay();const d=b.dataset.a==='fw'?1:-1;step(d);
   rt=setTimeout(()=>{rp=setInterval(()=>{if(!step(d))stopRep()},110)},380)});
 ['pointerup','pointercancel'].forEach(ev=>addEventListener(ev,stopRep))}
cutp.addEventListener('input',e=>{if(e.target.id==='cutr'){const F=full(),i=+e.target.value;if(F[i])e.target.closest('#cutp').querySelector('.cd').firstChild.textContent=fdt(F[i].t)}});
cutp.addEventListener('change',e=>{
  if(e.target.id==='cutr'){const F=full(),i=+e.target.value;if(F[i])setCut(tAt(F,i))}
  else if(e.target.id==='cutd'&&e.target.value){const end=new Date(e.target.value+'T23:59:59').getTime(),F=full();let i=-1;for(let k=0;k<F.length;k++){if(F[k].t<=end)i=k;else break}if(i>=2){MENU=false;setCut(tAt(F,i))}}
});
function candleAtX(x){                              /* the candle whose centre is nearest to x: does not depend on how the chart rounds its logical index */
  const ts=chart.timeScale(),l=ts.coordinateToLogical(x);if(l==null||!BARS.length)return null;
  const b=Math.round(l);let best=null,bd=1e9;
  for(let k=b-2;k<=b+2;k++){if(k<0||k>=BARS.length)continue;const c=ts.logicalToCoordinate(k);if(c==null)continue;const d=Math.abs(c-x);if(d<bd){bd=d;best=k}}
  return best==null?Math.max(0,Math.min(BARS.length-1,b)):best}
function candleAtXF(x){                            /* like candleAtX, but also the later (faint) candles to the right of the cut */
  const ts=chart.timeScale(),F=full(),n=BARS.length;if(!n)return null;const j=fIdx(F,BARS[n-1].t);if(j<0)return null;
  const l=ts.coordinateToLogical(x);if(l==null)return null;const b=Math.round(l);let best=null,bd=1e9;
  for(let k=b-2;k<=b+2;k++){const f=j+(k-(n-1));if(k<0||f<0||f>=F.length)continue;const c=ts.logicalToCoordinate(k);if(c==null)continue;const d=Math.abs(c-x);if(d<bd){bd=d;best=f}}
  return best}
function fIdx(F,t){let lo=0,hi=F.length-1,r=-1;while(lo<=hi){const m=(lo+hi)>>1;if(F[m].t<=t){r=m;lo=m+1}else hi=m-1}return r}
function pickAt(i){
  if(i==null||!BARS.length)return;
  if(pick0){const j=Math.max(0,Math.min(BARS.length-5,i));pick0=false;cutUI();countEW(j);return}
  if(!pick)return;
  const F=full();i=Math.max(0,Math.min(BARS.length-1,i));const k=fIdx(F,BARS[i].t);i=k>=0?k:Math.max(0,Math.min(F.length-1,i));if(i<2)return;   /* same candle by its time, not by its position */
  setCut(tAt(F,i));
  if(CAUTO)setTimeout(async()=>{await startRun();if(RUN&&RUN.s&&RUN.s.lo!=null)startPlay(200)},0);   /* only when Auto-run is switched on in the menu */
}
chart.subscribeClick(p=>{if(!(pick||pick0))return;let i=null;if(p.point&&p.point.x!=null)i=candleAtX(p.point.x);else if(p.logical!=null)i=Math.round(p.logical);else if(p.time!=null)i=IDX.get(p.time);pickAt(i)});
{let tm=null;                                      /* while a cut is on, every tap on a candle (also a faint later one) moves the cut there: no need to press Cut again */
 mainBox.addEventListener('pointerdown',e=>{tm=(CUT!=null&&TAPMV&&!pick&&!pick0&&!tool&&e.isPrimary&&e.button===0)?{x:e.clientX,y:e.clientY,t:Date.now()}:null},true);
 mainBox.addEventListener('pointerup',e=>{const q=tm;tm=null;if(!q||CUT==null||pick||pick0||tool)return;if(Math.hypot(e.clientX-q.x,e.clientY-q.y)>10||Date.now()-q.t>500)return;
   const r=rel(e);if(!(r.x<W&&r.y<H))return;try{if(hit(r.x,r.y,e.pointerType==='touch',true))return}catch(x){}
   const F=full(),i=candleAtXF(r.x);if(i==null||i<2||i===fIdx(F,BARS[BARS.length-1].t))return;
   stopPlay();RUN=null;WB=null;moveCut(tAt(F,i),false)},false)}
{let pt=null;                                      /* a finger tap while picking is read here too, so it never depends on the chart's own click */
 mainBox.addEventListener('pointerdown',e=>{pt=(pick||pick0)&&e.isPrimary?{x:e.clientX,y:e.clientY,t:Date.now()}:null},true);
 mainBox.addEventListener('pointerup',e=>{const q=pt;pt=null;if(!q||!(pick||pick0))return;if(Math.hypot(e.clientX-q.x,e.clientY-q.y)>10||Date.now()-q.t>700)return;
   const r=rel(e);if(!(r.x<W&&r.y<H))return;const ci=candleAtX(r.x);if(ci!=null)pickAt(ci)},true)}
addEventListener('keydown',e=>{if(e.key==='Escape'&&(pick||pick0)){pick=false;pick0=false;cutUI()}});
setInterval(()=>{                                 /* symbol, exchange, timeframe or cut changed: the old count no longer fits, remove it at once */
  if(!REEW&&(EW.list.length&&EW.key!==key()||ewp.classList.contains('open')&&!EW.list.length&&EW.key!==key())){if(DR.some(isAuto)){clearDr();NEED=1}closeEW()}
},120);
setInterval(()=>{
  if(CUT==null&&cutp.classList.contains('open')&&!pick&&!pick0)cutUI();
  if(!REEW&&(EW.list.length&&EW.key!==key()||ewp.classList.contains('open')&&!EW.list.length&&EW.key!==key()))closeEW();
  if(ewp.classList.contains('open')||cutp.classList.contains('open')){const g=[ewp.offsetHeight,cutp.offsetHeight,mb.offsetTop,mb.offsetHeight,$('#stack').clientWidth].join();if(g!==PSIG){PSIG=g;place()}}
},800);
})();
