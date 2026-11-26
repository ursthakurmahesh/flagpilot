// FlagPilot demo app.
// A tiny zero-dependency web app that closes the loop: it asks Flagsmith
// which variant a visitor gets (Edge API, client-side environment key),
// renders the matching experience, and records a metric event. Events are
// posted back to this server and appended to demo-app/events.log so a
// judge can watch the experiment receive data live.
//
//   FLAGSMITH_ENV_KEY=<client-side key> node demo-app/server.js [flagName]

import { createServer } from 'node:http';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { loadConfig, loadEnvFile } from '../src/config.js';

if (existsSync('.env')) loadEnvFile(readFileSync('.env', 'utf8'));
const config = loadConfig();

const flagName = process.argv[2] || 'new-checkout-button';
const port = config.demoPort;
const envKey = config.envKey;

const page = `<!doctype html>
<html><head><meta charset="utf-8"><title>FlagPilot demo</title>
<style>body{font-family:system-ui;max-width:640px;margin:3rem auto;padding:0 1rem}
button{padding:.8rem 1.6rem;font-size:1.1rem;border-radius:8px;border:0;cursor:pointer}
.control{background:#888;color:#fff}.treatment{background:#0a7f3f;color:#fff}
#log{margin-top:1.5rem;font-size:.9rem;color:#444;white-space:pre-line}</style></head>
<body>
<h1>FlagPilot demo checkout</h1>
<p id="who">Loading variant for visitor <b id="vid"></b>...</p>
<p><button id="cta" disabled>...</button></p>
<div id="log"></div>
<script>
const FLAG = ${JSON.stringify(flagName)};
const ENV_KEY = ${JSON.stringify(envKey)};
const visitor = 'visitor-' + Math.random().toString(36).slice(2, 8);
document.getElementById('vid').textContent = visitor;
const log = (m) => document.getElementById('log').textContent += m + '\\n';
async function emit(type) {
  await fetch('/api/event', {method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({type, visitor, flag: FLAG, at: new Date().toISOString()})});
}
(async () => {
  let variant = 'control';
  try {
    const r = await fetch('https://edge.api.flagsmith.com/api/v1/identities/?identifier=' + visitor,
      {headers: {'X-Environment-Key': ENV_KEY}});
    const data = await r.json();
    const f = (data.flags || []).find((x) => x.feature && x.feature.name === FLAG);
    if (f && f.enabled && f.feature_state_value) variant = f.feature_state_value;
  } catch (e) { log('Flag evaluation failed (' + e.message + '); showing control.'); }
  const btn = document.getElementById('cta');
  btn.disabled = false;
  btn.className = variant;
  btn.textContent = variant === 'treatment' ? 'Checkout now - new design' : 'Checkout';
  document.getElementById('who').innerHTML =
    'Visitor <b>' + visitor + '</b> sees variant: <b>' + variant + '</b>';
  await emit('impression');
  btn.onclick = () => { emit('click'); btn.textContent = 'Thanks - click recorded'; btn.disabled = true; };
})();
</script></body></html>`;

const server = createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(page);
    return;
  }
  if (req.method === 'POST' && req.url === '/api/event') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const line = body + '\n';
      appendFileSync(new URL('./events.log', import.meta.url), line);
      console.log('event:', body);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":true}');
    });
    return;
  }
  res.writeHead(404); res.end();
});

server.listen(port, () => {
  console.log(`FlagPilot demo on http://localhost:${port}`);
  console.log(`Evaluating flag "${flagName}" ${envKey ? 'with the configured environment key' : '(WARNING: FLAGSMITH_ENV_KEY not set - demo will show control)'}`);
});
