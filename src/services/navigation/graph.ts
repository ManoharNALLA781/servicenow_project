import type { GraphEdge, GraphNode } from '../../types/campus';
import { distance } from './geometry';

export interface PathResult { nodeIds: string[]; edgeIds: string[]; meters: number }
export interface PathOptions {
  stepFreeOnly?: boolean;
  /** Multipliers applied to edge cost (not to reported distance) — used to find alternatives. */
  penalty?: ReadonlyMap<string, number>;
}

/** Undirected weighted walkable graph with Dijkstra shortest-path search. */
export class WalkGraph {
  private nodeMap = new Map<string, GraphNode>();
  private edgeMap = new Map<string, GraphEdge>();
  private adj = new Map<string, { edge: GraphEdge; to: string }[]>();

  constructor(nodes: GraphNode[], edges: GraphEdge[], readonly metersPerUnit: number) {
    nodes.forEach((n) => { this.nodeMap.set(n.id, n); this.adj.set(n.id, []); });
    edges.forEach((ed) => {
      if (!this.nodeMap.has(ed.from) || !this.nodeMap.has(ed.to)) throw new Error(`Edge ${ed.id} references an unknown node`);
      this.edgeMap.set(ed.id, ed);
      this.adj.get(ed.from)!.push({ edge: ed, to: ed.to });
      this.adj.get(ed.to)!.push({ edge: ed, to: ed.from });
    });
  }

  node(id: string): GraphNode { const n = this.nodeMap.get(id); if (!n) throw new Error(`Unknown node ${id}`); return n; }
  edge(id: string): GraphEdge { const ed = this.edgeMap.get(id); if (!ed) throw new Error(`Unknown edge ${id}`); return ed; }
  hasNode(id: string) { return this.nodeMap.has(id); }
  allEdges() { return [...this.edgeMap.values()]; }
  edgeMeters(ed: GraphEdge) { return distance(this.node(ed.from), this.node(ed.to)) * this.metersPerUnit; }

  isConnected(): boolean {
    const ids = [...this.nodeMap.keys()];
    if (!ids.length) return true;
    const seen = new Set([ids[0]]); const stack = [ids[0]];
    while (stack.length) for (const { to } of this.adj.get(stack.pop()!)!) if (!seen.has(to)) { seen.add(to); stack.push(to); }
    return seen.size === ids.length;
  }

  shortestPath(from: string, to: string, opts: PathOptions = {}): PathResult | null {
    if (!this.nodeMap.has(from) || !this.nodeMap.has(to)) return null;
    const cost = new Map<string, number>([[from, 0]]);
    const prev = new Map<string, { node: string; edge: string }>();
    const done = new Set<string>();
    for (;;) {
      let cur: string | null = null; let best = Infinity;
      for (const [id, c] of cost) if (!done.has(id) && c < best) { best = c; cur = id; }
      if (cur === null) return null;
      if (cur === to) break;
      done.add(cur);
      for (const { edge, to: nxt } of this.adj.get(cur)!) {
        if (done.has(nxt) || (opts.stepFreeOnly && !edge.stepFree)) continue;
        const c = best + this.edgeMeters(edge) * (opts.penalty?.get(edge.id) ?? 1);
        if (c < (cost.get(nxt) ?? Infinity)) { cost.set(nxt, c); prev.set(nxt, { node: cur, edge: edge.id }); }
      }
    }
    const nodeIds = [to]; const edgeIds: string[] = [];
    for (let n = to; n !== from;) { const p = prev.get(n)!; edgeIds.unshift(p.edge); nodeIds.unshift(p.node); n = p.node; }
    return { nodeIds, edgeIds, meters: edgeIds.reduce((s, id) => s + this.edgeMeters(this.edge(id)), 0) };
  }
}
