"use strict";
/* Paper trading: fake money on live prices, using the final Pro code B (the one tested in the Lab on the top coins by volume).
   AUTO: the app reads the closed 4h candles of Bitcoin + the top coins itself and records every buy / sell the rules give, like the Lab does.
   MANUAL: you press Buy / Sell on the coin on your chart. Everything is saved as 'pro_paper' (synced with your other data). The live Pro button is not touched. */
(function(){
const btn=$('#paper');if(!btn||typeof SPOT==='undefined')return;
const GREEN='#089981',RED='#f23645',GREY='#787b86',IV=144e5,FEE=SPOT.FEE;
/* code B = what the Lab runs for "Pro + adx:31, pull:0, xe:0, tr:9, be:4, smax:1.1, ext:3.25, mom:90, vol:1, ts:10, ar:6, cool:6" */
const B=Object.assign({},SPOT.LIVE,{mom:60,tr:4,be:1,x2:1,vx:1.25,ar:1},{adx:31,pull:0,xe:0,tr:9,be:4,smax:1.1,ext:3.25,mom:90,vol:1,ts:10,ar:6,cool:6});
const BAD=/^(USDC|FDUSD|TUSD|USDP|BUSD|DAI|USDD|PAXG|XAUT|EUR|EURI|AEUR|GBP|TRY|BRL|USD1|RLUSD|BFUSD|UST|USTC|XUSD|USDE|PYUSD)$|(UP|DOWN|BULL|BEAR)$/;
const HOSTS=['https://data-api.binance.vision','https://api.binance.com','https://api1.binance.com'];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const $$$=(v,d)=>(v<0?'-':'+')+'$'+Math.abs(v).toFixed(d==null?2:d),pc=x=>(x>=0?'+':'')+(x*100).toFixed(1)+'%';
const lr=(e,x)=>(x*(1-FEE)-e*(1+FEE))/(e*(1+FEE));
const dt=t=>new Date(t).toLocaleDateString('en',{month:'short',day:'numeric'});
const name=s=>s.replace(/USDT$/,'');

let D=(()=>{let s=null;try{s=JSON.parse(localStorage.getItem('pro_paper'))}catch(e){}
  return Object.assign({start:Date.now(),bal:1000,size:30,top:20,auto:true,trades:[],coins:[],ct:0,last:0},s&&s.v===1?s:{},{v:1})})();
let view='all',busy=false,msg='',cfg=false,timer=0,prices={};
const sv=()=>save('pro_paper',D);

const st=document.createElement('style');
st.textContent='#ppr{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:30;display:none;flex-direction:column;gap:10px;width:min(400px,calc(100% - 20px));box-sizing:border-box;max-height:calc(100% - 16px);overflow:auto;padding:12px 14px;background:var(--pan);color:var(--txt);border:1px solid var(--line);border-radius:16px;box-shadow:var(--sh);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);font-size:13px;line-height:1.4}'+
'#ppr.open{display:flex}#ppr .h{display:flex;align-items:center;gap:8px}#ppr .h b{font-size:15px;font-weight:700}#ppr .h .sp{flex:1}#ppr .h span{color:var(--mut);font-size:12px}'+
'#ppr .big{display:flex;align-items:baseline;gap:8px}#ppr .big b{font-size:22px;font-weight:700;letter-spacing:-.01em}#ppr .big span{font-size:12.5px;font-weight:600}'+
'#ppr .seg{display:flex;gap:4px}#ppr button{height:28px;padding:0 11px;border-radius:9px;border:1px solid var(--line);background:transparent;color:var(--txt);cursor:pointer;font-size:12px;font-weight:600}'+
'#ppr button:hover{background:var(--hi)}#ppr button.on{background:var(--hi);color:var(--acc);border-color:var(--acc)}#ppr button.x{width:28px;padding:0}#ppr button.buy{color:'+GREEN+'}#ppr button.sell{color:'+RED+'}#ppr button:disabled{opacity:.45;cursor:default}'+
'#ppr .g{display:grid;grid-template-columns:1fr auto;gap:5px 12px;padding:9px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}#ppr .g span{color:var(--mut)}#ppr .g b{font-weight:600;text-align:right}'+
'#ppr .t{color:var(--mut);font-size:11.5px;font-weight:600;text-transform:uppercase;letter-spacing:.04em}'+
'#ppr .r{display:grid;grid-template-columns:1fr auto auto;gap:4px 10px;align-items:center;font-size:12.5px}#ppr .r i{font-style:normal;color:var(--mut);font-size:11.5px}#ppr .r b{font-weight:600;text-align:right}'+
'#ppr .n{color:var(--mut);font-size:12px}#ppr .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}'+
'#ppr input,#ppr select{height:28px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--txt);padding:0 8px;font-size:12.5px}#ppr input{width:84px}';
document.head.appendChild(st);
const mb=$('#mainBox'),pp=document.createElement('div');pp.id='ppr';$('#stack').appendChild(pp);
['pointerdown','mousedown','touchstart'].forEach(ev=>pp.addEventListener(ev,e=>e.stopPropagation()));

/* ----- data ----- */
async function get(p){let e;for(const h of HOSTS){try{const r=await fetch(h+p);if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}catch(x){e=x}}throw e}
async function coins(){
  if(D.coins.length>=D.top&&Date.now()-D.ct<216e5)return['BTCUSDT',...D.coins.slice(0,D.top)];
  const a=await get('/api/v3/ticker/24hr');
  D.coins=a.filter(x=>x.symbol.endsWith('USDT')&&!BAD.test(x.symbol.slice(0,-4))&&+x.quoteVolume>0).sort((p,q)=>q.quoteVolume-p.quoteVolume).map(x=>x.symbol).filter(s=>s!=='BTCUSDT').slice(0,40);
  D.ct=Date.now();sv();return['BTCUSDT',...D.coins.slice(0,D.top)];
}
async function bars(sym){
  const a=await get('/api/v3/klines?symbol='+sym+'&interval=4h&limit=700'),now=Date.now();
  return a.filter(k=>k[6]<now).map(k=>({t:k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}));   /* closed candles only */
}
function put(o){
  const i=D.trades.findIndex(x=>x.id===o.id);
  if(i<0){o.sz=D.size;D.trades.push(o)}else D.trades[i]=Object.assign(o,{sz:D.trades[i].sz});
}
function read(sym,b){
  if(b.length<SPOT.WARM+20)return;
  const r=SPOT.replay(b,B,{});
  for(const t of r.trades){if(t.t0+IV<=D.start)continue;   /* only signals that closed after you started */
    put({id:'a|'+sym+'|'+t.t0,src:'a',sym,t0:t.t0,entry:t.entry,t1:t.t1,xp:t.xp,ret:t.ret,how:t.how})}
  const o=r.open,id=o&&'a|'+sym+'|'+o.t0;
  D.trades=D.trades.filter(x=>!(x.src==='a'&&x.sym===sym&&x.ret==null&&x.id!==id));
  if(o&&o.t0+IV>D.start)put({id,src:'a',sym,t0:o.t0,entry:o.entry,stop:o.stop,ret:null});
}
async function scan(){
  if(busy)return;busy=true;msg='Reading prices…';render();
  try{
    if(D.auto){const list=await coins();let bad=0;
      for(let i=0;i<list.length;i+=4)await Promise.all(list.slice(i,i+4).map(async s=>{try{read(s,await bars(s))}catch(e){bad++}}));
      msg=bad?bad+' coin(s) could not load':''}
    else msg='';
    const open=D.trades.filter(x=>x.ret==null);
    if(open.length){try{const a=await get('/api/v3/ticker/price');prices={};a.forEach(x=>prices[x.symbol]=+x.price)}catch(e){}}
    D.last=Date.now();sv();
  }catch(e){msg='Could not load prices. Try again.'}
  busy=false;render();
}

/* ----- numbers ----- */
const now=x=>x.ret!=null?x.ret:prices[x.sym]?lr(x.entry,prices[x.sym]):0;
function stats(list){
  const c=list.filter(x=>x.ret!=null).sort((a,b)=>a.t1-b.t1),o=list.filter(x=>x.ret==null),n=c.length;
  let cum=0,pk=0,dd=0;for(const x of c){cum+=x.sz*x.ret;if(cum>pk)pk=cum;if(pk-cum>dd)dd=pk-cum}
  return{n,win:n?c.filter(x=>x.ret>0).length/n:0,avg:n?c.reduce((s,x)=>s+x.ret,0)/n:0,worst:n?Math.min(...c.map(x=>x.ret)):0,
    worstD:n?Math.min(...c.map(x=>x.sz*x.ret)):0,tot:cum,dd,open:o.length,openD:o.reduce((s,x)=>s+x.sz*now(x),0)};
}
const pick=()=>D.trades.filter(x=>view==='all'||x.src===view);

/* ----- panel ----- */
function render(){
  if(!pp.classList.contains('open'))return;
  const A=stats(D.trades),s=stats(pick()),eq=D.bal+A.tot+A.openD,tr=D.trades,cur=S.sym;
  const mine=tr.find(x=>x.src==='m'&&x.sym===cur&&x.ret==null),px=BARS.length?BARS[BARS.length-1].c:0;
  const open=pick().filter(x=>x.ret==null).sort((a,b)=>b.t0-a.t0),done=pick().filter(x=>x.ret!=null).sort((a,b)=>b.t1-a.t1).slice(0,8);
  const row=x=>`<span>${esc(name(x.sym))} <i>${x.src==='m'?'you':'auto'} · ${dt(x.t0)}${x.ret!=null?' → '+dt(x.t1)+' · '+esc(({stop:'stop',trend:'trend',time:'time',you:'sold'})[x.how]||''):''}</i></span><i>${$$$(x.sz*now(x))}</i><b style="color:${now(x)>=0?GREEN:RED}">${pc(now(x))}</b>`;
  pp.innerHTML=`<div class="h"><b>Paper trading</b><span>fake money · live prices</span><span class="sp"></span><button class="x" data-a="x" title="Close">✕</button></div>`+
  `<div class="big"><b>$${eq.toFixed(2)}</b><span style="color:${eq>=D.bal?GREEN:RED}">${$$$(eq-D.bal)} since ${dt(D.start)}</span></div>`+
  `<div class="seg">${[['all','All'],['a','Auto'],['m','Manual']].map(v=>`<button data-a="v" data-v="${v[0]}" class="${view===v[0]?'on':''}">${v[1]}</button>`).join('')}</div>`+
  `<div class="g"><span>Closed trades</span><b>${s.n}</b><span>Won</span><b>${s.n?(s.win*100).toFixed(0)+'%':'–'}</b><span>Average per trade</span><b style="color:${s.avg>=0?GREEN:RED}">${s.n?pc(s.avg):'–'}</b><span>Worst trade</span><b style="color:${RED}">${s.n?pc(s.worst)+' ('+$$$(s.worstD)+')':'–'}</b><span>Total profit</span><b style="color:${s.tot>=0?GREEN:RED}">${s.n?$$$(s.tot):'–'}</b><span>Worst drop in a row</span><b>${s.n?'-$'+s.dd.toFixed(2):'–'}</b><span>Open now</span><b>${s.open}${s.open?' · '+$$$(s.openD):''}</b></div>`+
  (s.n&&s.n<40?`<div class="n">Judge it only after 40 or more trades. Now: ${s.n}.</div>`:'')+
  (open.length?`<div class="t">Open</div><div class="r">${open.slice(0,8).map(row).join('')}</div>`:'')+
  (done.length?`<div class="t">Last trades</div><div class="r">${done.map(row).join('')}</div>`:'')+
  `<div class="row"><button class="buy" data-a="buy" ${mine||!px?'disabled':''}>Buy ${esc(name(cur))}</button><button class="sell" data-a="sell" ${mine?'':'disabled'}>Sell ${esc(name(cur))}</button><span class="sp" style="flex:1"></span><button data-a="auto" class="${D.auto?'on':''}">Auto ${D.auto?'on':'off'}</button><button data-a="cfg" class="${cfg?'on':''}">Settings</button></div>`+
  (cfg?`<div class="row"><span class="n">Balance $</span><input id="pb" type="number" min="0" value="${D.bal}"><span class="n">Per trade $</span><input id="ps" type="number" min="1" value="${D.size}"><span class="n">Coins</span><select id="pt"><option value="20"${D.top===20?' selected':''}>BTC + top 20</option><option value="40"${D.top===40?' selected':''}>BTC + top 40</option></select></div><div class="row"><button class="sell" data-a="reset">Reset all</button></div>`:'')+
  `<div class="n">${busy?'Reading prices…':msg||(D.last?'Updated '+new Date(D.last).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'')}${D.auto?' · Auto uses the final Pro code on closed 4h candles. The app must be open to read new candles; it catches up when you open it.':''}</div>`;
}
function open(){pp.classList.add('open');btn.classList.add('on');sv();render();scan();clearInterval(timer);timer=setInterval(()=>pp.classList.contains('open')&&scan(),3e5)}
function close(){pp.classList.remove('open');btn.classList.remove('on');clearInterval(timer)}
btn.onclick=()=>pp.classList.contains('open')?close():open();
pp.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='pb'){D.bal=Math.max(0,+t.value||0)}
  else if(t.id==='ps'){D.size=Math.max(1,+t.value||30)}
  else if(t.id==='pt'){D.top=+t.value===40?40:20;sv();scan();return}
  else return;
  sv();render();
});
pp.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;const a=b.dataset.a;
  if(a==='x')close();
  else if(a==='v'){view=b.dataset.v;render()}
  else if(a==='cfg'){cfg=!cfg;render()}
  else if(a==='auto'){D.auto=!D.auto;sv();render();if(D.auto)scan()}
  else if(a==='reset'){if(confirm('Delete all paper trades and start again from now?')){D.trades=[];D.start=Date.now();sv();render()}}
  else if(a==='buy'||a==='sell'){
    const p=BARS.length?BARS[BARS.length-1].c:0,o=D.trades.find(x=>x.src==='m'&&x.sym===S.sym&&x.ret==null);if(!p)return;
    if(a==='buy'&&!o)D.trades.push({id:'m'+Date.now(),src:'m',sym:S.sym,t0:Date.now(),entry:p,ret:null,sz:D.size});
    else if(a==='sell'&&o){o.t1=Date.now();o.xp=p;o.ret=lr(o.entry,p);o.how='you'}
    prices[S.sym]=p;sv();render();
  }
});
setInterval(()=>{if(pp.classList.contains('open')&&!busy)render()},15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&pp.classList.contains('open'))scan()});
})();
