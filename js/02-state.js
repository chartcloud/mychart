"use strict";
/* ---------- state ---------- */
const OLD=LS('state',{});
const S=Object.assign({sym:OLD.sym||'BTCUSDT',tf:OLD.tf||'1D',log:!!OLD.log,theme:'light',ex:'binance',hid:{},mag:false,hide:false,gl:{},nl:false,nt:false,np:false},LS('cv_state',{}));
const saveS=()=>save('cv_state',S);
const LV=[0.236,0.382,0.5,0.618,0.764,1];
const COL=['#4f9d57','#e8a33d','#f2b866','#8e98a6','#e06c75','#e5484d'];
const defCfg=()=>({len:249,mult:2.75,labels:true,plot:{on:true,color:'#2aa89a',w:2},
  up:LV.map((_,i)=>({on:true,color:COL[i],w:i==5?2:1})),dn:LV.map((_,i)=>({on:true,color:COL[i],w:i==5?2:1}))});
let CFG=LS('cfg',null);
if(!CFG||!CFG.up||CFG.up.length!==LV.length)CFG=defCfg();
if(CFG.labels==null)CFG.labels=true;
const defInd=()=>({fbb:true,vol:true,ema1:{on:false,len:20,color:'#f7a600'},ema2:{on:false,len:50,color:'#2962ff'},sma:{on:false,len:200,color:'#e91e63'},
  bb:{on:false,len:20,mult:2,color:'#2196f3'},vwap:{on:false,an:'day',color:'#00b8d9'},st:{on:false,len:10,mult:3,up:'#26a69a',dn:'#ef5350'},dc:{on:false,len:20,color:'#8f9bb3'},
  rsi:{on:true,len:14,color:'#7e57c2'},macd:{on:false,f:12,s:26,g:9},crsi:{on:true,cyc:20,vib:10,lev:10,color:'#e040fb'}});
let IND=Object.assign(defInd(),LS('ind',{}));
let BASE=[],BARS=[],IDX=new Map(),FB=null,RS=[],E1=[],E2=[],SM=[],BB=null,MD=null,IV=864e5,TFD=plan(EXN[S.ex]?S.ex:(S.ex='binance'),TF[S.tf]?S.tf:(S.tf='1D')),ws=null,poll=null,loadId=0,dirty=false,more=false,ended=false;
let CUT=null,CUTK='';
