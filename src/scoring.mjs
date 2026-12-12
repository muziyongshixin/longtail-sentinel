/**
 * Pure deterministic risk & alpha scoring engine fusing CoinGecko Onchain DEX metrics
 * with Solana SPL Mint on-chain security telemetry.
 */

export function computeRiskAndAlpha(pool, onchain = {}) {
  const liquidityUsd = Number(pool.liquidityUsd || 0);
  const volume24hUsd = Number(pool.volume24hUsd || 0);
  const fdvUsd = Number(pool.fdvUsd || 0);
  const priceChange24h = Number(pool.priceChange24h || 0);
  const buys24h = Number(pool.buys24h || 0);
  const sells24h = Number(pool.sells24h || 0);
  const poolAgeHours = Number(pool.poolAgeHours ?? 168);

  const mintAuthorityActive = Boolean(onchain.mintAuthorityActive);
  const freezeAuthorityActive = Boolean(onchain.freezeAuthorityActive);
  const top10ConcentrationPct = Number(onchain.top10ConcentrationPct ?? 25);

  const volToLiq = liquidityUsd > 0 ? volume24hUsd / liquidityUsd : 0;
  const fdvToLiq = liquidityUsd > 0 ? fdvUsd / liquidityUsd : 999;
  const totalTxns = buys24h + sells24h;
  const buyRatio = totalTxns > 0 ? buys24h / totalTxns : 0.5;

  // Risk Score: 0 (safest) -> 100 (extreme rug/liquidity risk)
  let riskScore = 10;
  const riskFlags = [];

  if (mintAuthorityActive) {
    riskScore += 28;
    riskFlags.push('MINT_AUTHORITY_ACTIVE: Supply can be arbitrarily inflated');
  }
  if (freezeAuthorityActive) {
    riskScore += 24;
    riskFlags.push('FREEZE_AUTHORITY_ACTIVE: Holder accounts can be frozen');
  }
  if (top10ConcentrationPct >= 60) {
    riskScore += 22;
    riskFlags.push(`WHALE_CONCENTRATION_HIGH: Top 10 wallets hold ${top10ConcentrationPct.toFixed(1)}%`);
  } else if (top10ConcentrationPct >= 40) {
    riskScore += 10;
    riskFlags.push(`WHALE_CONCENTRATION_ELEVATED: Top 10 wallets hold ${top10ConcentrationPct.toFixed(1)}%`);
  }

  if (liquidityUsd < 25_000) {
    riskScore += 20;
    riskFlags.push(`THIN_LIQUIDITY: Only $${Math.round(liquidityUsd).toLocaleString()} pool reserve`);
  } else if (liquidityUsd < 100_000) {
    riskScore += 8;
    riskFlags.push(`LOW_LIQUIDITY: $${Math.round(liquidityUsd).toLocaleString()} reserve`);
  }

  if (fdvToLiq > 120) {
    riskScore += 14;
    riskFlags.push(`FDV_LIQUIDITY_TRAP: FDV/Liquidity = ${fdvToLiq.toFixed(0)}x`);
  }
  if (totalTxns > 20 && (buyRatio > 0.90 || buyRatio < 0.15)) {
    riskScore += 12;
    riskFlags.push(`ORDERFLOW_SKEW: Buy ratio ${(buyRatio * 100).toFixed(0)}% suggests honeypot or wash flow`);
  }
  if (poolAgeHours < 12) {
    riskScore += 10;
    riskFlags.push(`BRAND_NEW_POOL: Age ${poolAgeHours.toFixed(1)}h`);
  }

  riskScore = Math.max(0, Math.min(100, Math.round(riskScore)));

  // Alpha / Momentum Score: 0 -> 100 (rewards healthy long-tail liquidity turnover, balanced flow, clean mint)
  let alphaScore = 35;
  const alphaSignals = [];

  if (volToLiq >= 1.5 && volToLiq <= 25) {
    alphaScore += 25;
    alphaSignals.push(`HIGH_CAPITAL_VELOCITY: 24h Vol/Liq = ${volToLiq.toFixed(2)}x`);
  } else if (volToLiq >= 0.5) {
    alphaScore += 12;
    alphaSignals.push(`ACTIVE_TURNOVER: 24h Vol/Liq = ${volToLiq.toFixed(2)}x`);
  }

  if (buyRatio >= 0.52 && buyRatio <= 0.78 && totalTxns >= 100) {
    alphaScore += 18;
    alphaSignals.push(`ORGANIC_ACCUMULATION: ${(buyRatio * 100).toFixed(1)}% buy flow across ${totalTxns} txns`);
  }

  if (priceChange24h > 5 && priceChange24h < 180) {
    alphaScore += 12;
    alphaSignals.push(`MOMENTUM_BREAKOUT: +${priceChange24h.toFixed(1)}% (24h)`);
  }

  if (!mintAuthorityActive && !freezeAuthorityActive) {
    alphaScore += 10;
    alphaSignals.push('CLEAN_SPL_MINT: Mint & Freeze authorities revoked');
  }

  // Penalize alpha heavily for severe rug risk
  alphaScore -= Math.round(Math.max(0, riskScore - 40) * 0.75);
  alphaScore = Math.max(0, Math.min(100, Math.round(alphaScore)));

  const riskTier = riskScore <= 30 ? 'LOW' : riskScore <= 58 ? 'WATCH' : 'HIGH';
  const verdict =
    riskTier === 'HIGH'
      ? 'AVOID / RUG VECTOR'
      : alphaScore >= 72 && riskTier === 'LOW'
      ? 'HIGH-CONVICTION LONG-TAIL'
      : alphaScore >= 55
      ? 'MONITOR / MOMENTUM'
      : 'NEUTRAL';

  return {
    riskScore,
    riskTier,
    alphaScore,
    verdict,
    derived: {
      volToLiq: Number(volToLiq.toFixed(3)),
      fdvToLiq: Number(fdvToLiq.toFixed(1)),
      buyRatioPct: Number((buyRatio * 100).toFixed(1)),
      totalTxns24h: totalTxns,
    },
    riskFlags,
    alphaSignals,
  };
}
