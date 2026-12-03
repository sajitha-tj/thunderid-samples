<!-- Copyright 2026 The ThunderID Authors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<script setup>
// A small stroke icon that takes the current text colour. Decorative, so screen readers skip it.
defineProps({
  name: { type: String, required: true },
  size: { type: Number, default: 18 },
});

const PATHS = {
  arrowDownLeft: '<path d="M17 7 7 17M16 17H7V8" />',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6" />',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6" />',
  arrowUpRight: '<path d="M7 17 17 7M8 7h9v9" />',
  bank: '<path d="M3 9.5 12 4l9 5.5M5 10.5v7M9.7 10.5v7M14.3 10.5v7M19 10.5v7M3 20h18" />',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5ZM4 19a2 2 0 0 1 2-2h13" />',
  bot: '<rect x="4" y="8" width="16" height="12" rx="3" /><path d="M12 4.5V8M9 13.5h.01M15 13.5h.01M9.5 16.5h5" /><circle cx="12" cy="3.5" r="1" />',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" />',
  home: '<path d="M3 11 12 4l9 7M5.5 9.5V20h5v-6h3v6h5V9.5" />',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />',
  refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4" />',
  send: '<path d="M3 11.5 21 3l-8.5 18-2.2-7.3L3 11.5ZM10.3 13.7 21 3" />',
  shield: '<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3ZM9 12l2 2 4-4" />',
  signOut: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4" />',
  sparkles: '<path d="M11 3l1.7 4.6L17.3 9.3l-4.6 1.7L11 15.6l-1.7-4.6-4.6-1.7 4.6-1.7L11 3ZM18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />',
  user: '<circle cx="12" cy="8" r="4" /><path d="M4.5 20c1-3.8 3.9-5.8 7.5-5.8s6.5 2 7.5 5.8" />',
  users: '<circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16.5 4.8a3.2 3.2 0 0 1 0 6.4M18 14.6c1.9.5 3.1 2.3 3.5 5.4" />',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10h18M16 14.5h2" />',
};
</script>

<template>
  <svg
    class="icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    v-html="PATHS[name]"
  />
</template>
