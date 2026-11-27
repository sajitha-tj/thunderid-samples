![ThunderID Personal Agents Sample](https://raw.githubusercontent.com/thunder-id/samples/main/.github/assets/banners/agent-id-personal-agents.png)

# ThunderID Personal Agents Sample

Sample Bank, whose customers connect their own AI assistant. A customer signs in to the bank's portal, built with
Vue and the [ThunderID Vue SDK](https://www.npmjs.com/package/@thunderid/vue) (`@thunderid/vue`), and hands a
setup message to their AI agent, such as Claude Code. The assistant registers itself as the customer's personal
agent, the customer approves it from an emailed link, and the assistant then calls the bank API with a token that
names the customer as the subject and the agent as the actor, carrying only the permissions the customer approved.

It shows the four things a service needs when customers bring their own agents:

| | What happens | What the bank gets |
|---|---|---|
| **Register** | The assistant registers itself, and its owner approves it from an email link | An agent that exists only because a known customer said so |
| **Own credentials** | The assistant has its own key pair, and the private key never leaves its machine | A client that proves who it is, separately from its owner |
| **Delegate** | The owner signs in and consents to specific permissions | A token that names the owner (`sub`) and the agent (`act.sub`), for the bank only, with only the approved permissions |
| **Revoke** | The owner or the bank's administrator suspends the assistant | The assistant's next request is refused |

## Prerequisites

- Node.js 22.13 or later
- An AI agent that can run shell commands, which plays the assistant. The sample is tested with
  [Claude Code](https://claude.com/claude-code); other agents, such as Codex or Gemini CLI, can follow the same
  setup message.
- [mkcert](https://github.com/FiloSottile/mkcert), with `mkcert -install` run once. The assistant's toolkit serves
  its public key over https, because ThunderID only fetches a JWKS over https, and ThunderID trusts the
  toolkit's certificate through the system trust store.
- A running ThunderID quickstart, with its Data Plane at `https://localhost:8090` and its Control Plane at
  `https://localhost:8095`.
- Free ports for the sample: 4000 and 4443 (the bank), 5173 (the portal), 7070 and 7071 (the agents' sign-in
  callbacks), 7543 (the Poppy Personal Agent's host), 2525 and 8788 (Sample Email).
- Your browser trusts ThunderID's local certificate: open `https://localhost:8090` once and accept it.

## Get the sample

Download the latest zip from the [releases](https://github.com/thunder-id/samples/releases?q=sample%2Fagent-id%2Fpersonal-agents&expanded=true), or copy the source:

```bash
npx degit thunder-id/samples/agent-id/personal-agents my-app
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
3. Run `node personal-agent/poppy-agent.mjs jwks`, which creates the Poppy Personal Agent's key on first use, and
   set the line it prints as `POPPY_AGENT_JWKS` in `thunderid-config/thunderid-config-cp.env`.
4. In the Control Plane Console (`https://localhost:8095/console`, or `https://localhost:5193/console` with
   `make run`), choose **Import / Export**, then **Import**, and import `thunderid-config-cp.yaml` with
   `thunderid-config-cp.env` as its environment variables file.
5. Once the Control Plane has deployed it, import `thunderid-config-dp.yaml` with `thunderid-config-dp.env` the
   same way in the Data Plane's Admin Console (`https://localhost:8090/console`, or
   `https://localhost:5192/console` with `make run`).
6. With `make run`, set `THUNDERID_GATE_URL=https://localhost:5190/gate` in `.env`.

`thunderid-config-cp.env` shares its variable names with `.env`, so change a shared value in both files.
`thunderid-config-dp.env` holds the IDs of the quickstart's administrator and their Service Desk Administrators
group; on another ThunderID, set your own. The import replaces ThunderID's `cors` list, so add any origin of
your own to `thunderid-config-cp.yaml` before importing.

## Run

```bash
npm start
```

`npm start` runs the bank API, the portal and Sample Email together. Ctrl+C stops them all. Open
[http://localhost:5173](http://localhost:5173) and sign in as john / john.

## Try it

### Register and use an assistant

Connect an assistant to john's account, then let it use the account for him.

1. Sign in to the portal as `john` / `john`, open **Assistants** and click **Copy message**.
2. Paste the message into a new session of your agent, in an empty folder outside this sample.
3. Check the details the agent will register with and approve them. The agent tells you to check your email.
4. Open the Sample Email inbox at [http://127.0.0.1:8788](http://127.0.0.1:8788), open the email from Sample Bank
   and click **Sign in**.
5. Enter john's password, then click **Approve**.
6. Copy the assistant identifier the page shows, and paste it into the agent.
7. Ask the assistant "What's my bank balance?" or "Send 25 to Bob for lunch."
8. When the browser opens, sign in as john and allow the permissions.

The page shows the assistant identifier only once. Transactions the assistant makes are marked **Assistant** in
the portal. Also try approving only `bank:read` and then asking for a transfer, or signing in as bob in step 8:
ThunderID and the bank refuse both. The setup message installs the toolkit and its skill in `~/.sample-bank`,
and has the agent copy the skill into its own skills folder, such as `~/.claude/skills/bank-assistant` for Claude
Code, or note it in its persistent instructions. Delete both to start over. To register an assistant from the
portal instead, use **Register manually**.

### Manage your assistants

Suspend, resume and delete john's assistant from the portal.

1. As john, open **Assistants**. It lists the assistants he owns and their status.
2. Click **Suspend**, then ask the assistant for the balance. The bank refuses it.
3. Click **Resume**, then ask again. Sign in as john when the browser opens, and the assistant gets the balance.
4. Click **Delete** to remove the assistant for good.

**Suspend all** suspends every assistant at once. A suspended assistant keeps its credentials, so resuming it is
enough to use it again.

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

### Connect a Personal Agent with the Personal Agent Protocol

The bank also speaks the [Personal Agent Protocol](https://personalagentprotocol.org/docs/1.0/spec) (Poppy). On its
https domain, `localhost:4443`, it publishes `/.well-known/poppy.json`, and any Personal Agent that implements Poppy
can find the bank's sign-in and API from the domain alone. The portal's **For agents** page,
[localhost:5173/for-agents](http://localhost:5173/for-agents), shows the bank's guide for personal agents, which
agents read as plain text at `/agent.txt`. It tells an agent how to reach the bank over Poppy, what the bank offers,
how to send money safely, and its rules. Nothing is installed in the agent.

An agent with no Poppy support of its own, such as Claude Code, uses the Poppy client the sample brings, in
`personal-agent/`, which the guide names. The client knows nothing about the bank. The bank accepts it because
`npm run setup` pre-registered it in ThunderID from its client metadata document. No registration step or approval
email is needed.

1. In a new terminal, in any folder, start `claude` and ask: "Read http://localhost:5173/agent.txt, then check my
   balance at Sample Bank."
2. The agent discovers the bank, finds it isn't signed in there, and asks to sign in with `bank:read`. Agree.
3. When the browser opens, sign in as `john` / `john` and allow `bank:read`. The consent page names the agent's
   host, `localhost`, and warns that the agent returns to your device.
4. The agent answers with john's balance. Then ask "Send 25 to Bob for lunch." Following the guide, it asks you to
   approve `bank:write` too, which can't be undone, and confirms the transfer before it makes it.

The bank's output shows each Poppy request, and the Session the agent started. The transfer shows **Assistant** in
the portal. Ask the agent to sign out of the bank to revoke its access. To start over, delete
`personal-agent/.state`.

## How it works

The owner's assistant gets its own identity from ThunderID, the owner approves it and decides what it may do,
and the bank checks every call it makes with ThunderID. Either the owner or the bank can suspend it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/overview-dark.svg">
  <img src="docs/images/overview-light.svg" alt="The customer owns their AI assistant. 1: the assistant registers itself with ThunderID. 2: ThunderID emails the customer a link. 3: the customer approves the assistant. 4: the customer signs in and consents. 5: the assistant gets a token with its own key. 6: the assistant calls the bank API. 7: the bank asks ThunderID whether the token is still active. 8: the customer or the bank administrator can suspend the assistant.">
</picture>

### 1. The assistant registers itself

The toolkit runs the Sample Bank Assistant Registration application's self registration flow through ThunderID's
flow API. The application has no OAuth client, so nothing in this flow can produce a token.

```mermaid
sequenceDiagram
    autonumber
    participant U as Owner
    participant A as Assistant
    participant T as ThunderID
    participant M as Sample Email

    U->>A: Paste the portal's setup message
    A->>A: Install the toolkit, its settings and its skill
    A->>U: Show the details it will register with
    U-->>A: Approve them
    A->>T: Start the self registration flow
    T-->>A: Ask for the agent's details
    A->>T: Name, model provider, redirect URI, JWKS URI
    T-->>A: Ask for the owner's email
    A->>T: The owner's email
    T->>M: Email the owner a sign-in link
    T-->>A: Ask for the link's token
    A->>U: Check your email
```

The flow asks for the link's token next, which only the owner has, so the assistant's part ends there. If no user
has the email, no link is sent, and the assistant cannot tell the difference. ThunderID sends the email to Sample
Email without TLS or a sign-in, as the Sample Email connection sets.

### 2. The owner approves it

The link continues the same flow in the owner's browser, on ThunderID's sign-in pages. The owner proves it is
them twice: by having the link, and with their password.

```mermaid
sequenceDiagram
    autonumber
    participant U as Owner's browser
    participant T as ThunderID
    participant A as Assistant

    U->>T: Open the link from the email
    T->>T: Verify the link, identify the owner
    T-->>U: Confirm it's you
    U->>T: Password
    T->>T: Sign the owner in to the flow
    T-->>U: Approve your assistant?
    U->>T: Approve
    T->>T: Create the personal agent, owned by the owner
    T-->>U: The assistant identifier, shown once
    U->>A: Paste the assistant identifier
    A->>T: Authorization request, to check the identifier
    A->>A: Save it
```

ThunderID creates the agent as an OAuth client of its own: the authorization code grant only, PKCE, and
`private_key_jwt` with the JWKS URI it registered. It has no client secret, it signs in through the Sample
Bank Assistant Sign-in Flow, and ThunderID asks the owner for consent every time it signs in.

### 3. The owner delegates access

When the assistant first needs the bank, it runs `login`: a standard authorization code flow that only the owner
can complete, with the assistant proving it holds its key.

```mermaid
sequenceDiagram
    autonumber
    participant A as Assistant
    participant U as Owner's browser
    participant T as ThunderID

    A->>A: Create its key pair on first use
    A->>A: Serve its callback and public key on localhost:7070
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
    T->>A: Fetch the assistant's public key
    A-->>T: Its JWKS
    T-->>A: Access token for the bank API
```

The access token names the owner as `sub` and the agent as `act.sub`, its audience is the bank API, and it holds
only the permissions the owner both has and approved:

```json
{
  "sub": "<the owner's user ID>",
  "act": { "sub": "<the agent's ID>" },
  "aud": "https://localhost:4443",
  "scope": "openid bank:read bank:write"
}
```

When the token expires, the skill has the agent run `login` again.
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

`POST /api/transfer` needs `bank:write`, and the transfer is recorded as made by the agent. If ThunderID cannot
answer the introspection, the bank refuses the request rather than trust a token it cannot check. The bank's
token checks are in `backend/auth.mjs`.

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

### 6. A Personal Agent under the Personal Agent Protocol

A Poppy Personal Agent finds the bank from its domain, signs the User in with ordinary OAuth, and signs every API
request with a Session header. ThunderID is the bank's issuer.

```mermaid
sequenceDiagram
    autonumber
    participant P as Personal Agent
    participant U as User's browser
    participant B as Bank (localhost:4443)
    participant T as ThunderID
    participant H as Agent's host (localhost:7543)

    P->>B: GET /.well-known/poppy.json
    B-->>P: Sample Bank, its scopes, its OpenAPI description
    P->>B: GET /.well-known/oauth-protected-resource
    B-->>P: Issuer: ThunderID
    P->>T: GET /.well-known/oauth-authorization-server
    T-->>P: Endpoints, grants
    P->>U: Open the authorization request, as client https://localhost:7543/client.json
    U->>T: Sign in as the User, approve bank:read
    T-->>U: Redirect to http://127.0.0.1:7071/callback with a code and iss
    U->>P: The code
    P->>T: Token request: code, PKCE verifier, client assertion for the issuer
    T-->>P: Access and refresh tokens for https://localhost:4443
    P->>B: GET /api/account, with Poppy-Session and the access token
    B->>H: Fetch the agent's client metadata and public key set
    B->>B: Check the delegation, the Session JWT, and that it binds this request and token
    B->>T: Introspect the token
    B-->>P: The account
```

- **Discovery.** The agent uses the document only if `organization.domain` is the host that served it, and only if
  ThunderID's metadata matches the issuer the bank names. Poppy also asks the issuer to list the domain in
  `protected_resources`, which ThunderID does not publish yet, so the agent accepts that gap only while
  `POPPY_ALLOW_UNLISTED_ISSUER` is true, and says so in its output.
- **Agent identity.** The agent's client ID, `https://localhost:7543/client.json`, is its client metadata document,
  which `personal-agent/host.mjs` serves with its public key set. ThunderID refuses to fetch documents and key sets
  from loopback addresses, so the pre-registered application holds the same public key inline, and ThunderID
  never fetches anything from the agent at runtime.
- **Sign-in.** Direct Sign-In is the authorization code grant with PKCE, `prompt=consent`, and a check of the `iss`
  in the response. The agent asks for a token for the bank's domain (`resource=https://localhost:4443`), which is
  the bank API's resource identifier in ThunderID.
- **Guide.** The bank serves its guide for personal agents at `/agent.txt`, from `backend/agent-guide.txt`, with
  its domain and the path of the sample's Poppy client filled in. It is the bank's content: it explains how to use
  the API, and grants nothing.
- **Sessions.** The agent gives the User a random User ID for the bank, and signs each request's Session JWT with a
  short-lived key that a delegation, signed by its published key, vouches for. The bank checks the delegation and
  the JWT, that they are for this request and the bank's issuer, and that the access token was issued to the same
  agent. The token's `client_id` is the agent, which the bank records on transfers.

The bank's side is in `backend/poppy.mjs`, and the agent's in `personal-agent/`.

### What this sample does not do

- **Revocation reaches the bank only through introspection.** The bank asks ThunderID on every request; nothing is
  pushed to it.
- **No refresh tokens for the assistant.** The registration gives it only the authorization code grant, so the
  owner signs it in again when its token expires.
- **The Poppy Personal Agent implements Direct Sign-In and OpenAPI calls only.** It has no Device Sign-In,
  Pushed Authorization Requests, DPoP, conversations, browser join, MCP, tasks or skills. The bank publishes no Company Agent or
  website for it.

## Where things are

```text
personal-agents/
├── .env.example                      Every setting the sample reads, with a comment for each
├── scripts/
│   ├── setup.mjs                     npm run setup: creates .env and imports the ThunderID resources
│   └── start.mjs                     npm start: runs the portal, the bank API, email server and agent's host
├── thunderid-config/
│   ├── thunderid-config-cp.yaml      Control Plane import: applications, flows, resource server, Sample Email, cors
│   ├── thunderid-config-dp.yaml      Data Plane import: users, roles, and an org-owned agent
│   └── *.env                         The variables each import takes
├── bank-portal/                      The Sample Bank portal, in Vue, at http://localhost:5173
│   ├── vite.config.js                Dev server: passes the browser its settings, proxies the bank API and ThunderID
│   └── src/
│       ├── ForAgents.vue             The For agents page: the bank's guide for personal agents
│       ├── CustomerZone.vue          ThunderIDProvider for customers
│       ├── AdminZone.vue             ThunderIDProvider for the administrator
│       ├── api.js                    Bank API calls, and the registration flow behind Register manually
│       ├── thunderid.js              The admin dashboard's management API calls, through the SDK
│       ├── components/               Account, banking and Assistants pages (the SDK's personal agent components)
│       └── admin/                    The admin dashboard
├── backend/                          The Sample Bank API, at http://localhost:4000 and https://localhost:4443
│   ├── server.mjs                    Routes, the toolkit's files at /agent, and the guide at /agent.txt
│   ├── agent-guide.txt               The bank's guide for personal agents
│   ├── auth.mjs                      Token checks: signature, audience, introspection, scopes
│   ├── poppy.mjs                     poppy.json, resource metadata, OpenAPI, and the Poppy-Session check
│   ├── store.mjs                     Accounts in data/accounts.json
│   └── agent/
│       ├── bank-agent.mjs            The assistant's toolkit: register, login, bank calls
│       └── SKILL.md                  The assistant's skill, in the Agent Skills format
├── personal-agent/                   A Poppy client that knows no company, for agents with no Poppy support of their own
│   ├── identity.mjs                  Its client ID, key, client metadata document and settings
│   ├── host.mjs                      Serves its client metadata document and public key at https://localhost:7543
│   └── poppy-agent.mjs               The client: discover, sign-in, call, sign-out
├── smtp-server/                      Sample Email: SMTP on 127.0.0.1:2525, inbox at http://127.0.0.1:8788
└── docs/images/                      The images in this README
```

The demo users' passwords are their usernames. The bank keeps accounts in `backend/data/accounts.json`, and does not use any database.

## Learn more

- [Let customers bring their own AI assistant](https://thunderid.dev/docs/next/use-cases/ai-agents/personal-assistants/overview)
- [Vue SDK reference](https://thunderid.dev/docs/next/sdks-and-tools/vue/overview)

## License

Apache License 2.0. See [LICENSE](https://github.com/thunder-id/samples/blob/main/LICENSE).
