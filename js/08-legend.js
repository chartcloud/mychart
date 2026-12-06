"use strict";
/* ---------- legend ---------- */
const LIC={eye:'M3 14s4-7 11-7 11 7 11 7-4 7-11 7S3 14 3 14zM14 11a3 3 0 1 0 0 6a3 3 0 1 0 0-6',set:'M14 10a4 4 0 1 0 0 8a4 4 0 1 0 0-8M14 3v3M14 22v3M3 14h3M22 14h3M6.2 6.2l2.1 2.1M19.7 19.7l2.1 2.1M6.2 21.8l2.1-2.1M19.7 8.3l2.1-2.1',del:'M8 8l12 12M20 8L8 20'};
const LBTN=(a,k,t)=>`<button data-a="${a}" data-k="${k}" title="${t}"><svg viewBox="0 0 28 28"><path d="${LIC[a]}"/></svg></button>`;
function legend(i){
  if(!BARS.length)return;if(i==null||i<0||i>=BARS.length)i=BARS.length-1;
  const b=BARS[i],pv=BARS[i-1],ch=pv?(b.c/pv.c-1)*100:0,cc=b.c>=(pv?pv.c:b.o)?'#089981':'#f23645';
  const v=(l,x,c)=>`<span class="v">${l?`<span class="nm">${l}</span>`:''}<span style="color:${c}">${fmt(x)}</span></span>`;
  const row=(n,s,k)=>{if(!k)return `<div class="r"><span class="nm">${n}</span>${s}</div>`;const hd=!!S.hid[k];
    return `<div class="r ri${hd?' off':''}${SELI===k?' sel':''}" data-k="${k}"><span class="nm">${n}</span><span class="lc">${LBTN('eye',k,hd?'Show':'Hide')}${LBTN('set',k,'Settings')}${LBTN('del',k,'Remove')}</span>${hd?'':s}</div>`};
  let h=`<div class="h"><b>${S.sym}</b><span class="nm">· ${S.tf} · ${EXN[S.ex]}</span> ${v('O',b.o,cc)}${v('H',b.h,cc)}${v('L',b.l,cc)}${v('C',b.c,cc)}<span class="v" style="color:${cc}">${ch>=0?'+':''}${ch.toFixed(2)}%</span></div>`;
  if(IND.fbb&&FB&&FB.basis[i]!=null){
    const bs=FB.basis[i],d=FB.dev[i];let s=CFG.plot.on?v('',bs,CFG.plot.color):'';
    LV.forEach((lv,k)=>{if(CFG.up[k].on)s+=v('',bs+lv*d,CFG.up[k].color)});
    LV.forEach((lv,k)=>{if(CFG.dn[k].on)s+=v('',bs-lv*d,CFG.dn[k].color)});
    h+=row(`FBB ${CFG.len} hlc3 ${CFG.mult}`,s,'fbb');
  }
  [['EMA',IND.ema1,E1,'ema1'],['EMA',IND.ema2,E2,'ema2'],['SMA',IND.sma,SM,'sma']].forEach(([n,o,a,k])=>{if(o.on)h+=row(`${n} ${o.len}`,v('',a[i],o.color),k)});
  if(IND.bb.on&&BB)h+=row(`BB ${IND.bb.len} ${IND.bb.mult}`,v('',BB.m[i],IND.bb.color)+v('',BB.u[i],IND.bb.color)+v('',BB.l[i],IND.bb.color),'bb');
  if(IND.vwap.on)h+=row(`VWAP ${IND.vwap.an}`,v('',VW[i],IND.vwap.color),'vwap');
  if(IND.st.on&&ST)h+=row(`Supertrend ${IND.st.len} ${IND.st.mult}`,v('',ST.val[i],ST.dir[i]===1?IND.st.up:IND.st.dn),'st');
  if(IND.dc.on&&DC)h+=row(`Donchian ${IND.dc.len}`,v('',DC.u[i],IND.dc.color)+v('',DC.m[i],IND.dc.color)+v('',DC.l[i],IND.dc.color),'dc');
  if(IND.vol)h+=row('Vol',`<span class="v" style="color:var(--txt)">${cmp.format(b.v)}</span>`,'vol');
  $('#leg').innerHTML=h;
  PR.leg.innerHTML=row(`RSI ${IND.rsi.len}`,`<span class="v" style="color:${IND.rsi.color}">${RS[i]==null?'–':RS[i].toFixed(2)}</span>`,'rsi');
  if(CR){const f=x=>x==null?'–':x.toFixed(1);PC.leg.innerHTML=row(`cRSI ${IND.crsi.cyc} ${IND.crsi.vib} ${IND.crsi.lev}`,`<span class="v" style="color:#00bcd4">${f(CR.db[i])}</span><span class="v" style="color:#00bcd4">${f(CR.ub[i])}</span><span class="v" style="color:${IND.crsi.color}">${f(CR.c[i])}</span>`,'crsi')}
  if(MD)PM.leg.innerHTML=row(`MACD ${IND.macd.f} ${IND.macd.s} ${IND.macd.g}`,v('',MD.h[i],(MD.h[i]||0)>=0?'#26a69a':'#ef5350')+v('',MD.m[i],'#2962ff')+v('',MD.g[i],'#ff6d00'),'macd');
}
