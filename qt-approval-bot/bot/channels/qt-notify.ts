import { defineChannel, localDevStrict, POST, sharedSecretAuth } from "@grok/agent-sdk/channels";
import { z } from "zod/v4";
import { notifyQtApproval } from "../lib/qt-notify.js";

const bodySchema = z.object({
  qtNumber: z.string().min(1),
  customer: z.string().min(1),
  contact: z.string().min(1),
  amountBeforeVat: z.string().min(1),
  vat: z.string().min(1),
  totalWithVat: z.string().min(1),
  pdfUrl: z.string().url(),
  /** Existing Teams chat / conversation id (preferred). */
  conversationId: z.string().min(1).optional(),
  /** Teams user id (`29:…`) or AAD object id when creating a 1:1 chat. */
  userId: z.string().min(1).optional(),
  conversationType: z.enum(["personal", "groupChat", "channel"]).optional(),
  serviceUrl: z.string().url().optional(),
  tenantId: z.string().min(1).optional(),
});

/**
 * Deterministic HTTP trigger for QT approval cards.
 * POST /v1/channels/qt-notify/notify
 *
 * Local loopback works without a secret. Hosted / remote callers need
 * header `x-qt-notify-secret` matching deployment secret `QT_NOTIFY_SECRET`.
 */
export default defineChannel({
  auth: [
    localDevStrict(),
    sharedSecretAuth({ header: "x-qt-notify-secret", secret: "QT_NOTIFY_SECRET" }),
  ],
  routes: [
    POST("/notify", {
      description: "Send a QT approval Adaptive Card to a Teams user or chat.",
      bodySchema,
      handler: async (_request, { body, host, waitUntil }) => {
        waitUntil(
          (async () => {
            await notifyQtApproval(host, body);
          })(),
        );
        return new Response(null, { status: 202 });
      },
    }),
  ],
});
