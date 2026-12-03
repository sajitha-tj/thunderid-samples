// Copyright 2026 The ThunderID Authors
// SPDX-License-Identifier: Apache-2.0

// The admin dashboard's calls to ThunderID's management API, made with the ThunderID JavaScript SDK. They take
// the administrator's token, which carries the system scope. The owner's own assistants are managed by the
// SDK's personal agent components, which call /users/me/agents with the customer's token.
import {
  createAgent, deleteAgent as sdkDeleteAgent, deleteUser as sdkDeleteUser, getAgents, getUser as sdkGetUser,
  getUserUsages as sdkGetUserUsages, getUsers, suspendAgent as sdkSuspendAgent, suspendUser as sdkSuspendUser,
  unlockAgent as sdkUnlockAgent, unlockUser as sdkUnlockUser, unsuspendAgent as sdkUnsuspendAgent,
  unsuspendUser as sdkUnsuspendUser,
} from '@thunderid/vue';
import { config } from './config.js';

const withToken = (token) => ({ baseUrl: config.thunderidUrl, headers: { Authorization: `Bearer ${token}` } });

// listAll reads every page of a list.
async function listAll(list, token, key) {
  const items = [];
  const limit = 100;
  for (let offset = 0; ; offset += limit) {
    const page = await list({ ...withToken(token), limit, offset });
    items.push(...(page[key] ?? []));
    if ((page[key] ?? []).length < limit) {
      return items;
    }
  }
}

export const listUsers = (token) => listAll(getUsers, token, 'users');
export const listAgents = (token) => listAll(getAgents, token, 'agents');
export const getUser = (token, userId) => sdkGetUser({ ...withToken(token), userId });
export const getUserUsages = (token, userId) => sdkGetUserUsages({ ...withToken(token), userId });
export const deleteUser = (token, userId) => sdkDeleteUser({ ...withToken(token), userId });
export const deleteAgent = (token, agentId) => sdkDeleteAgent({ ...withToken(token), agentId });

// createStandardAgent registers an agent an administrator manages, as opposed to a personal agent its
// owner registers. Deleting its owner is refused while it exists.
export const createStandardAgent = (token, { ouId, ownerId, name }) => createAgent({
  ...withToken(token),
  payload: {
    ouId,
    type: 'default',
    owner: { id: ownerId },
    description: 'Created from the bank admin dashboard',
    attributes: { name },
  },
});

// Suspending, lifting and unlocking run ThunderID's administration flows: the SDK finds the flow the server
// is configured with, and runs it with the subject and, for a suspension, a note of at most 100 characters.
export const suspendUser = (token, userId, operatorNote) => sdkSuspendUser({ ...withToken(token), userId, operatorNote });
export const unsuspendUser = (token, userId) => sdkUnsuspendUser({ ...withToken(token), userId });
export const unlockUser = (token, userId) => sdkUnlockUser({ ...withToken(token), userId });
export const suspendAgent = (token, agentId, operatorNote) => sdkSuspendAgent({ ...withToken(token), agentId, operatorNote });
export const unsuspendAgent = (token, agentId) => sdkUnsuspendAgent({ ...withToken(token), agentId });
export const unlockAgent = (token, agentId) => sdkUnlockAgent({ ...withToken(token), agentId });
