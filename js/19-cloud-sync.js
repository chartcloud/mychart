/* ===== Cloud sync (Supabase) — fill these two values, see SETUP.md ===== */
const SUPABASE_URL='https://smwuzzpyqkoeetyflrte.supabase.co',SUPABASE_KEY='sb_publishable_VToaR7fZF7eoA4Jna7RKTQ_PHTNTV83';
(()=>{
const KEYS=k=>/^(cv_state|cfg|ind|dr_.+)$/.test(k),TS='cv_sync_ts';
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
const css=document.createElement('style');css.textContent='#cmod{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:999;display:none;align-items:center;justify-content:center}#cmod.open{display:flex}#cbox{background:#0f0f0f;color:#d1d4dc;border:1px solid #2a2e39;border-radius:12px;padding:18px;width:min(360px,92vw);box-shadow:0 10px 30px rgba(0,0,0,.6);font-size:13px}#cbox h3{margin:0 0 10px;font-size:15px}#cbox input{width:100%;height:34px;margin:4px 0;border:1px solid #2a2e39;border-radius:8px;background:#1e1e1e;padding:0 10px;outline:none}#cbox input:focus{border-color:#4c8dff}#cbox .r{display:flex;gap:8px;margin-top:8px}#cbox button{flex:1;height:34px;border:0;border-radius:8px;background:#2a2e39;color:#d1d4dc;cursor:pointer}#cbox button.p{background:#4c8dff;color:#fff}#cmsg{color:#8b8f99;margin-top:8px;min-height:18px;font-size:12px}#cbox code{background:#1e1e1e;padding:1px 5px;border-radius:4px}';css.textContent+='#cbox .or{display:flex;align-items:center;gap:8px;margin:12px 0 6px;color:#8b8f99;font-size:11px}#cbox .or::before,#cbox .or::after{content:"";flex:1;height:1px;background:#2a2e39}#cbox input{margin-top:6px}';document.head.appendChild(css);
const bar=document.getElementById('thm'),btn=document.createElement('button');btn.className='b';btn.id='cloud';btn.title='Cloud sync';btn.textContent='☁';bar.parentNode.insertBefore(btn,bar);
const m=document.createElement('div');m.id='cmod';m.innerHTML='<div id="cbox"></div>';document.body.appendChild(m);
m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('open')});
function view(){const b=document.getElementById('cbox');
  if(!SUPABASE_URL||!SUPABASE_KEY){b.innerHTML='<h3>Cloud sync</h3><p>Not set up yet. Create a free Supabase project, then paste its URL and anon key at the top of the sync script in this file (<code>SUPABASE_URL</code>, <code>SUPABASE_KEY</code>).</p><div class="r"><button id="cx">Close</button></div>'}
  else if(user){b.innerHTML='<h3>Cloud sync</h3><div>Signed in as <b>'+user.email+'</b></div><div class="r"><button class="p" id="cn">Sync now</button><button id="co">Sign out</button></div><div class="r"><button id="cx">Close</button></div><div id="cmsg"></div>'}
  else b.innerHTML='<h3>Sign in to save your work</h3><button class="p" id="cg">Continue with Google</button><div class="or"><span>or no password</span></div><input id="ce" type="email" placeholder="Email" autocomplete="username"><div class="r"><button class="p" id="cl">Email me a sign-in link</button></div><div id="cc" style="display:none"><input id="ck" inputmode="numeric" autocomplete="one-time-code" placeholder="Code from the email (optional)"><div class="r"><button id="cv2">Verify code</button></div></div><div id="cpw" style="display:none"><input id="cp" type="password" placeholder="Password (min 6)" autocomplete="current-password"><div class="r"><button id="ci">Sign in</button><button id="cu">Create account</button></div></div><div class="r"><button id="ct">Use password</button><button id="cx">Close</button></div><div id="cmsg"></div>';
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
  if(g('cg'))g('cg').onclick=async()=>{st('Opening Google…');const r=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:RED}});if(r.error)st(r.error.message)};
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
