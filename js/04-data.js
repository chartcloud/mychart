"use strict";
/* ---------- data ---------- */
const API=['https://data-api.binance.vision','https://api.binance.com','https://api-gcp.binance.com','https://api1.binance.com','https://api2.binance.com','https://api3.binance.com','https://api4.binance.com'];
let APIOK=0;
async function jget(path){
  const order=API.map((_,i)=>i).sort((a,b)=>a===APIOK?-1:b===APIOK?1:0);
  try{return await Promise.any(order.slice(0,3).map(async i=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),7000);
    try{const r=await fetch(API[i]+path,{signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();APIOK=i;return j}finally{clearTimeout(t)}}))}
  catch(e){for(const i of order.slice(3)){try{const r=await fetch(API[i]+path);if(r.ok){APIOK=i;return await r.json()}}catch(x){}}throw (e.errors&&e.errors[0])||e}}
const ALT={'www.okx.com':['aws.okx.com','okx.com'],'api-pub.bitfinex.com':['api.bitfinex.com'],'www.bitstamp.net':['bitstamp.net']};
async function xget(url){
  const h=new URL(url).host,L=[url,...(ALT[h]||[]).map(x=>url.replace(h,x)),'https://corsproxy.io/?url='+encodeURIComponent(url),'https://api.allorigins.win/raw?url='+encodeURIComponent(url)];
  try{return await Promise.any(L.map(async u=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);try{const r=await fetch(u,{signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}}))}
  catch(e){throw (e.errors&&e.errors[0])||e}}
function pairOf(ex,sym){
  const m=sym.match(/^(.+?)(USDT|USDC|FDUSD|BUSD|USD|EUR|GBP|BTC|ETH)$/),b=m?m[1]:sym,q=m?m[2]:'USDT',st=/^(USDT|USDC|FDUSD|BUSD|USD)$/.test(q)?'USD':q;
  if(ex==='okx')return b+'-'+q;
  if(ex==='bitstamp')return (b+st).toLowerCase();
  const fb={IOTA:'IOT',DASH:'DSH',QTUM:'QTM'}[b]||b;return 't'+fb+(fb.length>3||st.length>3?':':'')+st;
}
/* one page of candles ending at `end` (ms), oldest first */
async function page(end){
  const ex=S.ex,i=TFD.i,sym=S.sym;
  if(ex==='binance'){
    const a=await jget(`/api/v3/klines?symbol=${sym}&interval=${i}&limit=1000`+(end?`&endTime=${end}`:''));
    return a.map(k=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}));
  }
  if(ex==='okx'){
    const a=await xget(`https://www.okx.com/api/v5/market/${end?'history-candles':'candles'}?instId=${pairOf(ex,sym)}&bar=${i}&limit=${end?100:300}`+(end?`&after=${end+1}`:''));
    if(a.code&&a.code!=='0')throw new Error(a.msg||'bad symbol');
    return (a.data||[]).map(k=>({t:+k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]})).reverse();
  }
  if(ex==='bitstamp'){
    const a=await xget(`https://www.bitstamp.net/api/v2/ohlc/${pairOf(ex,sym)}/?step=${i}&limit=1000`+(end?`&end=${Math.floor(end/1000)}`:''));
    return ((a.data&&a.data.ohlc)||[]).map(k=>({t:k.timestamp*1000,o:+k.open,h:+k.high,l:+k.low,c:+k.close,v:+k.volume})).filter(b=>!end||b.t<=end).sort((x,y)=>x.t-y.t);
  }
  const a=await xget(`https://api-pub.bitfinex.com/v2/candles/trade:${i}:${pairOf(ex,sym)}/hist?limit=${end?3000:1000}`+(end?`&end=${end}`:''));
  if(!Array.isArray(a))throw new Error('bad symbol');
  if(a[0]==='error')throw new Error('Bitfinex: '+(a[2]||'error')+' (too many requests, wait a minute)');
  return a.map(k=>({t:k[0],o:k[1],c:k[2],h:k[3],l:k[4],v:k[5]})).reverse();
}
function merge(older){const f=BASE.length?BASE[0].t:Infinity;const add=older.filter(b=>b.t<f);BASE=add.concat(BASE);return add.length}
let DEFER=false;
async function loadMore(quiet){
  if(PD||more||ended||!BASE.length)return;more=true;const id=loadId;
  try{let a=await page(BASE[0].t-1);if(S.ex==='okx')for(let k=0;k<4&&a.length;k++){const b=await page(a[0].t-1);if(!b.length)break;a=b.concat(a)}if(id!==loadId)return;while(PD)await new Promise(r=>setTimeout(r,120));if(id!==loadId)return;if(!merge(a))ended=true;else if(!quiet){rebuild(false,true);cachePut()}}catch(e){}
  finally{if(id===loadId)more=false}
}
async function prefetch(id){            /* older pages are merged quietly and drawn once at the end (every redraw recalculates all indicators) */
  const n0=BASE.length;DEFER=true;
  try{for(let k=0;k<8&&id===loadId&&!ended&&BASE.length<5000;k++){await new Promise(r=>setTimeout(r,60));while(PD)await new Promise(r=>setTimeout(r,300));if(id!==loadId)return;const n=BASE.length;await loadMore(true);if(BASE.length===n)break}}
  finally{DEFER=false;if(id===loadId&&BASE.length!==n0){while(PD)await new Promise(r=>setTimeout(r,200));if(id===loadId){rebuild(false,true);cachePut()}}}
}
chart.timeScale().subscribeVisibleLogicalRangeChange(r=>{if(r&&r.from<1500)loadMore()});
function agg(base,step,week){
  const off=week?3456e5:0,m=new Map(),out=[];
  for(const b of base){
    let k,s;if(step==='M'){const d=new Date(b.t);k=d.getUTCFullYear()*12+d.getUTCMonth();s=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)}else{k=Math.floor((b.t-off)/step);s=k*step+off}
    let x=m.get(k);
    if(!x){x={t:s,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v};m.set(k,x);out.push(x)}
    else{x.h=Math.max(x.h,b.h);x.l=Math.min(x.l,b.l);x.c=b.c;x.v+=b.v}
  }
  return out;
}
