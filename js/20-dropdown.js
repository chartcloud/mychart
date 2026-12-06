"use strict";
/* ---------- custom dropdown menus (replace the native select lists) ---------- */
(()=>{
const m=document.createElement('div');m.id='ddm';document.body.appendChild(m);
let sel=null,kb=-1;
const items=()=>[...m.querySelectorAll('button')];
function close(){m.classList.remove('open');sel=null;kb=-1}
function pick(i){
  const s=sel;if(!s)return;const v=s.options[i].value;close();
  let t=s;if(!t.isConnected)t=(t.id&&document.getElementById(t.id))||document.querySelector('select.'+(t.className||'').split(' ')[0]);
  if(!t)return;t.value=v;t.dispatchEvent(new Event('input',{bubbles:true}));t.dispatchEvent(new Event('change',{bubbles:true}));
}
function open(s){
  sel=s;const r=s.getBoundingClientRect(),tf=s.id==='tf';m.classList.toggle('tf',tf);
  m.innerHTML=[...s.options].map((o,i)=>`<button data-i="${i}" class="${o.selected?'on':''}"${o.disabled?' disabled':''}><span>${o.textContent}</span>${tf?`<i class="fv${favTF().includes(o.value)?' on':''}" data-fav="${o.value}" title="Favourite">${favTF().includes(o.value)?'★':'☆'}</i>`:''}</button>`).join('');
  m.style.minWidth=Math.max(r.width,132)+'px';m.classList.add('open');
  const h=m.offsetHeight,w=m.offsetWidth,below=innerHeight-r.bottom-10,top=below>=Math.min(h,240)||r.top<h?r.bottom+6:r.top-h-6;
  m.style.maxHeight=Math.max(160,Math.min(340,(top>r.top?below:r.top-16)))+'px';
  m.style.top=Math.max(8,top)+'px';m.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';
  const on=m.querySelector('.on');if(on){kb=+on.dataset.i;on.scrollIntoView({block:'center'})}
}
document.addEventListener('mousedown',e=>{
  const s=e.target.closest('select');
  if(s&&!s.disabled&&s.offsetParent!==null&&!s.closest('#ddm')){e.preventDefault();s.focus();sel===s?close():open(s);return}
  if(!e.target.closest('#ddm'))close();
},true);
m.addEventListener('click',e=>{const f=e.target.closest('[data-fav]');if(f){e.stopPropagation();tfFav(f.dataset.fav);const on=favTF().includes(f.dataset.fav);f.classList.toggle('on',on);f.textContent=on?'★':'☆';return}const b=e.target.closest('button');if(b&&!b.disabled)pick(+b.dataset.i)});
addEventListener('keydown',e=>{
  if(!sel)return;const it=items();
  if(e.key==='Escape'){e.stopImmediatePropagation();close();return}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();kb=Math.max(0,Math.min(it.length-1,kb+(e.key==='ArrowDown'?1:-1)));it.forEach((b,i)=>b.classList.toggle('k',i===kb));it[kb].scrollIntoView({block:'nearest'})}
  else if(e.key==='Enter'&&kb>=0){e.preventDefault();pick(kb)}
},true);
addEventListener('resize',close);addEventListener('blur',close);
document.addEventListener('scroll',e=>{if(!e.target.closest||!e.target.closest('#ddm'))close()},true);
})();
