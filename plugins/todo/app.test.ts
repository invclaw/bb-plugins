import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import type { ComponentType } from "react";
import { rpcContract } from "./contract.js";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost",
});
const keys = [
  "window",
  "document",
  "HTMLElement",
  "MutationObserver",
  "navigator",
  "localStorage",
] as const;
const previous = keys.map(
  (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
);
for (const key of keys) {
  Object.defineProperty(globalThis, key, {
    configurable: true,
    value: dom.window[key],
  });
}

const { loadPluginApp, renderSlot } =
  await import("@get-bb/plugin-sdk/testing/app");
const { fireEvent, waitFor, within } = await import("@testing-library/react");

after(() => {
  dom.window.close();
  for (const [key, descriptor] of previous) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

beforeEach(() => {
  dom.window.localStorage.clear();
});

test("the panel reuses external grouping preferences and edits titles", async () => {
  const app = await loadPluginApp(() => import("./app.js"));
  const key = "bb-plugin-todo:view-state:v1";
  dom.window.localStorage.setItem(key, JSON.stringify({ groupByList: false }));
  const slot = renderSlot<
    { subPath: string },
    Pick<typeof rpcContract, "listSnapshot">
  >(
    app.navPanels[0],
    { subPath: "" },
    {
      experimental_rpcContract: { listSnapshot: rpcContract.listSnapshot },
      rpc: {
        listSnapshot: () => ({
          buckets: {
            focus: [
              {
                id: "T-7",
                seq: 7,
                title: "Plan",
                notes: "Keep",
                bucket: "focus",
                proposalReason: null,
                listName: "",
                sectionName: "",
                completedAt: null,
                deletedAt: null,
                sortOrder: 1,
                createdAt: "2026-01-01",
                updatedAt: "2026-01-01",
                threads: [],
                logs: [],
              },
            ],
            later: [],
            waiting: [],
            inbox: [],
          },
          done: [],
          suggestions: [],
          counts: {
            focus: 1,
            later: 0,
            waiting: 0,
            inbox: 0,
            open: 1,
            done: 0,
            suggestions: 0,
          },
          lists: [],
        }),
      },
    },
  );
  try {
    const group = await slot.findByTitle("Group by list");
    assert.equal(group.getAttribute("aria-pressed"), "false");
    fireEvent.click(group);
    assert.equal(
      (JSON.parse(dom.window.localStorage.getItem(key) ?? "null") as {
        groupByList?: boolean;
      })?.groupByList,
      true,
    );
    const title = slot.getByLabelText("New todo title");
    title.focus();
    fireEvent.change(title, { target: { value: "Draft" } });
    assert.equal(document.activeElement, title);
    assert.equal(slot.getByDisplayValue("Draft"), title);
  } finally {
    slot.unmount();
  }
});

test("inbox proposals can be marked done from the panel adjust controls", async () => {
  const app = await loadPluginApp(() => import("./app.js"));
  const completedCalls: Array<{ id: string; completed: boolean }> = [];
  const slot = renderSlot<
    { subPath: string },
    Pick<typeof rpcContract, "listSnapshot" | "setCompleted">
  >(
    app.navPanels[0],
    { subPath: "" },
    {
      experimental_rpcContract: {
        listSnapshot: rpcContract.listSnapshot,
        setCompleted: rpcContract.setCompleted,
      },
      rpc: {
        listSnapshot: () => ({
          buckets: {
            focus: [],
            later: [],
            waiting: [],
            inbox: [
              {
                id: "T-9",
                seq: 9,
                title: "Already finished proposal",
                notes: "",
                bucket: "inbox",
                proposalReason: "Looks completed in latest session",
                listName: "",
                sectionName: "",
                completedAt: null,
                deletedAt: null,
                sortOrder: 0,
                createdAt: "2026-01-01",
                updatedAt: "2026-01-01",
                threads: [],
                logs: [],
              },
            ],
          },
          done: [],
          suggestions: [],
          counts: {
            focus: 0,
            later: 0,
            waiting: 0,
            inbox: 1,
            open: 0,
            done: 0,
            suggestions: 0,
          },
          lists: [],
        }),
        setCompleted: (input) => {
          completedCalls.push({ id: input.id, completed: input.completed });
          return {
            id: input.id,
            seq: 9,
            title: "Already finished proposal",
            notes: "",
            bucket: "inbox",
            proposalReason: "Looks completed in latest session",
            listName: "",
            sectionName: "",
            completedAt: "2026-01-02",
            deletedAt: null,
            sortOrder: 0,
            createdAt: "2026-01-01",
            updatedAt: "2026-01-02",
            threads: [],
            logs: [],
          };
        },
      },
    },
  );
  try {
    fireEvent.click(await slot.findByRole("button", { name: "Adjust" }));
    fireEvent.click(await slot.findByRole("button", { name: "Mark done" }));
    await waitFor(() => {
      assert.deepEqual(completedCalls, [{ id: "T-9", completed: true }]);
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
  } finally {
    slot.unmount();
  }
});

test("the thread tab links, logs and completes todos for its thread", async () => {
  const app = await loadPluginApp(() => import("./app.js"));
  const item = (id: string, title: string, threadIds: string[]) => ({
    id,
    seq: Number(id.slice(2)),
    title,
    notes: "",
    bucket: "focus" as const,
    proposalReason: null,
    listName: "",
    sectionName: "",
    completedAt: null,
    deletedAt: null,
    sortOrder: 1,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    threads: threadIds.map((threadId) => ({
      threadId,
      note: "",
      linkedAt: "2026-01-01",
    })),
    logs: [],
  });
  const calls: Array<[string, unknown]> = [];
  const mine = item("T-1", "Ship the tab", ["thr_here"]);
  const other = item("T-2", "Write the docs", ["thr_other"]);
  const slot = renderSlot<
    { threadId: string; params: null },
    Pick<
      typeof rpcContract,
      "listSnapshot" | "linkThread" | "addLog" | "setCompleted"
    >
  >(
    // The registration list is a union over every tab context.
    app.tabs[0] as unknown as {
      component: ComponentType<{ threadId: string; params: null }>;
    },
    { threadId: "thr_here", params: null },
    {
      experimental_rpcContract: {
        listSnapshot: rpcContract.listSnapshot,
        linkThread: rpcContract.linkThread,
        addLog: rpcContract.addLog,
        setCompleted: rpcContract.setCompleted,
      },
      rpc: {
        listSnapshot: () => ({
          buckets: {
            focus: [mine, other],
            later: [],
            waiting: [],
            inbox: [],
          },
          done: [],
          suggestions: [],
          counts: {
            focus: 2,
            later: 0,
            waiting: 0,
            inbox: 0,
            open: 2,
            done: 0,
            suggestions: 0,
          },
          lists: [],
        }),
        linkThread: (input) => {
          calls.push(["linkThread", input]);
          return other;
        },
        addLog: (input) => {
          calls.push(["addLog", input]);
          return mine;
        },
        setCompleted: (input) => {
          calls.push(["setCompleted", input]);
          return mine;
        },
      },
    },
  );
  try {
    const here = within(
      await slot.findByRole("region", { name: "This thread" }),
    );
    const focus = within(slot.getByRole("region", { name: "Focus" }));
    assert.ok(here.getByText("Ship the tab"));
    assert.equal(here.queryByText("Write the docs"), null);
    assert.equal(focus.queryByText("Ship the tab"), null);

    fireEvent.click(
      focus.getByRole("button", { name: "Link T-2 to this thread" }),
    );
    fireEvent.click(here.getByRole("button", { name: "Log progress" }));
    const input = here.getByLabelText("Progress on T-1");
    fireEvent.change(input, { target: { value: "Tests pass" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => assert.equal(calls.length, 2));
    await waitFor(() =>
      assert.equal(here.queryByLabelText("Progress on T-1"), null),
    );
    fireEvent.click(here.getByRole("checkbox", { name: "Complete T-1" }));
    await waitFor(() => assert.equal(calls.length, 3));
    assert.deepEqual(calls, [
      ["linkThread", { id: "T-2", threadId: "thr_here" }],
      ["addLog", { id: "T-1", text: "Tests pass", threadId: "thr_here" }],
      ["setCompleted", { id: "T-1", completed: true }],
    ]);
    await new Promise((resolve) => setTimeout(resolve, 20));
  } finally {
    slot.unmount();
  }
});
