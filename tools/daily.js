/* Runs by itself on GitHub every day (see .github/workflows/daily.yml). No browser needed.
   1) PAPER LOG: follows ONE fixed rule set ("Skip falling + stay in rising") on 12 big coins, 1D, no money. It never changes the rules.
   2) WEEKLY SCAN: the same Auto scan as the app: pick on the older 70%, judge on the newest 30% it never saw.
   Writes js/30-daily.js, which the app reads (Pro > Log).
     node tools/daily.js            normal (scan only if the last one is older than 6 days)
     node tools/daily.js --scan     force the scan
   Offline test: DAILY_DIR=some/folder node tools/daily.js  (folder holds SYMBOL.json candle files) */
const fs=require('fs'),path=require('path'),SPOT=require('../js/25-spot.js');
const OUT=path.join(__dirname,'..','js','30-daily.js'),WARM=SPOT.WARM;
const PAPER='BTC ETH BNB SOL XRP ADA DOGE AVAX LINK DOT LTC TRX'.split(' ').map(x=>x+'USDT');
const SCAN=PAPER.concat('ATOM UNI NEAR BCH ETC XLM GALA SAND MANA APE LUNC FTT AXS ICP FIL EOS SHIB MATIC ALGO VET THETA CHZ ENJ FTM EGLD AAVE'.split(' ').map(x=>x+'USDT'));
const RULE={name:'Skip falling + stay in rising',opt:{trend:1,trail:1}};
const HOSTS=['https://data-api.binance.vision','https://api.binance.com','https://api1.binance.com'];
async function get(p){let err;for(const h of HOSTS){try{const r=await fetch(h+p);if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}catch(e){err=e}}throw err}
const cache={};
async function bars(sym){
  if(cache[sym])return cache[sym];
  let k;
  if(process.env.DAILY_DIR)k=JSON.parse(fs.readFileSync(path.join(process.env.DAILY_DIR,sym+'.json'),'utf8'));
  else{k=[];let end=Date.now();while(k.length<4000){const a=await get(`/api/v3/klines?symbol=${sym}&interval=1d&limit=1000&endTime=${end}`);if(!a.length)break;k=a.concat(k);end=a[0][0]-1;if(a.length<1000)break}}
  const now=Date.now();
  return cache[sym]=k.filter(x=>x[6]==null||x[6]<now).map(x=>({t:x[0],o:+x[1],h:+x[2],l:+x[3],c:+x[4],v:+x[5]}));   /* closed candles only */
}
function btcGate(b){const T=[],U=[];let c=0;for(let i=0;i<b.length;i++){c+=b[i].c;if(i>=100)c-=b[i-100].c;T.push(b[i].t);U.push(i>=99&&b[i].c>c/(i>=100?100:i+1))}
  return t=>{let lo=0,hi=T.length-1,r=-1;while(lo<=hi){const m=(lo+hi)>>1;if(T[m]<=t){r=m;lo=m+1}else hi=m-1}return r>=0&&U[r]}}
let prev={};try{const m=fs.readFileSync(OUT,'utf8').match(/window\.DAILY=(\{[\s\S]*\});/);if(m)prev=JSON.parse(m[1])}catch(e){}

async function paper(){
  const L=(prev.paper&&prev.paper.trades)||[],start=(prev.paper&&prev.paper.start)||Date.now()-864e5,failed=[];
  for(const sym of PAPER){
    try{
      const b=await bars(sym);if(b.length<WARM+50){failed.push(sym);continue}
      const r=SPOT.replay(b,RULE.opt),all=r.trades.concat(r.open?[r.open]:[]);
      for(const t of all){
        if(t.t0<start)continue;                              /* only signals after the log started: no looking back */
        let x=L.find(q=>q.sym===sym&&q.t0===t.t0);
        if(!x){x={sym,t0:t.t0,entry:t.entry,stop:t.stop,open:1};L.push(x)}
        if(x.open&&t.how){x.open=0;x.xp=t.xp;x.t1=t.t1;x.how=t.how;x.ret=t.ret}
        if(x.open)x.last=b[b.length-1].c;
      }
    }catch(e){failed.push(sym)}
  }
  return{start,rule:RULE.name,coins:PAPER.length,failed,trades:L.slice(-300)};
}
async function scan(){
  const V=SPOT.VARIANTS.map(v=>({name:v[0],opt:v[1],skip:false,by:{}})),skipped=[];let gate=null,used=0;
  try{const bb=await bars('BTCUSDT');if(bb.length>=WARM+100)gate=btcGate(bb)}catch(e){}
  if(!gate)V.forEach(v=>{if(v.opt.btc)v.skip=true});
  for(const sym of SCAN){
    try{
      const b=await bars(sym);if(b.length<WARM+100){skipped.push(sym);continue}
      const cut=Math.floor(b.length*.7),cc={},hold=b[b.length-1].c/b[cut].c-1;used++;
      for(const v of V){if(v.skip)continue;
        const opt=v.opt.btc?Object.assign({},v.opt,{btc:gate}):v.opt,r=SPOT.replay(b,opt,cc);
        v.by[sym]={tune:r.trades.filter(t=>t.i<cut),un:r.trades.filter(t=>t.i>=cut),hold,sys:r.trades.filter(t=>t.i>=cut).reduce((m,t)=>m*(1+t.ret),1)-1};
      }
    }catch(e){skipped.push(sym)}
  }
  const live=V.filter(v=>!v.skip),pool=(v,k,l)=>[].concat(...(l||Object.keys(v.by)).map(c=>v.by[c][k]));
  const rank=live.map(v=>({v,t:SPOT.stats(pool(v,'tune'))})).filter(x=>x.t.n>=30).sort((a,b)=>b.t.ret-a.t.ret);
  if(!rank.length)return{at:Date.now(),none:true,coins:used};
  const best=rank[0].v,pick=Object.keys(best.by).filter(c=>best.by[c].tune.length>=4&&SPOT.stats(best.by[c].tune).ret>0);
  const u=SPOT.stats(pool(best,'un',pick)),t=SPOT.stats(pool(best,'tune',pick)),keep=s=>({n:s.n,ret:s.ret,med:s.med,pf:s.pf,win:s.win});
  const dd=pick.length?Math.max(...pick.map(c=>SPOT.drawdown(best.by[c].un))):0;
  const ok=u.n>=30&&u.ret>0&&u.pf>=1.3;
  /* the Test table for every variant: all trades pooled, plus the newest 30% on its own (same split as Auto) */
  const variants=live.map(v=>{const cs=Object.keys(v.by),all=[].concat(...cs.map(c=>v.by[c].tune.concat(v.by[c].un))),a=SPOT.stats(all),nw=SPOT.stats(pool(v,'un'));
    return{name:v.name,n:a.n,ret:a.ret,med:a.med,pf:a.pf,dd:Math.max(0,...cs.map(c=>SPOT.drawdown(v.by[c].tune.concat(v.by[c].un)))),newN:nw.n,newRet:nw.n?nw.ret:null,beat:cs.filter(c=>v.by[c].sys>v.by[c].hold).length,of:cs.length}});
  return{at:Date.now(),coins:used,skipped,variants,variant:best.name,picked:pick.map(x=>x.replace('USDT','')),tune:keep(t),unseen:keep(u),unseenAll:keep(SPOT.stats(pool(best,'un'))),dd,
    verdict:!pick.length?'Nothing worked':u.n<30?'Too few trades':ok?'Passed':'Failed'};
}
(async()=>{
  const out={updated:Date.now()};
  out.paper=await paper();
  const stale=!prev.scan||Date.now()-prev.scan.at>6*864e5;
  out.scan=(process.argv.includes('--scan')||stale)?await scan():prev.scan;
  fs.writeFileSync(OUT,'/* generated by tools/daily.js (runs on GitHub every day) */\nwindow.DAILY='+JSON.stringify(out)+';\n');
  const P=out.paper.trades,c=P.filter(x=>!x.open);
  console.log('paper trades',P.length,'closed',c.length,'open',P.length-c.length,'failed coins',out.paper.failed.join(',')||'none');
  console.log('scan',out.scan&&(out.scan.verdict||'none'),out.scan&&out.scan.variant||'');
})().catch(e=>{console.error(e);process.exit(1)});
