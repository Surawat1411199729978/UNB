import type { TeamsOutboundActivity } from "@grok/agent-sdk/channels/teams";
import {
  QT_CARD_ACTION,
  type QtApprovalPayload,
  type QtDecision,
  type QtDecisionRecord,
} from "./qt-types.js";

const ADAPTIVE_CARD_CONTENT_TYPE = "application/vnd.microsoft.card.adaptive";

/** Build the agreed Thai QT approval Adaptive Card (no product line items). */
export function buildQtApprovalCard(payload: QtApprovalPayload): Record<string, unknown> {
  const submit = (decision: QtDecision) => ({
    action: QT_CARD_ACTION,
    qtNumber: payload.qtNumber,
    decision,
  });

  return {
    type: "AdaptiveCard",
    $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
    version: "1.5",
    body: [
      {
        type: "ColumnSet",
        columns: [
          {
            type: "Column",
            width: "stretch",
            items: [
              {
                type: "TextBlock",
                text: "รบกวนเซ็นใบเสนอราคา (QT)",
                weight: "Bolder",
                size: "Large",
                wrap: true,
              },
            ],
          },
          {
            type: "Column",
            width: "auto",
            verticalContentAlignment: "Center",
            items: [
              {
                type: "TextBlock",
                text: "รอเซ็น",
                weight: "Bolder",
                color: "Warning",
                wrap: true,
              },
            ],
          },
        ],
      },
      {
        type: "FactSet",
        facts: [
          { title: "เลขที่ QT", value: payload.qtNumber },
          { title: "ลูกค้า", value: payload.customer },
          { title: "ผู้ติดต่อ", value: payload.contact },
          { title: "ยอดก่อน VAT", value: payload.amountBeforeVat },
          { title: "VAT", value: payload.vat },
          { title: "รวม VAT", value: payload.totalWithVat },
        ],
      },
      {
        type: "TextBlock",
        text: `[เปิดไฟล์ PDF](${payload.pdfUrl})`,
        wrap: true,
      },
    ],
    actions: [
      {
        type: "Action.OpenUrl",
        title: "ดู PDF",
        url: payload.pdfUrl,
      },
      {
        type: "Action.Submit",
        title: "อนุมัติ",
        style: "positive",
        data: submit("approve"),
      },
      {
        type: "Action.Submit",
        title: "ปฏิเสธ",
        style: "destructive",
        data: submit("reject"),
      },
    ],
  };
}

export function qtApprovalCardActivity(payload: QtApprovalPayload): TeamsOutboundActivity {
  return {
    type: "message",
    attachments: [
      {
        contentType: ADAPTIVE_CARD_CONTENT_TYPE,
        content: buildQtApprovalCard(payload),
      },
    ],
  };
}

/** Replace the live card after Approve/Reject so buttons cannot be clicked again. */
export function qtResolvedCardActivity(record: QtDecisionRecord): TeamsOutboundActivity {
  const verdict = record.decision === "approve" ? "อนุมัติแล้ว" : "ปฏิเสธแล้ว";
  const by = record.decidedByName ?? record.decidedById;
  return {
    type: "message",
    attachments: [
      {
        contentType: ADAPTIVE_CARD_CONTENT_TYPE,
        content: {
          type: "AdaptiveCard",
          $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
          version: "1.5",
          body: [
            {
              type: "TextBlock",
              text: `ใบเสนอราคา ${record.qtNumber}`,
              weight: "Bolder",
              size: "Large",
              wrap: true,
            },
            {
              type: "TextBlock",
              text: `${verdict} โดย ${by}`,
              color: record.decision === "approve" ? "Good" : "Attention",
              wrap: true,
            },
            {
              type: "TextBlock",
              text: record.decidedAt,
              isSubtle: true,
              wrap: true,
            },
          ],
          actions: [],
        },
      },
    ],
  };
}

/** Sample QT fields from the agreed reference (QT6912-05139). */
export const SAMPLE_QT_APPROVAL: QtApprovalPayload = {
  qtNumber: "QT6912-05139",
  customer: "โฟมเทค อินเตอร์เนชั่นแนล",
  contact: "(ระบุผู้ติดต่อ)",
  amountBeforeVat: "(ระบุยอดก่อน VAT)",
  vat: "(ระบุ VAT)",
  totalWithVat: "(ระบุรวม VAT)",
  pdfUrl: "https://example.com/QT6912-05139.pdf",
};
