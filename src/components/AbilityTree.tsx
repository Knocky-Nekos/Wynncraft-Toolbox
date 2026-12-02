// src/components/AbilityTree.tsx
// Pixel-accurate Wynnbuilder tree. Selection is owned by the engine; a short
// optimistic overlay makes clicks feel instant and ALWAYS reconciles.
import { createSignal, createMemo, createEffect, onMount, onCleanup, untrack } from 'solid-js';
import { globalState } from '../store/itemStore';

const CLASS_MAP: Record<string, string> = {
  bow: 'Archer', spear: 'Warrior', wand: 'Mage', dagger: 'Assassin', relik: 'Shaman'
};

const NODE_TILE = 32;
const CONN_TILE = 18;

const NODE_ATLAS: Record<string, number> = {
  node_0: 0, node_1: 1, node_2: 2, node_3: 4, node_4: 3,
  node_archer: 5, node_warrior: 6, node_mage: 7, node_assassin: 8, node_shaman: 9
};

const CONN_ATLAS: Record<string, Record<string, [number, number]>> = {
  '1100': { '0000': [0, 0], '1100': [1, 0] },
  '1010': { '0000': [2, 0], '1010': [3, 0] },
  '0110': { '0000': [4, 0], '0110': [5, 0] },
  '1001': { '0000': [6, 0], '1001': [7, 0] },
  '0101': { '0000': [8, 0], '0101': [9, 0] },
  '0011': { '0000': [10, 0], '0011': [11, 0] },
  '1101': { '0000': [0, 1], '1101': [1, 1], '1100': [2, 1], '1001': [3, 1], '0101': [4, 1] },
  '0111': { '0000': [5, 1], '0111': [6, 1], '0110': [7, 1], '0101': [8, 1], '0011': [9, 1] },
  '1110': { '0000': [0, 2], '1110': [1, 2], '1100': [2, 2], '1010': [3, 2], '0110': [4, 2] },
  '1011': { '0000': [5, 2], '1011': [6, 2], '1010': [7, 2], '1001': [8, 2], '0011': [9, 2] },
  '1111': {
    '0000': [0, 3], '1111': [1, 3], '1110': [2, 3], '1101': [3, 3], '1100': [4, 3],
    '1011': [5, 3], '1010': [6, 3], '1001': [7, 3], '0111': [8, 3], '0110': [9, 3],
    '0101': [10, 3], '0011': [11, 3]
  }
};

const AP_TABLE = [
  0, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8, 8, 9, 9, 10, 11, 11, 12, 12, 13, 14, 14,
  15, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 20, 21, 21, 22, 22, 23, 23, 23, 24, 24,
  25, 25, 26, 26, 27, 27, 28, 28, 29, 29, 30, 30, 31, 31, 32, 32, 33, 33, 34, 34, 34,
  35, 35, 35, 36, 36, 36, 37, 37, 37, 38, 38, 38, 38, 39, 39, 39, 39, 40, 40, 40, 40,
  41, 41, 41, 41, 42, 42, 42, 42, 43, 43, 43, 43, 44, 44, 44, 44, 45, 45, 45, 46, 46,
  46, 47, 47, 47, 48, 48, 48, 49, 49, 49, 49, 50, 50
];

const NODE_COLOR: Record<string, string> = {
  node_0: '#ffffff', node_1: '#ffff55', node_2: '#ff55ff', node_3: '#ff5555', node_4: '#55ffff',
  node_archer: '#55ff55', node_warrior: '#55ff55', node_mage: '#55ff55',
  node_assassin: '#55ff55', node_shaman: '#55ff55'
};

type Conn = {
  connections: [number, number, number, number];
  highlight: [number, number, number, number];
  type: string;
};

let spriteCache: { nodes: HTMLImageElement | null; conns: HTMLImageElement | null } | null = null;
let spritePromise: Promise<{ nodes: HTMLImageElement | null; conns: HTMLImageElement | null }> | null = null;

function loadOne(paths: string[]): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    let i = 0;
    const attempt = () => {
      if (i >= paths.length) { resolve(null); return; }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => { i++; attempt(); };
      img.src = paths[i];
    };
    attempt();
  });
}

function loadSprites() {
  if (spriteCache) return Promise.resolve(spriteCache);
  if (spritePromise) return spritePromise;
  spritePromise = (async () => {
    const [nodes, conns] = await Promise.all([
      loadOne(['./wb/media/atree/icons.png', 'https://wynnbuilder.github.io/media/atree/icons.png']),
      loadOne(['./wb/media/atree/connectors.png', 'https://wynnbuilder.github.io/media/atree/connectors.png'])
    ]);
    spriteCache = { nodes, conns };
    return spriteCache;
  })();
  return spritePromise;
}

const sameSet = (a: number[], b: number[]) => {
  if (a.length !== b.length) return false;
  const s = new Set(a);
  return b.every(v => s.has(v));
};

export default function AbilityTree(props: {
  classType: string;
  activeIds: number[];
  onChange: (ids: number[]) => void;
  onHover: (node: any) => void;
  level?: number;
  resetKey?: number;
}) {
  let wrap!: HTMLDivElement;
  let canvas!: HTMLCanvasElement;

  const [cell, setCell] = createSignal(46);
  const [sprites, setSprites] = createSignal<{ nodes: HTMLImageElement | null; conns: HTMLImageElement | null } | null>(null);
  const [overlay, setOverlay] = createSignal<number[] | null>(null);
  const [hoverId, setHoverId] = createSignal<number | null>(null);
  let overlayTimer: any = null;

  const engineIds = () => props.activeIds || [];
  const shown = () => overlay() ?? engineIds();

  const dropOverlay = () => { clearTimeout(overlayTimer); overlayTimer = null; setOverlay(null); };

  // External resets (Clear Tree, Reset, Import) take effect immediately.
  createEffect(() => { props.resetKey; dropOverlay(); });

  // Reconcile as soon as the engine agrees, and always by timer regardless.
  createEffect(() => {
    const incoming = engineIds();
    const ov = untrack(overlay);
    if (ov && sameSet(ov, incoming)) dropOverlay();
  });

  const commit = (ids: number[]) => {
    setOverlay(ids);
    clearTimeout(overlayTimer);
    overlayTimer = setTimeout(() => { overlayTimer = null; setOverlay(null); }, 900);
    props.onChange(ids);
  };

  const nodes = createMemo<any[]>(() => {
    const cls = CLASS_MAP[String(props.classType || 'bow').toLowerCase()] || 'Archer';
    const arr = (globalState.atree as any)[cls];
    return Array.isArray(arr) ? arr.filter((n: any) => n && typeof n.id === 'number') : [];
  });

  const byId = createMemo(() => {
    const m = new Map<number, any>();
    for (const n of nodes()) m.set(n.id, n);
    return m;
  });

  const drawable = createMemo(() => nodes().filter((n: any) => n.display && typeof n.display.row === 'number'));
  const maxRow = createMemo(() => drawable().reduce((m: number, n: any) => Math.max(m, n.display.row), 0));
  const nodeCells = createMemo(() => new Set(drawable().map((n: any) => `${n.display.row},${n.display.col}`)));

  const geom = createMemo(() => {
    const C = cell();
    const pad = Math.round(C * 0.62);
    return { padX: pad, padY: pad, W: 9 * C + pad * 2, H: (maxRow() + 1) * C + pad * 2 };
  });

  const apCap = createMemo(() => {
    const lv = Math.max(0, Math.min(Number(props.level ?? 121) || 121, AP_TABLE.length - 1));
    return AP_TABLE[lv] ?? 50;
  });

  const canActivate = (node: any, reachable: Set<number>, arch: Record<string, number>, apLeft: number): boolean => {
    const parents: number[] = node.parents || [];
    if (parents.length === 0) return true;
    for (const d of node.dependencies || []) if (!reachable.has(d)) return false;
    for (const b of node.blockers || []) if (reachable.has(b)) return false;
    let ok = false;
    for (const p of parents) if (reachable.has(p)) { ok = true; break; }
    if (!ok) return false;
    if (node.archetype_req) {
      const reqArch = node.req_archetype || node.archetype;
      if ((arch[reqArch] || 0) < node.archetype_req) return false;
    }
    if ((node.cost || 0) > apLeft) return false;
    return true;
  };

  const treeState = createMemo(() => {
    const active = new Set(shown());
    const reachable = new Set<number>();
    const arch: Record<string, number> = {};
    let ap = 0;
    let queue = nodes().filter((n: any) => active.has(n.id));
    while (queue.length) {
      const failed: any[] = [];
      for (const n of queue) {
        if (reachable.has(n.id)) continue;
        if (!canActivate(n, reachable, arch, Infinity)) { failed.push(n); continue; }
        if (n.archetype) arch[n.archetype] = (arch[n.archetype] || 0) + 1;
        ap += n.cost || 0;
        reachable.add(n.id);
      }
      if (failed.length === queue.length) break;
      queue = failed;
    }
    const oneStep = new Set<number>();
    const left = Math.max(0, apCap() - ap);
    for (const n of nodes()) {
      if (active.has(n.id)) continue;
      if (canActivate(n, reachable, arch, left)) oneStep.add(n.id);
    }
    return { active, reachable, oneStep, arch, ap };
  });

  const conns = createMemo(() => {
    const map = byId();
    const out = new Map<string, Conn>();
    const edges: { child: any; parent: any; coords: string[] }[] = [];

    const add = (coord: string, c: [number, number, number, number]) => {
      const cur = out.get(coord);
      if (cur) {
        cur.connections[0] += c[0]; cur.connections[1] += c[1];
        cur.connections[2] += c[2]; cur.connections[3] += c[3];
      } else {
        out.set(coord, { connections: [...c] as any, highlight: [0, 0, 0, 0], type: '' });
      }
    };

    for (const node of drawable()) {
      for (const pid of node.parents || []) {
        const parent = map.get(pid);
        if (!parent || !parent.display) continue;
        const coords: string[] = [];
        const pr = parent.display.row, pc = parent.display.col;
        const nr = node.display.row, nc = node.display.col;
        for (let i = nr - 1; i > pr; i--) { const coord = `${i},${nc}`; coords.push(coord); add(coord, [0, 0, 1, 1]); }
        const lo = Math.min(pc, nc), hi = Math.max(pc, nc);
        for (let i = lo + 1; i < hi; i++) { const coord = `${pr},${i}`; coords.push(coord); add(coord, [1, 1, 0, 0]); }
        if (pr !== nr && pc !== nc) {
          const coord = `${pr},${nc}`;
          const c: [number, number, number, number] = [0, 0, 0, 1];
          if (pc > nc) c[1] = 1; else c[0] = 1;
          coords.push(coord); add(coord, c);
        }
        edges.push({ child: node, parent, coords });
      }
    }

    for (const conn of out.values()) conn.type = conn.connections.map(v => (v === 0 ? '0' : '1')).join('');

    const { active } = treeState();
    for (const e of edges) {
      if (!active.has(e.child.id) || !active.has(e.parent.id)) continue;
      const pr = e.parent.display.row, pc = e.parent.display.col;
      const nc = e.child.display.col;
      const childSide = pc > nc ? 0 : 1;
      const parentSide = 1 - childSide;
      for (const coord of e.coords) {
        const conn = out.get(coord);
        if (!conn) continue;
        const ones = conn.type.split('').filter(x => x === '1').length;
        const [r, c] = coord.split(',').map(Number);
        if (ones > 2) {
          if (r === pr) conn.highlight[parentSide] += 1; else conn.highlight[2] += 1;
          if (c === nc) conn.highlight[3] += 1; else conn.highlight[childSide] += 1;
        } else {
          conn.highlight[0] += 1;
        }
      }
    }
    return out;
  });

  const connPos = (conn: Conn): [number, number] | null => {
    const table = CONN_ATLAS[conn.type];
    if (!table) return null;
    const ones = conn.type.split('').filter(x => x === '1').length;
    const key = ones > 2
      ? conn.highlight.map(v => (v === 0 ? '0' : '1')).join('')
      : (conn.highlight[0] > 0 ? conn.type : '0000');
    return table[key] || table['0000'] || null;
  };

  const nodeState = (n: any): number => {
    const s = treeState();
    if (s.active.has(n.id)) return 2;
    if (s.oneStep.has(n.id)) return 1;
    return 0;
  };

  const draw = () => {
    if (!canvas) return;
    const g = geom();
    const C = cell();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(g.W * dpr));
    canvas.height = Math.max(1, Math.round(g.H * dpr));
    canvas.style.width = g.W + 'px';
    canvas.style.height = g.H + 'px';
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, g.W, g.H);

    const cx = (col: number) => g.padX + col * C + C / 2;
    const cy = (row: number) => g.padY + row * C + C / 2;
    const sp = sprites();
    const cells = nodeCells();

    if (sp?.conns) {
      const size = C * 1.125;
      for (const [coord, conn] of conns()) {
        if (cells.has(coord)) continue;
        const pos = connPos(conn);
        if (!pos) continue;
        const [r, c] = coord.split(',').map(Number);
        ctx.drawImage(sp.conns, pos[0] * CONN_TILE, pos[1] * CONN_TILE, CONN_TILE, CONN_TILE,
          cx(c) - size / 2, cy(r) - size / 2, size, size);
      }
    } else {
      const lit = treeState().active;
      for (const node of drawable()) {
        for (const pid of node.parents || []) {
          const p = byId().get(pid);
          if (!p?.display) continue;
          const x1 = cx(p.display.col), y1 = cy(p.display.row);
          const x2 = cx(node.display.col), y2 = cy(node.display.row);
          const midY = (y1 + y2) / 2;
          ctx.beginPath();
          ctx.moveTo(x1, y1); ctx.lineTo(x1, midY); ctx.lineTo(x2, midY); ctx.lineTo(x2, y2);
          const on = lit.has(p.id) && lit.has(node.id);
          ctx.strokeStyle = on ? '#55ffff' : '#3a3a3a';
          ctx.lineWidth = on ? 3 : 2;
          ctx.stroke();
        }
      }
    }

    const size = C * 2;
    for (const n of drawable()) {
      const x = cx(n.display.col), y = cy(n.display.row);
      const st = nodeState(n);
      if (sp?.nodes) {
        const ax = NODE_ATLAS[n.display.icon] ?? 0;
        ctx.drawImage(sp.nodes, ax * NODE_TILE, st * NODE_TILE, NODE_TILE, NODE_TILE,
          x - size / 2, y - size / 2, size, size);
      } else {
        const col = NODE_COLOR[n.display.icon] || '#aaaaaa';
        const r = C * 0.38;
        ctx.beginPath();
        ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y);
        ctx.closePath();
        ctx.fillStyle = st === 2 ? col : '#181a1b';
        ctx.fill();
        ctx.strokeStyle = st === 0 ? '#3a3a3a' : col;
        ctx.lineWidth = st === 2 ? 3 : 2;
        ctx.stroke();
        ctx.fillStyle = st === 2 ? '#000' : (st === 1 ? '#fff' : '#555');
        ctx.font = `bold ${Math.round(C * 0.24)}px WynncraftFont, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${n.cost || 0}`, x, y + 1);
      }
    }

    const hid = hoverId();
    if (hid !== null) {
      const n = byId().get(hid);
      if (n?.display) {
        const x = g.padX + n.display.col * C;
        const y = g.padY + n.display.row * C;
        ctx.strokeStyle = 'rgba(85,255,255,0.85)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, C - 2, C - 2);
      }
    }
  };

  createEffect(() => { draw(); });

  const hitTest = (ev: MouseEvent): any | null => {
    const rect = canvas.getBoundingClientRect();
    const g = geom();
    const C = cell();
    const x = ev.clientX - rect.left - g.padX;
    const y = ev.clientY - rect.top - g.padY;
    if (x < 0 || y < 0) return null;
    const col = Math.floor(x / C), row = Math.floor(y / C);
    if (col < 0 || col > 8 || row < 0) return null;
    return drawable().find((n: any) => n.display.row === row && n.display.col === col) || null;
  };

  const handleMove = (e: MouseEvent) => {
    const n = hitTest(e);
    const id = n ? n.id : null;
    if (id !== hoverId()) setHoverId(id);
    canvas.style.cursor = n ? 'pointer' : 'default';
    if (!n) return;
    const map = byId();
    const s = treeState();
    props.onHover({
      ...n,
      depNames: (n.dependencies || []).map((d: number) => map.get(d)?.display_name).filter(Boolean),
      blockNames: (n.blockers || []).map((b: number) => map.get(b)?.display_name).filter(Boolean),
      archReq: n.archetype_req || 0,
      archName: n.archetype || '',
      archReqMet: (s.arch[n.req_archetype || n.archetype] || 0) >= (n.archetype_req || 0),
      selected: s.active.has(n.id)
    });
  };

  const handleLeave = () => { setHoverId(null); };

  const handleClick = (e: MouseEvent) => {
    const n = hitTest(e);
    if (!n) return;
    const map = byId();
    const cur = new Set(shown());
    if (cur.has(n.id)) {
      cur.delete(n.id);
      let changed = true;
      while (changed) {
        changed = false;
        const arch: Record<string, number> = {};
        for (const id of cur) {
          const nn = map.get(id);
          if (nn?.archetype) arch[nn.archetype] = (arch[nn.archetype] || 0) + 1;
        }
        for (const id of Array.from(cur)) {
          const nn = map.get(id);
          if (!nn) continue;
          const parents: number[] = nn.parents || [];
          const orphanParent = parents.length > 0 && !parents.some(p => cur.has(p));
          const orphanDep = (nn.dependencies || []).some((d: number) => !cur.has(d));
          const mine = nn.archetype ? 1 : 0;
          const avail = (arch[nn.archetype] || 0) - mine;
          const orphanArch = nn.archetype_req && avail < nn.archetype_req;
          if (orphanParent || orphanDep || orphanArch) { cur.delete(id); changed = true; }
        }
      }
    } else {
      if (!treeState().oneStep.has(n.id)) return;
      cur.add(n.id);
    }
    commit(Array.from(cur));
  };

  onMount(() => {
    loadSprites().then(s => setSprites(s));
    const measure = () => {
      const w = wrap?.clientWidth || 420;
      setCell(Math.max(30, Math.min(58, Math.floor((w - 24) / 9.6))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (wrap) ro.observe(wrap);
    onCleanup(() => { ro.disconnect(); clearTimeout(overlayTimer); });
  });

  return (
    <div class="relative w-full h-full bg-[#0f1115]">
      <style>{`
        .atree-scroll::-webkit-scrollbar{width:8px;height:8px}
        .atree-scroll::-webkit-scrollbar-track{background:#16181a;border-radius:4px}
        .atree-scroll::-webkit-scrollbar-thumb{background:#3a3a3a;border-radius:4px}
        .atree-scroll::-webkit-scrollbar-thumb:hover{background:#555}
      `}</style>
      <div
        ref={wrap}
        class="w-full h-full overflow-y-auto overflow-x-hidden atree-scroll"
        style={{
          'background-image': 'radial-gradient(#1e2126 1px, transparent 1px)',
          'background-size': '20px 20px',
          'background-position': 'center'
        }}
      >
        <canvas
          ref={canvas}
          onMouseMove={handleMove}
          onMouseLeave={handleLeave}
          onClick={handleClick}
          style={{ display: 'block', margin: '0 auto', 'image-rendering': 'pixelated' }}
        />
        {drawable().length === 0 && (
          <div class="absolute inset-0 flex items-center justify-center text-slate-600 text-xs font-bold uppercase tracking-widest">
            Loading ability tree…
          </div>
        )}
      </div>
    </div>
  );
}