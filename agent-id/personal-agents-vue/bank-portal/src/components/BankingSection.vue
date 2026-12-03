<!-- Copyright 2026 The ThunderID Authors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<script setup>
import { computed, onMounted, ref } from 'vue';
import { getAccount, makeTransfer } from '../api.js';
import { notifyError, notifySuccess } from '../toasts.js';
import Icon from './Icon.vue';

const props = defineProps({
  session: { type: Object, required: true },
  user: { type: Object, required: true },
});

const account = ref(null);
// Failures show as a notification; the page keeps a line saying the account could not be loaded.
const loadFailed = ref(false);
const form = ref({ to: '', amount: '', note: '' });
const busy = ref(false);

const money = (value, currency) => new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value);
const when = (iso) => new Date(iso).toLocaleString();
const byAssistants = computed(() => (account.value?.transactions ?? []).filter((t) => t.viaAgent).length);

async function load() {
  try {
    account.value = (await getAccount(props.session)).account;
    loadFailed.value = false;
  } catch (err) {
    loadFailed.value = true;
    notifyError('Could not load your account', err.message);
  }
}

async function submit() {
  busy.value = true;
  try {
    const result = await makeTransfer(props.session, { ...form.value, amount: Number(form.value.amount) });
    account.value = result.account;
    notifySuccess(`Sent ${money(Number(form.value.amount), result.account.currency)} to ${form.value.to}`);
    form.value = { to: '', amount: '', note: '' };
  } catch (err) {
    notifyError('Transfer failed', err.message);
  } finally {
    busy.value = false;
  }
}

onMounted(load);
</script>

<template>
  <section v-if="account" class="balance-card">
    <div>
      <p class="balance-label"><Icon name="wallet" :size="16" />Checking account · {{ account.accountNumber }}</p>
      <p class="amount">{{ money(account.balance, account.currency) }}</p>
    </div>
    <button class="on-dark small" @click="load"><Icon name="refresh" :size="15" />Refresh</button>
    <div class="balance-stats">
      <div><strong>{{ account.transactions.length }}</strong><span>Recent transactions</span></div>
      <div><strong>{{ byAssistants }}</strong><span>Made by your assistants</span></div>
      <div><strong>{{ user.permissions.length }}</strong><span>Bank permissions in this session</span></div>
    </div>
  </section>
  <section v-else-if="loadFailed" class="card balance">
    <p class="muted">Your account could not be loaded.</p>
    <button class="secondary" @click="load">Retry</button>
  </section>

  <div class="split">
    <section v-if="account" class="card">
      <h2 class="card-title"><span class="title-icon"><Icon name="list" /></span>Recent transactions</h2>
      <table>
        <thead>
          <tr><th>Description</th><th>Made by</th><th class="num">Amount</th></tr>
        </thead>
        <tbody>
          <tr v-for="(t, i) in account.transactions" :key="i">
            <td>
              <span class="tx">
                <span :class="['tx-icon', t.type]"><Icon :name="t.type === 'debit' ? 'arrowUpRight' : 'arrowDownLeft'" :size="16" /></span>
                <span>{{ t.description }}<small class="hint">{{ when(t.at) }}</small></span>
              </span>
            </td>
            <td>
              <span v-if="t.viaAgent" class="pill agent" :title="t.viaAgent"><Icon name="bot" :size="13" />Assistant</span>
              <span v-else class="muted">You</span>
            </td>
            <td :class="['num', 'amount-cell', t.type]">{{ t.type === 'debit' ? '−' : '+' }}{{ money(t.amount, t.currency) }}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="card">
      <h2 class="card-title"><span class="title-icon"><Icon name="send" /></span>Transfer money</h2>
      <p v-if="!user.permissions.includes('bank:write')" class="muted">
        Your session does not hold <code>bank:write</code>, so the bank will refuse transfers.
      </p>
      <form class="grid stacked" @submit.prevent="submit">
        <label>To <input v-model="form.to" required placeholder="Recipient name" /></label>
        <label>Amount <input v-model="form.amount" required type="number" min="0.01" step="0.01" placeholder="0.00" /></label>
        <label>Note <input v-model="form.note" placeholder="Optional" /></label>
        <button :disabled="busy"><Icon name="send" :size="16" />{{ busy ? 'Sending…' : 'Send' }}</button>
      </form>
    </section>
  </div>
</template>
