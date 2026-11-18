// Copyright 2026 The ThunderID Authors
// SPDX-License-Identifier: Apache-2.0

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The inbox server the UI's dev server proxies to, while working on the UI.
const inbox = `http://${process.env.INBOX_HOST || "127.0.0.1"}:${process.env.INBOX_PORT || 8788}`;

export default defineConfig({
  root: "ui",
  plugins: [react()],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
  },
  server: {
    port: 5174,
    proxy: {
      "/api": inbox,
      "/health": inbox,
    },
  },
});
