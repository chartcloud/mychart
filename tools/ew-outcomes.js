/* Elliott outcome test: walks through real history candle by candle and, at each moment, asks the counter for its
   count, target and "idea fails" level. It then looks only at what price did AFTER that moment and records:
     hit   target range touched first          (ran = price then went 2+ ATR past it: the target was too small)
     fail  "idea fails" level touched first    (same candle as the target counts as fail, the cautious reading)
     part  neither, but price covered half of the way or more
     stall neither, price went nowhere
   Every prediction uses only candles up to that moment. Levels placed the same ATR distance away at random other
   moments are scored the same way, so each result can be compared with luck.

   1) node tools/download.js 4h 1d          (once, gets the candles)
   2) node tools/ew-outcomes.js             options: --tf=4h,1d  --max=200 (moments per market)  --hz=48 (candles to wait)
                                                     --coins=10 (first N markets per timeframe)
   Also: --all-moments  count every tested moment (default: one test per count, so the same count is not counted again and again).
   Luck columns: the same levels at random other moments, scored the same way (hit, fail, ran-past, stall).
   Writes tools/ew-outcomes-output.txt (full), tools/ew-outcomes-short.txt (summary), tools/ew-outcomes.json (numbers). */
const fs = require('fs'), path = require('path');
const EWE = require('../js/22-elliott-auto.js');
const rsiCalc = new Function(fs.readFileSync(path.join(__dirname, '..', 'js', '05-indicator-math.js'), 'utf8') + ';return rsiCalc')();

const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
const ALLM = process.argv.includes('--all-moments'), TFS = (arg('tf') || '').split(',').filter(Boolean), MAXP = +(arg('max') || 200), HZ = +(arg('hz') || 48), NCOINS = +(arg('coins') || 0);
const WIN = 1000, START = 250, CUTAT = .7, NR = 12, RANK = 3, MINN = 30, DIR = path.join(__dirname, 'data');

/* same inputs as the app's countEW(): RSI, higher timeframe, visible span */
function count(b) {
  const iv = b[b.length - 1].t - b[b.length - 2].t, hb = EWE.htf(b, EWE.hk(iv)); let ht = null;
  if (hb.length >= 80) { const t = EWE.run(hb, { rsi: rsiCalc(hb, 14) }).counts[0]; if (t) ht = { dir: t.dir, score: t.score, next: t.next.curDir, w3: t.kind === 'impulse' && t.phase === '3' }; }
  return { r: EWE.run(b, { rsi: rsiCalc(b, 14), span: 182 * 1.3, htf: ht }), ht };
}

/* what price did after bar i, for a target tgt (range = tgt ± half an ATR) and an "idea fails" level inv */
function scan(bars, i, tgt, inv, dir, a) {
  const cur = bars[i].c, lo = tgt - a / 2, hi = tgt + a / 2, invUp = inv != null && inv > cur;
  if (!(a > 0) || (cur >= lo && cur <= hi)) return null;
  let mfe = 0, mae = 0, res = null, at = 0, beyond = 0, tb = 0, ts = null, tx = null;   /* trail: after the target, stop goes to entry, then follows 1 ATR behind the best price */
  const end = Math.min(bars.length - 1, i + HZ);
  for (let j = i + 1, n = 1; j <= end; j++, n++) {
    const b = bars[j], fav = dir > 0 ? b.h - cur : cur - b.l, adv = dir > 0 ? cur - b.l : b.h - cur;
    if (fav > mfe) mfe = fav; if (adv > mae) mae = adv;
    if (!res) {
      const failNow = inv != null && (invUp ? b.h >= inv : b.l <= inv), hitNow = dir > 0 ? b.h >= lo : b.l <= hi;
      if (failNow) { res = 'fail'; at = n; } else if (hitNow) { res = 'hit'; at = n; }
    }
    if (res === 'hit') { const x = dir > 0 ? b.h - hi : lo - b.l; if (x > beyond) beyond = x;
      if (tx == null) { if (ts == null) { tb = fav; ts = Math.max(0, tb - a); } else if (adv * -1 <= ts) tx = ts; else { if (fav > tb) tb = fav; ts = Math.max(ts, tb - a); } } }
  }
  if (!res) res = mfe >= Math.abs(tgt - cur) / 2 ? 'part' : 'stall';
  return { r: res, n: at, mfe: mfe / a, mae: mae / a, ran: res === 'hit' && beyond >= 2 * a ? 1 : 0, end: (bars[end].c - cur) * dir / a, trail: res === 'hit' ? (tx != null ? tx : (bars[end].c - cur) * dir) / a : null, fee: FEE * cur / a };
}
/* profit in R (risk units): target first = reward / risk, fail first = -1, neither = where price closed after the wait. Fees taken off (FEE per side, both sides)
   trail = same, but a hit does not exit at the target: the stop moves to entry and then follows 1 ATR behind the best price */
const FEE = +(arg('fee') || .001);
const rOf = (q, rw, rk, tr) => !(rk > 0) ? null : (q.r === 'hit' ? (tr ? q.trail : rw) / rk : q.r === 'fail' ? -1 : Math.max(-1, Math.min(rw, q.end) / rk)) - 2 * q.fee / rk;
/* limit entry: instead of buying now, wait for price to pull back part of the way (f) toward the "idea fails" level.
   Target touched before the pullback = missed (0R). Same candle fills and fails = fail. Returns { f: filled 0/1, R } */
function limit(bars, i, tgt, inv, dir, a, f) {
  if (inv == null || !(a > 0) || (inv - bars[i].c) * dir >= 0) return null;   /* only when the fail level is on the other side of price from the target */
  const cur = bars[i].c, en = cur + f * (inv - cur), lo = tgt - a / 2, hi = tgt + a / 2, rk = Math.abs(en - inv);
  if (!(rk > 0) || (cur >= lo && cur <= hi)) return null;
  const end = Math.min(bars.length - 1, i + HZ), fee = 2 * FEE * en / rk;
  let filled = false;
  for (let j = i + 1; j <= end; j++) {
    const b = bars[j], tHit = dir > 0 ? b.h >= lo : b.l <= hi, fHit = dir > 0 ? b.l <= inv : b.h >= inv;
    if (!filled) { const eHit = dir > 0 ? b.l <= en : b.h >= en; if (!eHit) { if (tHit) return { f: 0, R: 0 }; continue; } filled = true; if (fHit) return { f: 1, R: -1 - fee }; continue; }
    if (fHit) return { f: 1, R: -1 - fee };
    if (tHit) return { f: 1, R: Math.abs(tgt - en) / rk - fee };
  }
  if (!filled) return { f: 0, R: 0 };
  return { f: 1, R: Math.max(-1, Math.min(Math.abs(tgt - en), (bars[end].c - en) * dir) / rk) - fee };
}
const LIMS = [.25, .5];
let seed = 1; const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

/* ----- run ----- */
const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.json') ? [path.join(d, e.name)] : []) : [];
const tfList = TFS.length ? TFS : (fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(x => fs.statSync(path.join(DIR, x)).isDirectory()) : []);
if (!tfList.length) { console.log('No data. Run: node tools/download.js'); process.exit(1); }
const rows = []; let tried = 0, got = 0; const t0 = Date.now();
for (const tf of tfList) {
  let files = walk(path.join(DIR, tf)).sort(); if (NCOINS) files = files.slice(0, NCOINS);
  for (const f of files) {
    const coin = path.basename(f, '.json');
    const bars = JSON.parse(fs.readFileSync(f, 'utf8')).map(r => ({ t: r[0], o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[5] }));
    if (bars.length < START + HZ + 50) continue;
    const A = [], cut = Math.floor(bars.length * CUTAT); let at = 0;
    for (let i = 0; i < bars.length; i++) { const q = i ? bars[i - 1].c : bars[i].c, x = Math.max(bars[i].h - bars[i].l, Math.abs(bars[i].h - q), Math.abs(bars[i].l - q)); at = i < 14 ? (at * i + x) / (i + 1) : (at * 13 + x) / 14; A[i] = at; }
    const STEP = Math.max(3, Math.ceil((bars.length - HZ - START) / MAXP));
    for (let i = START; i < bars.length - HZ; i += STEP) {
      tried++;
      let out; try { out = count(bars.slice(Math.max(0, i + 1 - WIN), i + 1)); } catch (e) { continue; }
      const cs = out.r.counts || [], c = cs[0], nx = c && c.next; if (!nx || !nx.legs || !nx.legs.length) continue;
      const cur = bars[i].c, a = A[i], res = [];
      for (let k = 0; k < RANK; k++) {
        const ck = cs[k], nk = ck && ck.next; if (!nk || !nk.legs || !nk.legs.length) { res.push(null); continue; }
        const tg = nk.legs[0].p, dr = tg > cur ? 1 : -1, iv = nk.inv && nk.inv.p;
        res.push(scan(bars, i, tg, iv == null ? null : iv, dr, a));
      }
      const m0 = res[0]; if (!m0) continue; got++;
      const tgt = nx.legs[0].p, dir = tgt > cur ? 1 : -1, inv = nx.inv && nx.inv.p;
      /* luck check: the same levels (same ATR distance) at random other moments of the same market and period */
      const un = i >= cut, lo = un ? cut : START, hi = un ? bars.length - HZ - 1 : cut - HZ; let bm = 0, bh = 0, bf = 0, bp = 0, bs = 0, br = 0, bR = 0, bRn = 0, bT = 0; const lim = LIMS.map(f => { const q = limit(bars, i, tgt, inv == null ? null : inv, dir, a, f); return q && { f: q.f, R: q.R, bn: 0, bf: 0, bR: 0 }; });
      if (hi > lo) for (let k = 0; k < NR; k++) { const j = lo + Math.floor(rand() * (hi - lo)), mv = p => bars[j].c + (p - cur) / a * A[j]; LIMS.forEach((f, x) => { const L = lim[x]; if (!L) return; const q = limit(bars, j, mv(tgt), inv == null ? null : mv(inv), dir, A[j], f); if (q) { L.bn++; L.bf += q.f; L.bR += q.R; } }); const q = scan(bars, j, mv(tgt), inv == null ? null : mv(inv), dir, A[j]); if (q) { bm++; const rk0 = inv == null ? null : Math.abs(inv - cur) / a, rr = rOf(q, Math.abs(tgt - cur) / a, rk0); if (rr != null) { bR += rr; bT += rOf(q, Math.abs(tgt - cur) / a, rk0, 1); bRn++; } if (q.r === 'hit') { bh++; br += q.ran; } else if (q.r === 'fail') bf++; else if (q.r === 'part') bp++; else bs++; } }
      const ht = out.ht;
      const dist = Math.abs(tgt - cur) / a, ws = Math.max(0, i + 1 - WIN), cid = coin + '|' + tf + '|' + c.kind + '-' + c.phase + '|' + c.dir + '|' + c.pts.length + '|' + (ws + c.pts[0].i);   /* a count is the same count while it starts at the same candle (points hold window positions, so ws turns them into real candle numbers) */
      rows.push({ tf, coin, un, cid, dist, key: c.kind + '-' + c.phase + (c.combo ? '-wxy' : ''), score: c.score, dir, htf: ht ? (ht.dir === c.dir ? 'agrees' : 'disagrees') : 'none', htf3: ht ? (ht.w3 ? (ht.dir === c.dir ? 'in wave 3, same direction' : 'in wave 3, opposite') : 'not in wave 3') : 'none', parts: c.parts || {}, sig: c.edge ? 'signal (edge group)' : 'no signal', lim, R: rOf(m0, dist, inv == null ? null : Math.abs(inv - cur) / a), T: rOf(m0, dist, inv == null ? null : Math.abs(inv - cur) / a, 1), bR, bT, bRn,
        rrb: inv == null ? 'no fail level' : (q => q < 1 ? '1) under 1' : q < 2 ? '2) 1 to 2' : '3) 2 or more')(dist / (Math.abs(inv - cur) / a)),
        w3: c.kind === 'impulse' && c.phase === '3' ? (q => q < 0 ? '0) back below wave 1 end' : q < 1 ? '1) under 1 ATR beyond wave 1 end' : q < 2 ? '2) 1 to 2 ATR beyond' : '3) 2+ ATR beyond')((cur - c.pts[1].p) * c.dir / a) : null, ...m0, bm, bh, bf, bp, bs, br, alt: res.slice(1).map(x => x && x.r) });
    }
    console.log(`${tf} ${coin}: ${rows.filter(r => r.tf === tf && r.coin === coin).length} tests · ${Math.round((Date.now() - t0) / 1000)}s`);
  }
}
if (!rows.length) { console.log('No counts with a target were found.'); process.exit(1); }

/* ----- numbers ----- */
const pc = (x, n) => n ? (100 * x / n).toFixed(0) + '%' : '-';
function agg(a) {
  const n = a.length, c = { hit: 0, fail: 0, part: 0, stall: 0, ran: 0 }; let mfe = 0, mae = 0, hn = 0, hsum = 0, fn = 0, fsum = 0, bm = 0, bh = 0, bf = 0, bp = 0, bs = 0, br = 0, ds = 0, rs = 0, rn = 0, bR = 0, bRn = 0, ts = 0, bT = 0;
  a.forEach(x => { c[x.r]++; c.ran += x.ran; mfe += x.mfe; mae += x.mae; ds += x.dist; bm += x.bm; bh += x.bh; bf += x.bf; bp += x.bp; bs += x.bs; br += x.br; if (x.R != null) { rs += x.R; ts += x.T; rn++; } bR += x.bR || 0; bT += x.bT || 0; bRn += x.bRn || 0; if (x.r === 'hit') { hn++; hsum += x.n; } if (x.r === 'fail') { fn++; fsum += x.n; } });
  const p = c.hit / n, pb = bm ? bh / bm : null;
  return { n, ...c, hitP: 100 * p, failP: 100 * c.fail / n, ranP: c.hit ? 100 * c.ran / c.hit : null, partP: 100 * c.part / n, stallP: 100 * c.stall / n,
    mfe: mfe / n, mae: mae / n, dist: ds / n, base: pb == null ? null : 100 * pb, bFail: bm ? 100 * bf / bm : null, bPart: bm ? 100 * bp / bm : null, bStall: bm ? 100 * bs / bm : null, bRan: bh ? 100 * br / bh : null,
    moe: 196 * Math.sqrt(Math.max(.01, p * (1 - p)) / n), sig: pb == null ? null : 258 * Math.sqrt((Math.max(.01, p * (1 - p)) + Math.max(.01, pb * (1 - pb))) / n),   /* sig: 99% margin of the difference, because many groups are compared */
    R: rn ? rs / rn : null, bRavg: bRn ? bR / bRn : null, T: rn ? ts / rn : null, bTavg: bRn ? bT / bRn : null,
    hitAt: hn ? hsum / hn : null, failAt: fn ? fsum / fn : null };
}
const flag = s => s.n < MINN ? ' (few tests)' : s.base == null ? '' : s.hitP - s.base > s.sig ? ' ▲ above luck' : s.hitP - s.base < -s.sig ? ' ▼ below luck' : '';
const rr = x => x == null ? '-' : (x >= 0 ? '+' : '') + x.toFixed(2) + 'R';
const lk = x => x == null ? '-' : x.toFixed(0) + '%';
const line = (label, s) => s ? `${label.padEnd(34)} n=${String(s.n).padEnd(5)} hit ${s.hitP.toFixed(0)}% (luck ${lk(s.base)} ±${s.moe.toFixed(0)})  fail ${s.failP.toFixed(0)}% (luck ${lk(s.bFail)})  part ${s.partP.toFixed(0)}%  stall ${s.stallP.toFixed(0)}% (luck ${lk(s.bStall)})  ran-past ${lk(s.ranP)} (luck ${lk(s.bRan)})  dist ${s.dist.toFixed(1)} ATR  edge ${s.base == null ? '-' : (s.hitP - s.base >= 0 ? '+' : '') + (s.hitP - s.base).toFixed(0)}  profit ${rr(s.R)} (luck ${rr(s.bRavg)})  trail ${rr(s.T)} (luck ${rr(s.bTavg)})${flag(s)}` : `${label.padEnd(34)} n=0`;
const by = (a, f) => { const m = {}; a.forEach(x => { const k = f(x); (m[k] = m[k] || []).push(x); }); return m; };
const seen = new Set(), ONE = rows.filter(r => { if (seen.has(r.cid)) return false; seen.add(r.cid); return true; }), MAIN = ALLM ? rows : ONE;
const sc = MAIN.map(r => r.score).sort((a, b) => a - b), q1 = sc[Math.floor(sc.length / 3)], q2 = sc[Math.floor(sc.length * 2 / 3)];
const band = r => r.score < q1 ? 'score low' : r.score < q2 ? 'score mid' : 'score high';

const full = [], short = [], J = { made: new Date().toISOString(), hz: HZ, tried, got, groups: {} };
const both = t => { full.push(t); short.push(t); }, onlyFull = t => full.push(t);
const bucket = d => d < 1 ? '1) under 1 ATR' : d < 2 ? '2) 1 to 2 ATR' : d < 3.5 ? '3) 2 to 3.5 ATR' : d < 5 ? '4) 3.5 to 5 ATR' : '5) 5 ATR or more';
const sec = (title, groups, toShort = true) => { (toShort ? both : onlyFull)(`\n== ${title}`); Object.keys(groups).sort().forEach(k => { const s = agg(groups[k]); J.groups[title + ' | ' + k] = s; (toShort ? both : onlyFull)(line(k, s)); }); };

both(`Elliott outcome test · ${new Date().toISOString().slice(0, 10)}`);
both(`Waits ${HZ} candles after each count. Counts with a target: ${got} of ${tried} tested moments (${(100 * got / Math.max(1, tried)).toFixed(0)}%).`);
both(ALLM ? `Every tested moment is counted (${rows.length}).` : `Tests counted: ${MAIN.length} different counts (${rows.length} moments, the same count seen again is not counted twice).`);
both(`edge = hit minus luck, in points · profit = average result in R (risk = distance to the "idea fails" level; target first = reward/risk, fail first = -1R, neither = close after the wait; fees ${(FEE * 100).toFixed(2)}% per side taken off) · trail = same, but after the target the stop moves to entry, then follows 1 ATR behind the best price`);
both('hit = target range touched first · fail = "idea fails" level first · part = half way or more · stall = nothing · ran-past = of the hits, price went 2+ ATR beyond (target too small) · luck = same levels at random moments');
both('\n== ALL'); const all = agg(MAIN); J.groups.ALL = all; both(line('ALL', all));
both(`avg best move for you ${all.mfe.toFixed(1)} ATR · avg move against you ${all.mae.toFixed(1)} ATR · hits take ${all.hitAt ? all.hitAt.toFixed(0) : '-'} candles · fails take ${all.failAt ? all.failAt.toFixed(0) : '-'}`);
sec('Tuning part (first 70%) vs UNSEEN part (last 30%)', by(MAIN, r => r.un ? 'UNSEEN 30%' : 'tuning 70%'));
sec('By target distance (how far the target is)', by(MAIN, r => bucket(r.dist)));
sec('By timeframe', by(MAIN, r => r.tf));
sec('By direction', by(MAIN, r => r.dir > 0 ? 'up counts' : 'down counts'));
sec('By score', by(MAIN, band));
sec('By higher timeframe', by(MAIN, r => 'higher tf ' + r.htf));
sec('By higher timeframe wave (is the bigger chart in wave 3?)', by(MAIN, r => 'higher tf ' + r.htf3));
sec('By signal', by(MAIN, r => r.sig));
sec('By reward / risk (target distance ÷ fail-level distance)', by(MAIN, r => r.rrb));
sec('Impulse wave 3: how far price is beyond the wave 1 end', by(MAIN.filter(r => r.w3), r => r.w3));
sec('By pattern (wave type - phase)', by(MAIN, r => r.key));
/* each score part on its own: counts that earned most of that part (70%+) vs the rest. A part worth keeping shows a bigger edge when good */
{ const names = [...new Set(MAIN.flatMap(r => Object.keys(r.parts)))].sort(), g = {};
  names.forEach(nm => MAIN.forEach(r => { const q = r.parts[nm]; if (!q || !(q[1] > 0)) return; const k = nm.padEnd(16) + (q[0] / q[1] >= .7 ? ' good' : ' weak'); (g[k] = g[k] || []).push(r); }));
  sec('By score part (good = 70%+ of that part earned)', g); }
sec('By pattern and timeframe', by(MAIN, r => r.key + ' · ' + r.tf), false);
sec('By coin', by(MAIN, r => r.coin), false);


sec('By target distance and timeframe', by(MAIN, r => r.tf + ' · ' + bucket(r.dist)), false);
/* where it is weakest / strongest: groups with enough tests, ranked by distance from luck */
const cand = []; ['By pattern (wave type - phase)', 'By pattern and timeframe', 'By timeframe', 'By score', 'By higher timeframe', 'By score part'].forEach(t => Object.keys(J.groups).filter(k => k.startsWith(t + ' | ')).forEach(k => { const s = J.groups[k]; if (s.n >= MINN && s.base != null) cand.push({ k: k.replace(' | ', ': '), s, d: (s.hitP - s.base) / s.sig }); }));
cand.sort((a, b) => a.d - b.d);
both('\n== WEAKEST (at least ' + MINN + ' tests, hit rate minus luck, ranked by how sure the gap is)'); cand.slice(0, 8).forEach(x => both(line(x.k.replace(/^By /,'').slice(0, 34), x.s) + `  (${(x.s.hitP - x.s.base) >= 0 ? '+' : ''}${(x.s.hitP - x.s.base).toFixed(0)} pts)`));
both('\n== STRONGEST'); cand.slice(-5).reverse().forEach(x => both(line(x.k.replace(/^By /,'').slice(0, 34), x.s) + `  (${(x.s.hitP - x.s.base) >= 0 ? '+' : ''}${(x.s.hitP - x.s.base).toFixed(0)} pts)`));
const worstFail = Object.keys(J.groups).filter(k => k.startsWith('By pattern (wave type - phase) | ') && J.groups[k].n >= MINN).map(k => [k.split(' | ')[1], J.groups[k]]).sort((a, b) => b[1].failP - a[1].failP).slice(0, 5);
both('\n== PATTERNS THAT FAIL MOST OFTEN'); worstFail.forEach(([k, s]) => both(line(k, s)));
const tooSmall = Object.keys(J.groups).filter(k => k.startsWith('By pattern (wave type - phase) | ') && J.groups[k].n >= MINN && J.groups[k].ranP != null && J.groups[k].hit >= 10).map(k => [k.split(' | ')[1], J.groups[k]]).sort((a, b) => b[1].ranP - a[1].ranP).slice(0, 5);
both('\n== PATTERNS WHOSE TARGET IS OFTEN TOO SMALL (price runs 2+ ATR past it)'); tooSmall.forEach(([k, s]) => both(line(k, s)));

/* wrong count: when the first count failed, did the 2nd or 3rd ranked count get it right? */
const failed = MAIN.filter(r => r.r === 'fail');
both('\n== WHEN THE TOP COUNT FAILED, WAS THE 2ND / 3RD COUNT RIGHT? (looking back, so only a hint)');
[0, 1].forEach(k => { const a = failed.filter(r => r.alt[k]); both(`${k ? '3rd' : '2nd'} ranked count hit its target first in ${pc(a.filter(r => r.alt[k] === 'hit').length, a.length)} of ${a.length} failed cases (its own fail: ${pc(a.filter(r => r.alt[k] === 'fail').length, a.length)})`); J.groups['alt rank ' + (k + 2)] = { n: a.length, hit: a.filter(r => r.alt[k] === 'hit').length }; });
const okAlt = MAIN.filter(r => r.r === 'hit' && r.alt[0]); onlyFull(`for comparison, when the top count hit: the 2nd count hit in ${pc(okAlt.filter(r => r.alt[0] === 'hit').length, okAlt.length)}`);
/* limit entry vs buying now: profit per signal (a missed trade counts 0R) and per filled trade, both after fees */
both('\n== LIMIT ENTRY: wait for a pullback toward the "idea fails" level, instead of buying now (profit per signal, a missed trade = 0R)');
const limLine = (label, a) => { const out = [`${label.padEnd(34)} n=${String(a.length).padEnd(5)}`], nowA = a.filter(r => r.R != null);
  out.push(`buy now ${rr(nowA.length ? nowA.reduce((s, r) => s + r.R, 0) / nowA.length : null)} (luck ${rr(nowA.length ? nowA.reduce((s, r) => s + r.bR, 0) / Math.max(1, nowA.reduce((s, r) => s + r.bRn, 0)) : null)})`);
  LIMS.forEach((f, x) => { const b = a.map(r => r.lim && r.lim[x]).filter(Boolean); if (!b.length) return; const fl = b.filter(L => L.f), bn = b.reduce((s, L) => s + L.bn, 0);
    out.push(`${f * 100}% way: filled ${pc(fl.length, b.length)} · ${rr(b.reduce((s, L) => s + L.R, 0) / b.length)} (luck ${rr(bn ? b.reduce((s, L) => s + L.bR, 0) / bn : null)}) · per filled ${rr(fl.length ? fl.reduce((s, L) => s + L.R, 0) / fl.length : null)}`); });
  return out.join('  '); };
both(limLine('ALL', MAIN));
Object.entries(by(MAIN, r => r.sig)).sort().forEach(([k, a]) => both(limLine(k, a)));
Object.entries(by(MAIN, r => r.key)).sort().forEach(([k, a]) => onlyFull(limLine(k, a)));
Object.entries(by(MAIN, r => r.tf)).sort().forEach(([k, a]) => onlyFull(limLine(k, a)));
both('\nA group under ' + MINN + ' tests is a hint, not proof. "above / below luck" only shows when the gap is bigger than 2.6 error margins, because many groups are compared and a few look good by chance. Profit takes off fees, not slippage.');

fs.writeFileSync(path.join(__dirname, 'ew-outcomes-output.txt'), full.join('\n') + '\n');
fs.writeFileSync(path.join(__dirname, 'ew-outcomes-short.txt'), short.join('\n') + '\n');
fs.writeFileSync(path.join(__dirname, 'ew-outcomes.json'), JSON.stringify(J));
console.log('\n' + short.join('\n') + `\n\nDone in ${Math.round((Date.now() - t0) / 1000)}s`);
   
