"use strict";
/* ---------- start ---------- */
theme();styles();applyLog();drawer();sideIcons();setTF(TF[S.tf]?S.tf:'1D');
/* keep charts exactly the size of their boxes after rotate / split-screen / browser bar changes */
let rlT=0;
function relayout(){clearTimeout(rlT);rlT=setTimeout(()=>requestAnimationFrame(()=>{CH.forEach(c=>{const p=c.chartElement().parentElement;if(!p||!p.clientWidth||!p.clientHeight)return;try{c.applyOptions({autoSize:false});c.resize(p.clientWidth,p.clientHeight,true);c.applyOptions({autoSize:true})}catch(e){}});sizeCv();NEED=1}),120)}
addEventListener('resize',relayout);addEventListener('orientationchange',()=>setTimeout(relayout,300));
if(window.visualViewport)visualViewport.addEventListener('resize',relayout);
setTimeout(relayout,600);setTimeout(relayout,1800);
addEventListener('pointercancel',()=>{try{window.dispatchEvent(new PointerEvent('pointerup'))}catch(e){}},true);
