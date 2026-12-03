<!-- Copyright 2026 The ThunderID Authors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<script setup>
import { computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import { provideSession } from './session.js';
import AudienceToggle from './components/AudienceToggle.vue';
import Icon from './components/Icon.vue';
import SiteFooter from './components/SiteFooter.vue';
import SiteHeader from './components/SiteHeader.vue';
import UserAvatar from './components/UserAvatar.vue';

// The customer pages: the header, with who is signed in, the page that is open, and the footer.
const { isSignedIn, signOut, user } = provideSession();
const router = useRouter();

const displayName = computed(() => [user.value?.givenName, user.value?.familyName].filter(Boolean).join(' ')
  || user.value?.username || 'You');

// An administrator who signed in here goes on to the dashboard. It asks them to sign in again, because
// ThunderID's management API takes a different token from the bank API.
watch(user, (current) => {
  if (current?.isAdmin) {
    router.replace({ path: '/admin', query: { continue: '1' } });
  }
});
</script>

<template>
  <div class="site">
    <SiteHeader>
      <AudienceToggle />
      <div v-if="isSignedIn && user && !user.isAdmin" class="account">
        <UserAvatar :name="displayName" />
        <div class="account-text">
          <strong>{{ displayName }}</strong>
          <span>{{ user.email ?? user.username }}</span>
        </div>
        <button class="secondary small" @click="signOut()"><Icon name="signOut" :size="16" />Sign out</button>
      </div>
    </SiteHeader>

    <router-view />
    <SiteFooter />
  </div>
</template>
