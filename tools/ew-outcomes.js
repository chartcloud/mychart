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
   Writes tools/ew-outcomes-output.txt (full), tools/ew-outcomes-short.txt (summary), tools/ew-outcomes.json (numbers). */
const fs = require('fs'), path = require('path');
const EWE = require('../js/22-elliott-auto.js');
const rsiCalc = new Function(fs.readFileSync(path.join(__dirname, '..', 'js', '05-indicator-math.js'), 'utf8') + ';return rsiCalc')();

const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
const TFS = (arg('tf') || '').split(',').filter(Boolean), MAXP = +(arg('max') || 200), HZ = +(arg('hz') || 48), NCOINS = +(arg('coins') || 0);
const WIN = 1000, START = 250, CUTAT = .7, NR = 12, RANK = 3, MINN = 30, DIR = path.join(__dirname, 'data');

/* same inputs as the app's countEW(): RSI, higher timeframe, visible span */
function count(b) {
  const iv = b[b.length - 1].t - b[b.length - 2].t, hb = EWE.htf(b, EWE.hk(iv)); let ht = null;
  if (hb.length >= 80) { const t = EWE.run(hb, { rsi: rsiCalc(hb, 14) }).counts[0]; if (t) ht = { dir: t.dir, score: t.score, next: t.next.curDir }; }
  return { r: EWE.run(b, { rsi: rsiCalc(b, 14), span: 182 * 1.3, htf: ht }), ht };
}

/* what price did after bar i, for a target tgt (range = tgt ± half an ATR) and an "idea fails" level inv */
function scan(bars, i, tgt, inv, dir, a) {
  const cur = bars[i].c, lo = tgt - a / 2, hi = tgt + a / 2, invUp = inv != null && inv > cur;
  if (!(a > 0) || (cur >= lo && cur <= hi)) return null;
  let mfe = 0, mae = 0, res = null, at = 0, beyond = 0;
  const end = Math.min(bars.length - 1, i + HZ);
  for (let j = i + 1, n = 1; j <= end; j++, n++) {
    const b = bars[j], fav = dir > 0 ? b.h - cur : cur - b.l, adv = dir > 0 ? cur - b.l : b.h - cur;
    if (fav > mfe) mfe = fav; if (adv > mae) mae = adv;
    if (!res) {
      const failNow = inv != null && (invUp ? b.h >= inv : b.l <= inv), hitNow = dir > 0 ? b.h >= lo : b.l <= hi;
      if (failNow) { res = 'fail'; at = n; } else if (hitNow) { res = 'hit'; at = n; }
    }
    if (res === 'hit') { const x = dir > 0 ? b.h - hi : lo - b.l; if (x > beyond) beyond = x; }
  }
  if (!res) res = mfe >= Math.abs(tgt - cur) / 2 ? 'part' : 'stall';
  return { r: res, n: at, mfe: mfe / a, mae: mae / a, ran: res === 'hit' && beyond >= 2 * a ? 1 : 0 };
}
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
      const un = i >= cut, lo = un ? cut : START, hi = un ? bars.length - HZ - 1 : cut - HZ; let base = null;
      if (hi > lo) { let s = 0, m = 0; for (let k = 0; k < NR; k++) { const j = lo + Math.floor(rand() * (hi - lo)), mv = p => bars[j].c + (p - cur) / a * A[j]; const q = scan(bars, j, mv(tgt), inv == null ? null : mv(inv), dir, A[j]); if (q) { m++; s += q.r === 'hit' ? 1 : 0; } } if (m) base = s / m; }
      const ht = out.ht;
      rows.push({ tf, coin, un, key: c.kind + '-' + c.phase + (c.combo ? '-wxy' : ''), score: c.score, dir, htf: ht ? (ht.dir === c.dir ? 'agrees' : 'disagrees') : 'none', ...m0, base, alt: res.slice(1).map(x => x && x.r) });
    }
    console.log(`${tf} ${coin}: ${rows.filter(r => r.tf === tf && r.coin === coin).length} tests · ${Math.round((Date.now() - t0) / 1000)}s`);
  }
}
if (!rows.length) { console.log('No counts with a target were found.'); process.exit(1); }

/* ----- numbers ----- */
const pc = (x, n) => n ? (100 * x / n).toFixed(0) + '%' : '-';
function agg(a) {
  const n = a.length, c = { hit: 0, fail: 0, part: 0, stall: 0, ran: 0 }; let mfe = 0, mae = 0, bs = 0, bn = 0, hn = 0, hsum = 0, fn = 0, fsum = 0;
  a.forEach(x => { c[x.r]++; c.ran += x.ran; mfe += x.mfe; mae += x.mae; if (x.base != null) { bs += x.base; bn++; } if (x.r === 'hit') { hn++; hsum += x.n; } if (x.r === 'fail') { fn++; fsum += x.n; } });
  const p = c.hit / n;
  return { n, ...c, hitP: 100 * p, failP: 100 * c.fail / n, ranP: c.hit ? 100 * c.ran / c.hit : null, partP: 100 * c.part / n, stallP: 100 * c.stall / n,
    mfe: mfe / n, mae: mae / n, base: bn ? 100 * bs / bn : null, moe: 196 * Math.sqrt(Math.max(.01, p * (1 - p)) / n), hitAt: hn ? hsum / hn : null, failAt: fn ? fsum / fn : null };
}
const flag = s => s.n < MINN ? ' (few tests)' : s.base == null ? '' : s.hitP > s.base + s.moe ? ' ▲ above luck' : s.hitP < s.base - s.moe ? ' ▼ below luck' : '';
const line = (label, s) => s ? `${label.padEnd(34)} n=${String(s.n).padEnd(5)} hit ${s.hitP.toFixed(0)}%  fail ${s.failP.toFixed(0)}%  part ${s.partP.toFixed(0)}%  stall ${s.stallP.toFixed(0)}%  ran-past ${s.ranP == null ? '-' : s.ranP.toFixed(0) + '%'}  luck ${s.base == null ? '-' : s.base.toFixed(0) + '%'} ±${s.moe.toFixed(0)}${flag(s)}` : `${label.padEnd(34)} n=0`;
const by = (a, f) => { const m = {}; a.forEach(x => { const k = f(x); (m[k] = m[k] || []).push(x); }); return m; };
const sc = rows.map(r => r.score).sort((a, b) => a - b), q1 = sc[Math.floor(sc.length / 3)], q2 = sc[Math.floor(sc.length * 2 / 3)];
const band = r => r.score < q1 ? 'score low' : r.score < q2 ? 'score mid' : 'score high';

const full = [], short = [], J = { made: new Date().toISOString(), hz: HZ, tried, got, groups: {} };
const both = t => { full.push(t); short.push(t); }, onlyFull = t => full.push(t);
const sec = (title, groups, toShort = true) => { (toShort ? both : onlyFull)(`\n== ${title}`); Object.keys(groups).sort().forEach(k => { const s = agg(groups[k]); J.groups[title + ' | ' + k] = s; (toShort ? both : onlyFull)(line(k, s)); }); };

both(`Elliott outcome test · ${new Date().toISOString().slice(0, 10)}`);
both(`Waits ${HZ} candles after each count. Counts with a target: ${got} of ${tried} tested moments (${(100 * got / Math.max(1, tried)).toFixed(0)}%).`);
both('hit = target range touched first · fail = "idea fails" level first · part = half way or more · stall = nothing · ran-past = of the hits, price went 2+ ATR beyond (target too small) · luck = same levels at random moments');
both('\n== ALL'); const all = agg(rows); J.groups.ALL = all; both(line('ALL', all));
both(`avg best move for you ${all.mfe.toFixed(1)} ATR · avg move against you ${all.mae.toFixed(1)} ATR · hits take ${all.hitAt ? all.hitAt.toFixed(0) : '-'} candles · fails take ${all.failAt ? all.failAt.toFixed(0) : '-'}`);
sec('Tuning part (first 70%) vs UNSEEN part (last 30%)', by(rows, r => r.un ? 'UNSEEN 30%' : 'tuning 70%'));
sec('By timeframe', by(rows, r => r.tf));
sec('By direction', by(rows, r => r.dir > 0 ? 'up counts' : 'down counts'));
sec('By score', by(rows, band));
sec('By higher timeframe', by(rows, r => 'higher tf ' + r.htf));
sec('By pattern (wave type - phase)', by(rows, r => r.key));
sec('By pattern and timeframe', by(rows, r => r.key + ' · ' + r.tf), false);
sec('By coin', by(rows, r => r.coin), false);

/* where it is weakest / strongest: groups with enough tests, ranked by distance from luck */
const cand = []; ['By pattern (wave type - phase)', 'By pattern and timeframe', 'By timeframe', 'By score', 'By higher timeframe'].forEach(t => Object.keys(J.groups).filter(k => k.startsWith(t + ' | ')).forEach(k => { const s = J.groups[k]; if (s.n >= MINN && s.base != null) cand.push({ k: k.replace(' | ', ': '), s, d: s.hitP - s.base }); }));
cand.sort((a, b) => a.d - b.d);
both('\n== WEAKEST (at least ' + MINN + ' tests, hit rate minus luck)'); cand.slice(0, 8).forEach(x => both(line(x.k.replace(/^By /,'').slice(0, 34), x.s) + `  (${x.d >= 0 ? '+' : ''}${x.d.toFixed(0)} pts)`));
both('\n== STRONGEST'); cand.slice(-5).reverse().forEach(x => both(line(x.k.replace(/^By /,'').slice(0, 34), x.s) + `  (${x.d >= 0 ? '+' : ''}${x.d.toFixed(0)} pts)`));
const worstFail = Object.keys(J.groups).filter(k => k.startsWith('By pattern (wave type - phase) | ') && J.groups[k].n >= MINN).map(k => [k.split(' | ')[1], J.groups[k]]).sort((a, b) => b[1].failP - a[1].failP).slice(0, 5);
both('\n== PATTERNS THAT FAIL MOST OFTEN'); worstFail.forEach(([k, s]) => both(line(k, s)));
const tooSmall = Object.keys(J.groups).filter(k => k.startsWith('By pattern (wave type - phase) | ') && J.groups[k].n >= MINN && J.groups[k].ranP != null && J.groups[k].hit >= 10).map(k => [k.split(' | ')[1], J.groups[k]]).sort((a, b) => b[1].ranP - a[1].ranP).slice(0, 5);
both('\n== PATTERNS WHOSE TARGET IS OFTEN TOO SMALL (price runs 2+ ATR past it)'); tooSmall.forEach(([k, s]) => both(line(k, s)));

/* wrong count: when the first count failed, did the 2nd or 3rd ranked count get it right? */
const failed = rows.filter(r => r.r === 'fail');
both('\n== WHEN THE TOP COUNT FAILED, WAS THE 2ND / 3RD COUNT RIGHT? (looking back, so only a hint)');
[0, 1].forEach(k => { const a = failed.filter(r => r.alt[k]); both(`${k ? '3rd' : '2nd'} ranked count hit its target first in ${pc(a.filter(r => r.alt[k] === 'hit').length, a.length)} of ${a.length} failed cases (its own fail: ${pc(a.filter(r => r.alt[k] === 'fail').length, a.length)})`); J.groups['alt rank ' + (k + 2)] = { n: a.length, hit: a.filter(r => r.alt[k] === 'hit').length }; });
const okAlt = rows.filter(r => r.r === 'hit' && r.alt[0]); onlyFull(`for comparison, when the top count hit: the 2nd count hit in ${pc(okAlt.filter(r => r.alt[0] === 'hit').length, okAlt.length)}`);
both('\nA group under ' + MINN + ' tests is a hint, not proof. "above / below luck" means more than the error margin away from random levels.');

fs.writeFileSync(path.join(__dirname, 'ew-outcomes-output.txt'), full.join('\n') + '\n');
fs.writeFileSync(path.join(__dirname, 'ew-outcomes-short.txt'), short.join('\n') + '\n');
fs.writeFileSync(path.join(__dirname, 'ew-outcomes.json'), JSON.stringify(J));
console.log('\n' + short.join('\n') + `\n\nDone in ${Math.round((Date.now() - t0) / 1000)}s`);
