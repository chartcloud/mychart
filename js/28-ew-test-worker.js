"use strict";
/* Runs the Elliott "Test" button off the screen thread: real past Binance prices, walk-forward.
   Every prediction uses only the candles up to that moment and is scored on what price did in the next 12 candles. */
importScripts('05-indicator-math.js?v=20261206','22-elliott-auto.js?v=202612111500','29-elliott-old.js?v=20270113');
const HOSTS=['https://data-api.binance.vision','https://api.binance.com','https://api1.binance.com'],COUNT=4000,H=12,WIN=1000,PER=80;
async function get(path){let err;for(const h of HOSTS){try{const r=await fetch(h+path);if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}catch(e){err=e}}throw err}
async function history(sym,iv){
  let out=[],end=Date.now();
  while(out.length<COUNT){
    const a=await get(`/api/v3/klines?symbol=${sym}&interval=${iv}&limit=1000&endTime=${end}`);
    if(!a.length)break;out=a.concat(out);end=a[0][0]-1;if(a.length<1000)break;
  }
  const now=Date.now();
  return out.filter(k=>k[6]<now).map(k=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}));
}
function count(b,E){
  E=E||EWE;const iv=b[b.length-1].t-b[b.length-2].t,hb=E.htf(b,E.hk(iv));let ht=null;
  if(hb.length>=80){const t=E.run(hb,{rsi:rsiCalc(hb,14)}).counts[0];if(t)ht={dir:t.dir,score:t.score,next:t.next.curDir}}
  return E.run(b,{rsi:rsiCalc(b,14),span:182*1.3,htf:ht});
}
const sum=(a,k)=>a.reduce((s,x)=>s+x[k],0);
function st(a){const n=a.length;if(!n)return null;const pu=a.reduce((s,x)=>s+(x.dir>0),0)/n,bu=sum(a,'up')/n,ch=pu*bu+(1-pu)*(1-bu);
  return{n,right:+(100*sum(a,'right')/n).toFixed(1),chance:+(100*ch).toFixed(1),moe:+(196*Math.sqrt(.25/n)).toFixed(1)}}
onmessage=async e=>{
  const{syms,iv}=e.data,rows=[],orows=[],coins=[];let tried=0,got=0,ogot=0;
  for(let k=0;k<syms.length;k++){
    postMessage({step:`Testing ${syms[k]} (${k+1} of ${syms.length})…`});
    try{
      const bars=await history(syms[k],iv);if(bars.length<400)continue;
      const step=Math.max(3,Math.ceil((bars.length-H-250)/PER));
      for(let i=250;i<bars.length-H;i+=step){
        tried++;const w=bars.slice(Math.max(0,i+1-WIN),i+1);
        try{const ro=count(w,EWEOLD),co=ro.counts&&ro.counts[0],no=co&&co.next;if(no&&no.legs.length){ogot++;const cur=bars[i].c,dir=no.legs[0].p>cur?1:-1;orows.push({dir,up:bars[i+H].c>cur?1:0,right:(bars[i+H].c-cur)*dir>0?1:0})}}catch(x){}
        let r;try{r=count(w)}catch(x){continue}
        const c=r.counts&&r.counts[0],nx=c&&c.next;if(!nx||!nx.legs.length)continue;got++;
        const cur=bars[i].c,dir=nx.legs[0].p>cur?1:-1;
        rows.push({half:i<bars.length/2?0:1,key:c.kind+'-'+c.phase,dir,up:bars[i+H].c>cur?1:0,right:(bars[i+H].c-cur)*dir>0?1:0,lab:c.vote?c.vote.label:'none'});
      }
      coins.push(syms[k]);
    }catch(x){}
  }
  const by={};for(const k of[...new Set(rows.map(x=>x.key))]){const a=rows.filter(x=>x.key===k);
    by[k]=Object.assign(st(a),{h1:(st(a.filter(x=>!x.half))||{}).right,h2:(st(a.filter(x=>x.half))||{}).right})}
  const vote={};['confirmed','lean','mixed'].forEach(l=>{vote[l]=st(rows.filter(x=>x.lab===l))});
  postMessage({done:{old:{got:ogot,all:st(orows)},coins,tried,got,all:st(rows),vote,by,built:new Date().toISOString().slice(0,10),horizon:H}});
};
