// Copyright 2026 The ThunderID Authors
// SPDX-License-Identifier: Apache-2.0

// Sample Bank under the Personal Agent Protocol (Poppy 1.0), on its https domain (BANK_POPPY_URL):
//   GET /.well-known/poppy.json                 what the bank offers Personal Agents (Poppy 3)
//   GET /.well-known/oauth-protected-resource   names ThunderID as the bank's issuer (RFC 9728, Poppy 3.2)
//   GET /openapi.json                           the bank API, with the scopes each operation needs (Poppy 7)
// and the check of the Poppy-Session header every API request on that domain carries (Poppy 5.2, 5.3).
//
// ThunderID is the bank's issuer. A Personal Agent is pre-registered there as an application from its client
// metadata document, which is how the bank decides which Personal Agents it accepts.
import { constants, createHash, createPublicKey, verify } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import https from 'node:https';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AuthError, loadDiscovery } from './auth.mjs';
import { config } from './config.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const domainUrl = new URL(config.poppyUrl).origin;
const domain = new URL(config.poppyUrl).host;
// How long a Session JWT's iat may be from the bank's clock.
const IAT_WINDOW_S = 60;
// How long the bank keeps a Personal Agent's client metadata and keys.
const AGENT_CACHE_MS = 5 * 60 * 1000;

const SCOPES = {
  'bank:read': 'See your balance and recent transactions. Needed for any question about the account',
  'bank:write': 'Send money from your account. Needed only to make a transfer',
};
const SCOPE_HINTS = {
  'bank:read': { changes: 'none', personal_data: true },
  'bank:write': { changes: 'irreversible', personal_data: true },
};

// --- documents ---------------------------------------------------------------------

export function poppyDocument() {
  return {
    protocol_version: '1.0',
    organization: { name: 'Sample Bank', domain },
    auth: { scopes: SCOPES, scope_hints: SCOPE_HINTS },
    apis: [{
      type: 'openapi',
      url: `${domainUrl}/openapi.json`,
      description: 'Your account: balance, recent transactions, and transfers',
    }],
  };
}

export async function protectedResourceMetadata() {
  const { issuer } = await loadDiscovery();
  return {
    resource: domainUrl,
    authorization_servers: [issuer],
    scopes_supported: Object.keys(SCOPES),
    bearer_methods_supported: ['header'],
  };
}

const amount = { type: 'number', description: 'The amount, in the account\'s currency' };
const account = {
  type: 'object',
  properties: {
    accountNumber: { type: 'string' },
    balance: amount,
    currency: { type: 'string' },
    transactions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          at: { type: 'string', format: 'date-time' },
          type: { type: 'string', enum: ['credit', 'debit'] },
          amount,
          currency: { type: 'string' },
          description: { type: 'string' },
          viaAgent: { type: 'string', description: 'The agent that made the transaction for the account holder' },
        },
      },
    },
  },
};

export async function openApiDocument() {
  const { authorization_endpoint: authorizationUrl, token_endpoint: tokenUrl } = await loadDiscovery();
  const response = (description) => ({
    description,
    content: { 'application/json': { schema: { type: 'object', properties: { account } } } },
  });
  return {
    openapi: '3.1.0',
    info: { title: 'Sample Bank API', version: '1.0.0' },
    servers: [{ url: domainUrl }],
    components: {
      securitySchemes: {
        bank: { type: 'oauth2', flows: { authorizationCode: { authorizationUrl, tokenUrl, scopes: SCOPES } } },
      },
    },
    paths: {
      '/api/account': {
        get: {
          summary: 'Get the balance and recent transactions',
          security: [{ bank: ['bank:read'] }],
          responses: { 200: response('The account') },
        },
      },
      '/api/transfer': {
        post: {
          summary: 'Send money to someone. It cannot be undone',
          security: [{ bank: ['bank:write'] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['to', 'amount'],
                  properties: {
                    to: { type: 'string', description: 'Who receives the money' },
                    amount: { ...amount, exclusiveMinimum: 0 },
                    note: { type: 'string', description: 'What the transfer is for' },
                  },
                },
              },
            },
          },
          responses: { 200: response('The account after the transfer') },
        },
      },
    },
  };
}

// --- https -------------------------------------------------------------------------

// loadTlsCertificate returns the certificate of the bank's https domain, created with mkcert on first use.
export function loadTlsCertificate() {
  const dir = join(here, '.certs');
  const cert = join(dir, 'localhost.pem');
  const key = join(dir, 'localhost-key.pem');
  if (!existsSync(cert) || !existsSync(key)) {
    mkdirSync(dir, { recursive: true });
    try {
      execFileSync('mkcert', ['-cert-file', cert, '-key-file', key, 'localhost'], { stdio: 'ignore' });
    } catch {
      throw new Error('The bank publishes poppy.json over https. Install mkcert, run `mkcert -install` once, and start again.');
    }
  }
  return { cert: readFileSync(cert), key: readFileSync(key) };
}

// getJSON fetches a Personal Agent's document. It follows no redirects, as the CIMD draft requires, and reaches a
// loopback address only when the bank is configured to on purpose (POPPY_ALLOW_LOCAL).
function getJSON(raw) {
  const url = new URL(raw);
  if (url.protocol !== 'https:') {
    return Promise.reject(new Error(`${raw} is not https`));
  }
  if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && !config.allowLocal) {
    return Promise.reject(new Error(`${raw} is a loopback address`));
  }
  return new Promise((resolve, reject) => {
    const req = https.get(url, { rejectUnauthorized: !config.allowSelfSigned, timeout: 5000 }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode !== 200) {
          reject(new Error(`${raw} returned ${res.statusCode}`));
          return;
        }
        try {
          resolve(JSON.parse(body));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('timeout', () => req.destroy(new Error(`${raw} did not answer`)));
    req.on('error', reject);
  });
}

// --- the Session header ------------------------------------------------------------

const decode = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
const sha256 = (input) => createHash('sha256').update(input).digest('base64url');
const invalid = (message) => new AuthError(400, 'invalid_session', message);

function thumbprint(jwk) {
  const members = jwk.kty === 'EC'
    ? { crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y }
    : { e: jwk.e, kty: jwk.kty, n: jwk.n };
  return sha256(JSON.stringify(members));
}

// verifyJws checks a compact JWS signature with the algorithms Poppy uses: ES256, and PS384 for delegations.
function verifyJws(alg, key, token) {
  const [header, payload, signature] = token.split('.');
  const data = Buffer.from(`${header}.${payload}`);
  const sig = Buffer.from(signature ?? '', 'base64url');
  switch (alg) {
    case 'ES256':
      return verify('sha256', data, { key, dsaEncoding: 'ieee-p1363' }, sig);
    case 'PS384':
      return verify('sha384', data, { key, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 48 }, sig);
    default:
      return false;
  }
}

const agents = new Map();

// personalAgent returns a Personal Agent's name and public keys, from the client metadata document at its client ID
// and the key set at its jwks_uri, which must be on the client ID's domain (Poppy 4.1).
async function personalAgent(clientId) {
  const cached = agents.get(clientId);
  if (cached && cached.expires > Date.now()) {
    return cached;
  }
  let metadata;
  let jwks;
  try {
    metadata = await getJSON(clientId);
    if (metadata.client_id !== clientId) {
      throw new Error('its client_id is not the URL it was fetched from');
    }
    if (new URL(metadata.jwks_uri).hostname !== new URL(clientId).hostname) {
      throw new Error('its jwks_uri is not on its domain');
    }
    jwks = await getJSON(metadata.jwks_uri);
  } catch (err) {
    throw invalid(`the Personal Agent's client metadata could not be used: ${err.message}`);
  }
  const keys = new Map((jwks.keys ?? []).filter((jwk) => jwk.kid).map((jwk) => [jwk.kid, jwk]));
  const agent = { name: metadata.client_name ?? clientId, keys, expires: Date.now() + AGENT_CACHE_MS };
  agents.set(clientId, agent);
  return agent;
}

const sessions = new Set();

// verifySession checks the Poppy-Session header of a request to the bank's domain, as Poppy 5.3 lists, and returns
// the Personal Agent, the User ID it gave the User here, and the Session. accessToken is the request's verified access
// token, if any, and tokenClientId the client ThunderID issued it to.
export async function verifySession(req, accessToken, tokenClientId) {
  if (String(req.headers['poppy-version'] ?? '').split('.')[0] !== '1') {
    throw new AuthError(400, 'version_unsupported', 'the bank serves Poppy 1.0');
  }
  const token = req.headers['poppy-session'];
  if (!token) {
    throw invalid('the Poppy-Session header is required');
  }
  let header;
  let claims;
  let delegationHeader;
  let delegation;
  try {
    [header, claims] = token.split('.').slice(0, 2).map(decode);
    [delegationHeader, delegation] = header.poppy_dlg.split('.').slice(0, 2).map(decode);
  } catch {
    throw invalid('the Session JWT, or its delegation, is not a JWT');
  }
  if (header.typ !== 'poppy-session+jwt' || header.alg !== 'ES256') {
    throw invalid('the Session JWT must have typ poppy-session+jwt and alg ES256');
  }

  // The delegation, signed by a key from the Personal Agent's jwks_uri, vouches for the key that signed the JWT.
  const agent = await personalAgent(claims.iss);
  const agentKey = agent.keys.get(delegationHeader.kid);
  if (!agentKey || !verifyJws(delegationHeader.alg, createPublicKey({ key: agentKey, format: 'jwk' }), header.poppy_dlg)) {
    throw invalid('the delegation is not signed by a key of the Personal Agent');
  }
  const now = Math.floor(Date.now() / 1000);
  if (delegationHeader.typ !== 'poppy-delegation+jwt' || delegation.iss !== claims.iss || !(delegation.exp > now)
    || delegation.exp - delegation.iat > 24 * 60 * 60) {
    throw invalid('the delegation is expired, lasts more than 24 hours, or is for another Personal Agent');
  }
  const delegatedJwk = delegation.cnf?.jwk;
  if (!delegatedJwk || 'd' in delegatedJwk || header.kid !== thumbprint(delegatedJwk)
    || !verifyJws('ES256', createPublicKey({ key: delegatedJwk, format: 'jwk' }), token)) {
    throw invalid('the Session JWT is not signed by the delegated key');
  }

  // The claims: for this Company, this request, now, and the access token it carries.
  const { issuer } = await loadDiscovery();
  const htu = `${domainUrl}${new URL(req.url, domainUrl).pathname}`;
  if (claims.aud !== issuer) {
    throw invalid(`the Session JWT is for ${claims.aud}, not ${issuer}`);
  }
  if (claims.htm !== req.method || claims.htu !== htu) {
    throw invalid('the Session JWT is for another request');
  }
  if (typeof claims.iat !== 'number' || Math.abs(now - claims.iat) > IAT_WINDOW_S) {
    throw invalid('the Session JWT is too old, or from the future');
  }
  if (!claims.sid || !claims.sub || !claims.jti) {
    throw invalid('the Session JWT lacks sid, sub or jti');
  }
  if (accessToken ? claims.ath !== sha256(accessToken) : claims.ath !== undefined) {
    throw invalid('the Session JWT\'s ath does not match the access token');
  }
  if (accessToken && tokenClientId !== claims.iss) {
    throw invalid('the access token was issued to another client');
  }

  const key = `${claims.iss} ${claims.sid} ${claims.sub}`;
  if (!sessions.has(key)) {
    sessions.add(key);
    console.log(`Poppy Session started: ${agent.name} (${claims.iss}), User ID ${claims.sub}, Session ${claims.sid}`);
  }
  return { clientId: claims.iss, agentName: agent.name, userId: claims.sub, sid: claims.sid };
}
