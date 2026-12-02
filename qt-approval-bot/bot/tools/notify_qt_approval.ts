import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { notifyQtApproval } from "../lib/qt-notify.js";
import { SAMPLE_QT_APPROVAL } from "../lib/qt-card.js";

export default defineTool({
  description:
    "Proactively send a QT approval Adaptive Card to a Teams conversation or user. Requires Teams credentials.",
  execution: "server",
  effect: "write",
  inputSchema: z
    .object({
      qtNumber: z.string().min(1),
      customer: z.string().min(1),
      contact: z.string().min(1),
      amountBeforeVat: z.string().min(1),
      vat: z.string().min(1),
      totalWithVat: z.string().min(1),
      pdfUrl: z.string().url(),
      conversationId: z
        .string()
        .min(1)
        .optional()
        .describe("Existing Teams chat/conversation id (preferred)."),
      userId: z
        .string()
        .min(1)
        .optional()
        .describe("Teams user id (29:…) or AAD object id when conversationId is unknown."),
      conversationType: z.enum(["personal", "groupChat", "channel"]).optional(),
      serviceUrl: z.string().url().optional(),
      tenantId: z.string().min(1).optional(),
    })
    .refine((value) => value.conversationId !== undefined || value.userId !== undefined, {
      message: "Provide conversationId or userId",
    }),
  dryRunResult: {
    ok: true,
    dryRun: true,
    qtNumber: SAMPLE_QT_APPROVAL.qtNumber,
    note: "Would send the QT Adaptive Card to Teams.",
  },
  async execute(input, ctx) {
    const result = await notifyQtApproval(ctx.host, input);
    return result;
  },
});
