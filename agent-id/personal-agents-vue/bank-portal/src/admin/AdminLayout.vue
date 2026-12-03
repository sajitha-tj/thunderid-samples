<!-- Copyright 2026 The ThunderID Authors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<script setup>
import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useSession } from '../session.js';
import { activity, agents, clearActivity, isPersonal, refresh, users } from './adminData.js';
import Icon from '../components/Icon.vue';

const { session } = useSession();
const route = useRoute();

// The list pages have a header and the numbers; a user's page has its own.
const pages = {
  '/admin/users': {
    eyebrow: 'Directory',
    title: 'Users',
    description: 'Open a user to see their details and the agents they own, and to suspend or delete them.',
  },
  '/admin/agents': {
    eyebrow: 'Agents',
    title: 'Agents',
    description: 'A personal agent acts only for its owner, a user. Other agents are the ones an administrator manages.',
  },
};
const page = computed(() => pages[route.path.replace(/\/$/, '')]);

const stats = computed(() => [
  { value: users.value.length, label: 'Users' },
  { value: agents.value.filter(isPersonal).length, label: 'Personal agents' },
  { value: agents.value.filter((agent) => !isPersonal(agent)).length, label: 'Other agents' },
  { value: [...users.value, ...agents.value].filter((entity) => entity.status?.value === 'SUSPENDED').length, label: 'Suspended users and agents' },
]);

onMounted(() => refresh(session.value.accessToken));
</script>

<template>
  <template v-if="page">
    <section class="page-header">
      <p class="eyebrow">{{ page.eyebrow }}</p>
      <h1>{{ page.title }}</h1>
      <p class="page-description">{{ page.description }}</p>
    </section>
    <div class="stats">
      <div v-for="stat in stats" :key="stat.label"><strong>{{ stat.value }}</strong><span>{{ stat.label }}</span></div>
    </div>
  </template>

  <router-view />

  <section class="card activity">
    <div class="row">
      <div>
        <h2 class="card-title"><span class="title-icon"><Icon name="list" /></span>Activity</h2>
        <p class="muted">What you did here, and what it changed. A user's suspension or deletion reaches their personal agents.</p>
      </div>
      <button v-if="activity.length" class="secondary small" @click="clearActivity">Clear</button>
    </div>
    <p v-if="!activity.length" class="hint">Nothing yet.</p>
    <ul v-else class="log">
      <li v-for="entry in activity" :key="entry.id" :class="entry.tone">
        <strong>{{ entry.title }}</strong>
        <span class="hint"> {{ entry.time.toLocaleTimeString() }}</span>
        <ul v-if="entry.lines.length"><li v-for="line in entry.lines" :key="line">{{ line }}</li></ul>
      </li>
    </ul>
  </section>
</template>
