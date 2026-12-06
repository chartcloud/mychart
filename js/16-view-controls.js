"use strict";
$('#qtf').addEventListener('click',e=>{const b=e.target.closest('.b');if(b)setTF(b.dataset.k)});
function applyLog(){chart.priceScale('right').applyOptions({mode:S.log?1:0});$('#log').classList.toggle('on',S.log)}
$('#log').onclick=()=>{S.log=!S.log;saveS();applyLog()};
function views(){
  document.querySelector('#leg').style.display=S.nl?'none':'';PR.leg.style.display=PM.leg.style.display=PC.leg.style.display=S.nl?'none':'';
  $('#vlg').classList.toggle('on',!S.nl);$('#vtg').classList.toggle('on',!S.nt);$('#vpn').classList.toggle('on',!S.np);
  styles();panes();
}
[['vlg','nl'],['vtg','nt'],['vpn','np']].forEach(([id,k])=>$('#'+id).onclick=()=>{S[k]=!S[k];saveS();views()});
views();
$('#thm').onclick=()=>{S.theme=S.theme==='dark'?'light':'dark';saveS();theme()};
$('#auto').onclick=()=>setAuto(!AUTO);
$('#fit').onclick=()=>{const n=BARS.length;setAuto(true);if(n)chart.timeScale().setVisibleLogicalRange({from:Math.max(0,n-170),to:n+12})};
$('#fs').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen();
