#!/usr/bin/env node
/**
 * JSON-RPC 2.0 STDIO MCP Server exposing LongTail Sentinel tools to Claude Desktop / Cursor / Antigravity / OpenClaw.
 */

import readline from 'node:readline';
import { toolAuditSolanaMint, toolFindLongtailMomentum, toolScanSolanaLongtail } from './agent.mjs';

const TOOLS = [
  {
    name: 'scan_solana_longtail',
    description: 'Scan trending or new Solana long-tail DEX pools via CoinGecko Onchain API + Solana RPC mint/freeze/whale risk checks.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['trending', 'new_pools'], default: 'trending' },
        minLiquidityUsd: { type: 'number', default: 0 },
        maxRiskScore: { type: 'number', default: 100 },
      },
    },
  },
  {
    name: 'audit_solana_mint',
    description: 'Deep forensic audit of a Solana SPL token by symbol or mint address combining CoinGecko DEX data with Solana RPC mint security.',
    inputSchema: {
      type: 'object',
      properties: { mintOrSymbol: { type: 'string' } },
      required: ['mintOrSymbol'],
    },
  },
  {
    name: 'find_longtail_momentum',
    description: 'Filter Solana long-tail tokens with strong volume-to-liquidity turnover, revoked mint/freeze authority, and bounded FDV.',
    inputSchema: {
      type: 'object',
      properties: {
        minVolToLiq: { type: 'number', default: 1.5 },
        maxFdvUsd: { type: 'number', default: 100000000 },
        maxRiskScore: { type: 'number', default: 40 },
      },
    },
  },
];

function respond(id, result) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n');
}

function respondError(id, code, message) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n');
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on('line', async (line) => {
  if (!line.trim()) return;
  let req;
  try { req = JSON.parse(line); } catch { return; }
  const { id, method, params } = req;

  try {
    if (method === 'initialize') {
      respond(id, {
        protocolVersion: '2024-11-05',
        serverInfo: { name: 'longtail-sentinel', version: '1.0.0' },
        capabilities: { tools: {} },
      });
    } else if (method === 'tools/list') {
      respond(id, { tools: TOOLS });
    } else if (method === 'tools/call') {
      const name = params?.name;
      const args = params?.arguments || {};
      let data;
      if (name === 'scan_solana_longtail') data = await toolScanSolanaLongtail(args);
      else if (name === 'audit_solana_mint') data = await toolAuditSolanaMint(args);
      else if (name === 'find_longtail_momentum') data = await toolFindLongtailMomentum(args);
      else return respondError(id, -32601, `Unknown tool: ${name}`);

      respond(id, { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] });
    } else if (id !== undefined) {
      respondError(id, -32601, `Method not found: ${method}`);
    }
  } catch (err) {
    if (id !== undefined) respondError(id, -32000, String(err.message || err));
  }
});
