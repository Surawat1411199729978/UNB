import { defineAgent } from "@grok/agent-sdk";

export default defineAgent({
  model: {
    id: "grok-4.7",
    params: [
      { id: "reasoning_effort", value: "high" },
      { id: "fast", value: "true" },
    ],
  },
  hosting: {
    // Values come from `channels teams init` / `secret set` — never invent them here.
    secretNames: [
      "TEAMS_APP_ID",
      "TEAMS_APP_PASSWORD",
      "TEAMS_TENANT_ID",
      "QT_NOTIFY_SECRET",
    ],
  },
});
