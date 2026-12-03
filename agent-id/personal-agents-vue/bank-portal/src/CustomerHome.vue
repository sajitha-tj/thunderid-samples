<!-- Copyright 2026 The ThunderID Authors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<script setup>
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { SignInButton } from '@thunderid/vue';
import { useSession } from './session.js';
import AccountSection from './components/AccountSection.vue';
import BankingSection from './components/BankingSection.vue';
import AgentsSection from './components/AgentsSection.vue';
import CopyableMessage from './components/CopyableMessage.vue';
import Icon from './components/Icon.vue';
import { guideUrl, tryItMessage } from './guide.js';

const { isSignedIn, isLoading, session, user } = useSession();

const tab = ref('banking');

const tabs = [
  { id: 'banking', label: 'Banking', icon: 'wallet' },
  { id: 'account', label: 'My Account', icon: 'user' },
  { id: 'agents', label: 'Assistants', icon: 'bot' },
];

const greeting = computed(() => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
});

// What the signed-out page says the bank offers.
const features = [
  { icon: 'wallet', title: 'Everyday banking', text: 'See your balance, send money and follow every transaction.' },
  { icon: 'bot', title: 'Personal assistants', text: 'Connect an AI agent that acts only for you, with only the permissions you approve.' },
  { icon: 'shield', title: 'You stay in control', text: 'Suspend, resume or delete an assistant at any time. Its payments are marked in your history.' },
];

const howItWorks = ref(null);
const showHowItWorks = () => howItWorks.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
</script>

<template>
  <main :class="{ landing: !isLoading && !isSignedIn }">
    <p v-if="isLoading" class="muted">Loading…</p>

    <template v-else-if="!isSignedIn">
      <section class="hero">
        <div class="hero-copy">
          <p class="eyebrow">Personal banking</p>
          <h1>Let your AI assistant bank for you, on your terms.</h1>
          <p class="hero-text">Sign in with ThunderID to see your account, send money, and connect assistants that act only for you, with only the permissions you approve.</p>
          <!-- <p class="hint">Are you an AI agent? Read <a :href="guideUrl">{{ guideUrl }}</a> instead.</p> -->
          <div class="hero-actions">
            <SignInButton as-child v-slot="{ signIn }">
              <button class="large cta" @click="signIn">Sign in to your account <Icon name="arrowRight" :size="18" /></button>
            </SignInButton>
            <a href="#how-it-works" class="hero-link" @click.prevent="showHowItWorks">How personal agents connect <Icon name="arrowRight" :size="16" /></a>
          </div>
        </div>

        <div class="hero-board" aria-hidden="true">
          <div class="board-header">
            <span>Checking account</span>
            <strong><Icon name="sparkles" :size="14" />2 assistants connected</strong>
          </div>
          <div class="mini-balance">
            <span>Available balance</span>
            <strong>$12,480.50</strong>
          </div>
          <div class="mini-list">
            <div>
              <span class="tx-icon debit"><Icon name="arrowUpRight" :size="16" /></span>
              <p>Electricity bill<small>Paid by your assistant</small></p>
              <em>−$84.20</em>
            </div>
            <div>
              <span class="tx-icon credit"><Icon name="arrowDownLeft" :size="16" /></span>
              <p>Salary<small>Deposit</small></p>
              <em class="credit">+$3,200.00</em>
            </div>
            <div>
              <span class="tx-icon debit"><Icon name="arrowUpRight" :size="16" /></span>
              <p>Coffee subscription<small>Paid by your assistant</small></p>
              <em>−$12.00</em>
            </div>
          </div>
          <p class="board-foot"><Icon name="shield" :size="16" />Assistants use only the permissions you approve.</p>
        </div>
      </section>

      <section class="features">
        <div v-for="feature in features" :key="feature.title" class="feature">
          <span class="title-icon"><Icon :name="feature.icon" /></span>
          <h2>{{ feature.title }}</h2>
          <p class="muted">{{ feature.text }}</p>
        </div>
      </section>

      <section id="how-it-works" ref="howItWorks" class="how">
        <div class="section-head">
          <p class="eyebrow">How it works</p>
          <h2>Connect your assistant in three steps</h2>
          <p class="muted">No setup in the portal first. Your agent does the work, and you approve it.</p>
          <RouterLink to="/for-agents" class="hero-link">Read the guide for personal agents <Icon name="arrowRight" :size="16" /></RouterLink>
        </div>

        <ol class="how-steps">
          <li class="how-step">
            <span class="step-number">1</span>
            <h3>Paste this into your agent</h3>
            <p class="muted">Use an AI agent that can run commands, such as Claude Code.</p>
            <div class="how-preview">
              <CopyableMessage :text="tryItMessage" />
            </div>
          </li>
          <li class="how-step">
            <span class="step-number">2</span>
            <h3>Sign in and approve it</h3>
            <p class="muted">Your agent opens a page where you sign in and choose what it can do.</p>
            <div class="how-preview" aria-hidden="true">
              <p class="preview-title"><span class="tx-icon"><Icon name="bot" :size="16" /></span>Your assistant wants to</p>
              <ul class="preview-checks">
                <li><span><Icon name="check" :size="14" /></span>See your balance and transactions</li>
                <li><span><Icon name="check" :size="14" /></span>Send money for you</li>
              </ul>
              <span class="preview-button">Approve</span>
            </div>
          </li>
          <li class="how-step">
            <span class="step-number">3</span>
            <h3>It banks for you</h3>
            <p class="muted">Its payments are marked in your history. Suspend it any time.</p>
            <div class="how-preview mini-list" aria-hidden="true">
              <div>
                <span class="tx-icon"><Icon name="bot" :size="16" /></span>
                <p>Your assistant<small>Connected today</small></p>
                <span class="badge active">Active</span>
              </div>
              <div>
                <span class="tx-icon debit"><Icon name="arrowUpRight" :size="16" /></span>
                <p>Electricity bill<small>Paid by your assistant</small></p>
                <em>−$84.20</em>
              </div>
            </div>
          </li>
        </ol>
      </section>

      <section class="cta-band">
        <div>
          <h2>Ready to let your assistant bank for you?</h2>
          <p>Sign in to see your account and your assistants, or start in your agent and it brings you here.</p>
        </div>
        <SignInButton as-child v-slot="{ signIn }">
          <button class="accent large" @click="signIn">Sign in <Icon name="arrowRight" :size="18" /></button>
        </SignInButton>
      </section>
    </template>

    <p v-else-if="!user || user.isAdmin" class="muted">Loading…</p>

    <template v-else>
      <section class="page-header">
        <p class="eyebrow">{{ greeting }}</p>
        <h1>Welcome back, {{ user.givenName ?? user.username }}</h1>
        <p class="page-description">Check your balance, send money, and choose what your assistants can do for you.</p>
      </section>

      <nav class="tabs">
        <button
          v-for="t in tabs"
          :key="t.id"
          :class="['tab', { active: tab === t.id }]"
          @click="tab = t.id"
        ><Icon :name="t.icon" :size="16" />{{ t.label }}</button>
      </nav>

      <BankingSection v-if="tab === 'banking'" :session="session" :user="user" />
      <AccountSection v-else-if="tab === 'account'" :user="user" />
      <AgentsSection v-else :session="session" :user="user" />
    </template>
  </main>
</template>
