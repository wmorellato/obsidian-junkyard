declare module "d3-force-3d" {
  /** Collision force: keeps nodes at least `radius(node)` apart. */
  export function forceCollide<N>(radius: (node: N) => number): (alpha: number) => void;
}
