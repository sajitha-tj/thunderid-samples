// Copyright 2026 The ThunderID Authors
// SPDX-License-Identifier: Apache-2.0

// The portal's settings. Most come from the sample's .env, which vite.config.js passes in:
//   thunderidUrl    ThunderID, which the SDK calls directly (the `cors` server config allows the portal's origin)
//   gateUrl         ThunderID's sign-in and sign-up pages, which the Sign up link opens
//   systemResource  ThunderID's management API, which the admin dashboard signs in for
//   clientId        the Sample Bank Portal application's OAuth client ID
//   applicationId   the Sample Bank Portal application's ID, whose registration flow the portal runs
//   adminGroup      the group whose members the portal sends to the admin dashboard
//   bankResource    the bank API's resource identifier, which customers sign in for
//   agentPort       the port the assistant's toolkit serves its callback and public key on
export const config = {
  ...__BANK_PORTAL_CONFIG__,
  // `group` puts the user's groups in the ID token, so the portal can tell an administrator. `system` is
  // granted only to users who hold it, and only on a token for ThunderID's own API (see systemResource).
  scopes: ['openid', 'profile', 'email', 'group', 'bank:read', 'bank:write', 'system'],
  // ThunderID's built-in administration flows, which every ThunderID has under these IDs. Administrators
  // suspend, lift and unlock accounts by running them; there are no direct endpoints.
  flows: {
    userSuspend: '01900000-0000-7000-8000-000000000088',
    userUnsuspend: '01900000-0000-7000-8000-000000000089',
    userUnlock: '01900000-0000-7000-8000-000000000087',
    agentSuspend: '01900000-0000-7000-8000-000000000082',
    agentUnsuspend: '01900000-0000-7000-8000-000000000083',
    agentUnlock: '01900000-0000-7000-8000-000000000086',
  },
};
