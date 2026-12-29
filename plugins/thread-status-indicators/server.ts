import type { BbPluginApi } from "@get-bb/plugin-sdk";

export default function plugin(bb: BbPluginApi) {
  bb.settings.define({
    showUnreadWorking: {
      type: "boolean",
      label: "Show envelope ring when a working thread has unread replies",
      default: true,
    },
    showChildWorking: {
      type: "boolean",
      label: "Show child-working indicator on collapsed parent rows",
      default: true,
    },
  });
}
