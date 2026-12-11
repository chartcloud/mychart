"use strict";
const ser=a=>BARS.map((b,i)=>a[i]==null?{time:b.t/1000}:{time:b.t/1000,value:a[i]});
let LIVE=false;
const put=(s,a,on)=>{if(on===false){if(!LIVE)s.setData([]);return}if(LIVE){const i=BARS.length-1;if(a[i]!=null)s.update({time:BARS[i].t/1000,value:a[i]})}else s.setData(ser(a))};
const putST=(a,d,on)=>{if(on===false){if(!LIVE)stS.setData([]);return}
  const f=i=>a[i]==null?{time:BARS[i].t/1000}:{time:BARS[i].t/1000,value:a[i],color:d[i]===1?IND.st.up:IND.st.dn};
  if(LIVE){const i=BARS.length-1;if(a[i]!=null)stS.update(f(i))}else stS.setData(BARS.map((_,i)=>f(i)))};
const off=(a,b,k)=>a.map((x,i)=>x==null?null:x+k*b[i]);
function calc(){
  if(!BARS.length)return;
  const C=BARS.map(b=>b.c),on=IND.fbb;
  FB=fbb(BARS,CFG.len,CFG.mult);
  put(plotS,FB.basis,on);
  LV.forEach((lv,k)=>{put(upS[k],off(FB.basis,FB.dev,lv),on);put(dnS[k],off(FB.basis,FB.dev,-lv),on)});
  E1=IND.ema1.on?ema(C,IND.ema1.len):[];put(ema1S,E1,IND.ema1.on);
  E2=IND.ema2.on?ema(C,IND.ema2.len):[];put(ema2S,E2,IND.ema2.on);
  SM=IND.sma.on?smaSd(C,IND.sma.len).m:[];put(smaS,SM,IND.sma.on);
  if(IND.bb.on){BB=smaSd(C,IND.bb.len);BB.u=off(BB.m,BB.sd,IND.bb.mult);BB.l=off(BB.m,BB.sd,-IND.bb.mult);put(bbU,BB.u);put(bbM,BB.m);put(bbL,BB.l)}
  else{BB=null;[bbU,bbM,bbL].forEach(s=>s.setData([]))}
  VW=IND.vwap.on?vwapCalc(BARS,IND.vwap.an):[];put(vwapS,VW,IND.vwap.on);
  if(IND.st.on){ST=stCalc(BARS,IND.st.len,IND.st.mult);putST(ST.val,ST.dir)}else{ST=null;putST([],[],false)}
  if(IND.dc.on){DC=dcCalc(BARS,IND.dc.len);put(dcU,DC.u);put(dcM,DC.m);put(dcL,DC.l)}else{DC=null;[dcU,dcM,dcL].forEach(s=>s.setData([]))}
  RS=rsiCalc(BARS,IND.rsi.len);put(rsiS,RS,IND.rsi.on);
  if(IND.crsi.on){CR=crsiCalc(C,IND.crsi,LIVE?C.length-1:0);put(cLine,CR.c);put(cHi,CR.ub);put(cLo,CR.db)}else{CR=null;[cLine,cHi,cLo].forEach(s=>s.setData([]))}
  if(IND.macd.on){
    const f=ema(C,IND.macd.f),s=ema(C,IND.macd.s),m=C.map((_,i)=>f[i]==null||s[i]==null?null:f[i]-s[i]),g=ema(m,IND.macd.g),h=m.map((x,i)=>x==null||g[i]==null?null:x-g[i]);
    MD={m,g,h};put(mLine,m);put(mSig,g);
    {const mh=BARS.map((b,i)=>{const x=h[i],p=h[i-1]==null?0:h[i-1];return x==null?{time:b.t/1000}:{time:b.t/1000,value:x,color:x>=0?(x>=p?'#26a69a':'#b2dfdb'):(x<p?'#ef5350':'#ffcdd2')}});if(LIVE)mHist.update(mh[mh.length-1]);else mHist.setData(mh)}
  }else{MD=null;[mLine,mSig,mHist].forEach(s=>s.setData([]))}
}
var LASTSYM=null,VT=null;   /* LASTSYM: symbol the view was last fitted for; VT: the time window to restore after a reload */
function rebuild(fit,older,live){
  const n0=BARS.length;
  if(CUT!=null&&CUTK!==S.ex+'|'+S.sym)CUT=null;
  const src=CUT==null?BASE:BASE.filter(b=>b.t<=CUT);
  BARS=TFD.agg?agg(src,TFD.ms,TFD.w):src.slice();
  const n=BARS.length;if(!n)return;
  const sh=older?n-n0:0;
  IV=n>1?BARS[n-1].t-BARS[n-2].t:864e5;
  IDX=new Map(BARS.map((b,i)=>[b.t/1000,i]));
  if(live&&CUT==null&&n0&&n-n0>=0&&n-n0<=1){
    const b=BARS[n-1];candle.update({time:b.t/1000,open:b.o,high:b.h,low:b.l,close:b.c});
    if(IND.vol)vol.update({time:b.t/1000,value:b.v,color:b.c>=b.o?'rgba(38,166,154,.5)':'rgba(239,83,80,.5)'})
    LIVE=true;try{calc()}finally{LIVE=false}legend();return;
  }
  const keep=fit?null:chart.timeScale().getVisibleLogicalRange();
  const last=BARS[n-1].c,p=last>=100?2:last>=1?4:last>=0.01?6:7,pf={type:'price',precision:p,minMove:1/Math.pow(10,p)};
  if(rebuild.pf!==p){rebuild.pf=p;[candle,plotS,...upS,...dnS,ema1S,ema2S,smaS,bbU,bbM,bbL,vwapS,stS,dcU,dcM,dcL].forEach(s=>s.applyOptions({priceFormat:pf}))}
  candle.setData(BARS.map(b=>({time:b.t/1000,open:b.o,high:b.h,low:b.l,close:b.c})));
  volData();calc();
  if(fit){LASTSYM=S.sym;VT=null;try{setAuto(true)}catch(e){}chart.timeScale().setVisibleLogicalRange({from:Math.max(0,n-170),to:n+12})}
  else if(VT){const v=VT;VT=null;chart.timeScale().setVisibleLogicalRange({from:tToL(v.a),to:tToL(v.b)})}
  else if(keep)chart.timeScale().setVisibleLogicalRange({from:keep.from+sh,to:keep.to+sh});
  legend();
}
