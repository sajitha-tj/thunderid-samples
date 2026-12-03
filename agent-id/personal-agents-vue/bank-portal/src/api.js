// Copyright 2026 The ThunderID Authors
// SPDX-License-Identifier: Apache-2.0

// Calls to the bank API and to ThunderID's flow execution API, both through the dev server proxy.
import { config } from './config.js';

async function bank(session, method, path, body) {
  const response = await fetch(path, {
    method,
    headers: { Authorization: `Bearer ${session.accessToken}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error_description ?? data.error ?? `Request failed (${response.status})`);
  }
  return data;
}

export const getAccount = (session) => bank(session, 'GET', '/api/account');
export const makeTransfer = (session, transfer) => bank(session, 'POST', '/api/transfer', transfer);

// flowError reads an error from a flow response, whose messages are i18n objects with a default value.
function flowError(error, fallback) {
  const text = (message) => (typeof message === 'string' ? message : message?.defaultValue);
  return error ? `${text(error.message) ?? error.code}: ${text(error.description) ?? ''}` : fallback;
}

async function flowStep(session, payload) {
  const response = await fetch('/flow/execute', {
    method: 'POST',
    // The signed-in user's token makes them the owner of the agent the flow creates.
    headers: { Authorization: `Bearer ${session.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(flowError(data, `Registration failed (${response.status})`));
  }
  if (data.flowStatus === 'ERROR') {
    throw new Error(flowError(data.error, 'Registration failed'));
  }
  return data;
}

// The registration flow asks for what the agent type's schema needs plus the redirect URI and an
// optional key, so the portal renders whatever inputs a step returns. It shows them in the order an owner
// reads them: the agent's name and description first, then where it signs in from and its key.
const INPUT_ORDER = ['name', 'modelProvider'];
const LAST_INPUTS = ['redirectUris', 'publicKey'];
function inputRank(input) {
  const first = INPUT_ORDER.indexOf(input.identifier);
  const last = LAST_INPUTS.indexOf(input.identifier);
  return first >= 0 ? first : last >= 0 ? 100 + last : 50;
}

function toStep(data) {
  return {
    executionId: data.executionId,
    challengeToken: data.challengeToken,
    inputs: [...(data.data?.inputs ?? [])].sort((a, b) => inputRank(a) - inputRank(b)),
    actions: (data.data?.actions ?? []).map((action) => action.ref),
    action: data.data?.actions?.[0]?.ref ?? '',
  };
}

// The registration flow opens with a choice between creating an account and registering a personal
// assistant. The signed-in owner is here to register an assistant, so the portal answers it.
const PERSONAL_ASSISTANT_ACTION = 'action_register_personal_agent';

const execute = (session, step, action, inputs) => flowStep(session, {
  executionId: step.executionId,
  challengeToken: step.challengeToken,
  action,
  inputs,
});

// answerChoice takes the personal assistant branch when the flow offers the choice, and returns the next step
// that needs the owner, or the completed flow.
async function answerChoice(session, data) {
  const step = toStep(data);
  return step.actions.includes(PERSONAL_ASSISTANT_ACTION) ? execute(session, step, PERSONAL_ASSISTANT_ACTION) : data;
}

function agentFrom(data) {
  const extra = data.data?.additionalData ?? {};
  return { agentId: extra.agentId, clientId: extra.clientId, clientSecret: extra.clientSecret };
}

// startRegistration starts the portal's registration flow as the signed-in user, takes the personal
// assistant branch, and returns the first step that asks the owner for something.
export async function startRegistration(session) {
  const data = await flowStep(session, {
    applicationId: config.applicationId,
    flowType: 'REGISTRATION',
  });
  const next = await answerChoice(session, data);
  return next.flowStatus === 'COMPLETE' ? { agent: agentFrom(next) } : { step: toStep(next) };
}

// submitRegistration sends the values for a step. It returns { agent } once the agent is created, or
// { step } when the flow asks for more, with the error that sent it back if there was one.
export async function submitRegistration(session, step, values) {
  const inputs = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '' && v != null));
  const data = await answerChoice(session, await execute(session, step, step.action, inputs));
  if (data.flowStatus === 'COMPLETE') {
    return { agent: agentFrom(data) };
  }
  return { step: toStep(data), error: data.error ? flowError(data.error) : '' };
}
