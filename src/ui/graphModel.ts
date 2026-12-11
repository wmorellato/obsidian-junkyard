import { hasAllTags, type Task } from "../domain/task";

/** Graph shape for the Junkyard view: Tags are hubs, each Task links to its Tags. */

export interface GraphNode {
  id: string;
  kind: "tag" | "task";
  label: string;
  /** For tag nodes: how many Tasks carry it. */
  weight: number;
  task?: Task;
  x?: number;
  y?: number;
}

export interface GraphLink {
  source: string | GraphNode;
  target: string | GraphNode;
}

export const tagNodeId = (tag: string) => `tag:${tag}`;
export const taskNodeId = (id: string) => `task:${id}`;

/** Builds nodes and links, reusing previous node objects so positions survive updates. */
export function buildGraph(tasks: readonly Task[], previous: Map<string, GraphNode>) {
  const nodes = new Map<string, GraphNode>();
  const links: GraphLink[] = [];
  const reuse = (n: GraphNode) => {
    const old = previous.get(n.id);
    const node = old ? Object.assign(old, { label: n.label, weight: n.weight, task: n.task }) : n;
    nodes.set(n.id, node);
    return node;
  };

  const counts = new Map<string, number>();
  for (const t of tasks) for (const tag of t.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  for (const [tag, n] of counts) reuse({ id: tagNodeId(tag), kind: "tag", label: `#${tag}`, weight: n });

  for (const t of tasks) {
    const id = taskNodeId(t.id);
    reuse({ id, kind: "task", label: t.title, weight: 1, task: t });
    for (const tag of t.tags) links.push({ source: id, target: tagNodeId(tag) });
  }
  return { nodes: [...nodes.values()], links, byId: nodes };
}

export function matchesSelection(task: Task, selectedTags: readonly string[]): boolean {
  return selectedTags.length === 0 || hasAllTags(task, selectedTags);
}
