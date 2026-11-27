// Copyright 2026 The ThunderID Authors
// SPDX-License-Identifier: Apache-2.0

// The bank API's settings, from the sample's .env (see .env.example), which `npm start` loads.
function setting(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Copy .env.example to .env in the sample's folder and set it.`);
  }
  return value;
}

export const config = {
  thunderidUrl: setting('THUNDERID_BASE_URL'),
  bankApiUrl: setting('BANK_API_URL'),
  // The bank API's resource identifier: the audience its tokens must carry.
  audience: setting('BANK_API_RESOURCE'),
  // The bank API's own client (thunderid-config/thunderid-config-cp.yaml). Introspection needs client
  // authentication.
  clientId: setting('BANK_API_CLIENT_ID'),
  clientSecret: setting('BANK_API_CLIENT_SECRET'),
  // ThunderID's local install uses a self-signed certificate. Only for local testing.
  allowSelfSigned: setting('ALLOW_SELF_SIGNED') === 'true',
  // What the assistant's toolkit needs, which the bank serves it as /agent/config.json.
  registrationAppId: setting('BANK_REGISTRATION_APP_ID'),
  agentPort: Number(setting('BANK_AGENT_PORT')),
  // The bank's domain under the Personal Agent Protocol (Poppy): where it publishes poppy.json, over https.
  poppyUrl: setting('BANK_POPPY_URL'),
  // Lets the bank fetch a Personal Agent's client metadata from a loopback address, as this local sample needs.
  // Poppy forbids it unless configured on purpose.
  allowLocal: process.env.POPPY_ALLOW_LOCAL === 'true',
};

// A Personal Agent asks ThunderID for a token for the bank's domain, so the bank API's resource identifier is it.
if (config.audience !== new URL(config.poppyUrl).origin) {
  throw new Error(`BANK_API_RESOURCE (${config.audience}) must be the origin of BANK_POPPY_URL (${new URL(config.poppyUrl).origin}). See .env.example.`);
}
