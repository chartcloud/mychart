"use strict";
/* Runs the Test button off the screen thread: real past Binance prices, the same rules as the Pro panel, after fees. */
importScripts('22-elliott-auto.js?v=20270111','25-spot.js?v=20270110');
const HOSTS=['https://data-api.binance.vision','https://api.binance.com','https://api1.binance.com'],COUNT=5000,WARM=SPOT.WARM;
async function get(path){let err;for(const h of HOSTS){try{const r=await fetch(h+path);if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}catch(e){err=e}}throw err}
async function history(sym,iv){
  let out=[],end=Date.now();
  while(out.length<COUNT){
    const a=await get(`/api/v3/klines?symbol=${sym}&interval=${iv}&limit=1000&endTime=${end}`);
    if(!a.length)break;out=a.concat(out);end=a[0][0]-1;if(a.length<1000)break;
  }
  const now=Date.now();
  return out.filter(k=>k[6]<now).map(k=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}));   /* closed candles only */
}
/* all the money goes into each trade; an open trade is valued at the last price */
function money(r,bars){
  const F=SPOT.FEE;let m=1;for(const t of r.trades)m*=1+t.ret;
  const o=r.open;if(o)m*=(o.out+o.left*bars[bars.length-1].c)*(1-F)/(o.entry*(1+F));
  return m-1;
}
onmessage=async e=>{
  const{syms,iv}=e.data,all=[],early=[],late=[],coins=[];
  for(let k=0;k<syms.length;k++){
    postMessage({step:`Testing ${syms[k]} (${k+1} of ${syms.length})…`});
    try{
      const bars=await history(syms[k],iv);if(bars.length<WARM+100)continue;
      const r=SPOT.replay(bars),mid=(WARM+bars.length)/2;
      for(const t of r.trades){all.push(t);(t.i<mid?early:late).push(t)}
      coins.push({sym:syms[k],n:r.trades.length,sys:money(r,bars),hold:bars[bars.length-1].c*(1-SPOT.FEE)/(bars[WARM].c*(1+SPOT.FEE))-1,from:bars[WARM].t,to:bars[bars.length-1].t});
    }catch(x){}
  }
  postMessage({done:{coins,all:SPOT.stats(all),early:SPOT.stats(early),late:SPOT.stats(late),won:all.filter(t=>t.ret>0).length}});
};
