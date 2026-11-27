// Copyright 2026 The ThunderID Authors
// SPDX-License-Identifier: Apache-2.0

// Who the sample Personal Agent is, under the Personal Agent Protocol (Poppy): its client ID, which is the URL of
// its client metadata document, the key it signs client assertions and delegations with, and where Direct Sign-In
// returns the User. host.mjs publishes the document and the public key, and poppy-agent.mjs signs with the private
// key. `npm run setup` reads the public key too, to pre-register the agent at the bank's ThunderID.
//
// The agent reads only its own settings from the sample's .env: POPPY_AGENT_URL, POPPY_AGENT_CALLBACK_PORT,
// POPPY_ALLOW_LOCAL, POPPY_ALLOW_UNLISTED_ISSUER and ALLOW_SELF_SIGNED. It knows nothing about any Company: it finds
// everything from the domain the User names.
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const envFile = join(here, '..', '.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}
const KEY_DIR = join(here, '.keys');

export const config = {
  // Where host.mjs publishes the agent's client metadata document and public key.
  agentUrl: (process.env.POPPY_AGENT_URL ?? 'https://localhost:7543').replace(/\/+$/, ''),
  // The loopback port Direct Sign-In returns the User's browser to.
  callbackPort: Number(process.env.POPPY_AGENT_CALLBACK_PORT ?? 7071),
  // Poppy forbids connecting to loopback and private addresses, and to a Company on a port other than 443, unless
  // the agent is configured to on purpose, as for this local sample.
  allowLocal: process.env.POPPY_ALLOW_LOCAL === 'true',
  // Accept an issuer whose metadata has no protected_resources at all. See .env.example.
  allowUnlistedIssuer: process.env.POPPY_ALLOW_UNLISTED_ISSUER === 'true',
  // ThunderID's local install, the bank and the agent's host use certificates Node does not trust by default.
  allowSelfSigned: process.env.ALLOW_SELF_SIGNED === 'true',
};

export const clientId = `${config.agentUrl}/client.json`;
export const jwksUri = `${config.agentUrl}/jwks.json`;
export const redirectUri = `http://127.0.0.1:${config.callbackPort}/callback`;

// clientMetadata is the agent's client metadata document (Poppy 4.1, OAuth CIMD), served at clientId.
export function clientMetadata() {
  return {
    client_id: clientId,
    client_name: 'Sample Personal Agent',
    jwks_uri: jwksUri,
    redirect_uris: [redirectUri],
    token_endpoint_auth_method: 'private_key_jwt',
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
  };
}

// --- keys and JWTs -----------------------------------------------------------------

export const b64url = (input) => Buffer.from(input).toString('base64url');
export const sha256 = (input) => createHash('sha256').update(input).digest('base64url');

// thumbprint is a key's JWK thumbprint (RFC 7638).
export function thumbprint(jwk) {
  const members = jwk.kty === 'EC'
    ? { crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y }
    : { e: jwk.e, kty: jwk.kty, n: jwk.n };
  return sha256(JSON.stringify(members));
}

// loadKeys returns the agent's signing key, an ES256 key created on first use. The public key set holds only its
// public half, under its thumbprint.
export function loadKeys() {
  const privatePath = join(KEY_DIR, 'private.pem');
  if (!existsSync(privatePath)) {
    mkdirSync(KEY_DIR, { recursive: true });
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    writeFileSync(privatePath, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600 });
  }
  const privateKey = createPrivateKey(readFileSync(privatePath));
  const jwk = createPublicKey(privateKey).export({ format: 'jwk' });
  const kid = thumbprint(jwk);
  return { privateKey, kid, jwks: { keys: [{ ...jwk, kid, alg: 'ES256', use: 'sig' }] } };
}

// signES256 signs a JWT with an ES256 key.
export function signES256(header, payload, key) {
  const input = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const signature = sign('sha256', Buffer.from(input), { key, dsaEncoding: 'ieee-p1363' });
  return `${input}.${signature.toString('base64url')}`;
}

// --- HTTPS -------------------------------------------------------------------------

// loadTlsCertificate returns the certificate host.mjs serves with, created with mkcert on first use.
export function loadTlsCertificate() {
  const dir = join(here, '.certs');
  const cert = join(dir, 'localhost.pem');
  const key = join(dir, 'localhost-key.pem');
  if (!existsSync(cert) || !existsSync(key)) {
    mkdirSync(dir, { recursive: true });
    try {
      execFileSync('mkcert', ['-cert-file', cert, '-key-file', key, 'localhost'], { stdio: 'ignore' });
    } catch {
      throw new Error('The agent publishes its client metadata over https. Install mkcert, run `mkcert -install` once, and try again.');
    }
  }
  return { cert: readFileSync(cert), key: readFileSync(key) };
}

const localAddresses = new BlockList();
for (const [address, prefix] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.168.0.0', 16]]) {
  localAddresses.addSubnet(address, prefix, 'ipv4');
}
for (const [address, prefix] of [['::1', 128], ['fc00::', 7], ['fe80::', 10]]) {
  localAddresses.addSubnet(address, prefix, 'ipv6');
}

// checkUrl refuses a URL the Company gave unless it is https, on port 443, and not a loopback, private or link-local
// host, as Poppy section 3 requires, except where the agent is configured to allow local ones (POPPY_ALLOW_LOCAL).
// It checks the host as written: a production agent also checks the address it connects to.
export function checkUrl(raw) {
  const url = new URL(raw);
  if (url.protocol !== 'https:') {
    throw new Error(`${raw} is not an https URL, and Poppy uses only https`);
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const local = host === 'localhost' || host.endsWith('.localhost')
    || (isIP(host) !== 0 && localAddresses.check(host, isIP(host) === 6 ? 'ipv6' : 'ipv4'));
  if ((local || url.port) && !config.allowLocal) {
    throw new Error(`${raw} is a local address or a port other than 443. Set POPPY_ALLOW_LOCAL=true to allow it on purpose`);
  }
  return url;
}

// request sends one HTTP request and never follows a redirect. form is sent as application/x-www-form-urlencoded and
// json as application/json. The response's body is parsed as JSON when it is JSON.
export function request(url, { method = 'GET', headers = {}, form, json } = {}) {
  const allHeaders = { Accept: 'application/json', ...headers };
  let body;
  if (form) {
    allHeaders['Content-Type'] = 'application/x-www-form-urlencoded';
    body = new URLSearchParams(form).toString();
  }
  if (json !== undefined) {
    allHeaders['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  }
  const client = url.startsWith('https:') ? https : http;
  return new Promise((resolve, reject) => {
    const req = client.request(url, {
      method, headers: allHeaders, rejectUnauthorized: !config.allowSelfSigned, timeout: 15000,
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => { chunks.push(chunk); });
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let parsed = text;
        try {
          parsed = text ? JSON.parse(text) : {};
        } catch {
          // keep the raw text
        }
        resolve({ status: res.statusCode, headers: res.headers, body: parsed });
      });
    });
    req.on('timeout', () => req.destroy(new Error(`${url} did not answer`)));
    req.on('error', reject);
    req.end(body);
  });
}
