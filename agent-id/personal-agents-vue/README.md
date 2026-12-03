![ThunderID Personal Agents Sample](https://raw.githubusercontent.com/thunder-id/samples/main/.github/assets/banners/personal-agents-vue.png)

# ThunderID Personal Agents Sample

Sample Bank, whose customers connect their own AI assistant. A customer points their AI agent, such as Claude Code,
to the bank's guide for personal agents, at `/agent.txt`, and asks it to connect to their account. The assistant
registers itself as the customer's personal agent, the customer approves it from an invite link the assistant opens
for them, and the assistant then calls the bank API with a token that names the customer as the subject and the
agent as the actor, carrying only the permissions the customer approved. The customer manages their assistants in
the bank's portal, built with Vue and the [ThunderID Vue SDK](https://www.npmjs.com/package/@thunderid/vue)
(`@thunderid/vue`).

It shows the four things a service needs when customers bring their own agents:

| | What happens | What the bank gets |
|---|---|---|
| **Register** | The assistant registers itself with its public key, and its owner approves it from an invite link | An agent that exists only because a known customer said so |
| **Own credentials** | The assistant has its own key pair, and the private key never leaves its machine | A client that proves who it is, separately from its owner |
| **Delegate** | The owner signs in and consents to specific permissions | A token that names the owner (`sub`) and the agent (`act.sub`), for the bank only, with only the approved permissions |
| **Revoke** | The owner or the bank's administrator suspends the assistant | The assistant's next request is refused |

## Prerequisites

- Node.js 22.13 or later
- An AI agent that can run shell commands, which plays the assistant. The sample is tested with
  [Claude Code](https://claude.com/claude-code); other agents, such as Codex or Gemini CLI, can follow the same
  guide.
- A running ThunderID quickstart, with its Data Plane at `https://localhost:8090` and its Control Plane at
  `https://localhost:8095`.
- Your browser trusts ThunderID's local certificate: open `https://localhost:8090` once and accept it.

## Get the sample

Download the latest zip from the [releases](https://github.com/thunder-id/samples/releases?q=sample%2Fagent-id%2Fpersonal-agents-vue&expanded=true), or copy the source:

```bash
npx degit thunder-id/samples/agent-id/personal-agents-vue my-app
cd my-app
```

## Configure

The sample's settings live in one file, `.env`, which every part reads. ThunderID needs the sample's resources,
which come in two import files: the configuration goes to the Control Plane, which deploys it to the Data Plane,
and the users stay on the Data Plane, where the bank's admin dashboard can suspend and delete them.

### Set it up with one command

```bash
npm install
npm run setup
```

`npm run setup`:

1. creates `.env` from `.env.example` if there is none, with a new client secret for the bank API;
2. checks that the quickstart's Data Plane and Control Plane are up;
3. signs in to both as ThunderID's administrator (`admin` / `admin`; set `THUNDERID_ADMIN_USERNAME` and
   `THUNDERID_ADMIN_PASSWORD` for another);
4. imports `thunderid-config/thunderid-config-cp.yaml` into the Control Plane with the values in `.env`, and
   waits until the Data Plane has applied it;
5. imports `thunderid-config/thunderid-config-dp.yaml` into the Data Plane, for the administrator and the
   `BANK_ADMIN_GROUP` group it finds there;
6. sets `THUNDERID_GATE_URL` to where ThunderID's sign-in pages run, and checks that ThunderID lets the portal
   call it from the browser.

You can run it again. Importing again revokes the live tokens of the applications it updates, so sign in to the
portal again afterwards.

### Or set it up in the Console

1. Copy `.env.example` to `.env`. Each setting in it has a comment, and the defaults work with a ThunderID
   quickstart.
2. Generate a client secret for the bank API, for example with `openssl rand -hex 24`, and set it as
   `BANK_API_CLIENT_SECRET` in `.env` and in `thunderid-config/thunderid-config-cp.env`.
3. In the Control Plane Console (`https://localhost:8095/console`, or `https://localhost:5193/console` with
   `make run`), choose **Import / Export**, then **Import**, and import `thunderid-config-cp.yaml` with
   `thunderid-config-cp.env` as its environment variables file.
4. Once the Control Plane has deployed it, import `thunderid-config-dp.yaml` with `thunderid-config-dp.env` the
   same way in the Data Plane's Admin Console (`https://localhost:8090/console`, or
   `https://localhost:5192/console` with `make run`).
5. With `make run`, set `THUNDERID_GATE_URL=https://localhost:5190/gate` in `.env`.

`thunderid-config-cp.env` shares its variable names with `.env`, so change a shared value in both files.
`thunderid-config-dp.env` holds the IDs of the quickstart's administrator and their Service Desk Administrators
group; on another ThunderID, set your own. The import replaces ThunderID's `cors` list, so add any origin of
your own to `thunderid-config-cp.yaml` before importing.

## Run

```bash
npm start
```

`npm start` runs the bank API and the portal together. Ctrl+C stops them both. Point your agent to the bank's
guide at [http://localhost:5173/agent.txt](http://localhost:5173/agent.txt), as [Try it](#try-it) shows, or open
[http://localhost:5173](http://localhost:5173) and sign in as john / john.

### On public URLs

The portal and ThunderID can run behind public URLs, such as ngrok tunnels, for example to show the sample from
another device. The portal is the bank's website: agents read the guide and call the bank API through it, so the
bank API stays on this computer.

1. Start a tunnel to the portal and one to ThunderID's Data Plane, each on its own domain, for example
   `ngrok http 5173` and `ngrok http https://localhost:8090`.
2. In ThunderID's `deployment.yaml`, set `server.public_url` to ThunderID's tunnel URL, and restart ThunderID. Its
   issuer, endpoints and sign-in pages then use that URL. With `make run`, the sign-in pages run on their own dev
   server (`https://localhost:5190/gate`), which needs a tunnel of its own.
3. In `.env`, set `THUNDERID_BASE_URL` to ThunderID's tunnel URL, `BANK_PORTAL_URL` to the portal's, and
   `BANK_PORTAL_PORT=5173`.
4. Run `npm run setup` again, so ThunderID takes the portal's new URL for its redirect URIs and `cors` list, and
   `THUNDERID_GATE_URL` points to the public sign-in pages. Then run `npm start`.
5. Open the portal at its tunnel URL, and give your agent `<BANK_PORTAL_URL>/agent.txt`. A toolkit installed
   before keeps the old URLs in `~/.sample-bank/config.json`: download it again from
   `<BANK_PORTAL_URL>/agent/config.json`.

The assistant still runs on the computer where you approve its sign-in: ThunderID sends the sign-in back to the
toolkit at `http://localhost:7070/callback` on that computer.

## Try it

### Register and use an assistant

Connect an assistant to john's account and let it use the account for him, without opening the portal.

1. Start a new session of your agent, in an empty folder outside this sample, and ask: "Read
   http://localhost:5173/agent.txt to connect with my Sample Bank account."
2. The agent installs the bank's toolkit. If it asks what name to register under, answer, for example "John's
   Claude Code". Check the details it will register with and approve them. The agent shows the full invite link and
   opens it in your browser.
3. Sign in as `john` / `john`, then click **Approve**.
4. Copy the client ID the page shows, and paste it into the agent. The agent says it is connected, and asks what
   you would like to do.
5. Ask "What's my balance?" When the browser opens, sign in as john and allow the permissions. The agent answers
   with john's balance.
6. Ask "Send 25 to Bob for lunch." The agent confirms the transfer before it makes it.

The page shows the agent ID and the client ID only once. Transactions the assistant makes are marked **Assistant** in
the portal. Also try approving only `bank:read` and then asking for a transfer, or signing in as bob in step 5:
ThunderID and the bank refuse both.

The guide has the agent install the toolkit in `~/.sample-bank`, which keeps its key and its registration. Delete it
to start over. The agent keeps nothing else between sessions, so in a new session point it to the guide again with
what you want: for example, "Read http://localhost:5173/agent.txt, then send 10 to Carol." The portal's **For
personal agents** page, [localhost:5173/for-agents](http://localhost:5173/for-agents), which the toggle in its top
bar opens, shows the guide and the message to copy. To register an assistant in the portal instead, sign in, open
**Assistants** and use **Register manually**: the portal then gives you a message that points the agent to the
guide with its client ID.

### Manage your assistants

Suspend, resume and delete john's assistant from the portal.

1. As john, open **Assistants**. It lists the assistants he owns and their status.
2. Choose the assistant, click **Suspend**, then ask the assistant for the balance. The bank refuses it.
3. Click **Resume**, then ask again. Sign in as john when the browser opens, and the assistant gets the balance.
4. Click **Delete assistant** to remove the assistant for good.

**Suspend all**, above the list, suspends every assistant at once. A suspended assistant keeps its credentials, so
resuming it is enough to use it again.

### The admin dashboard

Sign in as the bank's administrator and see how suspending and deleting a user reaches their agents.

1. Open [http://localhost:5173/admin](http://localhost:5173/admin) and sign in as admin / admin. ThunderID asks
   for the credentials twice.
2. Under **Users**, open john and suspend him. His assistant is suspended with him.
3. Lift john's suspension, then unlock him. His assistant is released with him.
4. Suspend john's assistant under **Agents**, and as john in the portal. Lift one, and the assistant stays
   suspended until the other is lifted too.
5. Open a user, click **Add standard agent**, and try to delete the user. The standard agent stops the deletion
   until you remove it. Deleting a user deletes their personal agents with them.

The **Activity** panel lists what each action changed. The dashboard calls ThunderID's management API, whose
token is for a different audience than the bank's, which is why ThunderID asks twice. Deleted demo users come back
when you run `npm run setup` again.

## How it works

The owner's assistant gets its own identity from ThunderID, the owner approves it and decides what it may do,
and the bank checks every call it makes with ThunderID. Either the owner or the bank can suspend it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/overview-dark.svg">
  <img src="docs/images/overview-light.svg" alt="The customer owns their AI assistant. 1: the assistant registers itself and its public key with ThunderID. 2: the assistant opens, for the customer, the invite link ThunderID returned to it. 3: the customer signs in and approves the assistant. 4: the customer signs in and consents. 5: the assistant gets a token with its own key. 6: the assistant calls the bank API. 7: the bank asks ThunderID whether the token is still active. 8: the customer or the bank administrator can suspend the assistant.">
</picture>

### 1. The assistant registers itself

The owner pastes a one-line message that points the assistant to the bank's guide for personal agents, which the
bank serves at `/agent.txt`. The guide tells the assistant how to install the bank's toolkit, register, get access and
work with the bank. The toolkit runs the Sample Bank Assistant Registration application's self registration flow
through ThunderID's flow API. The application has no OAuth client, so nothing in this flow can produce a token.

```mermaid
sequenceDiagram
    autonumber
    participant U as Owner
    participant A as Assistant
    participant T as ThunderID

    U->>A: Read the bank's guide to connect with my account
    A->>A: Read /agent.txt, install the toolkit and its settings
    A->>A: Create its key pair on first use
    A->>A: Choose its name, asking the owner only if it does not know their first name
    A->>U: Show the details it will register with
    U-->>A: Approve them
    A->>T: Start the self registration flow
    T-->>A: Ask for the agent's details
    A->>T: Name, model provider, redirect URI, public key
    T-->>A: An invite link, and a request for its token
    A->>U: Show the invite link and open it in the browser
```

The assistant sends its public key as a JWKS document, not a JWKS URI, so ThunderID keeps the key with the agent
and never calls the assistant's machine to fetch it. The private key stays in the toolkit's `.keys` folder.

The flow's Generate Invite step sets `exposeInviteLink`, so ThunderID returns the link to the assistant instead of
emailing it. The flow then waits for the link's token, which ThunderID's invite page sends when the link is opened,
so the assistant's part ends there.

### 2. The owner approves it

The link continues the same flow in the owner's browser, on ThunderID's sign-in pages. Having the link proves
nothing about who opened it, so the flow calls the approval flow, which signs the owner in with their username and
password.

```mermaid
sequenceDiagram
    autonumber
    participant U as Owner's browser
    participant T as ThunderID
    participant A as Assistant

    U->>T: Open the invite link
    T->>T: Verify the link
    T-->>U: Sign in to approve your assistant
    U->>T: Username and password
    T->>T: Sign the owner in to the flow
    T-->>U: Approve your assistant?
    U->>T: Approve
    T->>T: Create the personal agent, owned by the owner
    T-->>U: The agent ID and client ID, shown once
    U->>A: Paste the client ID
    A->>T: Authorization request, to check the client ID
    A->>A: Save it
    A->>U: Registered: what would you like to do at the bank?
```

ThunderID creates the agent as an OAuth client of its own: the authorization code grant only, PKCE, and
`private_key_jwt` with the public key it registered. It has no client secret, it signs in through the Sample
Bank Assistant Sign-in Flow, and ThunderID asks the owner for consent every time it signs in.

### 3. The owner delegates access

Registering gives the assistant no access. When the owner first asks for something at the bank, such as their
balance, the assistant runs `login`: a standard authorization code flow that only the owner can complete, with the
assistant proving it holds its key.

```mermaid
sequenceDiagram
    autonumber
    participant A as Assistant
    participant U as Owner's browser
    participant T as ThunderID

    A->>A: Serve its callback on localhost:7070
    A->>U: Open the authorization request
    U->>T: Authorize, with PKCE and the bank API as resource
    T-->>U: Sign in to approve your assistant
    U->>T: The owner's username and password
    T->>T: Accept only the agent's owner
    T-->>U: Consent: bank:read, bank:write
    U->>T: Allow
    T-->>U: Redirect to the assistant's callback with a code
    U->>A: The code
    A->>T: Token request: code, PKCE verifier, signed client assertion
    T-->>A: Access token for the bank API
```

The access token names the owner as `sub` and the agent as `act.sub`, its audience is the bank API, and it holds
only the permissions the owner both has and approved:

```json
{
  "sub": "<the owner's user ID>",
  "act": { "sub": "<the agent's ID>" },
  "aud": "https://bank.sample.local/api",
  "scope": "openid bank:read bank:write"
}
```

When the token expires, the guide has the agent run `login` again.
The client assertion is built in `backend/agent/bank-agent.mjs`.

### 4. The assistant calls the bank

The bank API checks the token itself, then asks ThunderID whether it is still active. Only that second check can
show a revocation, so the bank makes it on every request.

```mermaid
sequenceDiagram
    autonumber
    participant A as Assistant
    participant B as Bank API
    participant T as ThunderID

    A->>B: GET /api/account with the access token
    B->>B: Check the signature, issuer, audience and expiry
    B->>T: Introspect the token, as the sample-bank-api client
    T-->>B: active: true
    B->>B: Check bank:read
    B-->>A: The account, for the owner, through the agent
```

`POST /api/transfer` needs `bank:write`, and the transfer is recorded as made by the agent. Before a transfer, the
guide has the assistant confirm the recipient, amount and note with the owner, before it contacts the bank at all.
If ThunderID cannot answer the introspection, the bank refuses the request rather than trust a token it cannot
check. The bank's token checks are in `backend/auth.mjs`.

### 5. Suspending an assistant

Suspending an assistant revokes its tokens and holds it, so it cannot get new ones.

```mermaid
sequenceDiagram
    autonumber
    participant U as Owner
    participant T as ThunderID
    participant A as Assistant
    participant B as Bank API

    U->>T: Suspend the assistant, from the portal
    T->>T: Revoke its tokens, add the owner's hold
    A->>B: GET /api/account with its token
    B->>T: Introspect the token
    T-->>B: active: false
    B-->>A: 401 invalid_token
    A->>T: login: authorization request
    T-->>A: unauthorized_client
```

The owner manages their assistants in the portal with the Vue SDK's `PersonalAgentList` and
`PersonalAgentDetails` components, which call ThunderID's self-service API (`/users/me/agents`). The bank's
administrator uses ThunderID's built-in administration flows, which the SDK finds in the server's configuration and
runs, since the management API has no endpoints for this:
Default Agent Suspend for the assistant, and Default User Suspend for the owner, whose personal agents are
suspended with them. Each party's suspension is a separate hold, and each party lifts only its own. Once no hold is
left, the assistant can get tokens again after a new `login`. Its old tokens stay revoked.

### What this sample does not do

- **Revocation reaches the bank only through introspection.** The bank asks ThunderID on every request; nothing is
  pushed to it.
- **No refresh tokens for the assistant.** The registration gives it only the authorization code grant, so the
  owner signs it in again when its token expires.

## Where things are

```text
personal-agents-vue/
├── .env.example                      Every setting the sample reads, with a comment for each
├── scripts/
│   ├── setup.mjs                     npm run setup: creates .env and imports the ThunderID resources
│   └── start.mjs                     npm start: runs the portal and the bank API
├── thunderid-config/
│   ├── thunderid-config-cp.yaml      Control Plane import: applications, flows, resource server, cors
│   ├── thunderid-config-dp.yaml      Data Plane import: users, roles, and a standard agent
│   └── *.env                         The variables each import takes
├── bank-portal/                      The Sample Bank portal, in Vue, at http://localhost:5173
│   ├── vite.config.js                Dev server: passes the browser its settings, proxies the bank API and ThunderID
│   └── src/
│       ├── CustomerZone.vue          ThunderIDProvider for customers, around the home and For personal agents pages
│       ├── CustomerShell.vue         The customer pages' header, with who is signed in
│       ├── ForAgents.vue             The For personal agents page: the bank's guide for personal agents
│       ├── AdminZone.vue             ThunderIDProvider for the administrator
│       ├── api.js                    Bank API calls, and the registration flow behind Register manually
│       ├── guide.js                  The guide's address, and the messages the owner gives their agent
│       ├── thunderid.js              The admin dashboard's management API calls, through the SDK
│       ├── components/               Account, banking and Assistants pages (the SDK's personal agent components),
│       │                             the top bar's For humans / For personal agents toggle, and copyable messages
│       └── admin/                    The admin dashboard
├── backend/                          The Sample Bank API, at http://localhost:4000
│   ├── server.mjs                    Routes, the guide at /agent.txt, and the toolkit's files at /agent
│   ├── agent-guide.txt               The guide for personal agents: setup, registration, access, rules
│   ├── auth.mjs                      Token checks: signature, audience, introspection, scopes
│   ├── store.mjs                     Accounts in data/accounts.json
│   └── agent/
│       └── bank-agent.mjs            The assistant's toolkit: register, login, bank calls
└── docs/images/                      The images in this README
```

The demo users' passwords are their usernames. The bank keeps accounts in `backend/data/accounts.json`, and does not use any database.

## Learn more

- [Let customers bring their own AI assistant](https://thunderid.dev/docs/next/use-cases/ai-agents/personal-assistants/overview)
- [Vue SDK reference](https://thunderid.dev/docs/next/sdks-and-tools/vue/overview)

## License

Apache License 2.0. See [LICENSE](https://github.com/thunder-id/samples/blob/main/LICENSE).
