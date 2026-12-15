declare module "d3-force-3d" {
  /** Collision force: keeps nodes at least `radius(node)` apart. */
  export function forceCollide<N>(radius: (node: N) => number): (alpha: number) => void;
  /** A force that pulls nodes toward a coordinate; `strength` sets how hard (0–1). */
  interface PositionForce {
    (alpha: number): void;
    strength(s: number): PositionForce;
  }
  export function forceX(x?: number): PositionForce;
  export function forceY(y?: number): PositionForce;
}
