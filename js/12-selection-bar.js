"use strict";
/* ---------- selection bar ---------- */
const SW=['#2962ff','#089981','#f23645','#ff9800','#9c27b0','#00bcd4','#787b86','#131722'];
const I2={clone:'M9 9h13v13H9zM6 19V6h13',trash:'M6 8h16M11 8V5h6v3M8 8l1 15h10l1-15M12 12v7M16 12v7',edit:'M6 22l1-5L18 6l4 4L11 21zM15 9l4 4'};
/* the bar can be dragged by its grip and collapsed to a small one */
const PB=(()=>{const d={x:null,y:null,min:true};try{return Object.assign(d,JSON.parse(localStorage.getItem('pbar_ui2')))}catch(e){return d}})();
const pbSave=()=>{try{localStorage.setItem('pbar_ui2',JSON.stringify(PB))}catch(e){}};
const GRIP='<span class="pgrip" title="Drag to move" style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:28px;margin-right:2px;cursor:grab;touch-action:none;color:#9a9ea8;flex:none"><svg viewBox="0 0 28 28" width="18" height="18"><path d="M10 8h0M18 8h0M10 14h0M18 14h0M10 20h0M18 20h0" stroke-width="3" stroke-linecap="round"/></svg></span>';
function pbPos(){const b=$('#pbar'),mb=$('#mainBox');if(PB.x==null){b.style.left=b.style.top=b.style.transform='';return}
  PB.x=Math.max(0,Math.min(PB.x,mb.clientWidth-b.offsetWidth));PB.y=Math.max(0,Math.min(PB.y,mb.clientHeight-b.offsetHeight));
  b.style.left=PB.x+'px';b.style.top=PB.y+'px';b.style.transform='none'}
function pbar(){
  const fp=document.getElementById('fibdlg');if(fp&&fp._d!==SEL)fp.remove();
  const b=$('#pbar');if(!SEL){b.classList.remove('open');return}
  b.innerHTML=SW.map(c=>`<span class="sw${SEL.c===c?' on':''}" data-c="${c}" style="background:${c}"></span>`).join('')+
    `<input type="color" data-cc value="${SEL.c}" title="Custom color"><span class="sep"></span>`+
    [1,2,3,4].map(w=>`<button class="b wb${SEL.w===w?' on':''}" data-w="${w}" title="${w}px"><i style="height:${w}px"></i></button>`).join('')+'<span class="sep"></span>'+
    (SEL.k==='text'?`<button class="b" data-e title="Edit text">${svg(I2.edit)}</button>`:'')+((SEL.k==='fibret'||SEL.k==='fibext')?`<button class="b" data-fib title="Fib settings">⚙</button>`:'')+
    `<button class="b" data-dup title="Clone">${svg(I2.clone)}</button><button class="b" data-del title="Delete (Del)">${svg(I2.trash)}</button>`;
  if(PB.min)b.innerHTML=GRIP+'<button class="b" data-min title="Expand">+</button>';
  else b.innerHTML=GRIP+'<button class="b" data-min title="Collapse">–</button><span class="sep"></span>'+b.innerHTML;
  b.classList.add('open');pbPos();
}
{let pd=null;const pb=$('#pbar');
 pb.addEventListener('pointerdown',e=>{const g=e.target.closest('.pgrip');if(!g)return;const r=pb.getBoundingClientRect(),m=$('#mainBox').getBoundingClientRect();pd={dx:e.clientX-r.left,dy:e.clientY-r.top,mx:m.left,my:m.top};try{g.setPointerCapture(e.pointerId)}catch(_){}e.preventDefault()});
 let pfr=0,pe0=null;pb.addEventListener('pointermove',e=>{if(!pd)return;pe0=e;if(!pfr)pfr=requestAnimationFrame(()=>{pfr=0;if(!pd||!pe0)return;PB.x=pe0.clientX-pd.mx-pd.dx;PB.y=pe0.clientY-pd.my-pd.dy;pbPos()})});
 const pe=()=>{if(pd){pd=null;pbSave()}};pb.addEventListener('pointerup',pe);pb.addEventListener('pointercancel',pe);
 pb.addEventListener('click',e=>{if(e.target.closest('[data-min]')){PB.min=!PB.min;pbSave();pbar()}})}
$('#pbar').addEventListener('click',e=>{
  const t=e.target.closest('[data-c],[data-w],[data-e],[data-dup],[data-del]');if(!t||!SEL)return;
  if(t.dataset.c){snap();SEL.c=t.dataset.c}
  else if(t.dataset.w){snap();SEL.w=+t.dataset.w}
  else if(t.hasAttribute('data-del')){del(SEL);return}
  else if(t.hasAttribute('data-dup')){const c=JSON.parse(JSON.stringify(SEL));c.p.forEach(q=>q.t+=5*IV);commit(c);return}
  else if(t.hasAttribute('data-e')){askText(SEL.p[0],SEL);return}
  saveDR();pbar();
});
$('#pbar').addEventListener('input',e=>{if(e.target.dataset.cc!=null&&SEL){SEL.c=e.target.value;saveDR()}});
