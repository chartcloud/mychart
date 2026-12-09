"use strict";
/* STRONG-IN-FEAR TEST (4h). Never touches the app. Rules fixed before running:
   FEAR  Bitcoin closes 8% or more under its highest high of the last 7 days.
   CALM  later, Bitcoin closes above its 20 average and has made no new low for 6 candles (1 day).
   STRONG coin = during the fear it never broke its own lowest low of the 20 days before. WEAK = it broke it (control).
   BUY next open after CALM. STOP = the coin's low during the fear minus half an ATR, then a 3 ATR trailing stop. SELL also after 14 days.
   Skipped if the stop is more than 25% away. COST 0.1% fee + 0.1% slippage per side. */
const fs=require('fs'),path=require('path');
const COST=0.002,HOLD=84;
const load=d=>fs.existsSync(d)?fs.readdirSync(d).filter(f=>f.endsWith('.json')).sort().map(f=>({sym:f.replace('.json',''),bars:JSON.parse(fs.readFileSync(path.join(d,f),'utf8')).map(r=>({t:r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4]}))})):[];
function atr(b,n){const o=[null];let a=null;for(let i=1;i<b.length;i++){const t=Math.max(b[i].h-b[i].l,Math.abs(b[i].h-b[i-1].c),Math.abs(b[i].l-b[i-1].c));a=a==null?t:a+(t-a)/n;o[i]=i>=n?a:null}return o}
function events(b){
  const out=[];let e=b[0].c,on=null;
  for(let i=1;i<b.length;i++){
    e+=(b[i].c-e)*2/21;
    if(i<42)continue;
    if(!on){let hi=0;for(let q=i-41;q<=i;q++)hi=Math.max(hi,b[q].h);if(b[i].c<=hi*0.92)on={s:i,low:b[i].l,at:i};continue}
    if(b[i].l<on.low){on.low=b[i].l;on.at=i}
    if(b[i].c>e&&i-on.at>=6){out.push({from:b[on.s].t,to:b[i].t});on=null}
  }
  return out;
}
function trades(c,ev){
  const b=c.bars,A=atr(b,14),at=new Map(b.map((x,i)=>[x.t,i])),out=[];
  ev.forEach((v,n)=>{
    const s=at.get(v.from),i=at.get(v.to);
    if(s==null||i==null||s<120||i+1>=b.length||!A[i])return;
    let before=Infinity,during=Infinity;
    for(let q=s-120;q<s;q++)before=Math.min(before,b[q].l);
    for(let q=s;q<=i;q++)during=Math.min(during,b[q].l);
    const buy=b[i+1].o;let stop=during-0.5*A[i];
    if(!(buy>stop)||(buy-stop)/buy>0.25)return;
    let px=null,top=buy;
    for(let q=i+1;q<b.length-1;q++){
      if(b[q].l<=stop){px=Math.min(b[q].o,stop);break}
      if(q-i>=HOLD){px=b[q+1].o;break}
      top=Math.max(top,b[q].h);stop=Math.max(stop,top-3*A[q]);
    }
    if(px!=null)out.push({n,t:v.to,strong:during>=before,r:(px*(1-COST))/(buy*(1+COST))-1});
  });
  return out;
}
const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0;
const pc=v=>(v>=0?'+':'')+(v*100).toFixed(2)+'%';
module.exports=function(log){
  const main=load(path.join(__dirname,'data','4h')),ex=load(path.join(__dirname,'data-extra','4h'));
  const btc=main.find(c=>c.sym==='BTCUSDT');
  if(!btc){log('no Bitcoin 4h data, nothing to test');return}
  const ev=events(btc.bars);
  const gather=l=>l.filter(c=>c.sym!=='BTCUSDT').flatMap(c=>trades(c,ev));
  const M=gather(main),X=gather(ex);
  if(!M.length){log('no fear periods found');return}
  const used=[...new Set(M.map(t=>t.t))].sort((a,b)=>a-b),cut=used[Math.floor(used.length*0.7)];
  const names=['OLD 70%','NEW 30%','EXTRA coins'];
  const S=[M.filter(t=>t.t<cut),M.filter(t=>t.t>=cut),X];
  log('===== STRONG-IN-FEAR TEST (4h) | after costs =====');
  log('fear periods found: '+ev.length+' | new part starts '+new Date(cut).toISOString().slice(0,10));
  const ok=S.map((a,i)=>{
    const s=a.filter(t=>t.strong),w=a.filter(t=>!t.strong),f=l=>String(l.length).padStart(5)+' trades '+pc(avg(l.map(t=>t.r))).padStart(7)+'  won '+Math.round(100*l.filter(t=>t.r>0).length/(l.length||1))+'%';
    let n=0,win=0;
    for(const k of new Set(a.map(t=>t.n))){const p=s.filter(t=>t.n===k),q=w.filter(t=>t.n===k);if(p.length&&q.length){n++;if(avg(p.map(t=>t.r))>avg(q.map(t=>t.r)))win++}}
    log('');log(names[i]);
    log('  STRONG '+f(s));
    log('  WEAK   '+f(w));
    log('  periods where STRONG beat WEAK: '+win+' of '+n);
    return s.length>=30&&n>=5&&avg(s.map(t=>t.r))>0&&avg(s.map(t=>t.r))>avg(w.map(t=>t.r))&&win>n/2;
  });
  log('');
  log('VERDICT: '+(ok.every(Boolean)?'PASS':'no')+'  (PASS = STRONG makes money, beats WEAK, and wins most periods, in all three)');
  log('Coins fall together, so the number of periods matters more than the number of trades. Still-listed coins only; PASS means paper trade, not proven.');
};
if(require.main===module)module.exports(console.log);
