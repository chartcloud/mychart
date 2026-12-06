"use strict";
/* ---------- charts ---------- */
const FF='-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif';
const common={autoSize:true,layout:{fontFamily:FF,fontSize:11},rightPriceScale:{minimumWidth:84,borderVisible:false},
  timeScale:{borderVisible:false,rightOffset:12,timeVisible:true,secondsVisible:false},crosshair:{mode:0}};
const chart=LightweightCharts.createChart($('#main'),common);
const candle=chart.addCandlestickSeries({priceLineStyle:1,priceLineColor:'#2962ff'});
candle.priceScale().applyOptions({scaleMargins:{top:0.1,bottom:0.08}});
const vol=chart.addHistogramSeries({priceFormat:{type:'volume'},priceScaleId:'',lastValueVisible:false,priceLineVisible:false});
vol.priceScale().applyOptions({scaleMargins:{top:0.86,bottom:0}});
const lo={lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false};
const plotS=chart.addLineSeries(lo),upS=LV.map(()=>chart.addLineSeries(lo)),dnS=LV.map(()=>chart.addLineSeries(lo));
const ema1S=chart.addLineSeries(lo),ema2S=chart.addLineSeries(lo),smaS=chart.addLineSeries(lo);
const bbU=chart.addLineSeries(lo),bbM=chart.addLineSeries(Object.assign({lineStyle:2},lo)),bbL=chart.addLineSeries(lo);
const vwapS=chart.addLineSeries(lo),stS=chart.addLineSeries(lo),dcU=chart.addLineSeries(lo),dcM=chart.addLineSeries(Object.assign({lineStyle:2},lo)),dcL=chart.addLineSeries(lo);
function pane(){const el=document.createElement('div');el.className='pane';el.innerHTML='<div class="pc"></div><div class="leg"></div>';$('#stack').appendChild(el);
  return{el,c:LightweightCharts.createChart(el.firstChild,common),leg:el.lastChild}}
const PR=pane(),PM=pane(),PC=pane();
const rsiS=PR.c.addLineSeries({lineWidth:2,priceLineVisible:false,lastValueVisible:true,crosshairMarkerVisible:false,autoscaleInfoProvider:()=>({priceRange:{minValue:0,maxValue:100}})});
[30,50,70].forEach(v=>rsiS.createPriceLine({price:v,color:'#9598a1',lineWidth:1,lineStyle:2,axisLabelVisible:false}));
const mHist=PM.c.addHistogramSeries({priceLineVisible:false,lastValueVisible:false});
const mLine=PM.c.addLineSeries({color:'#2962ff',lineWidth:2,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false});
const mSig=PM.c.addLineSeries({color:'#ff6d00',lineWidth:1,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false});
const cl={priceLineVisible:false,lastValueVisible:true,crosshairMarkerVisible:false};
const cHi=PC.c.addLineSeries(Object.assign({color:'#00bcd4',lineWidth:1},cl)),cLo=PC.c.addLineSeries(Object.assign({color:'#00bcd4',lineWidth:1},cl)),cLine=PC.c.addLineSeries(Object.assign({color:'#e040fb',lineWidth:2},cl));
[35,65].forEach(v=>cLine.createPriceLine({price:v,color:'#9598a1',lineWidth:1,lineStyle:2,axisLabelVisible:false}));
let CR=null,VW=[],ST=null,DC=null;
const CH=[chart,PR.c,PM.c,PC.c];
let syncing=false;
const PEL=new Map([[PR.c,PR.el],[PM.c,PM.el],[PC.c,PC.el]]);
CH.forEach(a=>a.timeScale().subscribeVisibleLogicalRangeChange(r=>{if(syncing||!r)return;syncing=true;
  for(const b of CH){if(b===a)continue;const el=PEL.get(b);if(el&&el.style.display==='none')continue;b.timeScale().setVisibleLogicalRange(r)}
  syncing=false}));
const XS=[{c:chart,s:candle,v:i=>BARS[i]&&BARS[i].c},{c:PR.c,s:rsiS,v:i=>RS[i]},{c:PM.c,s:mLine,v:i=>MD&&MD.m[i]},{c:PC.c,s:cLine,v:i=>CR&&CR.c[i]}];
let xs=false;
XS.forEach(src=>src.c.subscribeCrosshairMove(p=>{
  if(xs||PD)return;xs=true;const i=p.time!=null?IDX.get(p.time):null;
  for(const o of XS)if(o!==src){const v=i!=null?o.v(i):null;if(v!=null)o.c.setCrosshairPosition(v,p.time,o.s);else o.c.clearCrosshairPosition()}
  legendQ(i);xs=false;
}));
let LI=-2,lgRaf=0;
function legendQ(i){if(PD||i===LI)return;LI=i;if(!lgRaf)lgRaf=requestAnimationFrame(()=>{lgRaf=0;legend(LI)})}
function panes(){
  const rs=IND.rsi.on&&!S.np,mc=IND.macd.on&&!S.np,cr=IND.crsi.on&&!S.np;PR.el.style.display=rs?'':'none';PM.el.style.display=mc?'':'none';PC.el.style.display=cr?'':'none';
  const last=cr?PC.c:mc?PM.c:rs?PR.c:chart,r=chart.timeScale().getVisibleLogicalRange();
  CH.forEach(c=>{c.timeScale().applyOptions({visible:c===last});if(r&&c!==chart)c.timeScale().setVisibleLogicalRange(r)});
}
const ICON={moon:'M20 17A8 8 0 0 1 11 8a8 8 0 1 0 9 9z',sun:'M14 9a5 5 0 1 0 0 10a5 5 0 1 0 0-10M14 3v2M14 23v2M3 14h2M23 14h2M6.2 6.2l1.4 1.4M20.4 20.4l1.4 1.4M6.2 21.8l1.4-1.4M20.4 7.6l1.4-1.4'};
function theme(){
  document.documentElement.dataset.theme=S.theme;
  const d=S.theme==='dark',cs=getComputedStyle(document.documentElement),g=n=>cs.getPropertyValue(n).trim(),bg=g('--bg'),ink=d?'#d6dae1':'#000000';
  const xl={color:d?'#5d6370':'#9598a1',labelBackgroundColor:d?'#363a45':'#131722'};
  for(const c of CH)c.applyOptions({layout:{background:{type:'solid',color:bg},textColor:g('--mut')},
    grid:{vertLines:{visible:false},horzLines:{visible:false}},crosshair:{vertLine:xl,horzLine:xl}});
  candle.applyOptions({upColor:bg,downColor:ink,borderUpColor:ink,borderDownColor:ink,wickUpColor:ink,wickDownColor:ink});
  volData();
  $('#thm').innerHTML=`<svg viewBox="0 0 28 28"><path d="${d?ICON.sun:ICON.moon}"/></svg>`;
  const tt=$('#tthm');if(tt)tt.innerHTML=svg(d?ICON.sun:ICON.moon);
}
function volData(){
  if(!BARS.length)return;const u='rgba(38,166,154,.5)',w='rgba(239,83,80,.5)';
  vol.setData(IND.vol?BARS.map(b=>({time:b.t/1000,value:b.v,color:b.c>=b.o?u:w})):[]);
}
let SELI=null;
function styles(){
  const hd=k=>!!S.hid[k],on=IND.fbb&&!hd('fbb'),lab=CFG.labels&&!S.nt,w=(k,n)=>SELI===k?n+1:n;
  plotS.applyOptions({visible:on&&CFG.plot.on,color:CFG.plot.color,lineWidth:w('fbb',CFG.plot.w),lastValueVisible:lab});
  LV.forEach((_,i)=>{
    upS[i].applyOptions({visible:on&&CFG.up[i].on,color:CFG.up[i].color,lineWidth:w('fbb',CFG.up[i].w),lastValueVisible:lab});
    dnS[i].applyOptions({visible:on&&CFG.dn[i].on,color:CFG.dn[i].color,lineWidth:w('fbb',CFG.dn[i].w),lastValueVisible:lab});
  });
  [[ema1S,IND.ema1,'ema1'],[ema2S,IND.ema2,'ema2'],[smaS,IND.sma,'sma']].forEach(([s,o,k])=>s.applyOptions({visible:o.on&&!hd(k),color:o.color,lineWidth:w(k,2)}));
  [bbU,bbM,bbL].forEach(s=>s.applyOptions({visible:IND.bb.on&&!hd('bb'),color:IND.bb.color,lineWidth:w('bb',1)}));
  vwapS.applyOptions({visible:IND.vwap.on&&!hd('vwap'),color:IND.vwap.color,lineWidth:w('vwap',2)});
  stS.applyOptions({visible:IND.st.on&&!hd('st'),color:IND.st.up,lineWidth:w('st',2)});
  [dcU,dcM,dcL].forEach(s=>s.applyOptions({visible:IND.dc.on&&!hd('dc'),color:IND.dc.color,lineWidth:w('dc',1)}));
  vol.applyOptions({visible:IND.vol&&!hd('vol')});rsiS.applyOptions({color:IND.rsi.color,lineWidth:w('rsi',2),visible:!hd('rsi')});
  [mHist,mLine,mSig].forEach(s=>s.applyOptions({visible:!hd('macd')}));
  [cHi,cLo,cLine].forEach(s=>s.applyOptions({visible:!hd('crsi'),lastValueVisible:!S.nt}));cLine.applyOptions({color:IND.crsi.color,lineWidth:w('crsi',2)});mLine.applyOptions({lineWidth:w('macd',2)});
  panes();legend();
}
