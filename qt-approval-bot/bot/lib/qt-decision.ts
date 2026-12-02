import type { TeamsBinding, TeamsCardAction } from "@grok/agent-sdk/channels/teams";
import { createTeamsConnector, resolveTeamsCredentials, teamsCredentialsFromEnv } from "@grok/agent-sdk/channels/teams";
import { qtResolvedCardActivity } from "./qt-card.js";
import {
  isQtCardActionData,
  qtDecisionKey,
  qtPendingKey,
  type QtDecisionRecord,
  type QtPendingCard,
} from "./qt-types.js";

function asPending(value: unknown): QtPendingCard | undefined {
  if (value === undefined || value === null || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  if (
    typeof record.qtNumber !== "string" ||
    typeof record.serviceUrl !== "string" ||
    typeof record.conversationId !== "string" ||
    typeof record.activityId !== "string"
  ) {
    return undefined;
  }
  return value as QtPendingCard;
}

/**
 * Handle Approve/Reject Adaptive Card submits for QT notifications.
 * Records the decision in kv, updates the card, and posts a short Thai reply.
 * Returns null so the Teams channel does not start a model turn.
 */
export async function handleQtCardAction(
  ctx: TeamsBinding,
  action: TeamsCardAction,
): Promise<null> {
  if (!isQtCardActionData(action.value)) {
    return null;
  }

  const { qtNumber, decision } = action.value;
  const existing = await ctx.host.kv.get(qtDecisionKey(qtNumber));
  if (existing !== undefined) {
    await ctx.thread.post(`ใบเสนอราคา ${qtNumber} ถูกตัดสินใจไปแล้ว`);
    return null;
  }

  const record: QtDecisionRecord = {
    qtNumber,
    decision,
    decidedById: action.author.id,
    decidedByName: action.author.name,
    decidedAt: new Date().toISOString(),
    activityId: action.cardActivityId,
  };
  await ctx.host.kv.put(qtDecisionKey(qtNumber), record);

  const pending = asPending(await ctx.host.kv.get(qtPendingKey(qtNumber)));
  const activityId = action.cardActivityId ?? pending?.activityId;
  if (pending !== undefined && activityId !== undefined && activityId.length > 0) {
    const connector =
      ctx.host.teams !== undefined
        ? await ctx.host.teams.getClient()
        : createTeamsConnector({
            credentials: async () => resolveTeamsCredentials(teamsCredentialsFromEnv()),
          });
    try {
      await connector.update(
        {
          serviceUrl: pending.serviceUrl,
          conversationId: pending.conversationId,
          conversationType: pending.conversationType,
          tenantId: pending.tenantId,
        },
        activityId,
        qtResolvedCardActivity(record),
      );
    } catch {
      // Card update is best-effort; the kv record is the source of truth.
    }
    await ctx.host.kv.delete(qtPendingKey(qtNumber));
  }

  const label = decision === "approve" ? "อนุมัติ" : "ปฏิเสธ";
  const who = action.author.name ?? action.author.id;
  await ctx.thread.post(`${label}ใบเสนอราคา ${qtNumber} โดย ${who}`);
  return null;
}
