"use strict";
/* Walk-forward research: the computer picks the best settings using ONLY the past, then is graded on the next, unseen period. Repeat, sliding forward.
   Called by tools/spot-backtest.js for each timeframe, so the normal Backtest button prints it. */
module.exports=function(SPOT,tfn,MAIN,EXTRA,log){
  const ALL=MAIN.concat(EXTRA),caches=ALL.map(()=>({})),FEE=SPOT.FEE;
  const MON=tfn==='1d'?12:6,TRAIN=tfn==='1d'?36:12;   /* test window length and the first training length, in months */
  const SLIP=0.10;                                     /* extra cost in %, for slippage / spread on a round trip */
  const grid=[];for(const adx of[15,20,25])for(const ar of[0,1,3])for(const mom of[0,30,60])for(const tr of[3,4])grid.push({adx,ar,mom,tr});
  const optOf=g=>{const o=Object.assign({},SPOT.LIVE,{adx:g.adx,tr:g.tr});if(g.ar)o.ar=g.ar;if(g.mom)o.mom=g.mom;return o};
  const label=g=>'ADX>'+g.adx+(g.ar?' rising'+(g.ar>1?g.ar:5):'')+(g.mom?' '+g.mom+'d-level':'')+' trail'+g.tr;
  const run=mk=>{const o=[];ALL.forEach((b,ci)=>{for(const t of SPOT.replay(b,mk(b),caches[ci]).trades)o.push({t:t.t0,r:t.ret})});return o};
  const base200=()=>{const o=[];for(const b of ALL){let e=b[0].c,T=null;for(let i=1;i<b.length;i++){e+=(b[i].c-e)*2/201;if(i<200)continue;
    if(!T&&b[i].c>e)T={p:b[i].c,t:b[i].t};else if(T&&b[i].c<e){o.push({t:T.t,r:(b[i].c*(1-FEE)-T.p*(1+FEE))/(T.p*(1+FEE))});T=null}}}return o};
  const T=grid.map(g=>run(()=>optOf(g))),CUR=run(SPOT.optFor),OLD=run(()=>SPOT.LIVE),B200=base200();
  const mean=a=>a.length?a.reduce((s,x)=>s+x.r,0)/a.length:0;
  const score=a=>{const n=a.length;if(n<50)return-9;const m=mean(a),sd=Math.sqrt(a.reduce((s,x)=>s+(x.r-m)**2,0)/Math.max(1,n-1));return m-sd/Math.sqrt(n)};   /* average minus its uncertainty: rewards steady results, not lucky ones */
  let tmin=Infinity,tmax=0;for(const b of ALL){if(b[0].t<tmin)tmin=b[0].t;if(b[b.length-1].t>tmax)tmax=b[b.length-1].t}
  const addM=(t,m)=>{const d=new Date(t);d.setUTCMonth(d.getUTCMonth()+m);return d.getTime()};
  const folds=[];for(let s=addM(tmin,TRAIN);s<tmax;s=addM(s,MON))folds.push({s,e:addM(s,MON)});
  const pc=x=>(x>=0?'+':'')+(100*x).toFixed(2)+'%',inW=(a,f)=>a.filter(x=>x.t>=f.s&&x.t<f.e);
  const WF=[],C=[],O=[],B=[],pick={};
  log('\n  ===== WALK-FORWARD ('+tfn+'): settings chosen by the computer from the PAST only, graded on the NEXT period =====');
  log('  '+ALL.length+' coins ('+MAIN.length+' main + '+EXTRA.length+' extra), '+grid.length+' setting combinations, test windows of '+MON+' months');
  log('  period       chosen settings                           train avg | test trades  test avg | current rules | old rules');
  for(const f of folds){
    let best=-1,bs=-9;T.forEach((a,k)=>{const s=score(a.filter(x=>x.t<f.s));if(s>bs){bs=s;best=k}});
    if(best<0)continue;
    const tr=T[best].filter(x=>x.t<f.s),te=inW(T[best],f),c=inW(CUR,f),o=inW(OLD,f);
    WF.push(...te);C.push(...c);O.push(...o);B.push(...inW(B200,f));pick[label(grid[best])]=(pick[label(grid[best])]||0)+1;
    log('  '+new Date(f.s).toISOString().slice(0,7)+'      '+label(grid[best]).padEnd(40)+pc(mean(tr)).padStart(8)+' | '+String(te.length).padStart(6)+'      '+pc(mean(te)).padStart(8)+' | '+pc(mean(c)).padStart(8)+' ('+c.length+') | '+pc(mean(o)).padStart(8)+' ('+o.length+')');
  }
  /* chance the result is luck: resample whole quarters (trades of one quarter move together), 3000 times */
  const luck=a=>{if(a.length<20)return null;const G={};for(const x of a){const d=new Date(x.t),k=d.getUTCFullYear()*4+(d.getUTCMonth()/3|0);(G[k]=G[k]||[]).push(x.r)}
    const ks=Object.keys(G),S=ks.map(k=>G[k].reduce((s,v)=>s+v,0)),N=ks.map(k=>G[k].length);let seed=12345,bad=0;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
    for(let it=0;it<3000;it++){let s=0,n=0;for(let j=0;j<ks.length;j++){const q=rnd()*ks.length|0;s+=S[q];n+=N[q]}if(s/n<=0)bad++}return bad/3000};
  const row=(nm,a)=>log('  '+nm.padEnd(34)+String(a.length).padStart(6)+' trades   '+pc(mean(a)).padStart(8)+' per trade   after extra slippage '+pc(mean(a)-SLIP/100).padStart(8)+'   chance it is luck: '+(luck(a)==null?'-':(100*luck(a)).toFixed(0)+'%'));
  log('\n  TOTAL over all test periods (the only numbers that count):');
  row('computer-tuned (walk-forward)',WF);row('current rules in the app',C);row('old rules',O);row('simple: above 200 average',B);
  const top=Object.entries(pick).sort((a,b)=>b[1]-a[1]).slice(0,3);
  log('  Settings chosen most often: '+top.map(x=>x[0]+' ('+x[1]+'x)').join(' ; ')+'\n  If the tuned line beats the current rules AND its luck chance is low, the most-chosen settings are worth using. If not, there is nothing better to find with these ideas.');
};
