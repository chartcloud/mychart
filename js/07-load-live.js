"use strict";
const CACHE=new Map();
const cacheKey=()=>S.ex+'|'+S.sym+'|'+S.tf;
function cachePut(){const k=cacheKey();CACHE.delete(k);CACHE.set(k,BASE);if(CACHE.size>14)CACHE.delete(CACHE.keys().next().value)}
async function load(){
  const id=++loadId;more=false;ended=false;
  if(ws){ws.onclose=null;ws.close();ws=null}clearInterval(poll);
  const symNew=LASTSYM!==S.sym;let tw=null;
  if(!symNew&&BARS.length){const r=chart.timeScale().getVisibleLogicalRange();if(r)tw={a:lToT(r.from),b:lToT(r.to)}}   /* same symbol: remember the window by time, so a new timeframe shows the same stretch */
  const hit=CACHE.get(cacheKey());let shown=false;BARS=[];
  if(hit&&hit.length){BASE=hit;$('#stat').textContent='';VT=tw;rebuild(symNew);shown=true}
  else $('#stat').textContent='Loading…';
  let fresh=null;
  try{fresh=await page(null)}
  catch(e){if(id!==loadId)return;if(!shown){$('#stat').textContent=`Could not load ${S.sym} from ${EXN[S.ex]} (${e&&e.message||e}). Check the symbol, try a VPN, or pick another exchange.`;return}}
  if(id!==loadId)return;
  if(fresh&&fresh.length){
    if(shown){const f=fresh[0].t;BASE=BASE.filter(b=>b.t<f).concat(fresh);rebuild(false,false,true)}
    else{BASE=fresh;$('#stat').textContent='';VT=tw;rebuild(symNew)}
  }else if(!shown){$('#stat').textContent=`No data for ${S.sym} on ${EXN[S.ex]}.`;return}
  cachePut();
  prefetch(id);
  if(S.ex==='binance')connect();
  else poll=setInterval(async()=>{try{const a=await page(null);if(id!==loadId)return;for(const b of a.slice(-3)){const l=BASE[BASE.length-1];if(l.t===b.t)BASE[BASE.length-1]=b;else if(b.t>l.t)BASE.push(b)}dirty=true}catch(e){}},10000);
}
function connect(){
  if(ws){ws.onclose=null;ws.close()}
  const w=new WebSocket(`wss://data-stream.binance.vision/ws/${S.sym.toLowerCase()}@kline_${TFD.i}`);ws=w;
  w.onmessage=e=>{
    const k=JSON.parse(e.data).k;if(!k)return;
    const b={t:k.t,o:+k.o,h:+k.h,l:+k.l,c:+k.c,v:+k.v},last=BASE[BASE.length-1];
    if(last&&last.t===b.t)BASE[BASE.length-1]=b;else if(!last||b.t>last.t)BASE.push(b);
    dirty=true;
  };
  w.onclose=()=>setTimeout(()=>{if(ws===w)connect()},3000);
}
var LASTMV=0;window.LASTMV=0;chart.timeScale().subscribeVisibleLogicalRangeChange(()=>{LASTMV=window.LASTMV=performance.now()});
setInterval(()=>{if(dirty&&CUT==null&&!PD&&!DEFER&&performance.now()-LASTMV>600){dirty=false;rebuild(false,false,true)}},1500);
