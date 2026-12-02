import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { buildQtApprovalCard, SAMPLE_QT_APPROVAL } from "../lib/qt-card.js";

export default defineTool({
  description:
    "Build the Thai QT approval Adaptive Card JSON (preview only; does not send to Teams).",
  execution: "server",
  effect: "read",
  inputSchema: z.object({
    qtNumber: z.string().min(1).default(SAMPLE_QT_APPROVAL.qtNumber),
    customer: z.string().min(1).default(SAMPLE_QT_APPROVAL.customer),
    contact: z.string().min(1).default(SAMPLE_QT_APPROVAL.contact),
    amountBeforeVat: z.string().min(1).default(SAMPLE_QT_APPROVAL.amountBeforeVat),
    vat: z.string().min(1).default(SAMPLE_QT_APPROVAL.vat),
    totalWithVat: z.string().min(1).default(SAMPLE_QT_APPROVAL.totalWithVat),
    pdfUrl: z.string().url().default(SAMPLE_QT_APPROVAL.pdfUrl),
  }),
  async execute(input) {
    const card = buildQtApprovalCard(input);
    const actions = Array.isArray(card.actions) ? card.actions : [];
    return {
      title: "รบกวนเซ็นใบเสนอราคา (QT)",
      badge: "รอเซ็น",
      qtNumber: input.qtNumber,
      hasPdfLink: actions.some(
        (action) =>
          typeof action === "object" &&
          action !== null &&
          "type" in action &&
          (action as { type?: string }).type === "Action.OpenUrl",
      ),
      hasApprove: actions.some(
        (action) =>
          typeof action === "object" &&
          action !== null &&
          "title" in action &&
          (action as { title?: string }).title === "อนุมัติ",
      ),
      hasReject: actions.some(
        (action) =>
          typeof action === "object" &&
          action !== null &&
          "title" in action &&
          (action as { title?: string }).title === "ปฏิเสธ",
      ),
      cardJson: JSON.stringify(card),
    };
  },
});
