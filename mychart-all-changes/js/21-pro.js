"use strict";
/* ---------- pro features: View menu, right-click menu, Ctrl+K search ---------- */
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

/* Ctrl+K command search */
const ck=mk('cmdk'),cin=document.createElement('input'),cl=document.createElement('div');
cin.placeholder='Search symbol, timeframe, tool or action…';cin.spellcheck=false;cin.autocomplete='off';ck.append(cin,cl);
let items=[],sel=0;
function all(){
  const o=[];
  (S.fav||[]).forEach(f=>o.push({t:'Symbol',n:f.s,sub:f.e,run:()=>{S.ex=f.e;$('#ex').value=f.e;const s=$('#sym');s.value=f.s;s.dispatchEvent(new Event('change'))}}));
  pairs.forEach(p=>o.push({t:'Symbol',n:p,run:()=>{const s=$('#sym');s.value=p;s.dispatchEvent(new Event('change'))}}));
  Object.keys(TF).forEach(k=>o.push({t:'Timeframe',n:k,run:()=>setTF(k)}));
  Object.keys(TOOLS).forEach(k=>o.push({t:'Tool',n:TOOLS[k].nm,sub:TOOLS[k].kb||'',run:()=>pick(k)}));
  VIEWS.forEach(([n,s])=>o.push({t:'View',n:'Toggle '+n.toLowerCase(),run:()=>$(s).click()}));
  o.push({t:'Action',n:'Toggle light / dark mode',run:()=>$('#tthm').click()},{t:'Action',n:'Open indicators',run:()=>$('#cfg').click()},{t:'Action',n:'Toggle watchlist',run:()=>$('#wlb').click()},{t:'Action',n:'Fullscreen',run:()=>$('#fs').click()},{t:'Action',n:'Reset view',run:()=>$('#fit').click()});
  return o;
}
function draw(){
  const q=cin.value.trim().toLowerCase();
  items=all().filter(i=>!q||(i.n+' '+i.t).toLowerCase().includes(q)).slice(0,40);
  if(q)items.sort((a,b)=>(a.n.toLowerCase().startsWith(q)?0:1)-(b.n.toLowerCase().startsWith(q)?0:1));
  sel=Math.min(sel,Math.max(0,items.length-1));
  cl.innerHTML=items.length?items.map((i,k)=>`<div class="ci${k===sel?' on':''}" data-k="${k}"><em>${i.t}</em><b>${i.n}</b><small>${i.sub||''}</small></div>`).join(''):'<div class="ce">No results</div>';
  const a=cl.querySelector('.on');a&&a.scrollIntoView({block:'nearest'});
}
function openK(){sel=0;cin.value='';ck.classList.add('open');draw();cin.focus()}
function closeK(){ck.classList.remove('open');cin.blur()}
function runK(k){const i=items[k];closeK();if(i)i.run()}
cin.oninput=()=>{sel=0;draw()};
cin.onkeydown=e=>{
  if(e.key==='ArrowDown'){e.preventDefault();sel=Math.min(items.length-1,sel+1);draw()}
  else if(e.key==='ArrowUp'){e.preventDefault();sel=Math.max(0,sel-1);draw()}
  else if(e.key==='Enter'){e.preventDefault();runK(sel)}
  else if(e.key==='Escape'){e.stopPropagation();closeK()}
};
cl.onclick=e=>{const c=e.target.closest('.ci');if(c)runK(+c.dataset.k)};
ck.onpointerdown=e=>{if(e.target===ck)closeK()};
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();ck.classList.contains('open')?closeK():openK()}},true);
$('#sk').onclick=openK;
})();
