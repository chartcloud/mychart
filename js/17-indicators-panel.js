"use strict";
/* ---------- indicators: list popup + one settings dialog per indicator ---------- */
const OPEN={};
const INAME={fbb:'Fibonacci Bollinger Bands',ema1:'EMA',ema2:'EMA',sma:'SMA',bb:'Bollinger Bands',vwap:'VWAP',st:'Supertrend',dc:'Donchian Channel',vol:'Volume',rsi:'RSI',macd:'MACD',crsi:'cRSI'};
const IONP={fbb:'I.fbb',vol:'I.vol'};const ionPath=k=>IONP[k]||`I.${k}.on`;
function indDesc(k){const m=IND;return({fbb:`${CFG.len} · ${CFG.mult}`,ema1:m.ema1.len,ema2:m.ema2.len,sma:m.sma.len,bb:`${m.bb.len} · ${m.bb.mult}`,vwap:m.vwap.an,st:`${m.st.len} · ${m.st.mult}`,dc:m.dc.len,vol:'',rsi:m.rsi.len,macd:`${m.macd.f} · ${m.macd.s} · ${m.macd.g}`,crsi:`${m.crsi.cyc} · ${m.crsi.vib} · ${m.crsi.lev}`})[k]}
function indBody(k){
  const num=(l,p,v,st=1,int=1)=>`<label class="f">${l}<input type="number" data-path="${p}" value="${v}" step="${st}" min="${st}"${int?' data-int':''}></label>`;
  const col=(l,p,v)=>`<label class="f">${l}<input type="color" data-path="${p}" value="${v}"></label>`;
  const sel=(l,p,v,o)=>`<label class="f">${l}<select data-path="${p}">${o.map(([a,b])=>`<option value="${a}"${a===v?' selected':''}>${b}</option>`).join('')}</select></label>`;
  const lvRow=(label,i)=>{const u=i<0?CFG.plot:CFG.up[i],s=i<0?'plot':'up.'+i;
    return `<tr><td>${label}</td><td><input type="checkbox" data-path="C.${s}.on" ${u.on?'checked':''}> <input type="color" data-path="C.${s}.color" value="${u.color}"></td>`+
      (i<0?'<td></td>':`<td><input type="checkbox" data-path="C.dn.${i}.on" ${CFG.dn[i].on?'checked':''}> <input type="color" data-path="C.dn.${i}.color" value="${CFG.dn[i].color}"></td>`)+'</tr>'};
  const m=IND;
  return({
    fbb:()=>num('Length','C.len',CFG.len)+num('Multiplier','C.mult',CFG.mult,0.05,0)+`<label class="f">Price labels<input type="checkbox" class="tg" data-path="C.labels" ${CFG.labels?'checked':''}></label><table><tr><th>Level</th><th>Upper</th><th>Lower</th></tr>${lvRow('Basis',-1)}${LV.map((v,i)=>lvRow(v,i)).join('')}</table>`,
    ema1:()=>num('Length','I.ema1.len',m.ema1.len)+col('Color','I.ema1.color',m.ema1.color),
    ema2:()=>num('Length','I.ema2.len',m.ema2.len)+col('Color','I.ema2.color',m.ema2.color),
    sma:()=>num('Length','I.sma.len',m.sma.len)+col('Color','I.sma.color',m.sma.color),
    bb:()=>num('Length','I.bb.len',m.bb.len)+num('Multiplier','I.bb.mult',m.bb.mult,0.1,0)+col('Color','I.bb.color',m.bb.color),
    vwap:()=>sel('Resets every','I.vwap.an',m.vwap.an,[['day','day'],['week','week'],['month','month']])+col('Color','I.vwap.color',m.vwap.color),
    st:()=>num('ATR length','I.st.len',m.st.len)+num('Multiplier','I.st.mult',m.st.mult,0.1,0)+col('Up color','I.st.up',m.st.up)+col('Down color','I.st.dn',m.st.dn),
    dc:()=>num('Length','I.dc.len',m.dc.len)+col('Color','I.dc.color',m.dc.color),
    rsi:()=>num('Length','I.rsi.len',m.rsi.len)+col('Color','I.rsi.color',m.rsi.color),
    macd:()=>num('Fast','I.macd.f',m.macd.f)+num('Slow','I.macd.s',m.macd.s)+num('Signal','I.macd.g',m.macd.g),
    crsi:()=>num('Dominant cycle','I.crsi.cyc',m.crsi.cyc)+num('Vibration','I.crsi.vib',m.crsi.vib)+num('Leveling %','I.crsi.lev',m.crsi.lev)+col('Color','I.crsi.color',m.crsi.color)
  })[k]?.()||'';
}
const GEAR='<svg viewBox="0 0 28 28"><path d="M14 10a4 4 0 1 0 0 8a4 4 0 1 0 0-8M14 3v3M14 22v3M3 14h3M22 14h3M6.2 6.2l2.1 2.1M19.7 19.7l2.1 2.1M6.2 21.8l2.1-2.1M19.7 8.3l2.1-2.1"/></svg>';
function drawer(){
  const row=k=>`<div class="ind${SELI===k?' x':''}" data-sec="${k}"><div class="ih"><span class="n">${INAME[k]}</span><span class="d">${indDesc(k)}</span>${indBody(k)?`<button class="b gb" data-set="${k}" title="Settings">${GEAR}</button>`:''}<input type="checkbox" class="tg" data-path="${ionPath(k)}" ${getPath(ionPath(k))?'checked':''}></div></div>`;
  $('#drawer').innerHTML=`<div class="dh">Indicators<button class="b" id="cls" title="Close">✕</button></div><div class="dg">Overlays</div>`+
    ['fbb','ema1','ema2','sma','bb','vwap','st','dc'].map(row).join('')+'<div class="dg">Volume &amp; oscillators</div>'+['vol','rsi','macd','crsi'].map(row).join('')+
    `<div class="df"><button class="b" id="rst">Reset to defaults</button></div>`;
}
function getPath(p){const ks=p.split('.');let o=ks.shift()==='C'?CFG:IND;for(const k of ks)o=o[k];return o}
function setPath(p,v){const ks=p.split('.');let o=ks.shift()==='C'?CFG:IND;const last=ks.pop();for(const k of ks)o=o[k];o[last]=v}
/* one dialog per indicator */
const idlg=document.createElement('div');idlg.id='idlg';document.body.appendChild(idlg);
let IDK=null;
function indDlg(k){const b=indBody(k);if(!b)return;IDK=k;$('#drawer').classList.remove('open');
  idlg.innerHTML=`<div class="dh">${INAME[k]}<span class="dd">${indDesc(k)}</span><button class="b" data-close title="Close">✕</button></div><div class="ib2">${b}</div><div class="df"><button class="b pr" data-close>Done</button></div>`;
  const wl=$('#wl');idlg.style.right=innerWidth>700?(16+(wl&&wl.offsetWidth?wl.offsetWidth+8:0))+'px':'';
  idlg.classList.add('open')}
function closeDlg(){if(!idlg.classList.contains('open'))return;idlg.classList.remove('open');IDK=null;drawer()}
idlg.addEventListener('click',e=>{if(e.target.closest('[data-close]'))closeDlg()});
let calcT=0;
function onInd(e){
  const t=e.target,p=t.dataset.path;if(!p)return;
  let v=t.type==='checkbox'?t.checked:t.type==='number'?parseFloat(t.value):t.value;
  if(t.type==='number'){if(!(v>0))return;if(t.hasAttribute('data-int'))v=Math.max(2,Math.round(v))}
  setPath(p,v);save('cfg',CFG);save('ind',IND);
  if(t.type==='number'){clearTimeout(calcT);calcT=setTimeout(()=>{calc();styles()},140)}else{calc();styles()}
  if(IDK){const d=idlg.querySelector('.dd');if(d)d.textContent=indDesc(IDK)}
  else{const s=t.closest('.ind'),d=s&&s.querySelector('.ih .d');if(d)d.textContent=indDesc(s.dataset.sec)}
}
$('#drawer').addEventListener('input',onInd);idlg.addEventListener('input',onInd);
$('#drawer').addEventListener('click',e=>{
  if(e.target.closest('#cls'))$('#drawer').classList.remove('open');
  if(e.target.id==='rst'){CFG=defCfg();IND=defInd();save('cfg',CFG);save('ind',IND);drawer();calc();styles()}
  const g=e.target.closest('[data-set]');if(g){indDlg(g.dataset.set);return}
  const h=e.target.closest('.ih');if(h&&!e.target.closest('.tg,.gb')){const c=h.querySelector('.tg');if(c)c.click()}
});
function placeList(){const d=$('#drawer');
  if(innerWidth<=700){d.style.left=d.style.top=d.style.maxHeight='';return}
  const r=$('#cfg').getBoundingClientRect(),w=380;
  d.style.left=Math.max(8,Math.min(r.left,innerWidth-w-12))+'px';d.style.top=(r.bottom+8)+'px';d.style.maxHeight=(innerHeight-r.bottom-20)+'px'}
$('#cfg').onclick=()=>{closeDlg();drawer();placeList();$('#drawer').classList.toggle('open')};
/* non-blocking: the chart stays visible and live; a click anywhere else closes the list */
document.addEventListener('pointerdown',e=>{const d=$('#drawer');if(d.classList.contains('open')&&!e.target.closest('#drawer,#cfg,#ddm'))d.classList.remove('open')},true);
addEventListener('resize',()=>{if($('#drawer').classList.contains('open'))placeList()});
addEventListener('keydown',e=>{if(e.key==='Escape'){$('#drawer').classList.remove('open');closeDlg()}});
