/* Downloads real candles from Binance into tools/data/<timeframe>/<SYMBOL>.json  (needs Node 18+, run once)
     node tools/download.js              1h, 4h, 1d, 1w for 28 coins (add more names to SYMS below)
     node tools/download.js 4h 1d        only those timeframes
   Then:  node tools/backtest.js        (direction + count quality, writes js/23-calibration.js)
          node tools/spot-backtest.js   (buy at bottoms / sell at tops, writes js/26-spot-results.js) */
const fs=require('fs'),path=require('path');
const SYMS='BTC ETH BNB SOL XRP ADA DOGE AVAX LINK DOT LTC TRX ATOM UNI NEAR BCH ETC XLM GALA SAND MANA APE LUNC FTT AXS ICP FIL EOS'.split(' ').map(s=>s+'USDT');
const EXTRA='ALGO VET THETA XTZ EGLD HBAR AAVE GRT CRV SNX RUNE ZEC DASH NEO IOTA ENJ CHZ 1INCH COMP SUSHI BAT ZIL KAVA QTUM'.split(' ').map(s=>s+'USDT');   /* coins that are NEVER used to tune the rules: a fair exam for them (saved in tools/data-extra) */
const WANT={'30m':20000,'1h':15000,'4h':9000,'1d':4000,'1w':700};          /* candles per coin (about 1.7 y, 4 y, 11 y, 13 y at most) */
const HOSTS=['https://data-api.binance.vision','https://api.binance.com','https://api1.binance.com'];
const NARG=process.argv.find(x=>x.startsWith('--n=')),SYMS_USE=NARG?SYMS.slice(0,+NARG.split('=')[1]):SYMS;   /* --n=14 : only the first 14 coins */
const ivs=process.argv.slice(2).filter(x=>WANT[x]);const list=ivs.length?ivs:Object.keys(WANT);
async function get(p){let err;for(const h of HOSTS){try{const r=await fetch(h+p);if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}catch(e){err=e}}throw err}
(async()=>{
  /* several coins are fetched at the same time (POOL), so the download is much shorter than one coin after another */
  const POOL=6;
  async function one(iv,dn,sym){
    const dir=path.join(__dirname,dn,iv);
    let out=[],end=Date.now();
    try{
      while(out.length<WANT[iv]){
        const a=await get(`/api/v3/klines?symbol=${sym}&interval=${iv}&limit=1000&endTime=${end}`);
        if(!a.length)break;out=a.concat(out);end=a[0][0]-1;if(a.length<1000)break;
      }
    }catch(e){console.log(iv,sym,'failed:',e.message);return}
    const now=Date.now();out=out.filter(k=>k[6]<now).map(k=>k.slice(0,6));   /* closed candles only */
    if(out.length<400){console.log(iv,sym,'skipped (only',out.length,'candles)');return}
    fs.writeFileSync(path.join(dir,sym+'.json'),JSON.stringify(out));
    console.log(iv,sym,out.length,'candles');
  }
  for(const iv of list)for(const [dn,SL] of [['data',SYMS_USE],['data-extra',EXTRA]]){
    if(dn==='data-extra'&&!(iv==='1d'||iv==='4h'))continue;
    fs.mkdirSync(path.join(__dirname,dn,iv),{recursive:true});
    const q=SL.slice();
    await Promise.all(Array.from({length:POOL},async()=>{while(q.length)await one(iv,dn,q.shift())}));
  }
  console.log('Done. Next: node tools/backtest.js --tf=4h   and   node tools/spot-backtest.js');
})();
