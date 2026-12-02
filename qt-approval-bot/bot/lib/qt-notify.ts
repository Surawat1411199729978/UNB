import {
  createTeamsConnector,
  resolveTeamsCredentials,
  teamsCredentialsFromEnv,
  type TeamsAddress,
  type TeamsConnector,
} from "@grok/agent-sdk/channels/teams";
import type { HostContext } from "@grok/agent-sdk";
import { qtApprovalCardActivity } from "./qt-card.js";
import {
  qtPendingKey,
  type QtApprovalPayload,
  type QtPendingCard,
} from "./qt-types.js";

/** Commercial Teams Bot Connector origin when the caller does not pass one. */
export const DEFAULT_TEAMS_SERVICE_URL = "https://smba.trafficmanager.net/teams/";
const BOT_FRAMEWORK_TOKEN_SCOPE = "https://api.botframework.com/.default";

function trimServiceUrl(serviceUrl: string): string {
  return serviceUrl.trim().replace(/\/+$/, "");
}

/** Mint a Bot Framework token (public package does not re-export the helper). */
async function mintBotFrameworkToken(credentials: {
  appId: string;
  appPassword: string;
  tenantId: string;
}): Promise<string> {
  const response = await fetch(
    `https://login.microsoftonline.com/${encodeURIComponent(credentials.tenantId)}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: credentials.appId,
        client_secret: credentials.appPassword,
        scope: BOT_FRAMEWORK_TOKEN_SCOPE,
      }).toString(),
    },
  );
  const payload = (await response.json().catch(() => undefined)) as
    | { access_token?: string; error?: string }
    | undefined;
  if (!response.ok || typeof payload?.access_token !== "string" || payload.access_token.length === 0) {
    const code = typeof payload?.error === "string" ? `: ${payload.error}` : "";
    throw new Error(`Bot Framework token request failed with HTTP ${response.status}${code}`);
  }
  return payload.access_token;
}

export type NotifyQtTarget = {
  /**
   * Existing Teams conversation / chat id to post into
   * (`19:…@thread.tacv2` for a channel, or a personal/group chat id).
   * Prefer this when known.
   */
  conversationId?: string;
  /**
   * Teams user id (`29:…`) or Entra object id when creating a 1:1 chat.
   * Used only when `conversationId` is omitted.
   */
  userId?: string;
  conversationType?: "personal" | "groupChat" | "channel";
  serviceUrl?: string;
  tenantId?: string;
};

export type NotifyQtInput = QtApprovalPayload & NotifyQtTarget;

export type NotifyQtResult = {
  ok: true;
  qtNumber: string;
  activityId: string;
  conversationId: string;
  deduped: boolean;
};

async function resolveConnector(host: HostContext): Promise<TeamsConnector> {
  const fromHost = host.teams?.getClient;
  if (fromHost !== undefined) {
    return fromHost.call(host.teams);
  }
  return createTeamsConnector({
    credentials: async () => resolveTeamsCredentials(teamsCredentialsFromEnv()),
  });
}

async function createPersonalConversation(input: {
  userId: string;
  serviceUrl: string;
  tenantId: string;
}): Promise<string> {
  const credentials = await resolveTeamsCredentials(teamsCredentialsFromEnv());
  if (credentials === undefined) {
    throw new Error("Teams credentials are not configured (TEAMS_APP_ID / TEAMS_APP_PASSWORD / TEAMS_TENANT_ID).");
  }
  const token = await mintBotFrameworkToken(credentials);
  const url = `${trimServiceUrl(input.serviceUrl)}/v3/conversations`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      isGroup: false,
      bot: { id: `28:${credentials.appId}` },
      members: [{ id: input.userId }],
      channelData: { tenant: { id: input.tenantId } },
    }),
  });
  if (!response.ok) {
    throw new Error(`Bot Connector createConversation answered HTTP ${response.status}`);
  }
  const payload = (await response.json().catch(() => undefined)) as { id?: string } | undefined;
  if (typeof payload?.id !== "string" || payload.id.length === 0) {
    throw new Error("Bot Connector createConversation returned no conversation id.");
  }
  return payload.id;
}

async function resolveAddress(input: NotifyQtInput): Promise<TeamsAddress> {
  const serviceUrl = trimServiceUrl(input.serviceUrl ?? DEFAULT_TEAMS_SERVICE_URL);
  const tenantId = input.tenantId ?? process.env.TEAMS_TENANT_ID;

  if (input.conversationId !== undefined && input.conversationId.length > 0) {
    return {
      serviceUrl,
      conversationId: input.conversationId,
      conversationType: input.conversationType ?? "personal",
      tenantId,
    };
  }

  if (input.userId === undefined || input.userId.length === 0) {
    throw new Error("Provide conversationId (Teams chat id) or userId (Teams user / AAD id).");
  }
  if (tenantId === undefined || tenantId.length === 0) {
    throw new Error("tenantId is required when creating a 1:1 conversation from userId.");
  }

  const conversationId = await createPersonalConversation({
    userId: input.userId,
    serviceUrl,
    tenantId,
  });

  return {
    serviceUrl,
    conversationId,
    conversationType: "personal",
    tenantId,
  };
}

/**
 * Send the QT Adaptive Card to a Teams conversation. Idempotent per QT number:
 * a second call with the same `qtNumber` while still pending returns the
 * previous activity without posting again.
 */
export async function notifyQtApproval(
  host: HostContext,
  input: NotifyQtInput,
): Promise<NotifyQtResult> {
  const existing = await host.kv.get(qtPendingKey(input.qtNumber));
  if (existing !== undefined && typeof existing === "object" && existing !== null && !Array.isArray(existing)) {
    const pending = existing as QtPendingCard;
    if (typeof pending.activityId === "string" && pending.activityId.length > 0) {
      return {
        ok: true,
        qtNumber: input.qtNumber,
        activityId: pending.activityId,
        conversationId: pending.conversationId,
        deduped: true,
      };
    }
  }

  const address = await resolveAddress(input);
  const connector = await resolveConnector(host);
  const sent = await connector.send(address, qtApprovalCardActivity(input));

  const pending: QtPendingCard = {
    qtNumber: input.qtNumber,
    serviceUrl: address.serviceUrl,
    conversationId: address.conversationId,
    conversationType: address.conversationType,
    tenantId: address.tenantId,
    activityId: sent.id,
    sentAt: new Date().toISOString(),
  };
  await host.kv.put(qtPendingKey(input.qtNumber), pending);

  return {
    ok: true,
    qtNumber: input.qtNumber,
    activityId: sent.id,
    conversationId: address.conversationId,
    deduped: false,
  };
}
