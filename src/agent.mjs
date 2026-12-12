/**
 * Autonomous Long-Tail Intelligence Agent with deterministic tool routing
 * shared by both the HTTP REST API and the STDIO MCP Server.
 */

import { fetchCoinGeckoSolanaPools, fetchSolanaOnchainSecurity } from './coingecko-solana.mjs';
import { computeRiskAndAlpha } from './scoring.mjs';

export async function toolScanSolanaLongtail({ mode = 'trending', minLiquidityUsd = 0, maxRiskScore = 100 } = {}) {
  const cg = await fetchCoinGeckoSolanaPools(mode);
  const enriched = await Promise.all(
    cg.pools.map(async (pool) => {
      const onchain = await fetchSolanaOnchainSecurity(pool.baseMint, pool.snapshotOnchain);
      const analysis = computeRiskAndAlpha(pool, onchain);
      const { snapshotOnchain, ...cleanPool } = pool;
      return { ...cleanPool, onchain, analysis };
    })
  );

  const filtered = enriched
    .filter((item) => item.liquidityUsd >= Number(minLiquidityUsd || 0))
    .filter((item) => item.analysis.riskScore <= Number(maxRiskScore ?? 100))
    .sort((a, b) => b.analysis.alphaScore - a.analysis.alphaScore);

  return {
    tool: 'scan_solana_longtail',
    dataSource: cg.source,
    endpoint: cg.endpoint,
    note: cg.note || null,
    scannedCount: enriched.length,
    matchedCount: filtered.length,
    results: filtered,
  };
}

export async function toolAuditSolanaMint({ mintOrSymbol }) {
  const scan = await toolScanSolanaLongtail({ mode: 'trending' });
  const needle = String(mintOrSymbol || '').trim().toLowerCase();
  const found = scan.results.find(
    (r) => r.baseMint.toLowerCase() === needle || r.baseSymbol.toLowerCase() === needle
  );

  if (found) {
    return { tool: 'audit_solana_mint', foundInScan: true, dataSource: scan.dataSource, token: found };
  }

  // Fallback direct Solana RPC audit for arbitrary SPL mint address
  const onchain = await fetchSolanaOnchainSecurity(mintOrSymbol, null);
  const analysis = computeRiskAndAlpha({ liquidityUsd: 0, volume24hUsd: 0, fdvUsd: 0 }, onchain);
  return {
    tool: 'audit_solana_mint',
    foundInScan: false,
    dataSource: onchain.source,
    token: { baseMint: mintOrSymbol, baseSymbol: 'UNKNOWN', onchain, analysis },
  };
}

export async function toolFindLongtailMomentum({ minVolToLiq = 1.5, maxFdvUsd = 100_000_000, maxRiskScore = 40 } = {}) {
  const scan = await toolScanSolanaLongtail({ mode: 'trending', maxRiskScore });
  const picks = scan.results.filter(
    (r) => r.analysis.derived.volToLiq >= Number(minVolToLiq) && r.fdvUsd <= Number(maxFdvUsd)
  );
  return {
    tool: 'find_longtail_momentum',
    dataSource: scan.dataSource,
    criteria: { minVolToLiq, maxFdvUsd, maxRiskScore },
    picks,
  };
}

export async function runNaturalLanguageAgent(prompt) {
  const q = String(prompt || '').trim();
  const lower = q.toLowerCase();
  const trace = [];

  // Extract numeric thresholds if user mentions them (e.g. "$50M", "risk < 35")
  const fdvMatch = lower.match(/\$?(\d+(?:\.\d+)?)\s*m\b/);
  const maxFdvUsd = fdvMatch ? Number(fdvMatch[1]) * 1_000_000 : 100_000_000;
  const riskMatch = lower.match(/risk[^0-9]{0,12}(\d{1,3})/);
  const maxRiskScore = riskMatch ? Number(riskMatch[1]) : 45;

  // Check for specific token audit query
  const knownSymbols = ['jup', 'nvdax', 'drift', 'nos', 'goldx', 'aix1000', 'kmno'];
  const hitSymbol = knownSymbols.find((sym) => lower.includes(sym));
  if (lower.includes('audit') || lower.includes('rug') || hitSymbol) {
    if (hitSymbol) {
      trace.push({ tool: 'audit_solana_mint', args: { mintOrSymbol: hitSymbol.toUpperCase() } });
      const res = await toolAuditSolanaMint({ mintOrSymbol: hitSymbol.toUpperCase() });
      const t = res.token;
      const summary = [
        `Forensic Audit — ${t.baseSymbol} (${t.baseName || t.baseMint}):`,
        `• Verdict: ${t.analysis.verdict} | Risk Score: ${t.analysis.riskScore}/100 (${t.analysis.riskTier}) | Alpha Score: ${t.analysis.alphaScore}/100`,
        `• Liquidity: $${Math.round(t.liquidityUsd || 0).toLocaleString()} | 24h Volume: $${Math.round(t.volume24hUsd || 0).toLocaleString()} (Vol/Liq ${t.analysis.derived.volToLiq}x)`,
        `• On-chain SPL Mint Security: MintAuth=${t.onchain.mintAuthorityActive ? 'ACTIVE ⚠️' : 'Revoked ✓'}, FreezeAuth=${t.onchain.freezeAuthorityActive ? 'ACTIVE ⚠️' : 'Revoked ✓'}, Top-10 Holders=${t.onchain.top10ConcentrationPct}%`,
        t.analysis.riskFlags.length ? `• Risk Flags: ${t.analysis.riskFlags.join('; ')}` : '• Risk Flags: None detected.',
      ].join('\n');
      return { prompt: q, trace, summary, data: res };
    }
  }

  if (lower.includes('rwa') || lower.includes('stock') || lower.includes('commodity') || lower.includes('gold')) {
    trace.push({ tool: 'scan_solana_longtail', args: { mode: 'trending', maxRiskScore: 50 } });
    const res = await toolScanSolanaLongtail({ mode: 'trending', maxRiskScore: 50 });
    const rwas = res.results.filter((r) => /rwa|stock|commod/i.test(r.category || r.baseName));
    const summary =
      `Found ${rwas.length} Tokenized Real-World Asset (RWA / Commodity) pools on Solana via CoinGecko Onchain API:\n` +
      rwas.map((r) => `• ${r.baseSymbol} (${r.baseName}): $${r.priceUsd} | Liq $${Math.round(r.liquidityUsd).toLocaleString()} | Risk ${r.analysis.riskScore}/100 | Alpha ${r.analysis.alphaScore}/100`).join('\n');
    return { prompt: q, trace, summary, data: { ...res, results: rwas } };
  }

  // Default: high-conviction long-tail momentum scan
  trace.push({ tool: 'find_longtail_momentum', args: { minVolToLiq: 1.5, maxFdvUsd, maxRiskScore } });
  const res = await toolFindLongtailMomentum({ minVolToLiq: 1.5, maxFdvUsd, maxRiskScore });
  const summary =
    `Scanned Solana long-tail pools (FDV <= $${(maxFdvUsd / 1e6).toFixed(0)}M, Risk <= ${maxRiskScore}/100, Vol/Liq >= 1.5x). ` +
    `Top ${res.picks.length} candidates:\n` +
    res.picks.slice(0, 5).map(
      (p, i) => `${i + 1}. ${p.baseSymbol} (${p.dex}) — Alpha ${p.analysis.alphaScore}/100 | Risk ${p.analysis.riskScore}/100 (${p.analysis.riskTier}) | Vol/Liq ${p.analysis.derived.volToLiq}x | ${p.analysis.verdict}`
    ).join('\n');

  return { prompt: q, trace, summary, data: res };
}
