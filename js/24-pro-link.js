"use strict";
/* Elliott Pro: opens the separate pro/ tool on top of the chart, with the current symbol and timeframe */
(function(){
const b=$('#pro');if(!b)return;
const ok=new Set(['1m','3m','5m','15m','30m','1h','2h','4h','6h','8h','12h']);
const ivl=k=>ok.has(k)?k:/^[13]D$/.test(k)?k.toLowerCase():k==='1W'?'1w':'4h';
let box=null;
const close=()=>{if(box){box.remove();box=null}};
b.onclick=()=>{
  close();
  box=document.createElement('div');
  box.style.cssText='position:fixed;inset:0;z-index:99999;background:#0d1015';
  const f=document.createElement('iframe');
  f.title='Elliott Pro';f.style.cssText='width:100%;height:100%;border:0';
  f.src='pro/?sym='+encodeURIComponent(S.sym)+'&tf='+ivl(S.tf)+'&theme='+S.theme;
  box.appendChild(f);document.body.appendChild(box);
};
addEventListener('message',e=>{if(e.data&&e.data.pro==='close')close()});
addEventListener('keydown',e=>{if(e.key==='Escape')close()});
})();
