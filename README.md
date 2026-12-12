# LongTail Sentinel — Solana × CoinGecko Autonomous Intelligence Agent & MCP Server

> Built for **Long Tail: A CoinGecko API Hackathon on Solana** (Superteam Earn, Dec 1 – Dec 15, 2026) · Track: **AI Agents**

![Demo Preview](docs/preview.png)

## One-Line Pitch
An autonomous MCP-native AI agent and live intelligence terminal that fuses **CoinGecko Onchain Solana long-tail DEX telemetry** (millions of SPL tokens, tokenized stocks & commodities) with **real-time Solana RPC SPL Mint/Freeze/Whale security audits** to surface high-conviction long-tail alpha while filtering rug vectors in real time.

## Architecture

- **CoinGecko API Core (`src/coingecko-solana.mjs`):**
  - Integrates CoinGecko Analyst/Pro/Demo Onchain endpoints (`/onchain/networks/solana/trending_pools`, `/onchain/networks/solana/new_pools`) plus GeckoTerminal Onchain v2 fallback.
  - Extracts reserve liquidity, 24h DEX volume, FDV, 24h price change, buy/sell transaction imbalance, and pool creation age across Raydium, Orca Whirlpool, Meteora DLMM, and PumpSwap.
- **Solana On-Chain RPC Security Layer (`src/coingecko-solana.mjs`):**
  - Queries Solana Mainnet RPC (`getAccountInfo` with `jsonParsed`, `getTokenSupply`, `getTokenLargestAccounts`) to inspect live SPL `mintAuthority`, `freezeAuthority`, and Top-10 holder concentration %.
- **Deterministic Risk & Alpha Scoring Engine (`src/scoring.mjs`):**
  - Combines CoinGecko market velocity (`Vol/Liq`), `FDV/Liq` trap detection, buy/sell skew, and Solana on-chain authority checks into transparent 0–100 Risk & Alpha scores with machine-readable flags.
- **Dual Agent Interface (`src/mcp-server.mjs` + `src/agent.mjs` + `public/index.html`):**
  - **STDIO MCP Server** (`npm run mcp`) exposing `scan_solana_longtail`, `audit_solana_mint`, and `find_longtail_momentum` directly to Claude, Cursor, Antigravity, or any MCP-compatible autonomous agent.
  - **Interactive Web Terminal** (`npm start` at `http://127.0.0.1:8787`) with live pool radar, clickable SPL forensic drawer, and natural-language agent console with visible tool-call traces.

## Quick Start

```bash
cp .env.example .env
# Paste your CoinGecko Analyst API key into COINGECKO_API_KEY in .env
npm start          # Launch Web Terminal + REST API on http://127.0.0.1:8787
npm run mcp        # Run STDIO MCP server for AI agents
npm test           # Run full unit + HTTP API + STDIO MCP test suite
```
