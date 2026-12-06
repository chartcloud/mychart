"use strict";
/* Fibonacci Bollinger Bands: VWMA basis of hlc3, stdev of hlc3 times multiplier */
function fbb(bars,len,mult){
  const n=bars.length,basis=new Array(n).fill(null),dev=new Array(n).fill(null),src=bars.map(b=>(b.h+b.l+b.c)/3);
  let pv=0,sv=0,s=0,s2=0;
  for(let i=0;i<n;i++){
    const x=src[i],v=bars[i].v;pv+=x*v;sv+=v;s+=x;s2+=x*x;
    if(i>=len){const j=i-len;pv-=src[j]*bars[j].v;sv-=bars[j].v;s-=src[j];s2-=src[j]*src[j]}
    if(i>=len-1){const mean=s/len;basis[i]=sv?pv/sv:mean;dev[i]=mult*Math.sqrt(Math.max(0,s2/len-mean*mean))}
  }
  return {basis,dev};
}
function crsiCalc(c,o,from){
  const n=c.length,len=Math.max(1,Math.round(o.cyc/2)),mem=o.cyc*2,tq=2/(o.vib+1),lag=Math.trunc((o.vib-1)/2),ap=o.lev/100;
  const rs=rsiCalc(c.map(x=>({c:x})),len),cr=new Array(n).fill(null),db=cr.slice(),ub=cr.slice();let prev=0;
  for(let i=0;i<n;i++){if(rs[i]==null||rs[i-lag]==null)continue;prev=tq*(2*rs[i]-rs[i-lag])+(1-tq)*prev;cr[i]=prev}
  for(let i=Math.max(from,0);i<n;i++){
    const w=[];for(let k=Math.max(0,i-mem+1);k<=i;k++)if(cr[k]!=null)w.push(cr[k]);
    if(!w.length)continue;
    let mx=-Infinity,mn=Infinity;for(const x of w){if(x>mx)mx=x;if(x<mn)mn=x}
    const st=(mx-mn)/100;let d=0,u=0;
    for(let k=0;k<=100;k++){const t=mn+st*k;let a=0;for(const x of w)if(x<t)a++;if(a/mem>=ap){d=t;break}}
    for(let k=0;k<=100;k++){const t=mx-st*k;let b=0;for(const x of w)if(x>=t)b++;if(b/mem>=ap){u=t;break}}
    db[i]=d;ub[i]=u;
  }
  return{c:cr,db,ub};
}
function rsiCalc(bars,len){
  const c=bars.map(b=>b.c),out=new Array(c.length).fill(null);
  if(c.length<=len)return out;
  let g=0,l=0;
  for(let i=1;i<=len;i++){const d=c[i]-c[i-1];d>0?g+=d:l-=d}
  g/=len;l/=len;out[len]=100-100/(1+(l?g/l:1e9));
  for(let i=len+1;i<c.length;i++){const d=c[i]-c[i-1];g=(g*(len-1)+(d>0?d:0))/len;l=(l*(len-1)+(d<0?-d:0))/len;out[i]=100-100/(1+(l?g/l:1e9))}
  return out;
}
function ema(a,n){const o=new Array(a.length).fill(null),k=2/(n+1);let e=null,s=0,c=0;
  for(let i=0;i<a.length;i++){const x=a[i];if(x==null)continue;if(e==null){s+=x;if(++c===n){e=s/n;o[i]=e}}else{e=x*k+e*(1-k);o[i]=e}}return o}
function smaSd(a,n){const m=new Array(a.length).fill(null),sd=m.slice();let s=0,s2=0;
  for(let i=0;i<a.length;i++){s+=a[i];s2+=a[i]*a[i];if(i>=n){s-=a[i-n];s2-=a[i-n]*a[i-n]}if(i>=n-1){const mu=s/n;m[i]=mu;sd[i]=Math.sqrt(Math.max(0,s2/n-mu*mu))}}return{m,sd}}
/* VWAP (hlc3, resets every day / week / month), Supertrend (Wilder ATR), Donchian channel */
function vwapCalc(bars,an){
  const n=bars.length,out=new Array(n).fill(null);let pv=0,sv=0,key=null,cnt=0;
  for(let i=0;i<n;i++){
    const b=bars[i],d=new Date(b.t),k=an==='month'?d.getUTCFullYear()*12+d.getUTCMonth():an==='week'?Math.floor((b.t-3456e5)/6048e5):Math.floor(b.t/864e5);
    const fresh=k!==key,x=(b.h+b.l+b.c)/3;if(fresh){const brk=cnt>1;key=k;pv=0;sv=0;cnt=0;if(brk&&i>0){cnt=1;pv=x*b.v;sv=b.v;continue}}
    pv+=x*b.v;sv+=b.v;cnt++;out[i]=sv?pv/sv:x;
  }
  return out;
}
function stCalc(bars,len,mult){
  const n=bars.length,val=new Array(n).fill(null),dir=new Array(n).fill(0),tr=[];let atr=0,fu=0,fl=0,d=1;
  for(let i=0;i<n;i++){
    const b=bars[i],pc=i?bars[i-1].c:b.c,t=Math.max(b.h-b.l,Math.abs(b.h-pc),Math.abs(b.l-pc));tr.push(t);
    if(i<len-1)continue;
    if(i===len-1){let q=0;for(let k=0;k<len;k++)q+=tr[k];atr=q/len}else atr=(atr*(len-1)+t)/len;
    const hl=(b.h+b.l)/2,bu=hl+mult*atr,bl=hl-mult*atr;
    if(i===len-1){fu=bu;fl=bl;d=b.c>hl?1:-1}
    else{fu=(bu<fu||pc>fu)?bu:fu;fl=(bl>fl||pc<fl)?bl:fl;if(d===1&&b.c<fl)d=-1;else if(d===-1&&b.c>fu)d=1}
    val[i]=d===1?fl:fu;dir[i]=d;
  }
  return{val,dir};
}
function dcCalc(bars,len){
  const n=bars.length,u=new Array(n).fill(null),l=u.slice(),m=u.slice();
  for(let i=len-1;i<n;i++){let h=-Infinity,w=Infinity;for(let k=i-len+1;k<=i;k++){if(bars[k].h>h)h=bars[k].h;if(bars[k].l<w)w=bars[k].l}u[i]=h;l[i]=w;m[i]=(h+w)/2}
  return{u,l,m};
}
