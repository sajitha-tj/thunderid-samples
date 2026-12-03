// Copyright 2026 The ThunderID Authors
// SPDX-License-Identifier: Apache-2.0

import { createRouter, createWebHistory } from 'vue-router';
import CustomerHome from './CustomerHome.vue';
import CustomerZone from './CustomerZone.vue';
import AdminZone from './AdminZone.vue';
import UsersView from './admin/UsersView.vue';
import UserDetail from './admin/UserDetail.vue';
import AgentsView from './admin/AgentsView.vue';
import ForAgents from './ForAgents.vue';

// The customer pages and the admin dashboard are two zones. Each has its own ThunderIDProvider, because
// each signs in for a different audience: the bank API for customers, ThunderID's management API for
// administrators. Moving between zones swaps the provider.
export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      // The For personal agents page shares the customer's session, so the header shows who is signed in.
      path: '/',
      component: CustomerZone,
      children: [
        { path: '', component: CustomerHome },
        { path: 'for-agents', component: ForAgents },
      ],
    },
    {
      path: '/admin',
      component: AdminZone,
      children: [
        // The query is kept: after sign-in ThunderID returns here with the authorization code.
        { path: '', redirect: (to) => ({ path: '/admin/users', query: to.query }) },
        { path: 'users', component: UsersView },
        { path: 'users/:id', component: UserDetail, props: true },
        { path: 'agents', component: AgentsView },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});
