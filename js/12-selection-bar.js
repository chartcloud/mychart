"use strict";
/* ---------- selection bar ---------- */
const SW=['#2962ff','#089981','#f23645','#ff9800','#9c27b0','#00bcd4','#787b86','#131722'];
const I2={clone:'M9 9h13v13H9zM6 19V6h13',trash:'M6 8h16M11 8V5h6v3M8 8l1 15h10l1-15M12 12v7M16 12v7',edit:'M6 22l1-5L18 6l4 4L11 21zM15 9l4 4'};
function pbar(){
  const fp=document.getElementById('fibdlg');if(fp&&fp._d!==SEL)fp.remove();
  const b=$('#pbar');if(!SEL){b.classList.remove('open');return}
  b.innerHTML=SW.map(c=>`<span class="sw${SEL.c===c?' on':''}" data-c="${c}" style="background:${c}"></span>`).join('')+
    `<input type="color" data-cc value="${SEL.c}" title="Custom color"><span class="sep"></span>`+
    [1,2,3,4].map(w=>`<button class="b wb${SEL.w===w?' on':''}" data-w="${w}" title="${w}px"><i style="height:${w}px"></i></button>`).join('')+'<span class="sep"></span>'+
    (SEL.k==='text'?`<button class="b" data-e title="Edit text">${svg(I2.edit)}</button>`:'')+((SEL.k==='fibret'||SEL.k==='fibext')?`<button class="b" data-fib title="Fib settings">⚙</button>`:'')+
    `<button class="b" data-dup title="Clone">${svg(I2.clone)}</button><button class="b" data-del title="Delete (Del)">${svg(I2.trash)}</button>`;
  b.classList.add('open');
}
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
