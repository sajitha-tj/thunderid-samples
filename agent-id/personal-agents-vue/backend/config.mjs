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
  // The bank's website, the portal. The guide for personal agents names it as where the toolkit and the guide are.
  portalUrl: setting('BANK_PORTAL_URL'),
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
};
