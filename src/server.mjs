import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runNaturalLanguageAgent, toolAuditSolanaMint, toolScanSolanaLongtail } from './agent.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '..', 'public');

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj, null, 2);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  for await (const ch of req) chunks.push(ch);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

export function startServer(port = Number(process.env.PORT || 8787)) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const u = new URL(req.url || '/', 'http://127.0.0.1');
        if (u.pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }

        if (u.pathname === '/api/health') {
          return sendJson(res, 200, { ok: true, service: 'longtail-sentinel', hasCoinGeckoKey: Boolean(process.env.COINGECKO_API_KEY) });
        }

        if (u.pathname === '/api/scan') {
          const mode = u.searchParams.get('mode') || 'trending';
          const minLiquidityUsd = Number(u.searchParams.get('minLiquidityUsd') || 0);
          const maxRiskScore = Number(u.searchParams.get('maxRiskScore') || 100);
          const data = await toolScanSolanaLongtail({ mode, minLiquidityUsd, maxRiskScore });
          return sendJson(res, 200, data);
        }

        if (u.pathname.startsWith('/api/token/')) {
          const mintOrSymbol = decodeURIComponent(u.pathname.slice('/api/token/'.length));
          const data = await toolAuditSolanaMint({ mintOrSymbol });
          return sendJson(res, 200, data);
        }

        if (u.pathname === '/api/agent/query' && req.method === 'POST') {
          const body = await readBody(req);
          const result = await runNaturalLanguageAgent(body.prompt || 'Find top low-risk Solana long-tail momentum pools');
          return sendJson(res, 200, result);
        }

        // Static UI
        const rel = u.pathname === '/' ? 'index.html' : u.pathname.replace(/^\/+/, '');
        const filePath = path.resolve(publicDir, rel);
        if (!filePath.startsWith(publicDir) || !fs.existsSync(filePath)) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        const ext = path.extname(filePath);
        const mime = ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'application/javascript' : 'text/plain';
        res.writeHead(200, { 'Content-Type': mime });
        fs.createReadStream(filePath).pipe(res);
      } catch (err) {
        sendJson(res, 500, { ok: false, error: String(err.message || err) });
      }
    });

    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer().then(({ url }) => console.log(`LongTail Sentinel running at ${url}`));
}
