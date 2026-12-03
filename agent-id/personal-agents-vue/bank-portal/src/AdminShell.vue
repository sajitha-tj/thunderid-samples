<!-- Copyright 2026 The ThunderID Authors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<script setup>
import { computed, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { SignInButton, useThunderID } from '@thunderid/vue';
import { provideSession } from './session.js';
import AdminLayout from './admin/AdminLayout.vue';
import Icon from './components/Icon.vue';
import SiteHeader from './components/SiteHeader.vue';
import UserAvatar from './components/UserAvatar.vue';

const { isSignedIn, isLoading, signOut, user } = provideSession();
const { signIn, signInOptions } = useThunderID();
const route = useRoute();
const router = useRouter();

const name = computed(() => user.value?.givenName ?? user.value?.username ?? 'Signed in');
const section = computed(() => {
  if (route.path.startsWith('/admin/agents')) return 'Agents';
  return route.params.id ? 'User' : 'Users';
});

// An administrator who signed in on the customer page is sent here with ?continue, and goes straight on to
// the administrator sign-in (it is a different token, so ThunderID asks for the credentials again).
watch(isLoading, (loading) => {
  if (!loading && !isSignedIn.value && route.query.continue) {
    router.replace({ path: route.path });
    signIn(signInOptions);
  }
}, { immediate: true });
</script>

<template>
  <div v-if="isSignedIn && user?.hasSystemAccess" class="admin-shell">
    <aside class="sidebar">
      <RouterLink to="/" class="brand">
        <span class="brand-mark"><Icon name="bank" :size="20" /></span>
        Sample Bank
      </RouterLink>
      <div class="company-card">
        <span class="company-initial"><Icon name="shield" :size="20" /></span>
        <div class="company-card-text">
          <strong>Administration</strong>
          <span>Users and their agents</span>
        </div>
      </div>
      <p class="nav-label">Manage</p>
      <nav>
        <RouterLink :class="['nav-link', { active: route.path.startsWith('/admin/users') }]" to="/admin/users">
          <Icon name="users" />Users
        </RouterLink>
        <RouterLink :class="['nav-link', { active: route.path.startsWith('/admin/agents') }]" to="/admin/agents">
          <Icon name="bot" />Agents
        </RouterLink>
      </nav>
      <div class="sidebar-foot">
        <RouterLink class="nav-link" to="/"><Icon name="home" />Customer site</RouterLink>
      </div>
    </aside>

    <div class="admin-main">
      <header class="admin-header">
        <p class="breadcrumb">Administration <span aria-hidden="true">/</span> <strong>{{ section }}</strong></p>
        <div class="account">
          <UserAvatar :name="name" />
          <div class="account-text">
            <strong>{{ name }}</strong>
            <span>Administrator</span>
          </div>
          <button class="secondary small" @click="signOut()"><Icon name="signOut" :size="16" />Sign out</button>
        </div>
      </header>
      <main class="workspace">
        <AdminLayout />
      </main>
    </div>
  </div>

  <template v-else>
    <SiteHeader tag="Administration">
      <RouterLink class="header-link" to="/"><Icon name="home" :size="16" />Customer site</RouterLink>
      <template v-if="user">
        <span class="muted">{{ name }}</span>
        <button class="secondary small" @click="signOut()">Sign out</button>
      </template>
    </SiteHeader>

    <main>
      <p v-if="isLoading || (isSignedIn && !user)" class="muted">Loading…</p>

      <section v-else-if="!isSignedIn" class="card welcome">
        <span class="welcome-icon"><Icon name="shield" :size="28" /></span>
        <h1>Administrator sign-in</h1>
        <p class="muted">The dashboard calls ThunderID's management API, which takes its own token, so administrators sign in here even if they already signed in to the bank.</p>
        <div class="actions center">
          <SignInButton as-child v-slot="{ signIn: start }">
            <button class="accent large" @click="start">Sign in as administrator <Icon name="arrowRight" /></button>
          </SignInButton>
        </div>
      </section>

      <section v-else class="card welcome">
        <span class="welcome-icon"><Icon name="lock" :size="28" /></span>
        <h1>Not an administrator</h1>
        <p class="muted">{{ user.username }} does not have administrator access, so ThunderID did not grant the dashboard's token.</p>
        <div class="actions center"><button class="secondary" @click="signOut()">Sign out</button></div>
      </section>
    </main>
  </template>
</template>
