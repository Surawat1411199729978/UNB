import { defineEval } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  description: "Builds the agreed QT Adaptive Card for the sample quotation.",
  async test(t) {
    await t.send(
      'Use build_qt_approval_card for QT6912-05139 with customer "โฟมเทค อินเตอร์เนชั่นแนล".',
    );
    t.succeeded();
    t.calledTool("build_qt_approval_card");
  },
});
