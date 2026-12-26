# Relay — multi-company WhatsApp AI agent console

Store what each company wants its bot to know, feed in customer WhatsApp
numbers, and an AI agent handles the conversation on that company's behalf in
real time. One deployment serves any number of companies, each with its own
knowledge base, WhatsApp number and agent persona.

## How it works

```
Customer on WhatsApp
        │
        ▼
Meta WhatsApp Cloud API ──webhook──▶ /api/whatsapp/webhook
                                            │  (200 immediately, then work
                                            │   continues via next/server after())
                                            ▼
                            route by Phone number ID → company
                                            │
                                            ▼
                       rank knowledge base against the question
                                            │
                                            ▼
                    Ollama (local) or Google AI Studio
                                            │
                     ┌──────────────────────┴───────────────────┐
                     ▼                                          ▼
            send reply to WhatsApp                    flag "needs human"
                     │                                          │
                     └──────────────▶ portal inbox (SSE) ◀───────┘
```

The agent is grounded: it answers **only** from that company's knowledge base.
If a question isn't covered — or the customer wants a refund, is angry, or asks
for a person — it says so, stops guessing, and flags the thread for a human.

## Stack

| Layer     | Choice                                                      |
| --------- | ----------------------------------------------------------- |
| Framework | Next.js 16 (App Router, Turbopack) + TypeScript             |
| UI        | Tailwind CSS v4                                             |
| Database  | Prisma 7 + SQLite (better-sqlite3 driver adapter)            |
| AI        | Ollama on this machine by default, or Google AI Studio |
| Messaging | Meta WhatsApp Cloud API (Graph v27)                          |
| Live UI   | Server-Sent Events                                          |

One process serves the portal, the API and the webhook — nothing else to deploy.

## Getting started

```bash
npm install
ollama pull qwen3.5:9b   # the local AI model
cp .env.example .env
npx prisma migrate dev   # creates dev.db
npm run seed             # 3 demo companies + logins, written to CREDENTIALS.md
npm run dev
```

Open <http://localhost:3000> and log in. [TESTING.md](TESTING.md) walks through
testing everything, including a real WhatsApp number.

Admins see every company at `/admin`. A client login sees only its own company.

You can use the whole portal — and test the agent — with **no WhatsApp
credentials at all**: open a conversation in the inbox and use **Test** to
send a message as if the customer had written it.

### Scripts

| Command             | What it does                          |
| ------------------- | ------------------------------------- |
| `npm run dev`       | Dev server                            |
| `npm run build`     | Production build                      |
| `npm run typecheck` | `tsc --noEmit`                        |
| `npm run seed`      | Seed demo data, reset demo passwords  |
| `npm run db:studio` | Browse the database in Prisma Studio  |

## Connecting a real WhatsApp number

1. **Create a Meta app** at <https://developers.facebook.com> → *Create App* →
   *Business* → add the **WhatsApp** product. You get a free test number.
2. **Copy credentials** from WhatsApp → *API Setup*:
   - *Phone number ID* → paste into the company's Settings page in the portal
   - *Temporary access token* → same page (swap for a permanent System User
     token before going live — the temporary one expires in 24 hours)
3. **Expose your local server** so Meta can reach it:
   ```bash
   npx untun@latest tunnel http://localhost:3000
   # or: cloudflared tunnel --url http://localhost:3000
   ```
   Put that public URL in `APP_URL`.
4. **Register the webhook**: WhatsApp → *Configuration* → *Edit*
   - Callback URL: `https://<your-tunnel>/api/whatsapp/webhook`
   - Verify token: the same string as `WHATSAPP_VERIFY_TOKEN` in `.env`
   - Then **Subscribe** to the `messages` field. ← easy to forget; nothing
     arrives without it
5. **Set `WHATSAPP_APP_SECRET`** (App settings → Basic → App secret) so webhook
   signatures are verified. Without it, signature checks are skipped — fine
   locally, not in production.
6. Message the test number from your own WhatsApp. The conversation appears in
   the portal inbox immediately.

**Routing:** one webhook URL serves every company. Inbound messages are matched
to a company by *Phone number ID*, so each company can have its own number. A
company with no number of its own falls back to the `WHATSAPP_PHONE_NUMBER_ID` /
`WHATSAPP_ACCESS_TOKEN` pair in `.env`, which is handy while testing with a
single shared number.

**The 24-hour rule:** WhatsApp only allows free-form outbound messages within 24
hours of the customer's last message. Outside that window you need an approved
message template — so the "send opening message" tick on a new contact will fail
for a number that has never messaged you.

## Using the portal

| Page               | What it's for                                                   |
| ------------------ | --------------------------------------------------------------- |
| **Companies** (admin) | Every tenant, with knowledge/contact/chat counts                |
| **Overview**       | Setup checklist and recent activity for one company             |
| **Answers**        | Anything the bot may tell customers — hours, pricing, policies… |
| **Customers**      | Feed in customer WhatsApp numbers; optionally open the chat     |
| **Inbox**          | Live transcripts, human takeover, and the agent tester          |
| **Settings**       | Profile, persona, WhatsApp channel, webhook URL, delete         |

### Knowledge base tips

- **One topic per entry.** "Refund policy" and "Delivery timelines" as separate
  entries beat one giant "Policies" blob — retrieval can then pick precisely.
- **Use tags** for words customers use but your title doesn't: an entry titled
  *Damaged or lost parcels* tagged `smashed, broken, claim` matches
  "my parcel arrived smashed".
- **Priority > 0 pins** an entry into every reply's context. Use it for rules
  that always apply. Pinned entries are capped at half the context budget so
  they can't crowd out the entry that actually answers the question.
- **Extra instructions** (Settings) are for hard rules the knowledge base can't
  express — "always ask for an order ID before checking status".

### Human takeover

Replying from the inbox pauses the bot for that thread, so you and the agent
never talk over each other. Press **Hand back to bot** when you're done.

## AI configuration

`AI_PROVIDER=ollama` (the default) runs the model on this machine through Ollama,
with no per-message AI cost. `OLLAMA_MODEL` picks the model.

`AI_PROVIDER=aistudio` uses Google AI Studio instead, with `AISTUDIO_API_KEY` and
`AISTUDIO_MODEL`.

The agent is asked for a JSON object (`reply`, `needs_human`,
`handoff_reason`). Because `response_format` support varies by model on AI
Studio, JSON is requested in the prompt and parsed tolerantly — fenced blocks
and stray prose are handled, and if the model ignores the contract entirely its
prose is still delivered with the thread flagged for review, rather than
dropping the customer's message.

## Production notes

Things deliberately kept simple, and what to change:

| Area            | Now                                       | For production                                                                              |
| --------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------- |
| Auth            | Email + password, database sessions        | Encrypt stored WhatsApp tokens; add password reset by email and two-factor login.            |
| Database        | SQLite file                               | Postgres: change `provider` in `prisma/schema.prisma`, swap the adapter in `src/lib/db.ts`   |
| Live updates    | In-process pub/sub (`src/lib/events.ts`)  | Redis pub/sub or Postgres `LISTEN/NOTIFY` — the call sites don't change                      |
| Retrieval       | Lexical scoring in `src/lib/retrieval.ts` | pgvector + embeddings once a tenant passes a few thousand entries                            |
| WhatsApp tokens | Stored plaintext in the DB                | Encrypt at rest or move to a secrets manager                                                 |
| Background work | `after()` in the webhook route            | A real queue if reply volume gets high                                                       |

## Project layout

```
src/
  app/
    api/
      whatsapp/webhook/     GET verify + POST receive (signature-checked)
      companies/…           CRUD, knowledge, contacts, conversations, SSE stream
      conversations/…       transcript, human reply, agent tester, status
      knowledge|contacts/   per-item update/delete
    companies/[id]/         overview · knowledge · contacts · inbox · settings
  components/               Shell, CompanyForm, KnowledgeManager, ContactManager, Inbox
  lib/
    ai.ts                   Ollama / AI Studio client + JSON extraction
    agent.ts                prompt construction + one grounded agent turn
    retrieval.ts            knowledge ranking
    whatsapp.ts             Cloud API send/read + webhook types + HMAC verify
    conversation.ts         inbound turn orchestration, outbound delivery
    events.ts               SSE pub/sub
    db.ts                   Prisma client singleton
prisma/
  schema.prisma             Company · KnowledgeItem · Contact · Conversation · Message
  seed.ts                   demo company
```
