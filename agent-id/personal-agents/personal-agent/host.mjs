// Copyright 2026 The ThunderID Authors
// SPDX-License-Identifier: Apache-2.0

// The sample Personal Agent's public face: its client metadata document at its client ID, and its public key set at
// its jwks_uri (Poppy 4.1). A Company fetches them to learn who the agent is and to check the delegations that vouch
// for the keys its Session JWTs are signed with. `npm start` runs it with the bank.
import https from 'node:https';
import { clientId, clientMetadata, config, jwksUri, loadKeys, loadTlsCertificate } from './identity.mjs';

const keys = loadKeys();
const documents = {
  [new URL(clientId).pathname]: { body: clientMetadata(), what: 'client metadata document' },
  [new URL(jwksUri).pathname]: { body: keys.jwks, what: 'public key set' },
};

const server = https.createServer(loadTlsCertificate(), (req, res) => {
  const document = req.method === 'GET' && documents[new URL(req.url, config.agentUrl).pathname];
  if (!document) {
    res.writeHead(404, { 'Content-Type': 'application/json' }).end('{"error":"not_found"}');
    return;
  }
  console.log(`Served the agent's ${document.what} to ${req.headers['user-agent'] ?? 'a client'}`);
  res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(document.body, null, 2));
});

server.listen(Number(new URL(config.agentUrl).port || 443), () => {
  console.log(`Sample Personal Agent publishes its client metadata at ${clientId}`);
});
