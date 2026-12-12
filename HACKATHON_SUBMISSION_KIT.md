# Superteam Earn — Long Tail Hackathon Submission Kit (Deadline: 2026-12-15)

- **Official Hackathon Page:** https://superteam.fun/earn/hackathon/long-tail
- **Selected Track:** **AI Agents** (1st ~\$3,000 USDC | 2nd ~\$2,000 USDC | 3rd ~\$1,250 USDC | 4th–5th 1-year CoinGecko API Plan; Results announced 2026-12-22)
- **Zero-Dependency Local Repo:** `/Users/lennoxlv/.gemini/antigravity/scratch/first-100-usd/track3-longtail-solana-agent`

---

## 1. Quick Launch & Push to GitHub (2 Minutes)

```bash
cd /Users/lennoxlv/.gemini/antigravity/scratch/first-100-usd/track3-longtail-solana-agent
git init && git add . && git commit -m "feat: LongTail Sentinel Solana x CoinGecko AI Agent & MCP Server"
gh repo create longtail-sentinel --public --source=. --push
```

> **Tip:** Register on the hackathon page first to claim your **complimentary CoinGecko Analyst API key**, paste it into `.env` (`COINGECKO_API_KEY=...`, `COINGECKO_API_TIER=pro`), and run `npm start` so the header badge switches to green **`LIVE · live_coingecko_pro_api`** during your demo video!

---

## 2. Exact Copy-Paste Superteam Earn Submission Fields

- **Project Name:** `LongTail Sentinel`
- **One-Line Pitch:**
  > Autonomous MCP-enabled Solana long-tail intelligence agent that combines CoinGecko Onchain DEX telemetry with real-time Solana RPC SPL mint/freeze/whale forensics to separate real long-tail alpha from rug vectors.
- **How CoinGecko API Is Used:**
  > CoinGecko's Onchain API (`/onchain/networks/solana/trending_pools` & `/onchain/networks/solana/new_pools`) is the core discovery and market-telemetry backbone of LongTail Sentinel. It streams reserve liquidity, 24h DEX volume, FDV, pool age, and 24h buy/sell transaction counts across Solana DEXs (Raydium, Orca, Meteora) — covering long-tail SPL tokens, DePIN assets, and tokenized RWAs/commodities. Our scoring engine computes capital velocity (`Vol/Liq`), FDV-to-liquidity traps, and orderflow skew directly from CoinGecko's on-chain pool feeds.
- **How Solana Is Integrated:**
  > For every pool surfaced by CoinGecko, LongTail Sentinel queries Solana Mainnet JSON-RPC (`getAccountInfo` with `jsonParsed`, `getTokenSupply`, and `getTokenLargestAccounts`) to verify on-chain SPL Mint state: whether `mintAuthority` or `freezeAuthority` remain active and the exact Top-10 holder concentration %. These on-chain security signals fuse with CoinGecko market telemetry inside both our live web terminal and our JSON-RPC 2.0 STDIO MCP Server so any Solana trading or research agent can call `scan_solana_longtail`, `audit_solana_mint`, and `find_longtail_momentum`.

---

## 3. 2-Minute Demo Video Recording Script (Loom / YouTube / X)

1. **[0:00–0:20] Problem Hook:** Open `http://127.0.0.1:8787`. Show the live Solana Long-Tail Pool Radar. *"Solana has millions of long-tail tokens and tokenized RWAs, and 90% of trading bots get wrecked because price charts alone hide active mint authorities and thin liquidity traps."*
2. **[0:20–0:55] Live CoinGecko + Solana Fusion:** Click a high-conviction pool (e.g., `DRIFT` / `NVDAx`) to show the forensic drawer: CoinGecko 24h Vol/Liq + FDV + buy/sell ratio fused with Solana RPC `Revoked MintAuth/FreezeAuth` and Top-10 whale %. Then click `AIX1000` (or a high-risk new pool) to show instant `HIGH RISK / AVOID` detection.
3. **[0:55–1:30] Natural-Language Agent & Tool Trace:** Click the **"Momentum <$50M FDV"** and **"Tokenized RWA/Gold"** chips in the right panel. Point out the live `TOOL TRACE` showing exact structured tool calls (`find_longtail_momentum`, `audit_solana_mint`).
4. **[1:30–2:00] MCP Server + Test Proof:** Switch to terminal, run `npm test` (all 5 unit + HTTP + STDIO MCP tests pass in <1s), explain that any autonomous agent (Claude, OpenClaw, Cursor) plugs into LongTail Sentinel via `npm run mcp`. Wrap up with GitHub URL!
