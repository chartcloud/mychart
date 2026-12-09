"use strict";
/* BOUNCE TEST (4h): "buy a confirmed bottom after a sharp drop, then sell the bounce in steps". Never touches the app.
   Runs at the end of tools/spot-backtest.js (the normal Backtest button), or:  node tools/bounce.js
   Everything is fixed BEFORE running (no searching for the best number). Long only, small coins (Bitcoin is used only as a filter).
   ENTRY (a bar closes and all of these are true, buy at the NEXT open):
     drop     within the last 6 candles the close was far under the 20 average (measured in ATR)
     volume   (variant A) within the last 6 candles one candle had at least 2x the normal volume (capitulation)
     confirm  this candle closes above the previous candle's high AND does not make a new low (the swing low holds)
     room     the 20 average is still at least 1% above the buy price (there is something to bounce toward)
   Entry variants:   Z control: no drop needed (any confirming candle)   C drop 1.5 ATR   B drop 2.5 ATR   A drop 2.5 ATR + volume spike   D = A + Bitcoin over its 200-day average
   STOP: under the swing low minus half an ATR (1% to 25% away).   Buy only if no trade is open in that coin, 6 candles pause after a sell.
   EXIT variants:
     X1 in steps   1/3 at the 20 average, 1/3 at the last swing high before the drop, last 1/3 rides a 3 ATR trailing stop (stop moves to the buy price after step 1)
     X2 all at the 20 average     X3 all at the swing high     X4 only the 3 ATR trailing stop     X5 no target: hold 7 days (control)
     Every exit also ends after 7 days (42 candles). If stop and target are both touched in one candle, the stop counts (worst case).
   Honest fills: 0.1% fee + 0.1% slippage per side, buy at the next open. Averages are per trade after all costs.
   Per-trade test (like the first backtests), not an account simulation. Needs tools/data/4h (and tools/data-extra/4h for the 24 coins never used). */
const fs=require('fs'),path=require('path');
const SLIP=0.001,FEE=0.001,HOLD=42,WIN=6,PAUSE=6;
const rows=a=>a.map(r=>({t:r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4],v:+r[5]}));
const load=dir=>fs.existsSync(dir)?fs.readdirSync(dir).filter(f=>f.endsWith('.json')).sort().map(f=>({sym:f.replace('.json',''),bars:rows(JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')))})):[];
const yearOf=t=>new Date(t).getUTCFullYear(),monOf=t=>{const d=new Date(t);return d.getUTCFullYear()*12+d.getUTCMonth()};
function emaA(a,n){const o=new Array(a.length).fill(null),k=2/(n+1);let e=null;for(let i=0;i<a.length;i++){e=e==null?a[i]:e+(a[i]-e)*k;if(i>=n-1)o[i]=e}return o}
function atrA(b,n){const o=new Array(b.length).fill(null);let a=null;for(let i=1;i<b.length;i++){const tr=Math.max(b[i].h-b[i].l,Math.abs(b[i].h-b[i-1].c),Math.abs(b[i].l-b[i-1].c));a=a==null?tr:a+(tr-a)/n;if(i>=n)o[i]=a}return o}
const ENTRIES=[['Z control: no drop needed',{drop:0,vol:0}],['C drop 1.5 ATR',{drop:1.5,vol:0}],['B drop 2.5 ATR',{drop:2.5,vol:0}],['A drop 2.5 ATR + volume 2x',{drop:2.5,vol:2}],['D  A + Bitcoin over 200 avg',{drop:2.5,vol:2,btc:1}]];
const EXITS=[['X1 in steps (1/3, 1/3, trail)','steps'],['X2 all at 20 average','t1'],['X3 all at swing high','t2'],['X4 trailing stop only','trail'],['X5 hold 7 days (control)','time']];
/* every possible signal of one coin, with the numbers the exits need (entry variants just filter these) */
function signals(c,btcUp){
  const b=c.bars,n=b.length,E=emaA(b.map(x=>x.c),20),A=atrA(b,14),out=[];
  const vs=new Array(n).fill(null);{let s=0;for(let i=0;i<n;i++){s+=b[i].v;if(i>=20){s-=b[i-20].v;vs[i]=s/20}}}   /* average volume of the 20 candles BEFORE or at i-1 (shifted below) */
  for(let i=40;i<n-2;i++){
    if(E[i]==null||A[i]==null)continue;
    let L=Infinity,st=0,vm=0,hh=0;
    for(let k=i-WIN;k<i;k++){
      if(b[k].l<L)L=b[k].l;
      if(E[k]!=null&&A[k]){const s=(E[k]-b[k].c)/A[k];if(s>st)st=s}
      if(vs[k-1]){const r=b[k].v/vs[k-1];if(r>vm)vm=r}
    }
    for(let k=i-36;k<i;k++)if(b[k].h>hh)hh=b[k].h;
    if(!(b[i].c>b[i-1].h&&b[i].l>=L))continue;        /* confirm: closes above the previous high, swing low holds */
    const e=i+1,op=b[e].o;
    if(!(E[i]>=op*1.01))continue;                        /* room to bounce */
    let stop=L-.5*A[i];const d0=(op-stop)/op;if(d0>.25||d0<=0)continue;if(d0<.01)stop=op*.99;
    const T1=E[i],T2=Math.max(hh,T1+A[i]);
    out.push({i,e,t:b[e].t,stop,T1,T2,atr:A[i],drop:st,vol:vm,up:btcUp?btcUp(b[i].t):true});
  }
  return out;
}
/* walk one trade candle by candle; returns {ret,R,x:'stop'|'time'|'t1'|'t2'|'end', hit1,hit2} */
function walk(b,s,mode){
  const ent=b[s.e].o*(1+SLIP),cost=ent*(1+FEE),cut=1-SLIP-FEE;let stop=s.stop,rem=1,pro=0,hit1=false,hit2=false,hh=b[s.e].h,why='time',endK=s.e;
  const sell=(w,px)=>{pro+=w*px*cut;rem-=w};
  for(let k=s.e;k<=s.e+HOLD;k++){
    if(k>=b.length){sell(rem,b[b.length-1].c);why='end';break}
    const x=b[k];endK=k;
    if(k===s.e+HOLD){sell(rem,x.o);why='time';break}
    if(mode==='trail'){const tr=hh-3*s.atr;if(tr>stop)stop=tr}
    if(x.l<=stop){sell(rem,Math.min(stop,x.o));why='stop';break}
    if(mode==='steps'){
      if(!hit1&&x.h>=s.T1){sell(1/3,Math.max(s.T1,x.o));hit1=true;if(ent>stop)stop=ent}
      if(hit1&&!hit2&&x.h>=s.T2){sell(1/3,Math.max(s.T2,x.o));hit2=true}
      if(hit2){const tr=hh-3*s.atr;if(tr>stop)stop=tr}
    }else if(mode==='t1'){if(x.h>=s.T1){sell(rem,Math.max(s.T1,x.o));hit1=true;why='t1';break}}
    else if(mode==='t2'){if(x.h>=s.T2){sell(rem,Math.max(s.T2,x.o));hit2=true;why='t2';break}}
    if(x.h>hh)hh=x.h;
    if(x.h>=s.T1)hit1=true;if(x.h>=s.T2)hit2=true;
  }
  const ret=pro/cost-1,d=(b[s.e].o-s.stop)/b[s.e].o;
  return{ret,R:ret/Math.max(d,.01),why,hit1,hit2,endK};
}
function luck(T){                                  /* chance the average trade is not above 0, resampling whole months (trades in one month are not independent) */
  const M=new Map();for(const t of T){const m=monOf(t.t);if(!M.has(m))M.set(m,[0,0]);const q=M.get(m);q[0]+=t.ret;q[1]++}
  const A=[...M.values()];if(A.length<12)return null;let seed=777,p=0;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(let it=0;it<2000;it++){let s=0,n=0;for(let j=0;j<A.length;j++){const q=A[rnd()*A.length|0];s+=q[0];n+=q[1]}if(s/n<=0)p++}
  return p/2000;
}
const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null,pct=x=>x==null?'-':(100*x).toFixed(2)+'%';
function runOne(coins,sig,ef,mode){
  const T=[];
  for(const c of coins){
    const b=c.bars,cut70=b[Math.floor(b.length*.7)].t;let free=0;
    for(const s of sig.get(c.sym)){
      if(s.i<free||!ef(s))continue;
      const r=walk(b,s,mode);T.push(Object.assign({sym:c.sym,t:s.t,late:s.t>=cut70,x:c.x},r));
      free=r.endK+PAUSE;                                /* one trade at a time per coin, then a short pause */
    }
  }
  return T;
}
module.exports=async function(SPOT,log){
  log('\n\n################ BOUNCE TEST 4h (buy a confirmed bottom, sell the bounce in steps) ################');
  const dm=path.join(__dirname,'data','4h'),dx=path.join(__dirname,'data-extra','4h');
  const main=load(dm),extra=load(dx);
  if(!main.length){log('  no 4h data, skipped');return}
  const BT=main.find(c=>c.sym==='BTCUSDT');let btcUp=null;
  if(BT){const E=emaA(BT.bars.map(x=>x.c),1200),m=new Map(BT.bars.map((x,i)=>[x.t,E[i]!=null&&x.c>E[i]]));btcUp=t=>m.get(t)===true}
  const coins=main.filter(c=>c.sym!=='BTCUSDT').map(c=>Object.assign(c,{x:false})).concat(extra.map(c=>Object.assign(c,{x:true})));
  const sig=new Map();for(const c of coins)sig.set(c.sym,signals(c,btcUp));
  log('  '+coins.filter(c=>!c.x).length+' main coins + '+coins.filter(c=>c.x).length+' extra coins (never used before). Nothing here was tuned: every rule was fixed before the run.');
  log('  avg = average per trade after fees and slippage. "late 30%" = the newest 30% of each coin. luck = chance the average is not above 0 (low is good).');
  log('\n  entry                          exit                           | all coins: trades  win   avg      R    luck | first 70%   late 30% | 24 extra coins');
  const keep={};
  for(const [en,ec] of ENTRIES){
    const ef=s=>s.drop>=ec.drop&&(!ec.vol||s.vol>=ec.vol)&&(!ec.btc||s.up);
    for(const [xn,mode] of EXITS){
      const T=runOne(coins,sig,ef,mode),late=T.filter(t=>t.late),early=T.filter(t=>!t.late&&!t.x),ex=T.filter(t=>t.x);
      const a=avg(T.map(t=>t.ret)),lk=T.length>=30?luck(T):null;
      keep[en[0]+mode]={T,a,late:avg(late.map(t=>t.ret)),ex:avg(ex.map(t=>t.ret)),lk};
      log('  '+en.padEnd(30),xn.padEnd(30),'|',String(T.length).padStart(15),(T.length?Math.round(100*T.filter(t=>t.ret>0).length/T.length)+'%':'-').padStart(5),pct(a).padStart(8),(T.length?avg(T.map(t=>t.R)).toFixed(2):'-').padStart(6),(lk==null?'-':Math.round(lk*100)+'%').padStart(5),'|',pct(avg(early.map(t=>t.ret))).padStart(8),pct(avg(late.map(t=>t.ret))).padStart(10),'|',ex.length?String(ex.length).padStart(5)+' trades '+pct(avg(ex.map(t=>t.ret))):'-');
    }
  }
  /* what actually happens after the confirmed bottom (variant A, in steps) */
  const KA=keep['Asteps'];
  if(KA&&KA.T.length){
    const T=KA.T,n=T.length,f=w=>Math.round(100*T.filter(t=>t.why===w).length/n)+'%';
    log('\n  What happens after a confirmed bottom (A, in steps, '+n+' trades):');
    log('   reached the 20 average: '+Math.round(100*T.filter(t=>t.hit1).length/n)+'%   reached the swing high: '+Math.round(100*T.filter(t=>t.hit2).length/n)+'%   stopped out: '+f('stop')+'   ended by the 7-day limit: '+f('time'));
    const rs=T.map(t=>t.ret).sort((a,b)=>a-b);log('   best 10% of trades gain at least '+pct(rs[Math.floor(n*.9)])+', worst 10% lose '+pct(rs[Math.floor(n*.1)])+', middle trade '+pct(rs[Math.floor(n*.5)]));
    log('\n  Year by year (A, in steps  |  Z control, in steps):');
    const Z=keep['Zsteps'].T;
    for(const y of [...new Set(T.concat(Z).map(t=>yearOf(t.t)))].sort()){const a=T.filter(t=>yearOf(t.t)===y),z=Z.filter(t=>yearOf(t.t)===y);
      log('   '+y+'   A: '+String(a.length).padStart(4)+' trades '+pct(avg(a.map(t=>t.ret))).padStart(8)+'   |   Z: '+String(z.length).padStart(5)+' trades '+pct(avg(z.map(t=>t.ret))).padStart(8))}
  }
  /* verdict, rule fixed in advance: needs to be positive on the newest 30%, on the 24 extra coins, low luck, and clearly better than the control with the same exit */
  log('\n  == VERDICT (fixed rule: late 30% > 0, extra coins > 0, luck <= 10%, and at least +0.5% better than control Z with the same exit)');
  for(const [en] of ENTRIES.slice(1))for(const [xn,mode] of EXITS){
    const k=keep[en[0]+mode],z=keep['Z'+mode];if(!k||!z||k.T.length<100)continue;
    const ok=k.late>0&&k.ex>0&&k.lk!=null&&k.lk<=.10&&k.a>z.a+.005;
    if(ok)log('   WORTH A LOOK: '+en+' + '+xn+'  (avg '+pct(k.a)+', control '+pct(z.a)+', luck '+Math.round(k.lk*100)+'%)');
  }
  const any=ENTRIES.slice(1).some(([en])=>EXITS.some(([xn,mode])=>{const k=keep[en[0]+mode],z=keep['Z'+mode];return k&&z&&k.T.length>=100&&k.late>0&&k.ex>0&&k.lk!=null&&k.lk<=.10&&k.a>z.a+.005}));
  if(!any)log('   none passed: buying confirmed bottoms did not beat the control in a way that holds on new data. (Still a per-trade test, not an account simulation.)');
  log('   Note: coins are the ones still listed today (survivorship), and the same data was used for many comparisons above, so a pass means "paper trade it", not "proven".');
};
if(require.main===module)module.exports(null,console.log).catch(e=>console.log('bounce test failed:',e.message));
