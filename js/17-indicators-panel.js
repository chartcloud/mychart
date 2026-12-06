"use strict";
/* ---------- indicators panel ---------- */
const OPEN={};
function drawer(){
  const num=(l,p,v,st=1,int=1)=>`<label class="f">${l}<input type="number" data-path="${p}" value="${v}" step="${st}" min="${st}"${int?' data-int':''}></label>`;
  const col=(l,p,v)=>`<label class="f">${l}<input type="color" data-path="${p}" value="${v}"></label>`;
  const sec=(key,name,desc,on,body)=>`<div class="ind${OPEN[key]?' x':''}" data-sec="${key}"><div class="ih"><input type="checkbox" class="tg" data-path="${on}" ${getPath(on)?'checked':''}><span class="n">${name}</span><span class="d">${desc}</span><span class="ch">${body?'›':''}</span></div>${body?`<div class="ib">${body}</div>`:''}</div>`;
  const lvRow=(label,i)=>{const u=i<0?CFG.plot:CFG.up[i],s=i<0?'plot':'up.'+i;
    return `<tr><td>${label}</td><td><input type="checkbox" data-path="C.${s}.on" ${u.on?'checked':''}> <input type="color" data-path="C.${s}.color" value="${u.color}"></td>`+
      (i<0?'<td></td>':`<td><input type="checkbox" data-path="C.dn.${i}.on" ${CFG.dn[i].on?'checked':''}> <input type="color" data-path="C.dn.${i}.color" value="${CFG.dn[i].color}"></td>`)+'</tr>'};
  const sel=(l,p,v,o)=>`<label class="f">${l}<select data-path="${p}">${o.map(([a,b])=>`<option value="${a}"${a===v?' selected':''}>${b}</option>`).join('')}</select></label>`;
  const m=IND;
  $('#drawer').innerHTML=`<div class="dh">Indicators<button class="b" id="cls" title="Close">✕</button></div>`+
    '<div class="dg">Overlays</div>'+
    sec('fbb','Fibonacci Bollinger Bands',`${CFG.len} · ${CFG.mult}`,'I.fbb',num('Length','C.len',CFG.len)+num('Multiplier','C.mult',CFG.mult,0.05,0)+
      `<label class="f">Price labels<input type="checkbox" class="tg" data-path="C.labels" ${CFG.labels?'checked':''}></label><table><tr><th>Level</th><th>Upper</th><th>Lower</th></tr>${lvRow('Basis',-1)}${LV.map((v,i)=>lvRow(v,i)).join('')}</table>`)+
    sec('ema1','EMA',m.ema1.len,'I.ema1.on',num('Length','I.ema1.len',m.ema1.len)+col('Color','I.ema1.color',m.ema1.color))+
    sec('ema2','EMA',m.ema2.len,'I.ema2.on',num('Length','I.ema2.len',m.ema2.len)+col('Color','I.ema2.color',m.ema2.color))+
    sec('sma','SMA',m.sma.len,'I.sma.on',num('Length','I.sma.len',m.sma.len)+col('Color','I.sma.color',m.sma.color))+
    sec('bb','Bollinger Bands',`${m.bb.len} · ${m.bb.mult}`,'I.bb.on',num('Length','I.bb.len',m.bb.len)+num('Multiplier','I.bb.mult',m.bb.mult,0.1,0)+col('Color','I.bb.color',m.bb.color))+
    sec('vwap','VWAP',m.vwap.an,'I.vwap.on',sel('Resets every','I.vwap.an',m.vwap.an,[['day','day'],['week','week'],['month','month']])+col('Color','I.vwap.color',m.vwap.color))+
    sec('st','Supertrend',`${m.st.len} · ${m.st.mult}`,'I.st.on',num('ATR length','I.st.len',m.st.len)+num('Multiplier','I.st.mult',m.st.mult,0.1,0)+col('Up color','I.st.up',m.st.up)+col('Down color','I.st.dn',m.st.dn))+
    sec('dc','Donchian Channel',m.dc.len,'I.dc.on',num('Length','I.dc.len',m.dc.len)+col('Color','I.dc.color',m.dc.color))+
    '<div class="dg">Volume &amp; oscillators</div>'+
    sec('vol','Volume','','I.vol','')+
    sec('rsi','RSI',m.rsi.len,'I.rsi.on',num('Length','I.rsi.len',m.rsi.len)+col('Color','I.rsi.color',m.rsi.color))+
    sec('macd','MACD',`${m.macd.f} · ${m.macd.s} · ${m.macd.g}`,'I.macd.on',num('Fast','I.macd.f',m.macd.f)+num('Slow','I.macd.s',m.macd.s)+num('Signal','I.macd.g',m.macd.g))+
    sec('crsi','cRSI',`${m.crsi.cyc} · ${m.crsi.vib} · ${m.crsi.lev}`,'I.crsi.on',num('Dominant cycle','I.crsi.cyc',m.crsi.cyc)+num('Vibration','I.crsi.vib',m.crsi.vib)+num('Leveling %','I.crsi.lev',m.crsi.lev)+col('Color','I.crsi.color',m.crsi.color))+
    `<div class="df"><button class="b" id="rst">Reset to defaults</button></div>`;
}
function getPath(p){const ks=p.split('.');let o=ks.shift()==='C'?CFG:IND;for(const k of ks)o=o[k];return o}
function setPath(p,v){const ks=p.split('.');let o=ks.shift()==='C'?CFG:IND;const last=ks.pop();for(const k of ks)o=o[k];o[last]=v}
$('#drawer').addEventListener('input',e=>{
  const t=e.target,p=t.dataset.path;if(!p)return;
  let v=t.type==='checkbox'?t.checked:t.type==='number'?parseFloat(t.value):t.value;
  if(t.type==='number'){if(!(v>0))return;if(t.hasAttribute('data-int'))v=Math.max(2,Math.round(v))}
  setPath(p,v);save('cfg',CFG);save('ind',IND);calc();styles();
  if(t.type==='select-one'){const s=t.closest('.ind'),d=s&&s.querySelector('.ih .d');if(d)d.textContent=t.value}
  if(t.type==='number'){const s=t.closest('.ind'),d=s&&s.querySelector('.ih .d');if(d&&s.dataset.sec!=='vol'){const k=s.dataset.sec,x=k==='fbb'?`${CFG.len} · ${CFG.mult}`:k==='bb'?`${IND.bb.len} · ${IND.bb.mult}`:k==='macd'?`${IND.macd.f} · ${IND.macd.s} · ${IND.macd.g}`:k==='crsi'?`${IND.crsi.cyc} · ${IND.crsi.vib} · ${IND.crsi.lev}`:k==='st'?`${IND.st.len} · ${IND.st.mult}`:IND[k].len;d.textContent=x}}
});
$('#drawer').addEventListener('click',e=>{
  if(e.target.closest('#cls'))$('#drawer').classList.remove('open');
  if(e.target.id==='rst'){CFG=defCfg();IND=defInd();save('cfg',CFG);save('ind',IND);drawer();calc();styles()}
  const h=e.target.closest('.ih');if(h&&!e.target.matches('input')){const s=h.parentNode;if(!s.querySelector('.ib'))return;s.classList.toggle('x');OPEN[s.dataset.sec]=s.classList.contains('x')}
});
$('#cfg').onclick=()=>$('#drawer').classList.toggle('open');
const scrim=document.createElement('div');scrim.id='scrim';document.body.appendChild(scrim);
new MutationObserver(()=>scrim.classList.toggle('open',$('#drawer').classList.contains('open'))).observe($('#drawer'),{attributes:true,attributeFilter:['class']});
scrim.onclick=()=>$('#drawer').classList.remove('open');
addEventListener('keydown',e=>{if(e.key==='Escape')$('#drawer').classList.remove('open')});
