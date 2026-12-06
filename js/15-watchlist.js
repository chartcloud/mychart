"use strict";
const PX={};let wlT=0;
function wlFmt(v){return v==null?'–':fmt(+v)}
const FL={};
const SP={};let WLU=0;
const wlV=v=>v==null||!isFinite(v)||v<=0?'':v>=1e9?(v/1e9).toFixed(2)+'B':v>=1e6?(v/1e6).toFixed(1)+'M':v>=1e3?(v/1e3).toFixed(0)+'K':v.toFixed(0);
function sparkSVG(a){const mn=Math.min(...a),mx=Math.max(...a),r=mx-mn||1,pts=a.map((v,i)=>`${(i/(a.length-1)*62+1).toFixed(1)},${(24-(v-mn)/r*22).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 64 26" width="64" height="26"><polyline points="${pts}" fill="none" stroke="${a[a.length-1]>=a[0]?'#26a69a':'#ef5350'}" stroke-width="1.5" stroke-linejoin="round"/></svg>`}
async function spk(f){
  const ex=f.e,p=pairOf(ex,f.s);
  if(ex==='binance'){const a=await jget('/api/v3/klines?symbol='+encodeURIComponent(f.s)+'&interval=1h&limit=24');return a.map(k=>+k[4])}
  if(ex==='bitstamp'){const d=await xget('https://www.bitstamp.net/api/v2/ohlc/'+p+'/?step=3600&limit=24');return d.data.ohlc.map(k=>+k.close)}
  if(ex==='bitfinex'){const d=await xget('https://api-pub.bitfinex.com/v2/candles/trade:1h:'+p+'/hist?limit=24');return d.map(k=>+k[2]).reverse()}
  const d=await xget('https://www.okx.com/api/v5/market/candles?instId='+p+'&bar=1H&limit=24');return d.data.map(k=>+k[4]).reverse()}
function wlOrder(){const o=S.fav.map((_,i)=>i),m=S.wsort||0,q=i=>PX[S.fav[i].e+':'+S.fav[i].s],c=i=>{const x=q(i);return x&&x.c!=null?x.c:null},v=i=>{const x=q(i);return x&&x.v!=null&&isFinite(x.v)?x.v:-1};
  const cmp=m===1?(a,b)=>S.fav[a].s.localeCompare(S.fav[b].s):m===2?(a,b)=>(c(b)??-1e9)-(c(a)??-1e9):m===3?(a,b)=>(c(a)??1e9)-(c(b)??1e9):m===4?(a,b)=>v(b)-v(a):null;
  if(cmp)o.sort(cmp);return o.sort((a,b)=>(S.fav[b].pin?1:0)-(S.fav[a].pin?1:0))}
const wlBase=s=>{const m=s.match(/^(.+?)(USDT|USDC|FDUSD|BUSD|USD|EUR|GBP|BTC|ETH)$/);return m?m[1]:s};
function wlAv(s){const b=wlBase(s),h=[...b].reduce((a,c)=>(a*31+c.charCodeAt(0))%360,7);
  return `<span class="av" style="background:linear-gradient(135deg,hsl(${h} 72% 58%),hsl(${(h+42)%360} 70% 38%))">${b.slice(0,3)}</span>`}
function renderWL(){
  const n=S.fav.length;$('#wlc').textContent=n?n:'';
  $('#wls').title='Sort: '+['manual','name','top gainers','top losers','volume'][S.wsort||0];$('#wls').classList.toggle('on',!!S.wsort);
  $('#wlv').classList.toggle('on',!!S.wview);$('#wll').classList.toggle('cp',!!S.wview);
  let up=0,dn=0,sum=0,cn=0;S.fav.forEach(f=>{const q=PX[f.e+':'+f.s];if(q&&q.c!=null){cn++;sum+=q.c;q.c>=0?up++:dn++}});
  const wi=S.wint??15,avg=cn?sum/cn:0,wf=S.wf||'all',pins=S.fav.filter(f=>f.pin).length;
  const tabs=[['all','All',n],['up','Gainers',up],['dn','Losers',dn],['pin','Pinned',pins]].map(([k,t,c])=>`<button data-wf="${k}" class="${wf===k?'on':''}">${t}<em>${c}</em></button>`).join('');
  const head=n?`<div class="wsum"><div class="pulse" title="Gainers vs losers">${cn?`<i class="up" style="flex:${up||.0001}"></i><i class="dn" style="flex:${dn||.0001}"></i>`:'<i style="flex:1;background:rgba(255,255,255,.08)"></i>'}</div><div class="pr"><span><b class="up">▲ ${up}</b> <b class="dn">▼ ${dn}</b></span><span>${cn?'avg '+(avg>=0?'+':'')+avg.toFixed(2)+'%':''}</span><span class="sp"></span><span class="live" title="Last update">${WLU?new Date(WLU).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'}):''}</span><select class="wli" title="Auto refresh">${[[5,'5s'],[15,'15s'],[30,'30s'],[60,'60s'],[0,'Off']].map(([v,t])=>`<option value="${v}"${v===wi?' selected':''}>${t}</option>`).join('')}</select></div><div class="wtabs">${tabs}</div></div>`:'';
  const keep=i=>{const f=S.fav[i],q=PX[f.e+':'+f.s];return wf==='all'||(wf==='pin'&&f.pin)||(wf==='up'&&q&&q.c!=null&&q.c>=0)||(wf==='dn'&&q&&q.c!=null&&q.c<0)};
  const rows=wlOrder().filter(keep).map(i=>{const f=S.fav[i],k=f.e+':'+f.s,q=PX[k],c=q&&q.c!=null?q.c:null,fl=FL[k],sp=SP[k]&&SP[k].a,on=f.s===S.sym&&f.e===S.ex;
    const pos=q&&q.h!=null&&q.l!=null&&isFinite(q.h)&&isFinite(q.l)&&q.h>q.l?Math.max(0,Math.min(1,(+q.p-q.l)/(q.h-q.l))):null;
    return `<div class="wr${on?' on':''}${fl?' f'+fl:''}${q?'':' ld'}" data-i="${i}" title="${f.s} · ${EXN[f.e]}">${wlAv(f.s)}<span class="s"><b>${f.pin?'<i class="pn">★</i>':''}${f.s}</b>${f.al&&f.al.length?'<i class="al">🔔</i>':''}<small>${EXN[f.e]}</small></span><span class="k">${sp?sparkSVG(sp):''}</span><span class="p">${q?wlFmt(q.p):'<i class="sk"></i>'}</span><span class="m">${pos!=null?`<span class="rb" title="24h range"><i style="left:calc(${(pos*100).toFixed(0)}% - 1px)"></i></span>`:''}<em>${q&&q.v!=null?(wlV(q.v)?'Vol '+wlV(q.v):''):''}</em></span><span class="c pill ${c==null?'':c>=0?'up':'dn'}">${c==null?'':(c>=0?'+':'')+c.toFixed(2)+'%'}</span><div class="ac"><button data-pin="${i}">${f.pin?'★ Unpin':'☆ Pin'}</button><button data-al="${i}">🔔 Alert</button><button class="x" data-x="${i}">✕ Remove</button></div></div>`});
  const empty=`<div class="we"><div class="we-i"><svg viewBox="0 0 28 28"><path d="M14 4l3 6.5 7 .8-5.2 4.8 1.5 7L14 19.6 7.7 23l1.5-7L4 11.3l7-.8z"/></svg></div><h4>Build your watchlist</h4><p>Track prices, spot movers and set price alerts.</p><button class="wbtn" data-addcur>＋ Add ${S.sym}</button><div class="wq">${['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT'].map(x=>`<button data-qa="${x}">${wlBase(x)}</button>`).join('')}</div></div>`;
  $('#wll').innerHTML=n?head+(rows.length?rows.join(''):'<div class="we sm">Nothing in this filter yet.</div>'):empty;
  for(const k in FL)delete FL[k]}
async function tick(f){
  const ex=f.e,p=pairOf(ex,f.s);
  if(ex==='binance'){const d=await jget('/api/v3/ticker/24hr?symbol='+encodeURIComponent(f.s));return{p:d.lastPrice,c:+d.priceChangePercent,h:+d.highPrice,l:+d.lowPrice,v:+d.quoteVolume}}
  if(ex==='bitstamp'){const d=await xget('https://www.bitstamp.net/api/v2/ticker/'+p+'/');return{p:d.last,c:d.percent_change_24!=null?+d.percent_change_24:(d.open?(d.last-d.open)/d.open*100:null),h:+d.high,l:+d.low,v:+d.volume*+d.last}}
  if(ex==='bitfinex'){const d=await xget('https://api-pub.bitfinex.com/v2/ticker/'+p);return{p:d[6],c:d[5]*100,h:+d[8],l:+d[9],v:+d[7]*+d[6]}}
  const d=(await xget('https://www.okx.com/api/v5/market/ticker?instId='+p)).data[0];return{p:d.last,c:(d.last-d.open24h)/d.open24h*100,h:+d.high24h,l:+d.low24h,v:+d.volCcy24h}}
function wlToast(m){const d=document.createElement('div');d.textContent=m;d.style.cssText='position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:3000;background:rgba(23,27,36,.96);color:#fff;border:1px solid rgba(76,141,255,.45);border-radius:14px;padding:12px 18px;font-size:13px;font-weight:600;box-shadow:0 18px 48px rgba(0,0,0,.55);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);max-width:90vw';document.body.appendChild(d);setTimeout(()=>d.remove(),7000);
  try{const c=new(window.AudioContext||window.webkitAudioContext)(),o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);o.frequency.value=880;g.gain.value=.08;o.start();o.stop(c.currentTime+.25)}catch(e){}
  try{if('Notification' in window&&Notification.permission==='granted')new Notification('Price alert',{body:m})}catch(e){}}
function wlCheck(){let ch=false;for(const f of S.fav){if(!f.al||!f.al.length)continue;const q=PX[f.e+':'+f.s];if(!q)continue;const p=+q.p,keep=[];
  for(const x of f.al){if((x.d==='up'&&p>=x.p)||(x.d==='dn'&&p<=x.p))wlToast('🔔 '+f.s+(x.d==='up'?' rose to ':' fell to ')+wlFmt(p)+' (alert '+x.p+')');else keep.push(x)}
  if(keep.length!==f.al.length){ch=true;if(keep.length)f.al=keep;else delete f.al}}if(ch)saveS()}
function wlAlert(i){const f=S.fav[i];if(!f)return;const q=PX[f.e+':'+f.s],a=(f.al||[]).map(x=>x.p).join(', ');
  const v=prompt('Price alert for '+f.s+' (now '+(q?wlFmt(q.p):'?')+')'+(a?'\nActive: '+a:'')+'\nEnter a price to add an alert, or 0 to clear all:');if(v==null)return;
  const n=parseFloat(String(v).replace(/,/g,''));if(!isFinite(n))return;
  if(n===0)delete f.al;else{const now=q?+q.p:null;(f.al=f.al||[]).push({p:n,d:now!=null&&n<now?'dn':'up'});try{if('Notification' in window&&Notification.permission==='default')Notification.requestPermission()}catch(e){}}
  saveS();renderWL();wlTimer();refreshWL()}
function wlTimer(){clearInterval(wlT);const open=$('#wrap').classList.contains('wl'),hasAl=S.fav.some(f=>f.al&&f.al.length),s=S.wint??15;
  if((open||hasAl)&&s>0)wlT=setInterval(()=>{if(!document.hidden)refreshWL()},s*1000)}
async function refreshWL(){
  const open=$('#wrap').classList.contains('wl'),hasAl=S.fav.some(f=>f.al&&f.al.length);if(!open&&!hasAl)return;
  await Promise.all(S.fav.map(async f=>{const k=f.e+':'+f.s;try{const n=await tick(f),o=PX[k];if(o&&+n.p!==+o.p)FL[k]=+n.p>+o.p?'u':'d';PX[k]=n}catch(e){}
    if(open&&(!SP[k]||Date.now()-SP[k].t>3e5)){SP[k]={t:Date.now(),a:SP[k]&&SP[k].a};spk(f).then(a=>{if(a&&a.length>2){SP[k]={t:Date.now(),a};renderWL()}}).catch(()=>{})}}));
  WLU=Date.now();wlCheck();renderWL()}
function wlOpen(o){$('#wrap').classList.toggle('wl',o);$('#wlb').classList.toggle('on',o);S.wlo=o;saveS();if(o){refreshWL();if(innerWidth<=700)$('#drawer').classList.remove('open')}wlTimer()}
$('#wlb').onclick=()=>wlOpen(!$('#wrap').classList.contains('wl'));
$('#wlx').onclick=()=>wlOpen(false);
if(S.wlo)setTimeout(()=>wlOpen(true));
$('#wle').innerHTML=Object.keys(EXN).map(k=>`<option value="${k}">${EXN[k]}</option>`).join('');$('#wle').value=S.ex;
function wexUI(){$('#wex').innerHTML=Object.keys(EXN).map(k=>`<button data-ex="${k}" class="${$('#wle').value===k?'on':''}">${EXN[k]}</button>`).join('')}
wexUI();
$('#wex').addEventListener('click',e=>{const b=e.target.closest('[data-ex]');if(!b)return;$('#wle').value=b.dataset.ex;wexUI();wlSearch()});
const PL={};let rsK=0;
async function pairList(ex){if(PL[ex])return PL[ex];let a=[];
  try{
    if(ex==='binance')a=(await jget('/api/v3/ticker/price')).map(x=>x.symbol);
    else if(ex==='bitstamp')a=(await xget('https://www.bitstamp.net/api/v2/trading-pairs-info/')).map(x=>x.url_symbol.toUpperCase());
    else if(ex==='bitfinex')a=(await xget('https://api-pub.bitfinex.com/v2/conf/pub:list:pair:exchange'))[0].filter(x=>!x.includes(':'));
    else a=(await xget('https://www.okx.com/api/v5/public/instruments?instType=SPOT')).data.map(x=>x.instId.replace('-',''));
  }catch(e){a=pairs.slice()}
  return PL[ex]=a}
async function wlSearch(){
  const q=$('#wlq').value.trim().toUpperCase().replace(/[\/\-\s]/g,''),ex=$('#wle').value,box=$('#wlres');
  $('#wl').classList.toggle('q',!!q);$('.wsb').classList.toggle('f',!!q);
  if(!q){return}
  box.innerHTML='<div class="we">Searching…</div>';const my=++rsK,L=await pairList(ex);if(my!==rsK)return;
  const r=L.filter(x=>x.includes(q)).sort((a,b)=>(a.startsWith(q)?0:1)-(b.startsWith(q)?0:1)||a.length-b.length||a.localeCompare(b)).slice(0,60);
  box.innerHTML=r.length?r.map((x,i)=>{const on=S.fav.some(f=>f.s===x&&f.e===ex);return `<div class="rs${i?'':' k'}" data-s="${x}" data-e="${ex}">${wlAv(x)}<b>${x}</b><small>${EXN[ex]}</small><button class="st${on?' on':''}" data-st title="${on?'Remove from':'Add to'} watchlist">${on?'★':'☆'}</button></div>`}).join(''):'<div class="we">No pairs match "'+q+'" on '+EXN[ex]+'</div>'}
function wlClear(){$('#wlq').value='';wlSearch()}
let wsT=0;$('#wlq').addEventListener('input',()=>{clearTimeout(wsT);wsT=setTimeout(wlSearch,120)});
$('#wle').addEventListener('change',wlSearch);$('#wlk').onclick=()=>{wlClear();$('#wlq').focus()};
$('#wlq').addEventListener('keydown',e=>{if(e.key==='Escape'){wlClear();e.target.blur()}if(e.key==='Enter'){const r=$('#wlres .rs.k');if(r)r.click()}e.stopPropagation()});
function openPair(sy,ex){S.sym=sy;S.ex=ex;$('#sym').value=sy;$('#ex').value=ex;saveS();DR=loadDR(sy);HIST=[];RED=[];select(null);setTool(null);setTF(S.tf);favUI()}
$('#wlres').addEventListener('click',e=>{const r=e.target.closest('.rs');if(!r)return;const sy=r.dataset.s,ex=r.dataset.e;
  if(e.target.closest('[data-st]')){const k=S.fav.findIndex(f=>f.s===sy&&f.e===ex);if(k>=0)S.fav.splice(k,1);else S.fav.push({s:sy,e:ex});saveS();favUI();wlSearch();return}
  if(!S.fav.some(f=>f.s===sy&&f.e===ex)){S.fav.push({s:sy,e:ex});saveS()}openPair(sy,ex);wlClear()});
$('#wls').onclick=()=>{S.wsort=((S.wsort||0)+1)%5;saveS();renderWL()};
$('#wlv').onclick=()=>{S.wview=!S.wview;saveS();renderWL()};
$('#wll').addEventListener('change',e=>{if(e.target.classList.contains('wli')){S.wint=+e.target.value;saveS();wlTimer()}});
wlTimer();
$('#wlr').onclick=()=>refreshWL();
$('#wla').onclick=()=>{$('#star').click();$('#wlq').focus()};
$('#wll').addEventListener('click',e=>{
  const x=e.target.closest('[data-x]');if(x){S.fav.splice(+x.dataset.x,1);saveS();favUI();return}
  const pn=e.target.closest('[data-pin]');if(pn){const f=S.fav[+pn.dataset.pin];if(f){f.pin=!f.pin;if(!f.pin)delete f.pin;saveS();renderWL()}return}
  const al=e.target.closest('[data-al]');if(al){wlAlert(+al.dataset.al);return}
  const wf=e.target.closest('[data-wf]');if(wf){S.wf=wf.dataset.wf;saveS();renderWL();return}
  if(e.target.closest('[data-addcur]')){$('#star').click();return}
  const qa=e.target.closest('[data-qa]');if(qa){const sy=qa.dataset.qa;if(!S.fav.some(f=>f.s===sy&&f.e===S.ex)){S.fav.push({s:sy,e:S.ex});saveS()}favUI();return}
  if(e.target.closest('.wsum'))return;
  const r=e.target.closest('.wr');if(!r)return;const f=S.fav[+r.dataset.i];if(!f)return;
  openPair(f.s,f.e)});
favUI();
