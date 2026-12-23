import {
  TODO_FORMAL_BUCKETS,
  type TodoItem,
  type TodoSnapshot,
  type TodoThreadLink,
} from "./contract.js";

/** Narrows a snapshot to what is linked to a thread of one bb project. */
export function filterByProject(
  snapshot: TodoSnapshot,
  projectId: string,
): TodoSnapshot {
  const inProject = (threads: TodoThreadLink[]) =>
    threads.some((link) => link.projectId === projectId);
  const keep = (items: TodoItem[]) =>
    items.filter((item) => inProject(item.threads));
  const buckets = {
    focus: keep(snapshot.buckets.focus),
    later: keep(snapshot.buckets.later),
    waiting: keep(snapshot.buckets.waiting),
    inbox: keep(snapshot.buckets.inbox),
  };
  const formal = TODO_FORMAL_BUCKETS.flatMap((bucket) => buckets[bucket]);
  const formalIds = new Set(formal.map((item) => item.id));
  const suggestions = snapshot.suggestions.filter(
    (suggestion) =>
      formalIds.has(suggestion.itemId) ||
      inProject(suggestion.evidenceThreads),
  );
  const done = keep(snapshot.done);
  return {
    buckets,
    done,
    suggestions,
    counts: {
      focus: buckets.focus.length,
      later: buckets.later.length,
      waiting: buckets.waiting.length,
      inbox: buckets.inbox.length,
      open: formal.length,
      done: done.length,
      suggestions: suggestions.length,
    },
    lists: snapshot.lists.map((list) => ({
      ...list,
      openCount: formal.filter((item) => item.listName === list.name).length,
    })),
  };
}
