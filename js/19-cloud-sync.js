/* ===== Cloud sync (Supabase) — fill these two values, see SETUP.md ===== */
const SUPABASE_URL='https://smwuzzpyqkoeetyflrte.supabase.co',SUPABASE_KEY='sb_publishable_VToaR7fZF7eoA4Jna7RKTQ_PHTNTV83';
(()=>{
const KEYS=k=>/^(cv_state|cfg|ind|pro_hist|pro_paper|dr_.+)$/.test(k),TS='cv_sync_ts';
let sb=null,user=null,timer=0,busy=false;
const lsTs=()=>+localStorage.getItem(TS)||0;
const collect=()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(KEYS(k))o[k]=localStorage.getItem(k)}return o};
const apply=(o,ts)=>{Object.keys(o).forEach(k=>KEYS(k)&&localStorage.setItem(k,o[k]));localStorage.setItem(TS,ts)};
const st=t=>{const e=document.getElementById('cmsg');if(e)e.textContent=t;const b=document.getElementById('cloud');if(b)b.classList.toggle('on',!!user)};
async function push(){if(!sb||!user||busy)return;busy=true;
  try{const ts=lsTs()||Date.now();const{error}=await sb.from('workspaces').upsert({user_id:user.id,data:{ts,keys:collect()},updated_at:new Date().toISOString()});
    st(error?'Sync failed: '+error.message:'Saved to cloud '+new Date().toLocaleTimeString())}catch(e){st('Sync failed')}busy=false}
let last=JSON.stringify(collect());
window.cloudDirty=()=>{const now=JSON.stringify(collect());if(now===last)return;last=now;localStorage.setItem(TS,Date.now());if(!user)return;clearTimeout(timer);timer=setTimeout(push,2000)};
async function pull(ask){if(!sb||!user)return;
  try{const{data,error}=await sb.from('workspaces').select('data').eq('user_id',user.id).maybeSingle();if(error)throw error;
    if(!data){await push();return}
    const r=data.data||{},rt=r.ts||0,lt=lsTs();
    if(rt>lt){if(ask&&!confirm('Newer work found from another device. Load it now?'))return;apply(r.keys||{},rt);location.reload()}
    else if(lt>rt)await push();else st('Up to date')}catch(e){st('Cloud error: '+((e&&(e.message||e.error_description))||'network'))}}
const css=document.createElement('style');css.textContent=`
#cmod{position:fixed;inset:0;background:rgba(7,7,7,.62);z-index:999;display:none;align-items:center;justify-content:center;padding:12px}#cmod.open{display:flex}
#cbox{width:min(400px,100%);background:#141414;color:#e7e7e7;border:1px solid rgba(255,255,255,.09);border-radius:18px;padding:22px;box-shadow:0 24px 60px rgba(0,0,0,.6);font-size:13px;max-height:92vh;overflow:auto}
#cbox .ch{display:flex;align-items:center;gap:12px;margin-bottom:18px}
#cbox .ci{width:42px;height:42px;border-radius:12px;display:grid;place-items:center;background:rgba(255,255,255,0.077);color:#ffffff;flex:none}
#cbox .ci svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#cbox h3{margin:0;font-size:17px;font-weight:700;letter-spacing:-.01em}
#cbox .ch p{margin:2px 0 0;color:#959595;font-size:12px;line-height:1.4}
#cbox .ch>div:nth-child(2){flex:1;min-width:0}
#cbox .cxb{width:32px;height:32px;border:0;border-radius:50%;background:transparent;color:#959595;cursor:pointer;font-size:14px;flex:none}#cbox .cxb:hover{background:#242424;color:#fff}
#cbox input{width:100%;height:44px;margin:0 0 10px;border:1px solid rgba(255,255,255,.09);border-radius:11px;background:#1c1c1c;color:#e7e7e7;padding:0 13px;outline:none;font-size:14px}
#cbox input::placeholder{color:#767676}
#cbox input:focus{border-color:#ffffff;box-shadow:0 0 0 3px rgba(255,255,255,0.11)}
#cbox input:-webkit-autofill{-webkit-box-shadow:0 0 0 100px #1c1c1c inset;-webkit-text-fill-color:#e7e7e7;caret-color:#e7e7e7}
#cbox button{font:inherit;cursor:pointer}
#cbox .gbtn,#cbox .pbtn,#cbox .sbtn{width:100%;height:44px;border-radius:11px;font-weight:600;font-size:14px;display:flex;align-items:center;justify-content:center;gap:10px;margin:0 0 10px;border:1px solid transparent;transition:background .12s}
#cbox .gbtn{background:#fff;color:#1f1f1f}#cbox .gbtn:hover{background:#f1f1f1}
#cbox .pbtn{background:#fff;color:#0a0a0a}#cbox .pbtn:hover{background:#e6e6e6}
#cbox .sbtn{background:#1c1c1c;color:#e7e7e7;border-color:rgba(255,255,255,.09)}#cbox .sbtn:hover{background:#242424}
#cbox .lnk{display:block;margin:6px auto 0;border:0;background:none;color:#959595;font-size:12.5px;padding:6px}#cbox .lnk:hover{color:#fff}
#cbox .or{display:flex;align-items:center;gap:10px;margin:14px 0;color:#767676;font-size:11px;text-transform:uppercase;letter-spacing:.1em}
#cbox .or::before,#cbox .or::after{content:"";flex:1;height:1px;background:rgba(255,255,255,.08)}
#cbox .row2{display:flex;gap:8px}#cbox .row2 .sbtn,#cbox .row2 .pbtn{margin-bottom:0}
#cbox .acc{display:flex;align-items:center;gap:12px;padding:12px;margin-bottom:14px;border-radius:12px;background:#1c1c1c;border:1px solid rgba(255,255,255,.07)}
#cbox .av2{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:#fff;color:#0a0a0a;font-weight:700;font-size:15px;flex:none;text-transform:uppercase}
#cbox .acc b{display:block;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#cbox .acc small{color:#2ebd85;font-size:11.5px}
#cbox #cmsg{min-height:18px;margin-top:10px;color:#959595;font-size:12px;text-align:center;line-height:1.4}
#cbox code{background:#1c1c1c;padding:1px 5px;border-radius:4px}
`;document.head.appendChild(css);
const bar=document.getElementById('thm'),btn=document.createElement('button');btn.className='b';btn.id='cloud';btn.title='Cloud sync';btn.textContent='☁';bar.parentNode.insertBefore(btn,bar);
const m=document.createElement('div');m.id='cmod';m.innerHTML='<div id="cbox"></div>';document.body.appendChild(m);
m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('open')});
function view(){const b=document.getElementById('cbox');
  const hd=(t,d)=>`<div class="ch"><div class="ci"><svg viewBox="0 0 28 28"><path d="M8 21a5 5 0 0 1-.6-9.96A7 7 0 0 1 21 10.5a5.3 5.3 0 0 1-.5 10.5z"/></svg></div><div><h3>${t}</h3><p>${d}</p></div><button class="cxb" id="cx" title="Close">✕</button></div>`;
  if(!SUPABASE_URL||!SUPABASE_KEY){b.innerHTML=hd('Cloud sync','Not set up yet.')+'<p>Paste your Supabase URL and key at the top of the sync script (<code>SUPABASE_URL</code>, <code>SUPABASE_KEY</code>).</p>'}
  else if(user){b.innerHTML=hd('Cloud sync','Your workspace is saved to your account.')+'<div class="acc"><span class="av2">'+(user.email||'?')[0]+'</span><div style="min-width:0"><b>'+user.email+'</b><small>Signed in</small></div></div><button class="pbtn" id="cn">Sync now</button><button class="sbtn" id="co">Sign out</button><div id="cmsg"></div>'}
  else b.innerHTML=hd('Sync your workspace','Sign in to keep charts, drawings and settings on all your devices.')+'<button class="gbtn" id="cg"><svg viewBox="0 0 48 48" width="18" height="18"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.2 5.5-4.7 7.2l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C1 16.4 0 20.1 0 24s1 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.8 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg><span>Continue with Google</span></button><div class="or"><span>or</span></div><input id="ce" type="email" placeholder="Email address" autocomplete="username"><button class="pbtn" id="cl">Email me a sign-in link</button><div id="cc" style="display:none"><input id="ck" inputmode="numeric" autocomplete="one-time-code" placeholder="Code from the email (optional)"><button class="sbtn" id="cv2">Verify code</button></div><div id="cpw" style="display:none"><input id="cp" type="password" placeholder="Password (min 6)" autocomplete="current-password"><div class="row2"><button class="sbtn" id="ci">Sign in</button><button class="sbtn" id="cu">Create account</button></div></div><button class="lnk" id="ct">Use a password instead</button><div id="cmsg"></div>';
  const g=i=>document.getElementById(i);if(g('cx'))g('cx').onclick=()=>m.classList.remove('open');
  if(g('cn'))g('cn').onclick=async()=>{st('Syncing…');localStorage.setItem(TS,lsTs()||Date.now());await pull(false);await push()};
  if(g('co'))g('co').onclick=async()=>{await sb.auth.signOut();user=null;view();st('')};
  const RED=location.origin+location.pathname,mail=()=>{const e=g('ce').value.trim();if(!/^\S+@\S+\.\S+$/.test(e)){st('Enter your email');return null}return e};
  const auth=up=>async()=>{const email=mail(),password=g('cp').value;if(!email)return;if(password.length<6){st('Enter a 6+ character password');return}
    st('Please wait…');const r=up?await sb.auth.signUp({email,password}):await sb.auth.signInWithPassword({email,password});
    if(r.error){st(r.error.message);return}user=r.data.session?r.data.user:null;
    if(!user){st('Account created. Confirm the email we sent, then sign in.');return}view()};
  if(g('ci'))g('ci').onclick=auth(false);if(g('cu'))g('cu').onclick=auth(true);
  if(g('ct'))g('ct').onclick=()=>{const x=g('cpw');x.style.display=x.style.display==='none'?'block':'none'};
  if(g('cg'))g('cg').onclick=async()=>{const gb=g('cg');if(!sb){st('Still loading, try again in a moment');return}gb.disabled=true;gb.style.opacity='.6';st('Opening Google… please wait');const r=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:RED}});if(r.error){st(r.error.message);gb.disabled=false;gb.style.opacity=''}};
  if(g('cl'))g('cl').onclick=async()=>{const email=mail();if(!email)return;st('Sending…');const r=await sb.auth.signInWithOtp({email,options:{emailRedirectTo:RED,shouldCreateUser:true}});
    if(r.error){st(r.error.message);return}st('Link sent. Open it on this device, or type the code from the email.');g('cc').style.display='block'};
  if(g('cv2'))g('cv2').onclick=async()=>{const email=mail(),token=g('ck').value.trim();if(!email||!token)return;st('Checking…');const r=await sb.auth.verifyOtp({email,token,type:'email'});if(r.error)st(r.error.message)};
  if(g('ce'))g('ce').addEventListener('keydown',e=>{if(e.key==='Enter')g('cl').click();e.stopPropagation()});
  if(g('ck'))g('ck').addEventListener('keydown',e=>{if(e.key==='Enter')g('cv2').click();e.stopPropagation()});
  if(g('cp'))g('cp').addEventListener('keydown',e=>{if(e.key==='Enter')g('ci').click();e.stopPropagation()})}
btn.onclick=()=>{view();m.classList.add('open')};
if(SUPABASE_URL&&SUPABASE_KEY){const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
  sc.onload=async()=>{sb=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);const{data}=await sb.auth.getSession();user=data.session?data.session.user:null;btn.classList.toggle('on',!!user);if(user)pull(false);
    sb.auth.onAuthStateChange((_e,s)=>{const was=user;user=s?s.user:null;btn.classList.toggle('on',!!user);if(!was&&user){if(m.classList.contains('open'))view();pull(false)}});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&user)pull(true)})};
  document.head.appendChild(sc)}
})();
