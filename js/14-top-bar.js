"use strict";
/* ---------- top bar ---------- */
const pairs=['BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT','ADAUSDT','DOGEUSDT','IOTAUSDT','GALAUSDT','LINKUSDT','AVAXUSDT','DOTUSDT','LTCUSDT','TRXUSDT','SUIUSDT'];
$('#pairs').innerHTML=pairs.map(p=>`<option value="${p}">`).join('');
$('#sym').value=S.sym;
$('#sym').addEventListener('change',e=>{
  let v=e.target.value.trim().toUpperCase().replace(/[^A-Z0-9]/g,'');if(!v)return;
  if(!/(USDT|USDC|BUSD|USD|EUR|GBP|EGP|BTC|ETH|FDUSD)$/.test(v)||v.length<=4)v+='USDT';
  e.target.value=v;e.target.blur();S.sym=v;saveS();DR=loadDR(v);HIST=[];RED=[];select(null);setTool(null);setTF(S.tf);favUI();
});
$('#sym').addEventListener('focus',e=>e.target.select());
$('#tf').innerHTML=Object.keys(TF).map(k=>`<option>${k}</option>`).join('');
const favTF=()=>Array.isArray(S.ftf)&&S.ftf.length<=4?Object.keys(TF).filter(k=>S.ftf.includes(k)):QUICK;
function qtfBuild(){$('#qtf').innerHTML=favTF().map(k=>`<button class="b" data-k="${k}">${k}</button>`).join('');$$('#qtf .b').forEach(b=>b.classList.toggle('on',b.dataset.k===S.tf));$('#tf').style.color=favTF().includes(S.tf)?'':'var(--acc)'}
function tfFav(k){const c=favTF();S.ftf=c.includes(k)?c.filter(x=>x!==k):c.concat(k).slice(-4);saveS();qtfBuild()}
qtfBuild();
function setTF(k){
  try{setAuto(true)}catch(e){}
  S.tf=k;TFD=plan(S.ex,k);saveS();$('#tf').value=k;
  qtfBuild();load();
}
$('#tf').onchange=e=>setTF(e.target.value);
$('#ex').value=S.ex;
$('#ex').onchange=e=>{S.ex=e.target.value;setTF(S.tf);favUI()};
if(!Array.isArray(S.fav))S.fav=[];
function favUI(){
  const k=S.fav.findIndex(f=>f.s===S.sym&&f.e===S.ex);$('#star').textContent=k>=0?'★':'☆';$('#star').classList.toggle('on',k>=0);
  renderWL();if(S.fav.some(f=>!PX[f.e+':'+f.s]))refreshWL();
}
$('#tvb').onclick=()=>{const w=$('#tvw'),f=w.querySelector('iframe'),o=!w.classList.contains('open');
  if(o)f.src='https://s.tradingview.com/widgetembed/?symbol='+encodeURIComponent('FX_IDC:USDEGP')+'&interval=D&style=1&locale=en&allow_symbol_change=1&save_image=0&theme='+(S.theme==='dark'?'dark':'light');
  w.classList.toggle('open',o);$('#tvb').classList.toggle('on',o)};
$('#star').onclick=()=>{const k=S.fav.findIndex(f=>f.s===S.sym&&f.e===S.ex);if(k>=0)S.fav.splice(k,1);else S.fav.push({s:S.sym,e:S.ex});saveS();favUI()};
