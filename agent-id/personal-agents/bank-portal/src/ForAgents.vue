<!-- Copyright 2026 The ThunderID Authors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<script setup>
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';

// The bank's guide for personal agents, served by the bank at /agent.txt. Agents read the plain text there. This
// page shows it to people, with what to tell their agent.
const guideUrl = `${window.location.origin}/agent.txt`;
const guide = ref('');
const error = ref('');

onMounted(async () => {
  try {
    const res = await fetch('/agent.txt');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    guide.value = await res.text();
  } catch (err) {
    error.value = `The guide could not be loaded (${err.message}). Is the bank API running?`;
  }
});
</script>

<template>
  <header class="topbar">
    <div class="brand">
      <span class="logo">◆</span>
      <span>Sample Bank</span>
    </div>
    <RouterLink class="topbar-link" to="/">Customer site</RouterLink>
  </header>

  <main>
    <section class="card">
      <h1>For personal agents</h1>
      <p>
        Your AI agent can check your balance and send money for you, through the Personal Agent Protocol (Poppy).
        You sign in on the bank's own page and choose what it may do. It never sees your password.
      </p>
      <p>Point your agent to this guide, and tell it what you want. For example:</p>
      <pre class="prompt">Read {{ guideUrl }}, then check my balance at Sample Bank.</pre>
    </section>

    <section class="card">
      <h2>The guide</h2>
      <p class="hint">What your agent reads at <code>{{ guideUrl }}</code>.</p>
      <p v-if="error" class="error">{{ error }}</p>
      <pre v-else class="prompt guide">{{ guide || 'Loading…' }}</pre>
    </section>
  </main>
</template>
