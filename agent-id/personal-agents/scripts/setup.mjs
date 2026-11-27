// Copyright 2026 The ThunderID Authors
// SPDX-License-Identifier: Apache-2.0

// Sets the sample up against a running ThunderID quickstart, in one command (`npm run setup`):
//
//   1. creates .env from .env.example if there is none, with a new client secret for the bank API;
//   2. checks that the quickstart's Data Plane and Control Plane are up;
//   3. signs in to both as ThunderID's administrator;
//   4. imports thunderid-config/thunderid-config-cp.yaml into the Control Plane, with the values in .env and the sample
//      Personal Agent's client ID, redirect URI and public key, and waits for the Control Plane to deploy it to the
//      Data Plane;
//   5. imports thunderid-config/thunderid-config-dp.yaml into the Data Plane, for the administrator and the
//      administrators' group it finds there;
//   6. checks that ThunderID lets the portal call it from the browser.
//
// The README's Configure section does the same in the Console. Importing again is safe, but revokes the live tokens
// of the applications it updates.
//
// The administrator it signs in as: THUNDERID_ADMIN_USERNAME and THUNDERID_ADMIN_PASSWORD (admin / admin).
import { randomBytes, createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = join(root, '.env');
const configDir = join(root, 'thunderid-config');
const admin = {
  username: process.env.THUNDERID_ADMIN_USERNAME ?? 'admin',
  password: process.env.THUNDERID_ADMIN_PASSWORD ?? 'admin',
};
// How long the Control Plane may take to deploy the import to the Data Plane.
const DEPLOY_TIMEOUT_S = 120;

const step = (text) => console.log(`\n\x1b[1m==> ${text}\x1b[0m`);
function fail(message) {
  console.error(`\x1b[31mSetup failed: ${message}\x1b[0m`);
  process.exit(1);
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --- .env --------------------------------------------------------------------

// setEnvValue sets one variable in .env, keeping the rest of the file and its comments.
function setEnvValue(name, value) {
  const content = readFileSync(envFile, 'utf8');
  const line = new RegExp(`^${name}=.*$`, 'm');
  writeFileSync(envFile, line.test(content) ? content.replace(line, `${name}=${value}`) : `${content}\n${name}=${value}\n`);
}

step('Preparing .env');
if (!existsSync(envFile)) {
  copyFileSync(join(root, '.env.example'), envFile);
  console.log('Created .env from .env.example.');
}
if (!parseEnv(readFileSync(envFile, 'utf8')).BANK_API_CLIENT_SECRET) {
  setEnvValue('BANK_API_CLIENT_SECRET', randomBytes(24).toString('hex'));
  console.log("Generated the bank API's client secret (BANK_API_CLIENT_SECRET).");
}
let env = parseEnv(readFileSync(envFile, 'utf8'));
for (const name of ['THUNDERID_BASE_URL', 'THUNDERID_CP_URL', 'THUNDERID_CP_AUTH_URL', 'BANK_PORTAL_URL', 'BANK_ADMIN_GROUP']) {
  if (!env[name]) {
    fail(`${name} is not set in .env. See .env.example.`);
  }
}
const dp = env.THUNDERID_BASE_URL;
const cp = env.THUNDERID_CP_URL;
const portalOrigin = new URL(env.BANK_PORTAL_URL).origin;

// --- HTTP --------------------------------------------------------------------

// request calls ThunderID, accepting its self-signed certificate while ALLOW_SELF_SIGNED is true.
function request(url, { method = 'GET', json, form, token, headers = {} } = {}) {
  const allHeaders = { ...headers };
  let body;
  if (token) allHeaders.Authorization = `Bearer ${token}`;
  if (json !== undefined) {
    allHeaders['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  }
  if (form) {
    allHeaders['Content-Type'] = 'application/x-www-form-urlencoded';
    body = new URLSearchParams(form).toString();
  }
  const client = url.startsWith('https:') ? https : http;
  return new Promise((resolve, reject) => {
    const req = client.request(url, {
      method, headers: allHeaders, rejectUnauthorized: env.ALLOW_SELF_SIGNED !== 'true', timeout: 15000,
    }, (res) => {
      let text = '';
      res.on('data', (chunk) => { text += chunk; });
      res.on('end', () => {
        let data = text;
        try {
          data = JSON.parse(text);
        } catch {
          // keep the raw text
        }
        resolve({ status: res.statusCode, headers: res.headers, data });
      });
    });
    req.on('timeout', () => req.destroy(new Error(`${url} did not answer`)));
    req.on('error', reject);
    req.end(body);
  });
}

const isUp = (base) => request(`${base}/health/readiness`).then((res) => res.status === 200, () => false);

// signIn signs the administrator in to a ThunderID Console client, through the same flow its sign-in page runs, and
// returns the access token and where ThunderID sent the browser to sign in. It tries each client in turn: the
// quickstart's consoles run on their own dev servers with `make run`, and inside ThunderID when it is packaged.
async function signIn(issuer, clients, resource) {
  const verifier = randomBytes(32).toString('base64url');
  let client;
  let signInPage;
  for (const candidate of clients) {
    const res = await request(`${issuer}/oauth2/authorize?${new URLSearchParams({
      response_type: 'code', client_id: candidate.clientId, redirect_uri: candidate.redirectUri, scope: 'openid system',
      resource, state: randomBytes(8).toString('hex'),
      code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
    })}`);
    const location = res.headers.location && new URL(res.headers.location, issuer);
    if (location?.searchParams.get('executionId')) {
      client = candidate;
      signInPage = location;
      break;
    }
  }
  if (!client) {
    fail(`${issuer} did not start the administrator's sign-in for its Console.`);
  }
  const first = await request(`${issuer}/flow/execute`, {
    method: 'POST', json: { executionId: signInPage.searchParams.get('executionId'), verbose: true },
  });
  const action = first.data?.data?.actions?.[0]?.ref;
  if (!action) {
    fail(`the administrator's sign-in at ${issuer} did not ask for a username and password.`);
  }
  const signedIn = await request(`${issuer}/flow/execute`, {
    method: 'POST',
    json: { executionId: first.data.executionId, challengeToken: first.data.challengeToken, action, inputs: admin },
  });
  if (signedIn.data?.flowStatus !== 'COMPLETE') {
    fail(`${admin.username} could not sign in at ${issuer}. Set THUNDERID_ADMIN_USERNAME and THUNDERID_ADMIN_PASSWORD `
      + "to ThunderID's administrator.");
  }
  const callback = await request(`${issuer}/oauth2/auth/callback`, {
    method: 'POST', json: { authId: signInPage.searchParams.get('authId'), assertion: signedIn.data.assertion },
  });
  const code = callback.data?.redirect_uri && new URL(callback.data.redirect_uri).searchParams.get('code');
  const token = code && await request(`${issuer}/oauth2/token`, {
    method: 'POST',
    form: {
      grant_type: 'authorization_code', code, redirect_uri: client.redirectUri, client_id: client.clientId,
      code_verifier: verifier, resource,
    },
  });
  if (token?.status !== 200) {
    fail(`ThunderID at ${issuer} did not issue the administrator's token.`);
  }
  return { token: token.data.access_token, signInPage };
}

// importFile imports one of the sample's thunderid-config files, and stops if any resource fails.
async function importFile(base, token, file, variables) {
  const res = await request(`${base}/import`, {
    method: 'POST', token, json: { content: readFileSync(join(configDir, file), 'utf8'), variables },
  });
  if (res.status !== 200) {
    fail(`the import of ${file} was refused (${res.status}): ${JSON.stringify(res.data)}`);
  }
  const { summary, results = [] } = res.data;
  for (const result of results.filter((r) => r.status !== 'success')) {
    console.error(`  ${result.resourceType} ${result.resourceName ?? result.resourceId}: ${result.code} ${result.message}`);
  }
  if (summary.failed) {
    fail(`${summary.failed} of the ${summary.totalDocuments} resources in ${file} were not imported (above).`);
  }
  console.log(`Imported the ${summary.totalDocuments} resources in ${file}.`);
}

// --- ThunderID -----------------------------------------------------------------

step('Checking ThunderID');
if (!(await isUp(dp))) {
  fail(`ThunderID's Data Plane is not running at ${dp}. Start the quickstart, or set THUNDERID_BASE_URL in .env.`);
}
if (!(await isUp(cp))) {
  fail(`ThunderID's Control Plane is not running at ${cp}. The script sets up a ThunderID quickstart: start one, set `
    + 'THUNDERID_CP_URL in .env, or follow the Console steps in the README.');
}
console.log(`The Data Plane is up at ${dp}, and the Control Plane at ${cp}.`);

step(`Signing in as ${admin.username}`);
const cpSession = await signIn(env.THUNDERID_CP_AUTH_URL, [
  { clientId: 'CP_CONSOLE', redirectUri: 'https://localhost:5193/console' },
  { clientId: 'CP_CONSOLE', redirectUri: `${cp}/console` },
], cp);
const dpSession = await signIn(dp, [
  { clientId: 'ADMIN_CONSOLE', redirectUri: 'https://localhost:5192/console' },
  { clientId: 'ADMIN_CONSOLE', redirectUri: `${dp}/console` },
], `${dp}/mcp`);
console.log('Signed in to the Control Plane and the Data Plane.');

// The portal's Sign up link opens ThunderID's sign-in pages, which run on their own dev server with `make run`.
const gateUrl = `${dpSession.signInPage.origin}${dpSession.signInPage.pathname.replace(/\/[^/]*$/, '')}`;
if (gateUrl !== env.THUNDERID_GATE_URL) {
  setEnvValue('THUNDERID_GATE_URL', gateUrl);
  env = parseEnv(readFileSync(envFile, 'utf8'));
  console.log(`ThunderID's sign-in pages are at ${gateUrl}: set THUNDERID_GATE_URL in .env.`);
}

step('Importing the configuration into the Control Plane');
const currentVersion = async () => {
  const res = await request(`${cp}/configuration-versions`, { token: cpSession.token });
  return (Array.isArray(res.data) ? res.data : []).find((version) => version.current);
};
const before = await currentVersion();
// The variables of thunderid-config-cp.yaml have the same names as the sample's .env, which is the source of truth.
// The sample Personal Agent is pre-registered with the values its client metadata document declares, and its public
// key set, created now if it has none. It reads its settings from .env, so it is loaded once .env is ready.
const agent = await import('../personal-agent/identity.mjs');
await importFile(cp, cpSession.token, 'thunderid-config-cp.yaml', {
  ...env,
  POPPY_AGENT_CLIENT_ID: agent.clientId,
  POPPY_AGENT_REDIRECT_URI: agent.redirectUri,
  POPPY_AGENT_JWKS: JSON.stringify(agent.loadKeys().jwks),
});

// The Control Plane deploys a new configuration version to every Data Plane. An import that changed nothing makes no
// new version, so after a few seconds the current one counts too.
process.stdout.write('Waiting for the Control Plane to deploy it to the Data Plane');
let deployed = false;
for (let second = 0; second < DEPLOY_TIMEOUT_S && !deployed; second += 1) {
  await sleep(1000);
  process.stdout.write('.');
  const current = await currentVersion();
  if (!current || (current.version === before?.version && second < 5)) continue;
  const gateways = await request(`${cp}/gateways`, { token: cpSession.token });
  const states = await Promise.all((Array.isArray(gateways.data) ? gateways.data : []).map((gateway) =>
    request(`${cp}/gateways/${gateway.id}/applied-version`, { token: cpSession.token }).then((res) => res.data)));
  deployed = states.length > 0 && states.every((state) => state.appliedVersion === current.version && state.complete);
}
console.log(deployed ? ' done.' : '');
if (!deployed) {
  fail(`the Data Plane did not apply the Control Plane's configuration within ${DEPLOY_TIMEOUT_S} seconds. `
    + "Check the quickstart's output, and run this again.");
}

step('Importing the users, roles and agent into the Data Plane');
// The administrator owns the sample's standard agent, and the administrators' group gets the Sample Bank Admin role.
const adminId = JSON.parse(Buffer.from(dpSession.token.split('.')[1], 'base64url').toString('utf8')).sub;
const groups = await request(`${dp}/groups?limit=100`, { token: dpSession.token });
const adminGroup = (groups.data?.groups ?? []).find((group) => group.name === env.BANK_ADMIN_GROUP);
if (!adminGroup) {
  fail(`the Data Plane has no group named "${env.BANK_ADMIN_GROUP}". Set BANK_ADMIN_GROUP in .env to the group `
    + "ThunderID's administrator is in.");
}
await importFile(dp, dpSession.token, 'thunderid-config-dp.yaml', {
  BANK_ADMIN_GROUP_ID: adminGroup.id,
  BANK_AUDIT_AGENT_OWNER_ID: adminId,
});

step("Checking that ThunderID allows the portal's origin");
let corsAllowed = false;
for (let second = 0; second < 30 && !corsAllowed; second += 1) {
  const res = await request(`${dp}/.well-known/openid-configuration`, { headers: { Origin: portalOrigin } });
  corsAllowed = res.headers['access-control-allow-origin'] === portalOrigin;
  if (!corsAllowed) await sleep(1000);
}
if (!corsAllowed) {
  fail(`ThunderID does not allow ${portalOrigin} yet, so the portal cannot sign anyone in. Run this again in a moment.`);
}
console.log(`ThunderID allows ${portalOrigin}.`);

step('The sample is set up');
const links = [
  ['Portal', env.BANK_PORTAL_URL, 'john / john (also carol / carol, bob / bob)'],
  ['Admin dashboard', `${env.BANK_PORTAL_URL}/admin`, `${admin.username}, ThunderID's administrator`],
  ['Sample Email', `http://${env.INBOX_HOST}:${env.INBOX_PORT}`, 'the approval emails'],
  ['Poppy domain', `${env.BANK_POPPY_URL}/.well-known/poppy.json`, 'what a Personal Agent discovers'],
];
const width = Math.max(...links.map(([, url]) => url.length));
console.log('Run `npm start`, and open:');
for (const [name, url, note] of links) {
  console.log(`  ${name.padEnd(18)}${url.padEnd(width + 4)}${note}`);
}
