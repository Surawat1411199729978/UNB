/** QT approval payload shown on the Teams Adaptive Card (no product line items). */
export type QtApprovalPayload = {
  qtNumber: string;
  customer: string;
  contact: string;
  amountBeforeVat: string;
  vat: string;
  totalWithVat: string;
  /** HTTPS URL the approver can open to view/download the QT PDF. */
  pdfUrl: string;
};

export type QtDecision = "approve" | "reject";

export const QT_CARD_ACTION = "qt.approval" as const;

export type QtCardActionData = {
  action: typeof QT_CARD_ACTION;
  qtNumber: string;
  decision: QtDecision;
};

export type QtPendingCard = {
  qtNumber: string;
  serviceUrl: string;
  conversationId: string;
  conversationType: "personal" | "groupChat" | "channel";
  tenantId?: string;
  activityId: string;
  sentAt: string;
};

export type QtDecisionRecord = {
  qtNumber: string;
  decision: QtDecision;
  decidedById: string;
  decidedByName?: string;
  decidedAt: string;
  activityId?: string;
};

export function qtPendingKey(qtNumber: string): string {
  return `qt:pending:${qtNumber}`;
}

export function qtDecisionKey(qtNumber: string): string {
  return `qt:decision:${qtNumber}`;
}

export function isQtCardActionData(value: Record<string, unknown>): value is QtCardActionData {
  return (
    value.action === QT_CARD_ACTION &&
    typeof value.qtNumber === "string" &&
    value.qtNumber.length > 0 &&
    (value.decision === "approve" || value.decision === "reject")
  );
}
