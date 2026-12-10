/* Elliott tool: test of 4 ideas. Read-only, changes nothing in the app.
   1) target ZONE instead of an exact price   2) ABC vs WXY   3) bigger-chart agreement   4) the move AFTER the next
   Run:  node tools/download.js 4h 1d   then   node tools/ew-ideas.js --tf=4h   (add --max=N predictions per market, default 150)
   Every prediction uses only candles up to that moment, then looks at what price did in the next 48 candles. */
const fs=require('fs'),path=require('path'),EWE=require('../js/22-elliott-auto.js');
const rsiCalc=new Function(fs.readFileSync(path.join(__dirname,'..','js','05-indicator-math.js'),'utf8')+';return rsiCalc')();
const arg=k=>{const a=process.argv.find(x=>x.startsWith('--'+k+'='));return a?a.split('=')[1]:null};
const MAXP=+(arg('max')||150),TF=arg('tf'),H=12,LOOK=48,WIN=1000,NR=20,CUTAT=.7,VIEW=182,DIR=path.join(__dirname,'data');
function count(b){
  const iv=b[b.length-1].t-b[b.length-2].t,hb=EWE.htf(b,EWE.hk(iv));let ht=null;
  if(hb.length>=80){const t=EWE.run(hb,{rsi:rsiCalc(hb,14)}).counts[0];if(t)ht={dir:t.dir,score:t.score,next:t.next.curDir}}
  return EWE.run(b,{rsi:rsiCalc(b,14),span:VIEW*1.3,htf:ht});
}
let seed=7;const rand=()=>(seed=(seed*48271)%2147483647)/2147483647;
/* first candle in the next LOOK candles that reaches the level; slack = how many ATR short of it still counts (zone) */
function touch(bars,i,lvl,dir,slack,atr){const t=lvl-dir*slack*atr;
  for(let j=i+1;j<Math.min(bars.length,i+1+LOOK);j++){if(dir>0?bars[j].h>=t:bars[j].l<=t)return j}return -1}
const walk=d=>fs.existsSync(d)?fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):e.name.endsWith('.json')?[path.join(d,e.name)]:[]):[];
let files=process.argv.slice(2).filter(a=>!a.startsWith('--'));
if(!files.length)files=walk(TF?path.join(DIR,TF):DIR);
if(!files.length){console.log('No data. Run: node tools/download.js 4h 1d');process.exit(1)}
const SL=[0,.5,1],rows=[];let tried=0;
for(const f of files){
  const bars=JSON.parse(fs.readFileSync(f,'utf8')).map(r=>({t:r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4],v:+r[5]}));
  const A=[];let at=0;for(let i=0;i<bars.length;i++){const q=i?bars[i-1].c:bars[i].c,x=Math.max(bars[i].h-bars[i].l,Math.abs(bars[i].h-q),Math.abs(bars[i].l-q));at=i<14?(at*i+x)/(i+1):(at*13+x)/14;A[i]=at}
  const cut=Math.floor(bars.length*CUTAT),STEP=Math.max(3,Math.ceil((bars.length-LOOK-250)/MAXP));
  for(let i=250;i<bars.length-LOOK;i+=STEP){
    tried++;let r;try{r=count(bars.slice(Math.max(0,i+1-WIN),i+1))}catch(e){continue}
    const c=r.counts&&r.counts[0],nx=c&&c.next;if(!nx)continue;
    const cur=bars[i].c,a=A[i],un=i>=cut,lo=un?cut:250,hi=un?bars.length-LOOK-1:cut-LOOK-1;
    /* random control: the same distance (in ATR) from price, at other moments of the same market */
    const ctl=(p,dir,sl)=>{if(hi<=lo)return null;let s=0;for(let k=0;k<NR;k++){const j=lo+Math.floor(rand()*(hi-lo));s+=touch(bars,j,bars[j].c+(p-cur)/a*A[j],dir,sl,A[j])>=0?1:0}return s/NR};
    const row={un,key:c.kind+'-'+c.phase,combo:!!c.combo,
      big:!c.vote?'none':c.vote.ok.includes('bigger chart')?'agrees':c.vote.miss.includes('bigger chart disagrees')?'disagrees':'none'};
    if(nx.legs.length){
      const p=nx.legs[0].p,dir=p>cur?1:-1;row.dir=dir;row.up=bars[i+H].c>cur?1:0;row.right=(bars[i+H].c-cur)*dir>0?1:0;
      SL.forEach(s=>{row['h'+s]=touch(bars,i,p,dir,s,a)>=0?1:0;row['b'+s]=ctl(p,dir,s)});
      row.has2=nx.legs.length>1?1:0;
      if(nx.legs.length>1&&row.h0){const j1=touch(bars,i,p,dir,0,a),p2=nx.legs[1].p,d2=p2>p?1:-1;
        let hit=0;for(let j=j1+1;j<Math.min(bars.length,j1+1+LOOK);j++){if(d2>0?bars[j].h>=p2:bars[j].l<=p2){hit=1;break}}row.h2=hit}
    }
    if(nx.far){const p=nx.far.p,dir=p>cur?1:-1;row.far=1;row.fh=touch(bars,i,p,dir,0,a)>=0?1:0;row.fb=ctl(p,dir,0)}
    rows.push(row);
  }
}
const pct=x=>x==null?'  - ':(100*x).toFixed(0).padStart(3)+'%';
const mean=(a,k)=>{const w=a.filter(x=>x[k]!=null);return w.length?w.reduce((s,x)=>s+x[k],0)/w.length:null};
function dirLine(a){const w=a.filter(x=>x.right!=null);if(!w.length)return'no cases';const n=w.length,pu=w.reduce((s,x)=>s+(x.dir>0),0)/n,bu=mean(w,'up'),ch=pu*bu+(1-pu)*(1-bu);
  return`n=${String(n).padEnd(4)} direction right ${pct(mean(w,'right'))} (chance ${pct(ch)}, ±${(196*Math.sqrt(.25/n)).toFixed(0)}%)`}
const zone=a=>{const w=a.filter(x=>x.h0!=null);return w.length?`n=${String(w.length).padEnd(4)} exact ${pct(mean(w,'h0'))} (random ${pct(mean(w,'b0'))})  zone 0.5ATR ${pct(mean(w,'h0.5'))} (random ${pct(mean(w,'b0.5'))})  zone 1ATR ${pct(mean(w,'h1'))} (random ${pct(mean(w,'b1'))})`:'no cases'};
console.log(`Elliott ideas test: ${files.length} markets, ${rows.length} predictions of ${tried} tried. Look-ahead ${LOOK} candles (direction: ${H}).`);
console.log('\n1) EXACT PRICE vs ZONE: how often price reaches the first target (zone = counts if it gets within X candle-ranges of it)');
console.log(' all     ',zone(rows));console.log(' unseen  ',zone(rows.filter(x=>x.un)));
console.log('\n2) ABC vs WXY (same phase, split by shape)');
for(const k of[...new Set(rows.map(x=>x.key))].sort())for(const cb of[false,true]){const a=rows.filter(x=>x.key===k&&x.combo===cb);if(a.length>=15&&(cb||!k.startsWith('impulse')))console.log(' '+(k+(cb?' WXY':'')).padEnd(14),dirLine(a),'|',zone(a).replace(/exact.*zone 0.5ATR/,'zone 0.5ATR').replace(/zone 1ATR.*/,''))}
console.log('\n3) BIGGER CHART (does agreement help?)');
for(const b of['agrees','disagrees','none'])console.log(' '+b.padEnd(10),dirLine(rows.filter(x=>x.big===b)),'|',zone(rows.filter(x=>x.big===b)).replace(/exact.*zone 0.5ATR/,'zone 0.5ATR').replace(/zone 1ATR.*/,''));
console.log('\n4) THE MOVE AFTER THE NEXT');
const n1=rows.filter(x=>x.h0!=null),n2=n1.filter(x=>x.has2);
console.log(' second target shown today in',pct(n2.length/Math.max(1,n1.length)),'of counts; of those, reached after the first one was reached:',pct(mean(n2.filter(x=>x.h0),'h2')),'(n='+n2.filter(x=>x.h0).length+')');
const fr=rows.filter(x=>x.far);console.log(' far targets hidden today:',fr.length,'counts; price reached them',pct(mean(fr,'fh')),'(random levels',pct(mean(fr,'fb'))+')');
