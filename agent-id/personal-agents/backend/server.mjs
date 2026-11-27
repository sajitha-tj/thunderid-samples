// Copyright 2026 The ThunderID Authors
// SPDX-License-Identifier: Apache-2.0

// Sample Bank's API. Every request needs a ThunderID access token for the bank API:
//   GET  /api/account   bank:read   balance and recent transactions
//   POST /api/transfer  bank:write  move money out of the account
// It also serves the agent toolkit, its settings and its skill, which an owner's agent downloads during setup:
//   GET  /agent/bank-agent.mjs, GET /agent/config.json, GET /agent/SKILL.md
// A token issued to a personal agent carries the owner as sub and the agent as act.sub, so the bank
// knows the owner's account is being used through an agent and records it on each transaction.
//
// The same API also runs on the bank's https domain (BANK_POPPY_URL), for Personal Agents that use the Personal Agent
// Protocol (poppy.mjs). There it publishes poppy.json, and every API request must also carry a valid Poppy-Session
// header. A Personal Agent's token names it as client_id, which the bank records on its transactions. Both serve
// the bank's guide for personal agents at GET /agent.txt, which the portal shows at /for-agents.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import https from 'node:https';
import { AuthError, PERMISSION_READ, PERMISSION_WRITE, requirePermission, verifyToken } from './auth.mjs';
import { config } from './config.mjs';
import {
  domainUrl, loadTlsCertificate, openApiDocument, poppyDocument, protectedResourceMetadata, verifySession,
} from './poppy.mjs';
import { accountFor, transfer } from './store.mjs';

const port = Number(new URL(config.bankApiUrl).port || 80);
const poppyPort = Number(new URL(config.poppyUrl).port || 443);

// The toolkit's settings: where ThunderID and the bank are, the bank API's resource identifier, the
// application whose registration flow the toolkit runs, and the port it serves its callback and key on.
const agentConfig = JSON.stringify({
  thunderidUrl: config.thunderidUrl,
  bankApiUrl: config.bankApiUrl,
  bankResource: config.audience,
  registrationAppId: config.registrationAppId,
  agentPort: config.agentPort,
  allowSelfSigned: config.allowSelfSigned,
}, null, 2);

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  res.end(JSON.stringify(body));
}

function readJSON(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new AuthError(400, 'invalid_request', 'body is not JSON'));
      }
    });
    req.on('error', reject);
  });
}

// authenticate returns the caller of a request that needs permission. On the bank's Poppy domain the request also
// carries a Session header, which is checked against its access token, and the Personal Agent is the agent.
async function authenticate(req, permission, poppy) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : null;
  const caller = token ? await verifyToken(token) : null;
  const session = poppy ? await verifySession(req, token, caller?.claims.client_id) : null;
  if (!caller) {
    throw new AuthError(401, 'invalid_token', 'a bearer token is required', { scope: permission, tokenMissing: true });
  }
  requirePermission(caller, permission);
  return session ? { ...caller, agentId: session.clientId, session } : caller;
}

function callerSummary(caller) {
  return { userId: caller.userId, agentId: caller.agentId, permissions: caller.permissions };
}

// agentGuide is the bank's guide for personal agents: how to reach it over Poppy, what it offers, and how to work
// with it. It names the Poppy client that comes with this sample, for agents that have none of their own.
function agentGuide() {
  return readFileSync(new URL('./agent-guide.txt', import.meta.url), 'utf8')
    .replaceAll('{{domain}}', new URL(domainUrl).host)
    .replaceAll('{{client}}', fileURLToPath(new URL('../personal-agent/poppy-agent.mjs', import.meta.url)));
}

const agentFiles = {
  '/agent/bank-agent.mjs': { file: new URL('./agent/bank-agent.mjs', import.meta.url), type: 'text/javascript' },
  '/agent/SKILL.md': { file: new URL('./agent/SKILL.md', import.meta.url), type: 'text/markdown' },
};

const routes = {
  'GET /api/health': async () => ({ status: 200, body: { status: 'ok' } }),

  'GET /api/account': async (req, poppy) => {
    const caller = await authenticate(req, PERMISSION_READ, poppy);
    return { status: 200, body: { caller: callerSummary(caller), account: accountFor(caller.userId) } };
  },

  'POST /api/transfer': async (req, poppy) => {
    const caller = await authenticate(req, PERMISSION_WRITE, poppy);
    const { amount, to, note } = await readJSON(req);
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      throw new AuthError(400, 'invalid_request', 'amount must be a positive number');
    }
    if (!to) {
      throw new AuthError(400, 'invalid_request', 'to is required');
    }
    const result = transfer(caller.userId, { amount: value, to, note, agentId: caller.agentId });
    if (result.error) {
      throw new AuthError(400, 'invalid_request', result.error);
    }
    return { status: 200, body: { caller: callerSummary(caller), account: result.account } };
  },
};

// The documents the bank publishes on its Poppy domain.
const poppyDocuments = {
  '/.well-known/poppy.json': async () => poppyDocument(),
  '/.well-known/oauth-protected-resource': protectedResourceMetadata,
  '/openapi.json': openApiDocument,
};

// handler serves the bank API, and on the Poppy domain (poppy true) its Poppy documents too.
const handler = (poppy) => async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const poppyDocumentFor = poppy && req.method === 'GET' && poppyDocuments[path];
  if (poppyDocumentFor) {
    try {
      send(res, 200, await poppyDocumentFor());
    } catch (err) {
      console.error(err);
      send(res, 503, { error: 'temporarily_unavailable', error_description: 'ThunderID could not be reached' });
    }
    return;
  }
  if (req.method === 'GET' && path === '/agent.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(agentGuide());
    return;
  }
  if (req.method === 'GET' && path === '/agent/config.json') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(agentConfig);
    return;
  }
  const agentFile = req.method === 'GET' && agentFiles[path];
  if (agentFile) {
    res.writeHead(200, { 'Content-Type': `${agentFile.type}; charset=utf-8` });
    res.end(readFileSync(agentFile.file));
    return;
  }
  const route = routes[`${req.method} ${path}`];
  if (!route) {
    send(res, 404, { error: 'not_found' });
    return;
  }
  const label = poppy ? `Poppy ${req.method} ${path}` : `${req.method} ${path}`;
  try {
    const { status, body } = await route(req, poppy);
    if (poppy) {
      console.log(`${label} -> ${status} for ${body.caller?.agentId}`);
    }
    send(res, status, body);
  } catch (err) {
    if (err instanceof AuthError) {
      console.log(`${label} -> ${err.status} ${err.code}: ${err.message}`);
      const challenge = err.challenge();
      send(res, err.status, { error: err.code, error_description: err.message },
        challenge ? { 'WWW-Authenticate': challenge } : {});
      return;
    }
    console.error(err);
    send(res, 500, { error: 'server_error', error_description: err.message });
  }
};

http.createServer(handler(false)).listen(port, () => {
  console.log(`Sample Bank API listening on ${config.bankApiUrl}`);
});

https.createServer(loadTlsCertificate(), handler(true)).listen(poppyPort, () => {
  console.log(`Sample Bank publishes the Personal Agent Protocol at ${config.poppyUrl}/.well-known/poppy.json`);
});
