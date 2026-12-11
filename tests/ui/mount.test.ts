// @vitest-environment jsdom
import { flushSync, mount, unmount } from "svelte";
import { get, writable } from "svelte/store";
import { beforeAll, describe, expect, it } from "vitest";
import Lanes from "../../src/ui/components/Lanes.svelte";
import Timeline from "../../src/ui/components/Timeline.svelte";
import type { JunkyardContext } from "../../src/ui/context";
import { harness } from "../app/harness";
import { task } from "../domain/factory";

beforeAll(() => {
  // Obsidian adds `empty()` to every element.
  Object.defineProperty(HTMLElement.prototype, "empty", {
    value(this: HTMLElement) {
      this.innerHTML = "";
    },
  });
});

function context(today: string) {
  const h = harness([
    task({ id: "a", title: "Alpha", status: "lane", lane: today, tags: ["be"] }),
    task({ id: "b", title: "Bravo", tags: ["ui"] }),
  ]);
  const tasks = writable(h.repo.all());
  h.repo.onChange(() => tasks.set(h.repo.all()));
  const settings = writable((h.planning as unknown as { settings: () => unknown }).settings());
  const noop = () => {};
  const ctx = {
    app: {},
    tasks,
    settings,
    taskService: h.taskService,
    planning: h.planning,
    timeline: h.timeline,
    today: () => today,
    updateSettings: async () => {},
    openNote: noop,
    newTask: noop,
    editTask: noop,
    pullDialog: noop,
    colorDialog: noop,
    openTimeline: noop,
    openLanes: noop,
    notify: noop,
  } as unknown as JunkyardContext;
  return { ctx, h, tasks };
}

describe("views mount", () => {
  it("Lanes shows the week and the cards", () => {
    const today = "2026-01-12";
    const { ctx } = context(today);
    const target = document.createElement("div");
    const app = mount(Lanes, { target, props: { ctx, date: writable(today) } });
    flushSync();
    expect(target.querySelectorAll(".jy-lane")).toHaveLength(7);
    expect(target.textContent).toContain("Alpha");
    expect(target.textContent).toContain("Bravo");
    unmount(app);
  });

  it("Timeline renders scheduled blocks", async () => {
    const today = "2026-01-12";
    const { ctx, h } = context(today);
    await h.timeline.send(today);
    const target = document.createElement("div");
    const app = mount(Timeline, { target, props: { ctx, date: writable(today) } });
    flushSync();
    expect(target.querySelector(".jy-block")?.textContent).toContain("Alpha");
    unmount(app);
  });

  it("keeps settings readable", () => {
    expect(get(context("2026-01-12").ctx.settings)).toBeTruthy();
  });
});
