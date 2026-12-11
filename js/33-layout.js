"use strict";
/* Arrange tools: move Cut, Elliott, Pro, Paper and Lab between the top bar and the side tools, or hide them.
   The buttons themselves are moved, so everything they already do keeps working. The choice is saved on this device. */
(function(){
try{
const bar=$('#bar'),side=$('#side'),sp=bar&&bar.querySelector('.sp');
if(!bar||!side||!sp)return;
const ITEMS=[['cut','Cut'],['ewa','Elliott'],['pro','Pro'],['paper','Paper'],['lab','Lab']];
const DEF={cut:'side',ewa:'top',pro:'top',paper:'top',lab:'top'},KEY='layout_v1';
let L=null;try{L=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
if(!L||!L.p||!Array.isArray(L.o))L={p:Object.assign({},DEF),o:ITEMS.map(x=>x[0])};
ITEMS.forEach(([id])=>{if(!['top','side','hide'].includes(L.p[id]))L.p[id]=DEF[id];if(!L.o.includes(id))L.o.push(id)});
L.o=L.o.filter(id=>ITEMS.some(x=>x[0]===id));
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(L))}catch(e){}};

/* the divider and the arrange button that live in the side tools */
const mvhr=document.createElement('hr');mvhr.id='mvhr';
const tdel=$('#tdel'),anchor=tdel?tdel.nextElementSibling:null;
side.insertBefore(mvhr,anchor);
const arr=document.createElement('button');arr.className='t';arr.id='tarr';arr.title='Arrange tools';
arr.innerHTML='<svg viewBox="0 0 28 28"><path d="M6 12a2 2 0 1 0 0 4a2 2 0 1 0 0-4M14 12a2 2 0 1 0 0 4a2 2 0 1 0 0-4M22 12a2 2 0 1 0 0 4a2 2 0 1 0 0-4"/></svg>';
side.appendChild(arr);

function apply(){
  let any=false;
  L.o.forEach(id=>{
    const b=$('#'+id);if(!b)return;
    const p=L.p[id];
    if(p==='hide'){b.style.display='none';return}
    b.style.display='';
    if(p==='side'){any=true;b.classList.remove('b');b.classList.add('t');side.insertBefore(b,anchor)}
    else{b.classList.remove('t');b.classList.add('b');bar.insertBefore(b,sp)}
  });
  mvhr.style.display=any?'':'none';
}

/* the arrange sheet */
const st=document.createElement('style');
st.textContent='#side .lbl{display:none}'+
'#lay{position:fixed;inset:0;z-index:100;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.45)}#lay.open{display:flex}'+
'#lay .card{width:min(340px,calc(100% - 24px));max-height:calc(100% - 24px);overflow:auto;box-sizing:border-box;background:var(--pan);color:var(--txt);border:1px solid var(--line);border-radius:16px;padding:14px;box-shadow:var(--sh);font-size:13px}'+
'#lay .hd{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}#lay .hd b{font-size:15px;font-weight:600}'+
'#lay .sub{color:var(--mut);font-size:12px;margin:0 0 8px}'+
'#lay .rw{display:flex;align-items:center;gap:8px;padding:9px 0;border-top:1px solid var(--line)}'+
'#lay .nm{display:flex;align-items:center;gap:8px;flex:1;font-size:14px;font-weight:500}#lay .nm svg{width:20px;height:20px}'+
'#lay .sg{display:flex;border:1px solid var(--line);border-radius:9px;overflow:hidden}'+
'#lay button{height:32px;border:0;background:transparent;color:var(--mut);font-size:12px;font-weight:600;padding:0 10px;cursor:pointer;touch-action:manipulation}'+
'#lay .sg button.on{background:var(--hi);color:var(--acc)}'+
'#lay .mv{display:flex}#lay .mv button{width:30px;padding:0;font-size:11px;border:1px solid var(--line);border-radius:8px;margin-left:4px}'+
'#lay .ft{display:flex;justify-content:space-between;margin-top:10px;border-top:1px solid var(--line);padding-top:10px}'+
'#lay .ft button{border:1px solid var(--line);border-radius:9px;padding:0 14px;color:var(--txt)}#lay .ft .ok{background:var(--hi);color:var(--acc)}';
document.head.appendChild(st);
const lay=document.createElement('div');lay.id='lay';document.body.appendChild(lay);

function render(){
  lay.innerHTML='<div class="card"><div class="hd"><b>Arrange tools</b></div><p class="sub">Choose where each button lives.</p>'+
   L.o.map(id=>{const b=$('#'+id),nm=ITEMS.find(x=>x[0]===id)[1],sv=b&&b.querySelector('svg'),p=L.p[id];
     return`<div class="rw" data-id="${id}"><span class="nm">${sv?sv.outerHTML:''}${nm}</span><span class="sg">`+
      [['top','Top'],['side','Side'],['hide','Hide']].map(([k,t])=>`<button data-p="${k}" class="${p===k?'on':''}">${t}</button>`).join('')+
      `</span><span class="mv"><button data-m="-1" aria-label="Move up">▲</button><button data-m="1" aria-label="Move down">▼</button></span></div>`}).join('')+
   '<div class="ft"><button data-a="reset">Reset</button><button data-a="done" class="ok">Done</button></div></div>';
}
function open(){
  ['--pan','--line','--txt','--mut','--hi','--acc','--bg','--sh'].forEach(v=>lay.style.setProperty(v,getComputedStyle(bar).getPropertyValue(v)));
  render();lay.classList.add('open');
}
const close=()=>lay.classList.remove('open');
arr.addEventListener('click',e=>{e.stopPropagation();open()});
lay.addEventListener('click',e=>{
  if(e.target===lay){close();return}
  const b=e.target.closest('button');if(!b)return;
  const row=b.closest('.rw'),id=row&&row.dataset.id;
  if(b.dataset.p){L.p[id]=b.dataset.p}
  else if(b.dataset.m){const i=L.o.indexOf(id),j=i+(+b.dataset.m);if(j>=0&&j<L.o.length){L.o.splice(j,0,L.o.splice(i,1)[0])}}
  else if(b.dataset.a==='reset'){L={p:Object.assign({},DEF),o:ITEMS.map(x=>x[0])}}
  else if(b.dataset.a==='done'){close();return}
  else return;
  save();apply();render();
});
addEventListener('keydown',e=>{if(e.key==='Escape'&&lay.classList.contains('open'))close()});
apply();
}catch(err){console.error('layout',err)}
})();
