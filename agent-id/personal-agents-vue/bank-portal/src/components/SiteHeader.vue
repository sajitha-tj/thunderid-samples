<!-- Copyright 2026 The ThunderID Authors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<script setup>
import { RouterLink } from 'vue-router';
import Icon from './Icon.vue';

// The bank's header: its name, a tag for the part of the site (such as Administration), and what the page puts
// at the end.
defineProps({ tag: { type: String, default: '' } });
</script>

<template>
  <header class="site-header">
    <div class="header-start">
      <RouterLink to="/" class="brand">
        <span class="brand-mark"><Icon name="bank" :size="20" /></span>
        Sample Bank
      </RouterLink>
      <span v-if="tag" class="brand-tag">{{ tag }}</span>
    </div>
    <div class="header-end"><slot /></div>
  </header>
</template>
