"use strict";
/* FIB + cRSI TEST (4h). Uses the app's own formulas and settings (FBB 249 / 2.75, cRSI 20 10 10). Never touches the app.
   Rules fixed before running:
   BUY   cRSI closes back above its lower line -> buy the next open. One trade per coin at a time.
   ZONE  where the lowest low of the last 10 candles was, measured on the Fibonacci bands.
   STOP  that low minus half an ATR (skipped if more than 25% away).
   SELL  cRSI closes back under its upper line, or after 60 candles (10 days) -> next open.
   COST  0.1% fee + 0.1% slippage per side. CONTROL = buy every 25th candle, same stop and sell. */
const fs=require('fs'),path=require('path');
const M=new Function(fs.readFileSync(path.join(__dirname,'../js/05-indicator-math.js'),'utf8')+';return{fbb,crsiCalc}')();
const LEN=249,MULT=2.75,CR={cyc:20,vib:10,lev:10},COST=0.002,HOLD=60;
const load=d=>fs.existsSync(d)?fs.readdirSync(d).filter(f=>f.endsWith('.json')).sort().map(f=>({sym:f.replace('.json',''),bars:JSON.parse(fs.readFileSync(path.join(d,f),'utf8')).map(r=>({t:r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4],v:+r[5]}))})):[];
const ZONES=[['under -0.764',-1e9,-0.764],['-0.764 to -0.382',-0.764,-0.382],['-0.382 to basis',-0.382,0],['basis to +0.382',0,0.382],['+0.382 to +0.764',0.382,0.764],['above +0.764',0.764,1e9]];
function atr(b,n){const o=[null];let a=null;for(let i=1;i<b.length;i++){const t=Math.max(b[i].h-b[i].l,Math.abs(b[i].h-b[i-1].c),Math.abs(b[i].l-b[i-1].c));a=a==null?t:a+(t-a)/n;o[i]=i>=n?a:null}return o}
function run(c){
  const b=c.bars,n=b.length,F=M.fbb(b,LEN,MULT),R=M.crsiCalc(b.map(x=>x.c),CR,0),A=atr(b,14),sig=[],ctl=[];
  const k=(i,p)=>(p-F.basis[i])/F.dev[i];
  function trade(i){
    let j=i;for(let q=i-9;q<i;q++)if(b[q].l<b[j].l)j=q;
    if(!F.dev[j]||!A[i])return null;
    const e=b[i+1].o,stop=b[j].l-0.5*A[i];
    if(!(e>stop)||(e-stop)/e>0.25)return null;
    let x=null,px=0,stopped=false,hi=e,hiAt=i+1,top=-1e9;
    for(let q=i+1;q<n-1;q++){
      if(b[q].l<=stop){x=q;px=Math.min(b[q].o,stop);stopped=true;break}
      if(b[q].h>hi){hi=b[q].h;hiAt=q}
      if(F.dev[q])top=Math.max(top,k(q,b[q].h));
      const down=R.c[q-1]>R.ub[q-1]&&R.c[q]<=R.ub[q];
      if(down||q-i>=HOLD){x=q+1;px=b[q+1].o;break}
    }
    if(x==null)return null;
    return{sym:c.sym,t:b[i].t,x,r:(px*(1-COST))/(e*(1+COST))-1,z:k(j,b[j].l),stopped,rise:hi/e-1,days:(hiAt-i)/6,top};
  }
  let free=0,freeC=0;
  for(let i=LEN+40;i<n-2;i++){
    if(i>=free&&R.c[i-1]<R.db[i-1]&&R.c[i]>=R.db[i]){const t=trade(i);if(t){sig.push(t);free=t.x}}
    if(i%25===0&&i>=freeC){const t=trade(i);if(t){ctl.push(t);freeC=t.x}}
  }
  return{sig,ctl};
}
const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0;
const med=a=>{if(!a.length)return 0;const s=a.slice().sort((x,y)=>x-y);return s[s.length>>1]};
const pc=v=>(v>=0?'+':'')+(v*100).toFixed(2)+'%';
const cell=a=>(String(a.length).padStart(5)+' '+pc(avg(a.map(t=>t.r))).padStart(7)).padEnd(15);
module.exports=function(log){
  const gather=dir=>{const o={sig:[],ctl:[]};for(const c of load(path.join(__dirname,dir,'4h'))){if(c.sym==='BTCUSDT')continue;const r=run(c);o.sig.push(...r.sig);o.ctl.push(...r.ctl)}return o};
  const main=gather('data'),ex=gather('data-extra');
  if(!main.sig.length){log('no 4h data, nothing to test');return}
  const times=main.sig.map(t=>t.t).sort((a,b)=>a-b),cut=times[Math.floor(times.length*0.7)];
  const sets=(m,e)=>[m.filter(t=>t.t<cut),m.filter(t=>t.t>=cut),e];
  const C=sets(main.ctl,ex.ctl);
  log('===== FIB + cRSI TEST (4h) | FBB 249/2.75, cRSI 20 10 10 | after costs =====');
  log('new part starts '+new Date(cut).toISOString().slice(0,10)+' | columns: trades, average per trade');
  log('where the bottom was     OLD 70%        NEW 30%        EXTRA coins    verdict');
  const row=(name,S,judge)=>{
    const ok=S.every((a,i)=>a.length>=(i?30:100)&&avg(a.map(t=>t.r))>0&&avg(a.map(t=>t.r))>avg(C[i].map(t=>t.r)));
    log(name.padEnd(25)+S.map(cell).join('')+(judge?(ok?'PASS':'no'):''));
  };
  row('CONTROL (no signal)',C,false);
  row('ALL cRSI signals',sets(main.sig,ex.sig),true);
  const inZ=(a,z)=>a.filter(t=>t.z>z[1]&&t.z<=z[2]);
  for(const z of ZONES)row(z[0],sets(inZ(main.sig,z),inZ(ex.sig,z)),true);
  log('');
  log('HOW FAR IT ROSE (all coins; rise = highest price before the sell)');
  log('zone               trades  stopped  won  middle rise  days to high  highest band');
  const all=main.sig.concat(ex.sig);
  for(const z of ZONES){const a=inZ(all,z);if(!a.length){log(z[0].padEnd(19)+'     0');continue}
    const share=f=>(Math.round(100*a.filter(f).length/a.length)+'%').padStart(5);
    log(z[0].padEnd(19)+String(a.length).padStart(6)+'   '+share(t=>t.stopped)+'  '+share(t=>t.r>0)+'   '+pc(med(a.map(t=>t.rise))).padStart(8)+'     '+med(a.map(t=>t.days)).toFixed(1).padStart(6)+'        '+med(a.map(t=>t.top).filter(v=>v>-1e8)).toFixed(2));
  }
  log('');
  log('DOES A COIN REPEAT ITS HISTORY? best 10 coins in the OLD part, then the same coins in the NEW part');
  const by={};for(const t of all){const o=by[t.sym]||(by[t.sym]={old:[],neu:[]});(t.t<cut?o.old:o.neu).push(t.r)}
  const list=Object.entries(by).filter(([,o])=>o.old.length>=10&&o.neu.length>=5).map(([s,o])=>({s,a:avg(o.old),b:avg(o.neu),n:o.old.length,m:o.neu.length})).sort((x,y)=>y.a-x.a);
  const best=list.slice(0,10);
  for(const c of best)log('  '+c.s.padEnd(11)+'old '+pc(c.a).padStart(7)+' ('+c.n+')   new '+pc(c.b).padStart(7)+' ('+c.m+')');
  if(best.length)log('  best 10 in NEW: '+pc(avg(best.map(c=>c.b)))+' | all '+list.length+' coins in NEW: '+pc(avg(list.map(c=>c.b)))+' | best 10 still positive: '+best.filter(c=>c.b>0).length+'/'+best.length);
  log('PASS = positive and better than control in all three columns. Many rows tried, still-listed coins only: PASS means paper trade, not proven.');
};
if(require.main===module)module.exports(console.log);
