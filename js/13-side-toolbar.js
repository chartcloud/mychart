"use strict";
/* ---------- side toolbar ---------- */
const IS={cur:'M9 5v16l4-4 3 6 2.2-1-3-6H21z',mag:'M8 5v9a6 6 0 0 0 12 0V5h-4v9a2 2 0 0 1-4 0V5zM8 9h4M16 9h4',
  eye:'M3 14s4-7 11-7 11 7 11 7-4 7-11 7S3 14 3 14zM14 11a3 3 0 1 0 0 6a3 3 0 1 0 0-6',eyeoff:'M3 14s4-7 11-7 11 7 11 7-4 7-11 7S3 14 3 14zM5 23L23 5',
  undo:'M10 7L5 12l5 5M5 12h12a6 6 0 0 1 0 12h-5',redo:'M18 7l5 5-5 5M23 12H11a6 6 0 0 0 0 12h5'};
const side=$('#side'),fly=$('#fly');
side.innerHTML=`<button class="t" id="tcur" title="Cursor (Esc)">${svg(IS.cur)}</button>`+GROUPS.map(g=>`<button class="t g" data-g="${g.id}" title="${g.nm}"></button>`).join('')+
  `<hr><button class="t" id="tmag" title="Magnet: snap to OHLC (hold Shift to bypass)">${svg(IS.mag)}</button><button class="t" id="thide" title="Hide drawings"></button>`+
  `<button class="t" id="tundo" title="Undo (Ctrl+Z)">${svg(IS.undo)}</button><button class="t" id="tredo" title="Redo (Ctrl+Y)">${svg(IS.redo)}</button><button class="t" id="tdel" title="Remove all drawings">${svg(I2.trash)}</button><hr><button class="t" id="tthm" title="Light / dark mode"></button>`;
function urUI(){const u=$('#tundo'),r=$('#tredo');if(u)u.classList.toggle('dis',!HIST.length);if(r)r.classList.toggle('dis',!RED.length)}
function sideIcons(){urUI();
  $$('#side [data-g]').forEach(b=>{const g=b.dataset.g;b.innerHTML=icon(S.gl[g]||GROUPS.find(x=>x.id===g).def);b.classList.toggle('on',!!tool&&TOOLS[tool].g===g)});
  $('#tcur').classList.toggle('on',!tool);$('#tmag').classList.toggle('on',S.mag);
  $('#thide').innerHTML=svg(S.hide?IS.eyeoff:IS.eye);$('#thide').classList.toggle('on',S.hide);
}
function setTool(t){
  tool=t;tmp=null;cv.style.pointerEvents=t?'auto':'none';cv.style.cursor=t?'crosshair':'';
  if(t){select(null);if(S.hide){S.hide=false;saveS()}}sideIcons();
}
function pick(k){S.gl[TOOLS[k].g]=k;saveS();closeFly();setTool(k)}
function closeFly(){fly.classList.remove('open');fly.dataset.g=''}
function openFly(g,btn){
  const G=GROUPS.find(x=>x.id===g);
  fly.innerHTML=G.sec.map(([h,ks],j)=>(j?'<hr>':'')+(h?`<h6>${h}</h6>`:'')+ks.map(k=>`<button class="i${tool===k?' on':''}" data-k="${k}">${icon(k)}<span>${TOOLS[k].nm}</span>${TOOLS[k].kb?`<kbd>${TOOLS[k].kb}</kbd>`:''}</button>`).join('')).join('');
  fly.dataset.g=g;fly.classList.add('open');
  fly.style.top=Math.max(6,Math.min(btn.offsetTop-side.scrollTop,$('#wrap').clientHeight-fly.offsetHeight-6))+'px';
}
side.addEventListener('click',e=>{
  const b=e.target.closest('.t');if(!b)return;
  if(b.dataset.g){fly.dataset.g===b.dataset.g?closeFly():openFly(b.dataset.g,b);return}
  closeFly();
  if(b.id==='tcur')setTool(null);
  if(b.id==='tmag'){S.mag=!S.mag;saveS();sideIcons()}
  if(b.id==='thide'){S.hide=!S.hide;saveS();select(null);sideIcons()}
  if(b.id==='tthm'){S.theme=S.theme==='dark'?'light':'dark';saveS();theme()}
  if(b.id==='tundo')undo();
  if(b.id==='tredo')redo();
  if(b.id==='tdel'&&DR.length&&confirm('Remove all drawings on '+S.sym+'?')){snap();DR=[];saveDR();select(null)}
});
fly.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b)pick(b.dataset.k)});
document.addEventListener('pointerdown',e=>{if(fly.classList.contains('open')&&!e.target.closest('#fly,#side'))closeFly()});
addEventListener('keydown',e=>{
  if(e.target.matches('input,select,textarea'))return;
  if(e.key==='Escape'){closeFly();if(tool)setTool(null);else if(SEL)select(null);else selInd(null)}
  else if((e.key==='Delete'||e.key==='Backspace')&&SEL){e.preventDefault();del(SEL)}
  else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo()}
  else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo()}
  else if(e.altKey){const k={KeyT:'trend',KeyH:'hline',KeyJ:'hray',KeyV:'vline',KeyC:'cross',KeyF:'fibret'}[e.code];if(k){e.preventDefault();pick(k)}}
});
