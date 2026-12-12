import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { computeRiskAndAlpha } from '../src/scoring.mjs';
import { runNaturalLanguageAgent, toolAuditSolanaMint, toolFindLongtailMomentum } from '../src/agent.mjs';
import { startServer } from '../src/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('scoring flags active mint/freeze authority & high whale concentration as HIGH risk', () => {
  const res = computeRiskAndAlpha(
    { liquidityUsd: 15_000, volume24hUsd: 400_000, fdvUsd: 5_000_000, priceChange24h: 320, buys24h: 500, sells24h: 10, poolAgeHours: 2 },
    { mintAuthorityActive: true, freezeAuthorityActive: true, top10ConcentrationPct: 78 }
  );
  assert.equal(res.riskTier, 'HIGH');
  assert.ok(res.riskScore >= 80, `Expected high risk >= 80, got ${res.riskScore}`);
  assert.equal(res.verdict, 'AVOID / RUG VECTOR');
});

test('scoring identifies clean high-velocity long-tail Solana pool as HIGH-CONVICTION', () => {
  const res = computeRiskAndAlpha(
    { liquidityUsd: 1_500_000, volume24hUsd: 6_500_000, fdvUsd: 40_000_000, priceChange24h: 19.5, buys24h: 2200, sells24h: 1400, poolAgeHours: 1200 },
    { mintAuthorityActive: false, freezeAuthorityActive: false, top10ConcentrationPct: 22 }
  );
  assert.equal(res.riskTier, 'LOW');
  assert.ok(res.alphaScore >= 85, `Expected high alpha >= 85, got ${res.alphaScore}`);
  assert.equal(res.verdict, 'HIGH-CONVICTION LONG-TAIL');
});

test('agent natural language query routes to momentum, RWA, and rug audit tools accurately', async () => {
  const q1 = await runNaturalLanguageAgent('Find low-risk Solana long-tail momentum pools under $50M FDV');
  assert.equal(q1.trace[0].tool, 'find_longtail_momentum');
  assert.ok(q1.data.picks.length >= 1);

  const q2 = await runNaturalLanguageAgent('Audit AIX1000 for rug risk');
  assert.equal(q2.trace[0].tool, 'audit_solana_mint');
  assert.equal(q2.data.token.analysis.riskTier, 'HIGH');

  const q3 = await runNaturalLanguageAgent('Show tokenized RWA stocks and gold on Solana');
  assert.equal(q3.trace[0].tool, 'scan_solana_longtail');
  assert.ok(q3.data.results.some((r) => r.baseSymbol === 'NVDAx' || r.baseSymbol === 'GOLDx'));
});

test('HTTP server serves /api/health, /api/scan, /api/token/:id, and POST /api/agent/query', async () => {
  const { server, url } = await startServer(0);
  try {
    const h = await (await fetch(`${url}/api/health`)).json();
    assert.equal(h.ok, true);

    const scan = await (await fetch(`${url}/api/scan?mode=trending&maxRiskScore=40`)).json();
    assert.ok(scan.matchedCount >= 1);
    assert.ok(scan.results.every((r) => r.analysis.riskScore <= 40));

    const tok = await (await fetch(`${url}/api/token/DRIFT`)).json();
    assert.equal(tok.token.baseSymbol, 'DRIFT');

    const agentRes = await (await fetch(`${url}/api/agent/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Find low-risk Solana pools under $50M FDV' }),
    })).json();
    assert.ok(agentRes.summary.includes('Top'));
  } finally {
    server.close();
  }
});

test('STDIO MCP server responds to initialize, tools/list, and tools/call', async () => {
  const proc = spawn('node', [path.join(rootDir, 'src', 'mcp-server.mjs')], { stdio: ['pipe', 'pipe', 'pipe'] });
  const responses = [];
  let buf = '';
  proc.stdout.on('data', (chunk) => {
    buf += chunk.toString('utf8');
    let nl;
    while ((nl = buf.indexOf('\n')) !== -1) {
      responses.push(JSON.parse(buf.slice(0, nl)));
      buf = buf.slice(nl + 1);
    }
  });

  const send = (obj) => proc.stdin.write(JSON.stringify(obj) + '\n');
  send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  send({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
  send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'find_longtail_momentum', arguments: { maxFdvUsd: 50_000_000 } } });

  const deadline = Date.now() + 12000;
  while (responses.length < 3 && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 100));
  }
  proc.kill();

  assert.equal(responses.length, 3, `Expected 3 MCP responses, got ${responses.length}`);
  assert.equal(responses[0].result.serverInfo.name, 'longtail-sentinel');
  assert.equal(responses[1].result.tools.length, 3);
  const parsedToolPayload = JSON.parse(responses[2].result.content[0].text);
  assert.equal(parsedToolPayload.tool, 'find_longtail_momentum');
  assert.ok(Array.isArray(parsedToolPayload.picks));
});
