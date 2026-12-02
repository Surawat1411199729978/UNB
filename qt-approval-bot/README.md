# qt-approval-bot

Agent SDK bot that sends Thai QT approval Adaptive Cards in Microsoft Teams
(toast / Activity from an Azure Bot), with Approve / Reject handlers.

## Card shape

- Title: **รบกวนเซ็นใบเสนอราคา (QT)**
- Badge: **รอเซ็น**
- Fields: QT number, customer, contact, pre-VAT, VAT, total with VAT
- No product line items
- PDF link + **อนุมัติ** / **ปฏิเสธ** buttons

## Layout

| Path | Role |
| --- | --- |
| `bot/channels/teams.ts` | Teams channel + card action handlers |
| `bot/channels/qt-notify.ts` | HTTP `POST /v1/channels/qt-notify/notify` stub |
| `bot/lib/qt-card.ts` | Adaptive Card builder |
| `bot/lib/qt-notify.ts` | Proactive send (chat id or user id) |
| `bot/lib/qt-decision.ts` | Approve / Reject recording |
| `bot/tools/notify_qt_approval.ts` | Tool wrapper for proactive notify |
| `bot/tools/build_qt_approval_card.ts` | Card preview tool |

## Next human steps (Azure Bot + Teams zip)

Do **not** invent secrets. After you have the Azure values:

### 1. Create the Azure Bot

1. Azure Portal → create an **Azure Bot**.
2. Type of App: **Single Tenant**. Creation type: **Create new Microsoft App ID**.
3. Configuration → copy **Microsoft App ID** and **App Tenant ID**.
4. Manage Password → **New client secret** → copy the secret value once.
5. Channels → **Microsoft Teams** → Apply.

### 2. Write credentials into this project

```bash
cd qt-approval-bot
printf %s "$CLIENT_SECRET" | npx --yes "@grok/agent-sdk@0.7.6" channels teams init \
  --dir . \
  --app-id <microsoft-app-id> \
  --tenant-id <app-tenant-id>
```

This keeps `bot/channels/teams.ts` and writes `TEAMS_APP_ID`, `TEAMS_APP_PASSWORD`,
and `TEAMS_TENANT_ID` into `.env.local` (gitignored).

### 3. Build and upload the Teams app zip

```bash
npx --yes "@grok/agent-sdk@0.7.6" channels teams package --dir . --name "QT Approval"
```

Upload `<slug>-teams-app.zip` in Teams: **Apps → Manage your apps → Upload an app**.
(Or publish via the Teams admin center.)

### 4. Messaging endpoint (local)

```bash
npx --yes "@grok/agent-sdk@0.7.6" dev .
```

Copy the printed `Teams messaging endpoint:` URL into the Azure Bot
**Configuration → Messaging endpoint**. Prefer `--tunnel devtunnel` for a stable URL.

### 5. Doctor + smoke

```bash
npx --yes "@grok/agent-sdk@0.7.6" channels teams doctor --dir . --endpoint <printed-url>
```

Open the bot in Teams (1:1), then trigger a card:

```bash
# tool (needs credentials + a real chat/user id)
npx --yes "@grok/agent-sdk@0.7.6" tool call notify_qt_approval --dir . --input '{
  "qtNumber":"QT6912-05139",
  "customer":"โฟมเทค อินเตอร์เนชั่นแนล",
  "contact":"Sale Manager",
  "amountBeforeVat":"10000.00",
  "vat":"700.00",
  "totalWithVat":"10700.00",
  "pdfUrl":"https://example.com/QT6912-05139.pdf",
  "conversationId":"<teams-chat-id>"
}'
```

Or HTTP (loopback):

```bash
curl -sS -X POST http://127.0.0.1:3000/qt-approval-bot/v1/channels/qt-notify/notify \
  -H 'content-type: application/json' \
  -d '{ ...same fields... }'
```

For hosted deploys, set secret `QT_NOTIFY_SECRET` and send header `x-qt-notify-secret`.

## Checks (no Azure secrets required)

```bash
npx --yes "@grok/agent-sdk@0.7.6" validate --dir .
npx --yes "@grok/agent-sdk@0.7.6" info --dir . --json
npx tsc --noEmit -p .
npx --yes "@grok/agent-sdk@0.7.6" tool call build_qt_approval_card --dir . --input '{}'
```
