"use strict";
if(!window.LightweightCharts){document.body.insertAdjacentHTML("beforeend","<p style=\"padding:24px;max-width:640px\">The chart library was blocked. Allow cdnjs.cloudflare.com or cdn.jsdelivr.net (turn off VPN or ad blocker), or save <b>lightweight-charts.standalone.production.js</b> next to this file and reload.</p>");throw new Error("no chart library")}
const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s);
const LS=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch{return d}};
const save=(k,v)=>{try{const j=JSON.stringify(v);if(localStorage.getItem(k)===j)return;localStorage.setItem(k,j);window.cloudDirty&&window.cloudDirty()}catch{}};
const fmt=v=>v==null||!isFinite(v)?'–':Math.abs(v)>=1000?v.toLocaleString('en',{maximumFractionDigits:2}):Math.abs(v)>=1?v.toFixed(4):Math.abs(v)>=0.01?v.toFixed(5):v.toFixed(7);
const cmp=new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2});

/* ---------- timeframes ---------- */
const TF={'1m':{},'2m':{},'3m':{},'5m':{},'10m':{},'15m':{},'20m':{},'30m':{},'45m':{},'1h':{},'2h':{},'3h':{},'4h':{},'6h':{},'8h':{},'12h':{},'14h':{},'16h':{},'18h':{},'20h':{},'22h':{},'1D':{},'2D':{},'3D':{},'4D':{},'5D':{},'6D':{},'1W':{},'2W':{},'3W':{},'4W':{},'1M':{}};
const QUICK=['15m','1h','4h','1D','1W'];
const TMS={'1m':60000,'2m':120000,'3m':180000,'5m':300000,'10m':600000,'15m':900000,'20m':1200000,'30m':1800000,'45m':2700000,'1h':3600000,'2h':7200000,'3h':10800000,'4h':14400000,'6h':21600000,'8h':28800000,'12h':43200000,'14h':50400000,'16h':57600000,'18h':64800000,'20h':72000000,'22h':79200000,'1D':86400000,'2D':172800000,'3D':259200000,'4D':345600000,'5D':432000000,'6D':518400000,'1W':604800000,'2W':1209600000,'3W':1814400000,'4W':2419200000,'1M':'M'};
const EXN={binance:'Binance',bitstamp:'Bitstamp',bitfinex:'Bitfinex',okx:'OKX'};
const NAT={binance:[['1m',6e4],['3m',18e4],['5m',3e5],['15m',9e5],['30m',18e5],['1h',36e5],['2h',72e5],['4h',144e5],['6h',216e5],['8h',288e5],['12h',432e5],['1d',864e5],['3d',2592e5],['1w',6048e5],['1M','M']],
 bitstamp:[['60',6e4],['180',18e4],['300',3e5],['900',9e5],['1800',18e5],['3600',36e5],['7200',72e5],['14400',144e5],['21600',216e5],['43200',432e5],['86400',864e5],['259200',2592e5]],
 okx:[['1m',6e4],['3m',18e4],['5m',3e5],['15m',9e5],['30m',18e5],['1H',36e5],['2H',72e5],['4H',144e5],['6H',216e5],['12H',432e5],['1Dutc',864e5],['2Dutc',1728e5],['3Dutc',2592e5],['1Wutc',6048e5],['1Mutc','M']],
 bitfinex:[['1m',6e4],['5m',3e5],['15m',9e5],['30m',18e5],['1h',36e5],['3h',108e5],['6h',216e5],['12h',432e5],['1D',864e5],['1W',6048e5],['1M','M']]};
/* pick the exchange's native interval, or the largest one that aggregates cleanly into the timeframe */
function plan(ex,tf){
  const ms=TMS[tf],N=NAT[ex],nat=N.find(x=>x[1]===ms);
  if(nat)return{i:nat[0],src:ms,ms,agg:false};
  let best=null;
  for(const x of N){const u=x[1];if(u==='M')continue;
    if(ms==='M'?u!==864e5:ms>=864e5?!(u===864e5||(u===6048e5&&ms%6048e5===0)):ms%u!==0)continue;
    if(!best||u>best[1])best=x}
  return{i:best[0],src:best[1],ms,agg:true,w:ms!=='M'&&ms%6048e5===0};
}
