# Chartview

Static site, no build step. Open `index.html` or host on GitHub Pages / Cloudflare Pages.

## Structure
- `index.html` – page markup + script list
- `css/style.css` – all styles
- `js/` – scripts, loaded **in numeric order** (they share one global scope, like the original single file)

| File | Content |
|---|---|
| 01-core | helpers, timeframes |
| 02-state | saved state, indicator defaults |
| 03-charts | chart + series creation |
| 04-data | exchange APIs, older-history loading |
| 05-indicator-math | FBB, RSI, cRSI, EMA, SMA, VWAP, Supertrend, Donchian |
| 06-render | calc(), rebuild() |
| 07-load-live | load(), cache, websocket |
| 08-legend | legend above chart |
| 09-drawing-tools | drawing tool definitions |
| 10-canvas | drawing canvas |
| 11-interaction | mouse / touch handling |
| 12-selection-bar | drawing style bar |
| 13-side-toolbar | left toolbar |
| 14-top-bar | symbol, timeframe, favourites |
| 15-watchlist | watchlist panel |
| 16-view-controls | log, auto, theme, fullscreen |
| 17-indicators-panel | indicators drawer |
| 18-start | startup + resize |
| 19-cloud-sync | Supabase sync |

## Rules
- Keep the order of `<script>` tags in `index.html`.
- New file = new `<script>` line at the right place.
- Edit one file at a time; don't rename shared names (`chart`, `S`, `IND`, `BARS`, ...).

## Proving the Elliott count and the Pro buy/sell rules (run on your computer, Node 18+)
1. `node tools/download.js` – real Binance candles for 1h, 4h, 1d, 1w (18 coins) into `tools/data/<tf>/`
2. `node tools/backtest.js --tf=4h` – direction accuracy, count rate, confirmed vs lean vs mixed calls; writes `js/23-calibration.js`
3. `node tools/spot-backtest.js` – buy at bottoms / sell at tops after fees, 70% tuning / 30% unseen; writes `js/26-spot-results.js`
Upload the two generated files with the rest. The Pro panel says "Tested" only when unseen trades beat zero with statistical margin.

**No computer?** Both tests also run inside the app: Pro > Test (buy/sell rules) and the Elliott panel > Test (direction accuracy). Results are saved on your device for that timeframe.
