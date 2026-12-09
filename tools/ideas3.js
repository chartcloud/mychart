"use strict";
/* THREE NEW IDEAS (4h). Never touches the app. Rules fixed before running; nothing is tuned after.
   Same exit for all: buy next open, stop 3 ATR under entry, 3 ATR trailing stop, sell after 14 days. COST 0.1% fee + 0.1% slip per side.
   Skipped if the stop is more than 25% away. We check once a day (every 6 candles).
   Each idea has a CONTROL. PASS = signal makes money, beats its control, and beats it in most months, in OLD, NEW and EXTRA coins.
   1 CORR   Coins' correlation to the market peaked (top 10% of the last 180 days) while BTC was 6%+ under its 7-day high, then fell back half-way to normal. Buy all coins. Control: buy all coins on every day.
   2 LAG    BTC rose 3%+ in 1 day. Buy the coins in the bottom third of 1-day gain. Control: the top third.
   3 PAIN   Coin's pain (drop from its 180-day high x days under it) is in the top 5% of its own past 180 days, and BTC is calm (7-day range under 10%). Control: same calm days, pain under the middle. */
const fs=require('fs'),path=require('path');
const COST=0.002,HOLD=84,STEP=6;
const load=d=>fs.existsSync(d)?fs.readdirSync(d).filter(f=>f.endsWith('.json')).sort().map(f=>({sym:f.replace('.json',''),bars:JSON.parse(fs.readFileSync(path.join(d,f),'utf8')).map(r=>({t:r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4]}))})):[];
function atr(b,n){const o=[null];let a=null;for(let i=1;i<b.length;i++){const t=Math.max(b[i].h-b[i].l,Math.abs(b[i].h-b[i-1].c),Math.abs(b[i].l-b[i-1].c));a=a==null?t:a+(t-a)/n;o[i]=i>=n?a:null}return o}
function trade(b,A,i){ /* signal seen at close of candle i, buy open of i+1 */
  if(i+2>=b.length||!A[i])return null;
  const buy=b[i+1].o;let stop=buy-3*A[i];
  if(!(stop>0)||(buy-stop)/buy>0.25)return null;
  let top=buy;
  for(let q=i+1;q<b.length-1;q++){
    if(b[q].l<=stop)return (Math.min(b[q].o,stop)*(1-COST))/(buy*(1+COST))-1;
    if(q-i>=HOLD)return (b[q+1].o*(1-COST))/(buy*(1+COST))-1;
    top=Math.max(top,b[q].h);stop=Math.max(stop,top-3*A[q]);
  }
  return null;
}
const mon=t=>{const d=new Date(t);return d.getUTCFullYear()*12+d.getUTCMonth()};
const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0;
const pc=v=>(v>=0?'+':'')+(v*100).toFixed(2)+'%';
function prep(list){for(const c of list){c.A=atr(c.bars,14);c.at=new Map(c.bars.map((x,i)=>[x.t,i]))}return list}
/* market correlation series, from the main coins, one value per STEP candles */
function corrSeries(btc,main){
  const n=btc.bars.length,W=84,mr=new Array(n).fill(null);
  for(let i=1;i<n;i++){let s=0,k=0;for(const c of main){const j=c.at.get(btc.bars[i].t);if(j>0&&c.at.has(btc.bars[i-1].t)){s+=c.bars[j].c/c.bars[j-1].c-1;k++}}if(k>=5)mr[i]=s/k}
  const out=new Array(n).fill(null);
  for(let i=W+1;i<n;i+=STEP){
    let s=0,k=0;
    for(const c of main){
      const j=c.at.get(btc.bars[i].t);if(j==null||j<W+1)continue;
      let sx=0,sy=0,sxx=0,syy=0,sxy=0,m=0,bad=false;
      for(let q=0;q<W;q++){const y=mr[i-q];const a=c.bars[j-q],p=c.bars[j-q-1];if(y==null||!a||!p||btc.bars[i-q].t!==a.t){bad=true;break}const x=a.c/p.c-1;sx+=x;sy+=y;sxx+=x*x;syy+=y*y;sxy+=x*y;m++}
      if(bad||m<W)continue;
      const d=Math.sqrt((m*sxx-sx*sx)*(m*syy-sy*sy));if(d>0){s+=(m*sxy-sx*sy)/d;k++}
    }
    if(k>=5)out[i]=s/k;
  }
  return out;
}
function eventsCorr(btc,cs){
  const ev=[],b=btc.bars,idx=[];for(let i=0;i<b.length;i++)if(cs[i]!=null)idx.push(i);
  let last=-1e9;
  for(let p=0;p<idx.length;p++){
    const i=idx[p];if(p<180||i-last<42)continue;
    const hist=idx.slice(p-180,p).map(q=>cs[q]).sort((a,c)=>a-c),p90=hist[Math.floor(hist.length*0.9)],p50=hist[Math.floor(hist.length*0.5)];
    let pk=-1,pi=-1;for(let q=p-5;q<=p;q++){if(cs[idx[q]]>pk){pk=cs[idx[q]];pi=idx[q]}}
    if(pk<p90||cs[i]>pk-0.5*(pk-p50))continue;
    let hi=0;for(let q=pi-41;q<=pi;q++)hi=Math.max(hi,b[q].h);
    if(b[pi].c>hi*0.94)continue;
    ev.push(i);last=i;
  }
  return ev;
}
function run(list,btc,ev1,cut,onlyOld){
  const T={1:[],2:[],3:[]},bb=btc.bars,ret6=i=>i>=6?bb[i].c/bb[i-6].c-1:null;
  const add=(k,g,c,j,ev)=>{const r=trade(c.bars,c.A,j);if(r!=null)T[k].push({g,t:c.bars[j].t,r,ev})};
  /* idea 1 */
  const set1=new Set(ev1);
  for(let i=85;i<bb.length;i+=STEP){for(const c of list){const j=c.at.get(bb[i].t);if(j==null||j<120)continue;add(1,'ctl',c,j,i);if(set1.has(i))add(1,'sig',c,j,i)}}
  /* idea 2 */
  let last2=-1e9;
  for(let i=85;i<bb.length;i+=STEP){
    const r=ret6(i);if(r==null||r<0.03||i-last2<12)continue;last2=i;
    const rk=[];for(const c of list){const j=c.at.get(bb[i].t);if(j==null||j<120)continue;rk.push({c,j,v:c.bars[j].c/c.bars[j-6].c-1})}
    if(rk.length<9)continue;rk.sort((a,b)=>a.v-b.v);const k=Math.floor(rk.length/3);
    rk.slice(0,k).forEach(x=>add(2,'sig',x.c,x.j,i));rk.slice(-k).forEach(x=>add(2,'ctl',x.c,x.j,i));
  }
  /* idea 3 */
  const calm=new Map();
  for(let i=42;i<bb.length;i++){let h=0,l=Infinity;for(let q=i-41;q<=i;q++){h=Math.max(h,bb[q].h);l=Math.min(l,bb[q].l)}calm.set(bb[i].t,(h-l)/bb[i].c<=0.10)}
  for(const c of list){
    const b=c.bars,P=[];let lastSig=-1e9;
    for(let j=1081;j<b.length;j+=STEP){
      let hi=0,hq=0;for(let q=j-1080;q<=j;q++)if(b[q].h>=hi){hi=b[q].h;hq=q}
      const pain=(1-b[j].c/hi)*((j-hq)/6);P.push(pain);
      if(P.length<181||!calm.get(b[j].t))continue;
      const h=P.slice(-181,-1);let lo=0;for(const v of h)if(v<pain)lo++;const rank=lo/h.length;
      if(rank>=0.95&&j-lastSig>=42){add(3,'sig',c,j,j);lastSig=j}
      else if(rank<0.5)add(3,'ctl',c,j,j);
    }
  }
  return T;
}
module.exports=function(log){
  const main=prep(load(path.join(__dirname,'data','4h'))),ex=prep(load(path.join(__dirname,'data-extra','4h')));
  const btc=main.find(c=>c.sym==='BTCUSDT');
  if(!btc){log('no Bitcoin 4h data, nothing to test');return}
  const MC=main.filter(c=>c!==btc),cut=btc.bars[Math.floor(btc.bars.length*0.7)].t;
  const cs=corrSeries(btc,MC),ev1=eventsCorr(btc,cs);
  const TM=run(MC,btc,ev1),TX=ex.length?run(ex,btc,ev1):{1:[],2:[],3:[]};
  const names={1:'1 CORR  correlation break',2:'2 LAG   buy the laggards when BTC jumps',3:'3 PAIN  coin pain at its own extreme'};
  log('===== THREE NEW IDEAS (4h) | after costs =====');
  log('new part starts '+new Date(cut).toISOString().slice(0,10)+' | correlation events found: '+ev1.length);
  const verdict={};
  for(const k of [1,2,3]){
    log('');log(names[k]);
    const S=[TM[k].filter(t=>t.t<cut),TM[k].filter(t=>t.t>=cut),TX[k]],lab=['OLD 70%','NEW 30%','EXTRA'];
    const ok=S.map((a,i)=>{
      const s=a.filter(t=>t.g==='sig'),w=a.filter(t=>t.g==='ctl');
      const f=l=>String(l.length).padStart(6)+' trades '+pc(avg(l.map(t=>t.r))).padStart(7)+'  won '+Math.round(100*l.filter(t=>t.r>0).length/(l.length||1))+'%';
      let n=0,win=0;
      for(const m of new Set(s.map(t=>mon(t.t)))){const p=s.filter(t=>mon(t.t)===m),q=w.filter(t=>mon(t.t)===m);if(q.length){n++;if(avg(p.map(t=>t.r))>avg(q.map(t=>t.r)))win++}}
      log('  '+lab[i]);log('    SIGNAL  '+f(s));log('    CONTROL '+f(w));log('    months where SIGNAL beat CONTROL: '+win+' of '+n);
      return s.length>=30&&n>=5&&avg(s.map(t=>t.r))>0&&avg(s.map(t=>t.r))>avg(w.map(t=>t.r))&&win>n/2;
    });
    verdict[k]=ok.every(Boolean)?'PASS':'no';
    log('  -> '+verdict[k]);
  }
  log('');
  log('VERDICT: 1 '+verdict[1]+' | 2 '+verdict[2]+' | 3 '+verdict[3]+'  (PASS = signal makes money, beats control, wins most months, in all three parts)');
  log('Coins move together, so months matter more than trades. Still-listed coins only; PASS means paper trade, not proven.');
};
if(require.main===module)module.exports(console.log);
