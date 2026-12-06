"use strict";
/* ---------- drawing tools ---------- */
const PF='M4 24L13 15M13 15L25 9M7 9L25 3M19 21L25 15M7 9L19 21';
const TD=[
 ['trend','lines','Trendline',2,'M6 22L22 6',[[6,22],[22,6]],'Alt + T'],
 ['ray','lines','Ray',2,'M6 22L24 4',[[6,22],[14,14]]],
 ['info','lines','Info line',2,'M5 18L17 6M15 19h9v6h-9z',[[5,18],[17,6]]],
 ['ext','lines','Extended line',2,'M3 25L25 3',[[10,18],[18,10]]],
 ['angle','lines','Trend angle',2,'M5 22L21 7M5 22h18M14 22a9 9 0 0 0-2.6-6.4',[[5,22],[21,7]]],
 ['hline','lines','Horizontal line',1,'M3 14h22',[[14,14]],'Alt + H'],
 ['hray','lines','Horizontal ray',1,'M8 14h17',[[8,14]],'Alt + J'],
 ['vline','lines','Vertical line',1,'M14 3v22',[[14,14]],'Alt + V'],
 ['cross','lines','Crossline',1,'M3 14h22M14 3v22',[[14,14]],'Alt + C'],
 ['pchan','lines','Parallel channel',3,'M4 17L18 5M10 24L24 12',[[4,17],[18,5],[24,12]]],
 ['regr','lines','Regression trend',2,'M4 14L24 6M4 19L24 11M4 24L24 16',[[4,19],[24,11]]],
 ['flat','lines','Flat top/bottom',3,'M4 18L22 8M4 24h20',[[4,18],[22,8],[14,24]]],
 ['disj','lines','Disjoint channel',3,'M4 14L22 5M4 14L22 23',[[4,14],[22,5],[22,23]]],
 ['pf','lines','Pitchfork',3,PF,[[4,24],[7,9],[19,21]]],
 ['schiff','lines','Schiff pitchfork',3,PF,[[4,24],[13,15],[7,9]]],
 ['mschiff','lines','Modified Schiff pitchfork',3,PF,[[5,17],[7,9],[19,21]]],
 ['ipf','lines','Inside pitchfork',3,PF,[[4,24],[19,21],[13,15]]],
 ['fibret','fib','Fib retracement',2,'M4 6h20M4 11h20M4 16h20M4 21h20',[[6,21],[22,6]],'Alt + F'],
 ['fibext','fib','Trend-based fib extension',3,'M4 23L10 11L15 18M17 5h8M17 10h8M17 15h8',[[4,23],[10,11],[15,18]]],
 ['fibchan','fib','Fib channel',3,'M4 15L18 4M6 20L22 8M9 25L25 13',[[4,15],[18,4],[9,25]]],
 ['fibtz','fib','Fib time zone',2,'M5 4v20M8 4v20M11 4v20M15 4v20M22 4v20',[[5,14],[8,20]]],
 ['fibfan','fib','Fib speed resistance fan',2,'M4 24L24 4M4 24L24 11M4 24L24 17M4 24L11 4M4 24L17 4',[[4,24]]],
 ['fibtime','fib','Trend-based fib time',3,'M4 22L9 9L13 18M16 4v20M20 4v20M25 4v20',[[4,22],[9,9],[13,18]]],
 ['fibcirc','fib','Fib circles',2,'M14 10a4 4 0 1 0 0 8a4 4 0 1 0 0-8M14 6a8 8 0 1 0 0 16a8 8 0 1 0 0-16M14 3a11 11 0 1 0 0 22a11 11 0 1 0 0-22',[]],
 ['fibspiral','fib','Fib spiral',2,'M14 15a1.5 1.5 0 0 1 1.5-1.5a3 3 0 0 1 3 3a5 5 0 0 1-5 5a7.5 7.5 0 0 1-7.5-7.5a10 10 0 0 1 10-10',[[14,15]]],
 ['fibarcs','fib','Fib speed resistance arcs',2,'M3 21a11 11 0 0 1 22 0M7 21a7 7 0 0 1 14 0M10.5 21a3.5 3.5 0 0 1 7 0',[[14,21]]],
 ['fibwedge','fib','Fib wedge',3,'M4 24h20M4 24L17 6M11 24a7 7 0 0 0-2.9-5.7M17 24a13 13 0 0 0-5.4-10.5',[[4,24],[24,24],[17,6]]],
 ['pitchfan','fib','Pitchfan',3,'M4 24L23 4M4 24L24 10M4 24L24 16M23 4L24 16',[[4,24],[23,4],[24,16]]],
 ['gannbox','fib','Gann box',2,'M4 4h20v20H4zM4 9h20M4 14h20M4 19h20M9 4v20M14 4v20M19 4v20',[[4,24],[24,4]]],
 ['gannsqfix','fib','Gann square fixed',2,'M4 4h20v20H4zM4 24L24 4M4 4l20 20M4 14h20M14 4v20',[[4,24]]],
 ['gannsq','fib','Gann square',2,'M4 4h20v20H4zM4 24L24 4M4 24L24 14M4 24L14 4M4 14h20M14 4v20',[[4,24],[24,4]]],
 ['gannfan','fib','Gann fan',2,'M4 24L24 4M4 24L24 10M4 24L24 16M4 24L24 21M4 24L10 4M4 24L16 4',[[4,24]]],
 ['xabcd','pat','XABCD pattern',5,'M3 20L8 6L13 16L19 8L25 22',1],
 ['cypher','pat','Cypher pattern',5,'M3 18L9 6L14 14L20 4L25 22',1],
 ['hs','pat','Head and shoulders',7,'M2 22L6 13L9 17L14 5L18 17L22 13L26 22',1],
 ['abcd','pat','ABCD pattern',4,'M4 22L10 8L16 16L24 4',1],
 ['tripat','pat','Triangle pattern',4,'M3 6L8 22L14 9L19 19',1],
 ['three','pat','Three drives pattern',6,'M2 22L6 14L10 18L15 9L19 14L25 4',1],
 ['ew1','pat','Elliott impulse wave (1·2·3·4·5)',6,'M3 24L7 16L10 19L16 6L19 11L25 3',1],
 ['ew2','pat','Elliott correction wave (A·B·C)',4,'M4 5L11 19L16 12L24 24',1],
 ['ew3','pat','Elliott triangle wave (A·B·C·D·E)',6,'M3 14L8 5L12 21L16 9L20 18L25 12',1],
 ['ew4','pat','Elliott double combo wave (W·X·Y)',4,'M4 22L11 6L16 14L24 3',1],
 ['ew5','pat','Elliott triple combo wave (W·X·Y·X·Z)',6,'M3 23L8 12L12 17L17 7L21 12L25 3',1],
 ['box','shape','Rectangle',2,'M5 7h18v14H5z',[[5,21],[23,7]]],
 ['arrow','shape','Arrow',2,'M6 22L22 6M13 6h9v9',[[6,22]]],
 ['measure','shape','Price & date range',2,'M5 5h18v18H5zM14 9v10M10 13l4-4 4 4',[]],
 ['text','shape','Text',1,'M7 7h14M14 7v15',[]]
];
const TOOLS={};
TD.forEach(([k,g,nm,n,ic,dt,kb])=>{if(dt===1){const a=ic.slice(1).split('M')[0].match(/[\d.]+/g).map(Number);dt=[];for(let i=0;i<a.length;i+=2)dt.push([a[i],a[i+1]])}TOOLS[k]={g,nm,n,ic,dt,kb}});
const GROUPS=[
 {id:'lines',nm:'Lines, channels & pitchforks',def:'trend',sec:[[null,['trend','ray','info','ext','angle','hline','hray','vline','cross']],['Channels',['pchan','regr','flat','disj']],['Pitchforks',['pf','schiff','mschiff','ipf']]]},
 {id:'fib',nm:'Fibonacci & Gann',def:'fibret',sec:[['Fibonacci',['fibret','fibext','fibchan','fibtz','fibfan','fibtime','fibcirc','fibspiral','fibarcs','fibwedge','pitchfan']],['Gann',['gannbox','gannsqfix','gannsq','gannfan']]]},
 {id:'pat',nm:'Patterns & Elliott waves',def:'xabcd',sec:[['Chart patterns',['xabcd','cypher','hs','abcd','tripat','three']],['Elliott waves',['ew1','ew2','ew3','ew4','ew5']]]},
 {id:'shape',nm:'Shapes & annotations',def:'box',sec:[['Shapes & annotations',['box','arrow','measure','text']]]}
];
const LBL={xabcd:['X','A','B','C','D'],cypher:['X','A','B','C','D'],abcd:['A','B','C','D'],tripat:['A','B','C','D'],hs:['','Left shoulder','','Head','','Right shoulder',''],
 three:['','1','','2','','3'],ew1:['0','1','2','3','4','5'],ew2:['0','A','B','C'],ew3:['0','A','B','C','D','E'],ew4:['0','W','X','Y'],ew5:['0','W','X','Y','X','Z']};
const svg=(d,dots=[])=>`<svg viewBox="0 0 28 28"><path d="${d}"/>${dots.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2"/>`).join('')}</svg>`;
const icon=k=>svg(TOOLS[k].ic,TOOLS[k].dt);
const defCol=k=>TOOLS[k].g==='fib'?'#787b86':'#2962ff';
const defW=k=>TOOLS[k].g==='fib'||k==='box'?1:2;
const newD=(k,p)=>({k,p,c:defCol(k),w:defW(k)});
function migrate(d){if(!d)return null;if(d.p)return TOOLS[d.k]?d:null;const k=d.k==='fib'?'fibret':d.k;if(!TOOLS[k]||!d.a)return null;const o=newD(k,[d.a,d.b].filter(Boolean));if(d.s)o.s=d.s;return o}
const loadDR=s=>LS('dr_'+s,[]).map(migrate).filter(d=>d&&!d.au);
let DR=loadDR(S.sym),HIST=[],RED=[],tool=null,tmp=null,SEL=null,HOV=null;
const saveDR=()=>save('dr_'+S.sym,DR.filter(d=>!d.au));   /* auto Elliott counts belong to one symbol + timeframe, so they are never stored */
const snap=()=>{HIST.push(JSON.stringify(DR));RED.length=0;if(HIST.length>60)HIST.shift();typeof urUI==='function'&&urUI()};
