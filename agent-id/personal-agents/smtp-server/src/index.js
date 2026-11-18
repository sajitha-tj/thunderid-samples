// Copyright 2026 The ThunderID Authors
// SPDX-License-Identifier: Apache-2.0

// Settings come from the sample's .env, which `npm start` in the sample's folder loads.
import { startSmtp } from "./smtp.js";
import { startHttp } from "./http.js";

const SMTP_HOST = process.env.SMTP_HOST || "127.0.0.1";
const SMTP_PORT = Number(process.env.SMTP_PORT || 2525);
const INBOX_HOST = process.env.INBOX_HOST || "127.0.0.1";
const INBOX_PORT = Number(process.env.INBOX_PORT || 8788);

startSmtp(SMTP_HOST, SMTP_PORT);
startHttp(INBOX_HOST, INBOX_PORT);

console.log(`[sample-email] Sample Email started`);
console.log(`  SMTP:  ${SMTP_HOST}:${SMTP_PORT}  (no TLS, accepts any credentials)`);
console.log(`  Inbox: http://${INBOX_HOST}:${INBOX_PORT}`);
