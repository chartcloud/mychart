/* Tests the exact buy-at-bottoms / sell-at-tops rules of the Pro button, after fees, one timeframe at a time.
     node tools/spot-backtest.js            every timeframe folder in tools/data (1h, 4h, 1d, 1w)
     node tools/spot-backtest.js --tf=4h    just one
   The first 70% of each market is "tuning", the last 30% is UNSEEN. Only unseen results can mark a timeframe PROVEN.
   Writes js/26-spot-results.js as { "<seconds per candle>": {...} } which the Pro panel reads. */
const fs=require('fs'),path=require('path'),SPOT=require('../js/25-spot.js');
const DIR=path.join(__dirname,'data'),tfArg=(process.argv.find(x=>x.startsWith('--tf='))||'').split('=')[1];
if(!fs.existsSync(DIR)){console.log('No data. Run: node tools/download.js');process.exit(1)}
const folders=fs.readdirSync(DIR,{withFileTypes:true}).filter(e=>e.isDirectory()&&(!tfArg||e.name===tfArg)).map(e=>e.name);
if(!folders.length){console.log('No data for that timeframe. Run: node tools/download.js');process.exit(1)}
const show=(l,a)=>{const s=SPOT.stats(a);console.log('  '+l.padEnd(14),s.n?`trades ${s.n} · winners ${s.win.toFixed(0)}% · average ${s.ret.toFixed(2)}% per trade after fees (${s.avgR.toFixed(2)} R)`:'no trades')};
let prev={};try{const m=fs.readFileSync(path.join(__dirname,'..','js','26-spot-results.js'),'utf8').match(/window\.SPOT_RESULTS=(\{.*\});/);if(m)prev=JSON.parse(m[1])}catch(e){}
const out=Object.assign({},prev);
for(const tfn of folders){
  const files=fs.readdirSync(path.join(DIR,tfn)).filter(f=>f.endsWith('.json')),tune=[],unseen=[],ALL=[];let tf=null,hold=[];
  console.log('\n== '+tfn+' ('+files.length+' markets)');
  for(const f of files){
    const bars=JSON.parse(fs.readFileSync(path.join(DIR,tfn,f),'utf8')).map(r=>({t:r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4],v:+r[5]}));
    ALL.push(bars);tf=Math.round((bars[bars.length-1].t-bars[bars.length-2].t)/1000);
    const R=SPOT.replay(bars,SPOT.optFor(bars)),cut=bars.length*.7;
    for(const t of R.trades)(t.i<cut?tune:unseen).push(t);
    const u=R.trades.filter(t=>t.i>=cut),m=u.reduce((s,t)=>s*(1+t.ret),1)-1,bh=bars[bars.length-1].c/bars[Math.floor(cut)].c-1;
    hold.push({s:f.replace('.json',''),m,bh});
    process.stdout.write('  '+f.replace('.json','').padEnd(9)+' unseen trades '+String(u.length).padEnd(4)+' system '+(100*m).toFixed(0)+'% vs buy&hold '+(100*bh).toFixed(0)+'%\n');
  }
  show('tuning (70%)',tune);show('UNSEEN (30%)',unseen);
  const s=SPOT.stats(unseen),beat=hold.filter(x=>x.m>x.bh).length;
  console.log('  Beat buy-and-hold on unseen data in '+beat+' of '+hold.length+' markets (the unseen part was mostly a crash, so this alone proves little)');
  console.log('  Made money (above 0%) on unseen data in '+hold.filter(x=>x.m>0).length+' of '+hold.length+' markets  <- the fairer test');
  console.log('  '+(s.n>=30&&s.low>0?'Result: PROVEN on unseen data':'Result: UNPROVEN'));
  /* compare rule variants: UNSEEN numbers only decide */
  const VAR=[['A original rules (before my changes)',{trail:1,pull:1,brk:1,lb:5,sa:.5,smin:1.5,smax:4.5,td:0,tr:3}],
    ['B original + bottom buys',{trail:1,pull:1,brk:1,bot:1,lb:5,sa:.5,smin:1.5,smax:4.5,td:0,tr:3}],
    ['C current (bottoms + wide stop + delayed trail)',SPOT.DEFAULT],
    ['D current without bottom buys',Object.assign({},SPOT.DEFAULT,{bot:0})],
    ['E current, trail 4 ATR',Object.assign({},SPOT.DEFAULT,{tr:4})],
    ['F current, stop 2 to 4 ATR',Object.assign({},SPOT.DEFAULT,{smin:2,smax:4})],
    ['G current, no delay on trail',Object.assign({},SPOT.DEFAULT,{td:0})],
    ['H no bottoms, stop 2 to 4 ATR, trail 4',Object.assign({},SPOT.DEFAULT,{bot:0,smin:2,smax:4,tr:4})],
    ['I D + only above 200 average',Object.assign({},SPOT.DEFAULT,{bot:0,reg:1})],
    ['J C + only above 200 average',Object.assign({},SPOT.DEFAULT,{reg:1})],
    ['K D + sell under 50 average',Object.assign({},SPOT.DEFAULT,{bot:0,xe:1})],
    ['L D + breakouts need volume',Object.assign({},SPOT.DEFAULT,{bot:0,vol:1})],
    ['M D + 200 average + sell under 50',Object.assign({},SPOT.DEFAULT,{bot:0,reg:1,xe:1})],
    ['N D + 200 avg + 50 sell + volume',Object.assign({},SPOT.DEFAULT,{bot:0,reg:1,xe:1,vol:1})],
    ['O M + sell needs 2 closes under 50',Object.assign({},SPOT.BEST,{x2:1})],
    ['P M + wait 10 candles after a sell',Object.assign({},SPOT.BEST,{cool:10})],
    ['Q M + no buy far above 20 average',Object.assign({},SPOT.BEST,{ext:2})],
    ['R M + buy lows',Object.assign({},SPOT.BEST,{low:1})],
    ['S M + all four fixes',Object.assign({},SPOT.BEST,{x2:1,cool:10,ext:2,low:1})],
    ['T M + buy the dip only',Object.assign({},SPOT.BEST,{brk:0})],
    ['U M + sell half at 4 ATR profit',Object.assign({},SPOT.BEST,{tp:4})],
    ['V M + dip only + sell half',Object.assign({},SPOT.BEST,{brk:0,tp:4})],
    ['W M + skip chop (ADX over 20)',Object.assign({},SPOT.BEST,{adx:20})],
    ['X M + sell on 20-candle low (no 50 sell)',Object.assign({},SPOT.BEST,{dx:20})],
    ['WX M + ADX 20 + 20-candle low sell',Object.assign({},SPOT.BEST,{adx:20,dx:20})],
    ['Y buy bottoms, sell tops (RSI 70 / 20 high)',Object.assign({},SPOT.DEFAULT,{mr:1,brk:0,pull:0})],
    ['Z Y + only above 200 average',Object.assign({},SPOT.DEFAULT,{mr:1,brk:0,pull:0,reg:1})]];
  /* cross-market gates. breadth = share of coins above their 200 average at that time. rs = this coin's 90-day gain ranks in the top third of all coins */
  const PP=ALL.map(b=>SPOT.replay(b,SPOT.BEST).P),IDX=ALL.map(b=>{const m=new Map();b.forEach((r,i)=>m.set(r.t,i));return m}),LB=Math.round(90*86400/tf);
  const breadth=t=>{let a=0,n=0;ALL.forEach((b,c)=>{const i=IDX[c].get(t);if(i!=null&&i>=200){n++;if(b[i].c>PP[c].E200[i])a++}});return n>=10?a/n:1};
  const rsOK=c=>t=>{const i=IDX[c].get(t);if(i==null||i<LB)return false;const me=ALL[c][i].c/ALL[c][i-LB].c;let hi=0,n=0;ALL.forEach((b,k)=>{const j=IDX[k].get(t);if(j!=null&&j>=LB){n++;if(b[j].c/b[j-LB].c>me)hi++}});return n<6||hi<n/3};
  const gate=(o,br,rs)=>c=>Object.assign({},o,{btc:t=>(!br||breadth(t)>.5)&&(!rs||rsOK(c)(t))});
  VAR.push(['AA M + only when over half of coins above 200 avg',gate(SPOT.BEST,1,0)],
    ['AB M + only top-third coins by 90-day gain',gate(SPOT.BEST,0,1)],
    ['AC M + both',gate(SPOT.BEST,1,1)],
    ['AD W (skip chop) + both',gate(Object.assign({},SPOT.BEST,{adx:20}),1,1)]);
  /* the bigger-timeframe filter: buy only while the next bigger timeframe (30m/1h -> 4h, 4h -> 1d, 1d -> 1w) is also in an uptrend */
  VAR.push(['AE W + bigger timeframe up',Object.assign({},SPOT.LIVE,{htf:1})],
    ['AF W + ADX over 25',Object.assign({},SPOT.LIVE,{adx:25})],
    ['AG W + bigger timeframe + ADX 25',Object.assign({},SPOT.LIVE,{htf:1,adx:25})],
    ['AH W + bigger timeframe + 20-candle low sell',Object.assign({},SPOT.LIVE,{htf:1,dx:20})]);
  /* new ideas, each added on top of W. A line ends with  << beats W  only when it beats W on BOTH the tuning and the unseen part */
  VAR.push(['AI W + 200 average rising',Object.assign({},SPOT.LIVE,{s200:1})],
    ['AJ W + price above its level 60 days ago',Object.assign({},SPOT.LIVE,{mom:60})],
    ['AK W + RSI between 50 and 75',Object.assign({},SPOT.LIVE,{rb:1})],
    ['AL W + ADX rising',Object.assign({},SPOT.LIVE,{ar:1})],
    ['AM W + stop to buy price after 3 ATR profit',Object.assign({},SPOT.LIVE,{be:3})],
    ['AN W + skip volatility spikes (1.5x normal)',Object.assign({},SPOT.LIVE,{vx:1.5})],
    ['AO W + 200 rising + ADX rising',Object.assign({},SPOT.LIVE,{s200:1,ar:1})],
    ['AP W + 200 rising + RSI 50 to 75',Object.assign({},SPOT.LIVE,{s200:1,rb:1})]);
  console.log('  -- variants (unseen 30%)  trades | winners | avg per trade | markets beating hold-nothing(>0) | same rules on the tuning 70%');
  let ref=null;
  for(const [nm,o] of VAR){const U=[],TU=[];let pos=0;
    for(let ci=0;ci<ALL.length;ci++){const bars=ALL[ci],cut=bars.length*.7,all=SPOT.replay(bars,typeof o==='function'?o(ci):o).trades,tr=all.filter(t=>t.i>=cut);TU.push(...all.filter(t=>t.i<cut));U.push(...tr);if(tr.reduce((x,t)=>x*(1+t.ret),1)>1)pos++}
    const st=SPOT.stats(U),tu=TU.length?SPOT.stats(TU).ret:null;if(nm.startsWith('W '))ref={u:st.ret,t:tu};
    const better=ref&&!nm.startsWith('W ')&&/^A[I-Z]/.test(nm)&&st.n>=60&&st.ret>ref.u&&tu>ref.t;
    console.log('  '+nm.padEnd(50),String(st.n||0).padStart(5),(st.n?st.win.toFixed(0):'-').padStart(4)+'%',(st.n?st.ret.toFixed(2):'-').padStart(7)+'%',pos+'/'+ALL.length,'   tuning '+(tu==null?'-':tu.toFixed(2)+'%'),better?'  << beats W':'')}
  /* ================= PROOF + NEW IDEAS ================= */
  const XDIR=path.join(__dirname,'data-extra',tfn),XALL=[];
  if(fs.existsSync(XDIR))for(const f of fs.readdirSync(XDIR).filter(f=>f.endsWith('.json')))XALL.push(JSON.parse(fs.readFileSync(path.join(XDIR,f),'utf8')).map(r=>({t:r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4],v:+r[5]})));
  const FEE=SPOT.FEE,CURR=b=>SPOT.optFor(b),OLD=b=>SPOT.LIVE;
  const runSet=(list,mk,cutF)=>{const U=[],TU=[];let pos=0;for(const bars of list){const cut=bars.length*cutF,all=SPOT.replay(bars,mk(bars)).trades,u=all.filter(t=>t.i>=cut);U.push(...u);TU.push(...all.filter(t=>t.i<cut));if(u.reduce((x,t)=>x*(1+t.ret),1)>1)pos++}return{U,TU,pos}};
  /* the simplest rule there is: own it only while price is above its 200 average */
  const base200=(list,cutF)=>{const U=[];for(const b of list){let e=b[0].c,T=null;const cut=b.length*cutF;for(let i=1;i<b.length;i++){e+=(b[i].c-e)*2/201;if(i<200)continue;
    if(!T&&b[i].c>e)T=b[i].c;else if(T&&b[i].c<e){if(i>=cut)U.push({ret:(b[i].c*(1-FEE)-T*(1+FEE))/(T*(1+FEE)),R:0});T=null}}}return U};
  const fmt=(a)=>{const s=SPOT.stats(a);return s.n?String(s.n).padStart(5)+' trades  '+s.win.toFixed(0).padStart(3)+'% won  '+(s.ret>=0?'+':'')+s.ret.toFixed(2)+'% per trade':'    0 trades'};
  console.log('\n  ===== PROOF TEST ('+tfn+') =====');
  const years=(list,mk)=>{const Y={};for(const bars of list)for(const t of SPOT.replay(bars,mk(bars)).trades)(Y[new Date(t.t0).getUTCFullYear()]=Y[new Date(t.t0).getUTCFullYear()]||[]).push(t);return Y};
  const Yc=years(ALL,CURR),Yo=years(ALL,OLD);
  console.log('  1) Year by year, all '+ALL.length+' coins, whole history (a real edge should not live in one year only):');
  for(const y of Object.keys(Object.assign({},Yc,Yo)).sort())console.log('     '+y+'   current: '+fmt(Yc[y]||[])+'   | old: '+fmt(Yo[y]||[]));
  if(XALL.length){
    const xc=runSet(XALL,CURR,0),xo=runSet(XALL,OLD,0);
    console.log('  2) '+XALL.length+' coins never used for tuning, whole history is unseen:');
    console.log('     current rules      '+fmt(xc.U)+'   profitable coins '+xc.pos+'/'+XALL.length);
    console.log('     old rules          '+fmt(xo.U)+'   profitable coins '+xo.pos+'/'+XALL.length);
    console.log('     only above 200 avg '+fmt(base200(XALL,0))+'   (the simple rule to beat)');
  }else console.log('  2) no extra coins downloaded');
  console.log('     simple rule on the 28 coins, unseen 30%: '+fmt(base200(ALL,.7)));
  /* new ideas, added on top of the CURRENT rules. 'robust' = beats the current rules on the unseen 30%, the tuning 70% AND the extra coins */
  console.log('\n  ===== NEW IDEAS on top of the current rules ('+tfn+') =====');
  console.log('  idea                                          | 28 coins unseen 30%               | tuning 70% | extra coins (all unseen)');
  const IDEAS=[['current rules (reference)',{}],['+ ADX rising and 60-day level',{ar:1,mom:60}],['ADX rising over 3 candles',{ar:3}],['ADX rising over 10 candles',{ar:10}],['30-day level instead of 60',{mom:30}],['90-day level instead of 60',{mom:90}],['+ skip volatility spikes',{vx:1.5}],['+ 200 average rising',{s200:1}],['+ stop to buy price after 3 ATR',{be:3}],['+ wait 10 candles after a sell',{cool:10}],['ADX over 15 instead of 20',{adx:15}],['ADX over 25 instead of 20',{adx:25}],['+ sell on 20-candle low',{dx:20}]];
  let rf=null;
  for(const [nm,ex] of IDEAS){const mk=b=>Object.assign({},SPOT.optFor(b),ex),m=runSet(ALL,mk,.7),x=XALL.length?runSet(XALL,mk,0):null,su=SPOT.stats(m.U),st=m.TU.length?SPOT.stats(m.TU).ret:null,sx=x?SPOT.stats(x.U):null;
    if(!rf)rf={u:su.ret,t:st,x:sx?sx.ret:null};
    const ok=rf&&nm.indexOf('reference')<0&&su.n>=60&&su.ret>rf.u&&st>=rf.t&&(!sx||sx.ret>rf.x);
    console.log('  '+nm.padEnd(46),'|',String(su.n||0).padStart(4),'trades',(su.n?su.ret.toFixed(2):'-').padStart(6)+'%',(m.pos+'/'+ALL.length).padStart(6),'|',(st==null?'-':st.toFixed(2)+'%').padStart(8),'|',sx&&sx.n?String(sx.n).padStart(5)+' trades '+sx.ret.toFixed(2).padStart(6)+'% '+x.pos+'/'+XALL.length:'-',ok?'  << robust':'')}
  try{require('./research.js')(SPOT,tfn,ALL,XALL,console.log)}catch(e){console.log('  walk-forward failed:',e.message)}
  out[tf]=Object.assign({built:new Date().toISOString().slice(0,10),tf,markets:files.length},s);
}
fs.writeFileSync(path.join(__dirname,'..','js','26-spot-results.js'),'/* generated by tools/spot-backtest.js (unseen data only) */\nwindow.SPOT_RESULTS='+JSON.stringify(out)+';\n');
console.log('\nWrote js/26-spot-results.js  (upload it with the other files)');
/* portfolio test (one account, all coins together): see tools/portfolio.js */
try{require('./portfolio.js')(SPOT,console.log).catch(e=>console.log('portfolio test failed:',e.message)).then(()=>require('./bounce.js')(SPOT,console.log)).catch(e=>console.log('bounce test failed:',e.message))}catch(e){console.log('portfolio test failed:',e.message)}
/* bounce test (4h: confirmed bottom, then sell the bounce in steps): see tools/bounce.js - runs after the portfolio test */
