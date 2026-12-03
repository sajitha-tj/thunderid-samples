// Copyright 2026 The ThunderID Authors
// SPDX-License-Identifier: Apache-2.0

import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';

// The sample's .env, one folder up, holds the settings of all its parts. The portal passes only the ones it
// needs to the browser (as __BANK_PORTAL_CONFIG__, read by src/config.js), so nothing else in it, such as the
// bank API's client secret, reaches the browser.
const sampleDir = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, sampleDir, '');
  const serving = command === 'serve';
  // The dev server needs every setting. A build only checks that the portal compiles.
  const setting = (name) => {
    if (!env[name] && serving) {
      throw new Error(`${name} is not set. Copy .env.example to .env in the sample's folder and set it.`);
    }
    return env[name] ?? '';
  };

  const thunderidUrl = setting('THUNDERID_BASE_URL');
  const bankApiUrl = setting('BANK_API_URL');
  const portalUrl = setting('BANK_PORTAL_URL');
  const portalConfig = {
    thunderidUrl,
    gateUrl: setting('THUNDERID_GATE_URL'),
    systemResource: setting('THUNDERID_SYSTEM_RESOURCE'),
    clientId: setting('BANK_PORTAL_CLIENT_ID'),
    applicationId: setting('BANK_PORTAL_APP_ID'),
    adminGroup: setting('BANK_ADMIN_GROUP'),
    bankResource: setting('BANK_API_RESOURCE'),
    agentPort: setting('BANK_AGENT_PORT'),
  };

  // The browser talks only to this dev server. ThunderID's flow endpoint, the bank API, the agent toolkit
  // downloads and the guide for personal agents (/agent.txt, under /agent) are proxied. The ThunderID Vue SDK, including its personal agent components and management API
  // calls, calls ThunderID directly, so the `cors` server config allows this origin.
  const toThunderID = { target: thunderidUrl, changeOrigin: true, secure: false };

  return {
    plugins: [vue()],
    define: { __BANK_PORTAL_CONFIG__: JSON.stringify(portalConfig) },
    server: {
      port: serving ? Number(env.BANK_PORTAL_PORT || new URL(portalUrl).port || 80) : undefined,
      strictPort: true,
      // BANK_PORTAL_URL can be a public URL, such as an ngrok tunnel, whose host Vite refuses unless it is allowed.
      allowedHosts: serving ? [new URL(portalUrl).hostname] : undefined,
      proxy: {
        '/flow/execute': toThunderID,
        // The portal's startup check (thunderidCheck.js) reads ThunderID's discovery document through
        // /thunderid, to tell a ThunderID that is down from one that does not allow this origin.
        '/thunderid': { ...toThunderID, rewrite: (path) => path.replace(/^\/thunderid/, '') },
        '/api': { target: bankApiUrl, changeOrigin: true },
        '/agent': { target: bankApiUrl, changeOrigin: true },
      },
    },
  };
});
