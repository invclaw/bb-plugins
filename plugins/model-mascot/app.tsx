import {
  definePluginApp,
  experimental_THREAD_INFO_SECTION_GROUPS as SECTION_GROUPS,
} from "@get-bb/plugin-sdk/app";
import { MascotSettingsPreview } from "./gallery.js";
import { HOMEPAGE_SLOT_ID, mountHomepageLayout, NewThreadMascotHero } from "./homepage.js";
import { t } from "./i18n.js";
import { ThreadMascotHeaderPill } from "./thread-header.js";
import { ThreadMascotInfo, ThreadMascotRailItem } from "./thread-info.js";
import "./app.css";

export default definePluginApp((app) => {
  app.contentScripts.register({
    id: "mascot-homepage-layout",
    mount: mountHomepageLayout,
  });

  app.slots.homepageSection({
    id: HOMEPAGE_SLOT_ID,
    title: t("home"),
    component: NewThreadMascotHero,
  });

  app.slots.experimental_threadHeaderTitle?.({
    id: "mascot-header-pill",
    component: ThreadMascotHeaderPill,
  });

  app.slots.experimental_threadInfoSection?.({
    id: "thread-mascot-profile",
    group: SECTION_GROUPS.related,
    order: 5,
    component: ({ threadId }) => <ThreadMascotInfo threadId={threadId} drawer />,
  });

  app.slots.experimental_threadContextItem({
    id: "thread-mascot",
    title: t("mascot"),
    group: SECTION_GROUPS.related,
    order: 90,
    card: {
      section: ThreadMascotInfo,
    },
  });

  app.slots.experimental_threadRail({
    id: "mascot-rail",
    order: 90,
    component: ThreadMascotRailItem,
  });

  app.slots.settingsSection({
    id: "mascot-gallery",
    component: MascotSettingsPreview,
  });
});
