"use strict";
/* ---------- pro features: View menu, right-click menu ---------- */
(function(){
const mk=(id,cls)=>{let e=document.getElementById(id);if(!e){e=document.createElement('div');e.id=id;if(cls)e.className=cls;document.body.appendChild(e)}return e};
const VIEWS=[['Log scale','#log'],['Info above chart','#vlg'],['Price tags','#vtg'],['RSI / MACD panes','#vpn']];

/* View menu */
const vm=mk('viewMenu','pm');
function viewBuild(){vm.innerHTML=VIEWS.map(([n,s])=>`<button data-s="${s}"><span>${n}</span><i class="${$(s).classList.contains('on')?'on':''}"></i></button>`).join('')}
$('#vw').onclick=e=>{e.stopPropagation();if(vm.classList.contains('open')){vm.classList.remove('open');return}
  viewBuild();const r=$('#vw').getBoundingClientRect();vm.style.top=r.bottom+6+'px';vm.style.left=Math.max(8,Math.min(innerWidth-vm.offsetWidth-8,r.right-200))+'px';vm.classList.add('open')};
vm.onclick=e=>{const b=e.target.closest('button');if(!b)return;$(b.dataset.s).click();viewBuild()};

/* right-click menu on drawings */
const cm=mk('ctxMenu','pm');
$('#mainBox').addEventListener('contextmenu',e=>{
  if(tool||e.target.closest('#pbar'))return;
  const{x,y}=rel(e),h=x<W&&y<H&&!S.hide?hit(x,y,false):null;if(!h)return;
  e.preventDefault();select(h.d);const d=h.d,fib=d.k==='fibret'||d.k==='fibext';
  cm.innerHTML=(fib?'<button data-a="set"><span>Settings</span></button>':'')+'<button data-a="dup"><span>Clone</span></button><button data-a="front"><span>Bring to front</span></button><button data-a="back"><span>Send to back</span></button><button data-a="del" class="dn"><span>Delete</span></button>';
  cm.style.left=Math.min(e.clientX,innerWidth-190)+'px';cm.style.top=Math.min(e.clientY,innerHeight-220)+'px';cm.classList.add('open');cm.d=d;
},true);
cm.onclick=e=>{const b=e.target.closest('button'),d=cm.d;if(!b||!d)return;const a=b.dataset.a;
  if(a==='set')fibDlg(d);
  else if(a==='dup'){const c=JSON.parse(JSON.stringify(d));c.p.forEach(q=>q.t+=5*IV);commit(c)}
  else if(a==='front'||a==='back'){snap();DR.splice(DR.indexOf(d),1);a==='front'?DR.push(d):DR.unshift(d);saveDR();NEED=1}
  else if(a==='del')del(d);
  cm.classList.remove('open')};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.pm,#vw'))document.querySelectorAll('.pm.open').forEach(m=>m.classList.remove('open'))},true);
addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.pm.open').forEach(m=>m.classList.remove('open'))});
addEventListener('resize',()=>document.querySelectorAll('.pm.open').forEach(m=>m.classList.remove('open')));

})();
