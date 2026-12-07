/* Walk-forward test of the Elliott counter + calibration builder.
   1) node tools/download.js          (once, gets the data)
   2) node tools/backtest.js          (tests every file in tools/data, writes js/23-calibration.js)
   Optional: node tools/backtest.js a.json b.json   (use your own files instead)
   Every prediction uses only candles up to that moment, then is scored on what price did next. */
const fs=require('fs'),path=require('path'),EWE=require('../js/22-elliott-auto.js');
const rsiCalc=new Function(fs.readFileSync(path.join(__dirname,'..','js','05-indicator-math.js'),'utf8')+';return rsiCalc')();
/* same inputs as the app's countEW(): RSI, higher timeframe, visible span, log scale (add --log if you chart in log) */
const LOG=process.argv.includes('--log'),VIEW=182,CUTAT=.7,NR=30;
function count(b){
  const iv=b[b.length-1].t-b[b.length-2].t,hb=EWE.htf(b,EWE.hk(iv));let ht=null;
  if(hb.length>=80){const t=EWE.run(hb,{log:LOG,rsi:rsiCalc(hb,14)}).counts[0];if(t)ht={dir:t.dir,score:t.score,next:t.next.curDir}}
  return EWE.run(b,{log:LOG,rsi:rsiCalc(b,14),span:VIEW*1.3,htf:ht});
}
let seed=1;const rand=()=>(seed=(seed*48271)%2147483647)/2147483647;
function race(bars,i,tgt,inv,dir){const cur=bars[i].c;let hT=null,hI=null;
  for(let j=i+1;j<Math.min(bars.length,i+49);j++){const b=bars[j];
    if(hT==null&&(dir>0?b.h>=tgt:b.l<=tgt))hT=j;
    if(hI==null&&inv!=null&&(inv<cur?b.l<=inv:b.h>=inv))hI=j}   /* the count dies when price reaches its invalid level (it sits on one side of price) */
  return hT!=null&&(hI==null||hT<hI)?1:0}
const H=12,WIN=1000,DIR=path.join(__dirname,'data'),arg=k=>{const a=process.argv.find(x=>x.startsWith('--'+k+'='));return a?a.split('=')[1]:null};
const MAXP=+(arg('max')||400),TF=arg('tf');   /* --tf=4h only that timeframe; --max=N predictions per market (default 400, spread over the whole history) */
const walk=d=>fs.existsSync(d)?fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):e.name.endsWith('.json')?[path.join(d,e.name)]:[]):[];
let files=process.argv.slice(2).filter(a=>!a.startsWith('--'));
if(!files.length)files=walk(TF?path.join(DIR,TF):DIR);
if(!files.length){console.log('No data. Run: node tools/download.js');process.exit(1)}
const rows=[],markets=[];let tried=0,got=0;
for(const f of files){
  const bars=JSON.parse(fs.readFileSync(f,'utf8')).map(r=>({t:r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4],v:+r[5]}));
  markets.push(path.relative(DIR,f).replace(/\.json$/,''));
  const A=[],cut=Math.floor(bars.length*CUTAT);let at=0;
  for(let i=0;i<bars.length;i++){const q=i?bars[i-1].c:bars[i].c,x=Math.max(bars[i].h-bars[i].l,Math.abs(bars[i].h-q),Math.abs(bars[i].l-q));at=i<14?(at*i+x)/(i+1):(at*13+x)/14;A[i]=at}
  const STEP=Math.max(3,Math.ceil((bars.length-H-250)/MAXP));
  for(let i=250;i<bars.length-H;i+=STEP){
    tried++;
    let r;try{r=count(bars.slice(Math.max(0,i+1-WIN),i+1))}catch(e){continue}
    const c=r.counts&&r.counts[0],nx=c&&c.next;if(!nx||!nx.legs.length)continue;
    got++;
    const cur=bars[i].c,tgt=nx.legs[0].p,dir=tgt>cur?1:-1,inv=nx.inv&&nx.inv.p;
    /* control: levels the same ATR distance away, placed at random other moments of the same market and period */
    const un=i>=cut,lo=un?cut:250,hi=un?bars.length-49:cut-49;let base=null;
    if(hi>lo){base=0;for(let k=0;k<NR;k++){const j=lo+Math.floor(rand()*(hi-lo)),move=p=>bars[j].c+(p-cur)/A[i]*A[j];
      base+=race(bars,j,move(tgt),inv==null?null:move(inv),dir)}base/=NR}
    rows.push({m:f,lab:c.vote?c.vote.label:'none',half:i<bars.length/2?0:1,key:c.kind+'-'+c.phase,score:c.score,dir,up:bars[i+H].c>cur?1:0,
      right:(bars[i+H].c-cur)*dir>0?1:0,tFirst:race(bars,i,tgt,inv,dir),base,un})}
}
const sum=(a,k)=>a.reduce((s,x)=>s+x[k],0);
function st(a){const n=a.length;if(!n)return null;const pu=a.reduce((s,x)=>s+(x.dir>0),0)/n,bu=sum(a,'up')/n,ch=pu*bu+(1-pu)*(1-bu),right=sum(a,'right')/n;
  const w=a.filter(x=>x.base!=null);
  return{base:w.length?+(100*sum(w,'base')/w.length).toFixed(1):null,n,right:+(100*right).toFixed(1),chance:+(100*ch).toFixed(1),tFirst:+(100*sum(a,'tFirst')/n).toFixed(1),moe:+(196*Math.sqrt(.25/n)).toFixed(1)}}
const show=(l,a)=>{const s=st(a);console.log(l.padEnd(16),s?`n=${String(s.n).padEnd(5)} direction right ${s.right}% (chance ${s.chance}%, ±${s.moe})  target first ${s.tFirst}% (random levels ${s.base}%)`:'n=0')};
console.log('Counts with a next level at',(100*got/Math.max(1,tried)).toFixed(0)+'% of tested moments ('+got+' of '+tried+')');
show('ALL',rows);
for(const m of markets)show(m,rows.filter(x=>x.m===path.join(DIR,m+'.json')||x.m===m));
show('first half',rows.filter(x=>!x.half));show('second half',rows.filter(x=>x.half));
show('tuning (70%)',rows.filter(x=>!x.un));show('UNSEEN (30%)',rows.filter(x=>x.un));
const keys=[...new Set(rows.map(x=>x.key))].sort();keys.forEach(k=>show(k,rows.filter(x=>x.key===k)));
['confirmed','lean','mixed'].forEach(l=>show('calls: '+l,rows.filter(x=>x.lab===l)));
[['score>=75',x=>x.score>=75],['score 62-75',x=>x.score>=62&&x.score<75],['score<62',x=>x.score<62]].forEach(([l,f])=>show(l,rows.filter(f)));
const cal={vote:{confirmed:st(rows.filter(x=>x.lab==='confirmed')),lean:st(rows.filter(x=>x.lab==='lean')),mixed:st(rows.filter(x=>x.lab==='mixed'))},counted:+(100*got/Math.max(1,tried)).toFixed(0),built:new Date().toISOString().slice(0,10),markets:markets.length,horizon:H,all:st(rows),unseen:st(rows.filter(x=>x.un)),by:{}};
for(const k of keys)cal.by[k]=Object.assign(st(rows.filter(x=>x.key===k)),{h1:(st(rows.filter(x=>x.key===k&&!x.half))||{}).right,h2:(st(rows.filter(x=>x.key===k&&x.half))||{}).right});
/* level odds: how often price reaches a level k x ATR away within 12 / 48 candles (either side, no direction guess) */
const KS=[];for(let k=.5;k<=10;k+=.5)KS.push(k);cal.lv={ks:KS};
for(const Hh of[12,48]){const cnt=KS.map(()=>0);let n=0;
  for(const f of files){const b=JSON.parse(fs.readFileSync(f,'utf8')).map(r=>({h:+r[2],l:+r[3],c:+r[4]}));let at=0;const A=[];
    for(let i=0;i<b.length;i++){const q=i?b[i-1].c:b[i].c,tr=Math.max(b[i].h-b[i].l,Math.abs(b[i].h-q),Math.abs(b[i].l-q));at=i<14?(at*i+tr)/(i+1):(at*13+tr)/14;A[i]=at}
    for(let i=100;i<b.length-Hh;i++){let mh=-1e9,ml=1e9;for(let j=i+1;j<=i+Hh;j++){if(b[j].h>mh)mh=b[j].h;if(b[j].l<ml)ml=b[j].l}
      const u=(mh-b[i].c)/A[i],d=(b[i].c-ml)/A[i];n+=2;KS.forEach((k,x)=>{if(u>=k)cnt[x]++;if(d>=k)cnt[x]++})}}
  cal.lv['h'+Hh]=cnt.map(c=>+(100*c/n).toFixed(1));cal.lv['n'+Hh]=n}
console.log('Level odds (12 candles):',KS.map((k,i)=>k+'xATR='+cal.lv.h12[i]+'%').slice(0,8).join('  '));
const OUTF=arg('out')||path.join(__dirname,'..','js','23-calibration.js');
fs.writeFileSync(OUTF,'/* generated by tools/backtest.js: measured results of past predictions */\nwindow.EW_CAL='+JSON.stringify(cal)+';\n');
console.log('\nWrote '+path.relative(process.cwd(),OUTF)+'  (upload it with the other files)');
