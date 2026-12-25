/* More picture kinds for the low-level design sites, loaded after engine.js:
   uml       class and object diagrams      state    state machines
   activity  steps, decisions, fork, lanes  usecase  who may do what
   useq      UML sequence diagrams (activation bars, alt / loop / opt frames)
   One small engine draws the first three: boxes on a grid, lines found by a search that never crosses a box, then a place for every label.
   If a label finds no free place, the boxes move a little further apart and everything is drawn again. */
(function () {
  "use strict";
  const S = window.SDE, { tw, txt, box, wrap, wide, esc, svg, r1, NF, EF, SF, BF } = S, HF = "600 15px Inter", G = 12;
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], OPP = [2, 3, 0, 1], up = (v, m) => Math.ceil(v / m) * m;
  const SYM = { tri: 14, dia: 20, odia: 20, arr: 0, head: 3 };

  /* ---------- 1. where the boxes stand ---------- */
  function solve(idx, need) { // idx: whole numbers used; need: [[from, to, distance]] -> position of any (also fractional) number
    const lo = Math.floor(Math.min(...idx)), hi = Math.ceil(Math.max(...idx)), D = Array(Math.max(1, hi - lo)).fill(0);
    const w = (a, b) => D.map((_, i) => Math.max(0, Math.min(b, lo + i + 1) - Math.max(a, lo + i)));
    for (let it = 0; it < 200; it++) {
      let moved = false;
      need.forEach(([a, b, d]) => { const ws = w(a, b), have = ws.reduce((s, x, i) => s + x * D[i], 0); if (have < d - 0.01) { const q = ws.reduce((s, x) => s + x * x, 0) || 1; ws.forEach((x, i) => { D[i] += ((d - have) * x) / q; }); moved = true; } });
      if (!moved) break;
    }
    const at = [0]; D.forEach((d, i) => at.push(at[i] + d));
    return (v) => { const i = Math.min(Math.floor(v) - lo, D.length - 1), f = v - lo - i; return at[i] + f * D[i]; };
  }

  function attempt(N, E, o, ex, ey) {
    const K = {}; N.forEach((n) => { K[n.k] = n; });
    const rows = [...new Set(N.filter((n) => n.r % 1 === 0).map((n) => n.r))].sort((a, b) => a - b), rowH = {}; rows.forEach((r) => { rowH[r] = Math.max(...N.filter((n) => n.r === r).map((n) => n.h)); });
    const zoneTop = {}, zoneL = {}, zoneR = {}; (o.zones || []).forEach((z) => { zoneTop[z.r0] = 30; zoneL[z.c0] = 18; zoneR[z.c1] = 18; });
    const loopX = {}, loopY = {}; E.forEach((e) => { if (e.a === e.b) { loopX[K[e.a].k] = e.lw + 40; loopY[K[e.a].k] = e.lh + 30; } });
    const cx = [], cy = [];
    N.forEach((a) => N.forEach((b) => {
      if (a === b || !(a.c < b.c)) return; const la = (o.lanes || []).findIndex((l) => a.c >= l.c0 && a.c <= l.c1), lb = (o.lanes || []).findIndex((l) => b.c >= l.c0 && b.c <= l.c1);
      if (la >= 0 && lb > la && !a.bar && !b.bar) cx.push([a.c, b.c, a.w / 2 + b.w / 2 + 40]); else if (!a.bar && !b.bar) cx.push([a.c, b.c, 72 * Math.min(1.5, b.c - a.c)]);
      if (Math.abs(a.r - b.r) >= 1) return;
      let g = o.gx + ex * G + (zoneL[Math.ceil(b.c)] || 0) + (zoneR[Math.floor(a.c)] || 0);
      const between = N.some((m) => m !== a && m !== b && Math.abs(m.r - a.r) < 1 && m.c > a.c && m.c < b.c);
      if (!between) { g = Math.max(g, (loopX[a.k] || 0) * (o.loopSide === "x" ? 1 : 0) + 24); E.forEach((e) => { if ((e.a === a.k && e.b === b.k) || (e.a === b.k && e.b === a.k)) g = Math.max(g, e.lw + (e.ma ? e.maw + 6 : 0) + (e.mb ? e.mbw + 6 : 0) + Math.max(SYM[e.ea] || 0, SYM[e.eb] || 0) + 26 + ex * G); }); }
      cx.push([a.c, b.c, a.w / 2 + b.w / 2 + g]);
    }));
    const sx = solve(N.map((n) => n.c), cx); N.forEach((n) => { n.ux = Math.round(sx(n.c) / G); });
    /* children stand in the middle under their parent, if there is room */
    [...N].sort((a, b) => a.r - b.r).forEach((p) => { const kids = N.filter((n) => n.r > p.r && E.some((e) => e.up && e.a === n.k && e.b === p.k)); [...new Set(kids.map((n) => n.r))].forEach((r) => { const F = kids.filter((n) => n.r === r); if (F.length < 2) return; const xs = F.map((n) => n.ux), d = Math.round(p.ux - (Math.min(...xs) + Math.max(...xs)) / 2); if (!d) return; const free = N.filter((m) => Math.abs(m.r - r) < 1 && !F.includes(m)).every((m) => F.every((n) => { const need = (m.w + n.w) / 2 / G, was = Math.abs(m.ux - n.ux) - need, now = Math.abs(m.ux - n.ux - d) - need; return (m.ux > n.ux) === (m.ux > n.ux + d) && (now >= 5 || now >= was); })); if (free) F.forEach((n) => { n.ux += d; }); }); });
    N.forEach((n) => { if (n.bar) { const near = E.filter((e) => e.a === n.k || e.b === n.k).map((e) => Math.abs(K[e.a === n.k ? e.b : e.a].ux - n.ux)); n.w = Math.max(72, 2 * Math.max(0, ...near) * G + 48); } n.L = n.ux - n.w / 2 / G; n.R = n.ux + n.w / 2 / G; });
    const gapAfter = {}; rows.forEach((r, i) => { if (i + 1 >= rows.length) return; const q = rows[i + 1]; let g = o.gy + ey * G + (zoneTop[q] || 0); E.forEach((e) => { const A = K[e.a], B = K[e.b], lo = Math.min(A.r, B.r), hi = Math.max(A.r, B.r); if (lo === r && hi === q && (e.label || e.ma || e.mb)) g = Math.max(g, (e.label ? e.lh + 12 : 0) + (e.ma ? 20 : 0) + (e.mb ? 20 : 0) + 34 + ey * G); }); N.forEach((n) => { if (n.r === q && loopY[n.k] && o.loopSide !== "x") g = Math.max(g, loopY[n.k] + 16); }); gapAfter[r] = g; });
    rows.forEach((r, i) => { if (i + 1 < rows.length) cy.push([r, rows[i + 1], rowH[r] / 2 + rowH[rows[i + 1]] / 2 + gapAfter[r]]); });
    N.forEach((a) => N.forEach((b) => { if (a !== b && a.r < b.r && (a.r % 1 || b.r % 1) && a.L - 2 < b.R && b.L - 2 < a.R) cy.push([a.r, b.r, a.h / 2 + b.h / 2 + o.gy + ey * G]); }));
    const sy = solve(N.map((n) => n.r), cy);
    N.forEach((n) => { const y = sy(n.r), H = rowH[n.r] || n.h, t = n.va === "top" ? y - H / 2 : n.va === "bottom" ? y + H / 2 - n.h : y - n.h / 2; n.T = Math.round(t / G); n.B = n.T + n.h / G; });
    const M = 7, x0 = Math.min(...N.map((n) => n.L)) - M, y0 = Math.min(...N.map((n) => n.T)) - M; N.forEach((n) => { n.L -= x0; n.R -= x0; n.T -= y0; n.B -= y0; n.ux -= x0; n.uy = (n.T + n.B) / 2; });
    const nx = Math.max(...N.map((n) => n.R)) + M + 1, ny = Math.max(...N.map((n) => n.B)) + M + 1;
    /* ---------- 2. the lines ---------- */
    const blocked = new Uint8Array(nx * ny), near = new Uint8Array(nx * ny), use = new Map(), id = (x, y) => y * nx + x;
    N.forEach((n) => { for (let y = n.T - 1; y <= n.B + 1; y++) for (let x = n.L - 1; x <= n.R + 1; x++) { if (x < 0 || y < 0 || x >= nx || y >= ny) continue; if (x >= n.L && x <= n.R && y >= n.T && y <= n.B) blocked[id(x, y)] = 1; else near[id(x, y)] = 1; } });
    const bits = [1, 2, 4, 8];
    const pass = (e, x, y, din, dout) => { // price of going through a point
      const m = bits[OPP[din]] | bits[dout], L = use.get(id(x, y)); let c = 0; if (!L) return 0;
      L.forEach((u) => { if (u.e === e) return; const same = u.e.grp && u.e.grp === e.grp; if (u.m & m) c += same ? 0 : 45; else if (same) c += 0.4; else c += din === dout && (u.m === 5 || u.m === 10) ? 11 : 30; }); return c;
    };
    const step = (e, x, y, d) => { // price of the piece from this point to the next
      let c = 1; const L = use.get(id(x, y)); if (L && L.some((u) => u.e !== e && u.e.grp && u.e.grp === e.grp && u.m & bits[d])) c = 0.35;
      const nX = x + DX[d], nY = y + DY[d]; if (near[id(nX, nY)]) c += 1.1;
      for (const s of [1, 3]) { const q = (d + s) % 4, L2 = use.get(id(nX + DX[q], nY + DY[q])); if (L2 && L2.some((u) => u.e !== e && !(u.e.grp && u.e.grp === e.grp) && u.m & (bits[d] | bits[OPP[d]]))) c += 0.9; }
      return c;
    };
    function ports(n, e, end) {
      const out = [], other = K[end === "a" ? e.b : e.a], add = (x, y, d, off) => out.push({ x, y, d, c: off });
      const cxu = n.ux, cyu = n.uy;
      if (n.mid) { add(cxu, n.T, 0, 0); add(n.R, Math.round(cyu), 1, 0); add(cxu, n.B, 2, 0); add(n.L, Math.round(cyu), 3, 0); }
      else {
        for (let x = n.L + 1; x < n.R; x++) { const c = n.bar ? 0 : 0.3 * Math.abs(x - cxu); add(x, n.T, 0, c); add(x, n.B, 2, c); }
        if (!n.bar) for (let y = n.T + 1; y < n.B; y++) { const c = 0.3 * Math.abs(y - cyu); add(n.L, y, 3, c); add(n.R, y, 1, c); }
      }
      out.forEach((p) => {
        if (e.up) { const good = end === "a" ? (other.T >= n.B ? 2 : other.B <= n.T ? 0 : -1) : (other.T >= n.B ? 2 : other.B <= n.T ? 0 : -1); if (good >= 0 && p.d !== good) p.c += 9; }
        if (e.up && end === "b" && e.fam > 1 && !n.mid) { const q = Math.abs(p.d % 2 ? p.y - cyu : p.x - cxu); if (q > 0.6) p.c += 10 + 3 * q; }
        if (e.down && end === "a" && n.uy < other.uy - 2 && p.d === 0) p.c += 6;
        for (const s of [-2, -1, 0, 1, 2]) { const qx = p.x + (p.d % 2 ? 0 : s), qy = p.y + (p.d % 2 ? s : 0), L = use.get(id(qx, qy)); if (!L) continue; L.forEach((u) => { if (u.e === e || !(u.m & bits[p.d])) return; const same = u.e.grp && u.e.grp === e.grp; if (same) return; p.c += s === 0 ? 70 : Math.abs(s) === 1 ? 9 : 1.5; }); }
      });
      return out;
    }
    const stubOf = (e, p) => { const s = 2; for (let i = 1; i <= s; i++) { const x = p.x + DX[p.d] * i, y = p.y + DY[p.d] * i; if (x < 0 || y < 0 || x >= nx || y >= ny || blocked[id(x, y)]) return -1; } return s; };
    function search(e) {
      const A = K[e.a], B = K[e.b], dist = new Float64Array(nx * ny * 4).fill(Infinity), prev = new Int32Array(nx * ny * 4).fill(-1), from = new Map(), goal = new Map();
      const H = [], push = (f, s, g) => { let i = H.length; H.push([f, s, g]); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, pop = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let a = 2 * i + 1; if (a >= H.length) break; if (a + 1 < H.length && H[a + 1][0] < H[a][0]) a++; if (H[a][0] >= H[i][0]) break; [H[a], H[i]] = [H[i], H[a]]; i = a; } } return t; };
      const k = e.grp ? 0.35 : 1, h = (x, y) => k * Math.max(0, Math.max(B.L - x, x - B.R, 0) + Math.max(B.T - y, y - B.B, 0) - 2);
      ports(A, e, "a").forEach((p) => { const s = stubOf(e, p); if (s < 0) return; let c = p.c; for (let i = 1; i < s; i++) c += pass(e, p.x + DX[p.d] * i, p.y + DY[p.d] * i, p.d, p.d); const x = p.x + DX[p.d] * s, y = p.y + DY[p.d] * s, q = id(x, y) * 4 + p.d; if (c < dist[q]) { dist[q] = c; from.set(q, p); push(c + h(x, y), q, c); } });
      ports(B, e, "b").forEach((p) => { const s = stubOf(e, p); if (s < 0) return; let c = p.c; const din = OPP[p.d]; for (let i = 1; i < s; i++) c += pass(e, p.x + DX[p.d] * i, p.y + DY[p.d] * i, din, din); const q = id(p.x + DX[p.d] * s, p.y + DY[p.d] * s); if (!goal.has(q)) goal.set(q, []); goal.get(q).push({ p, c, din }); });
      let best = Infinity, end = null;
      while (H.length) {
        const [f, s, g] = pop(); if (f >= best) break; if (g > dist[s]) continue;
        const d = s % 4, i = (s - d) / 4, x = i % nx, y = (i - x) / nx, gl = goal.get(i);
        if (gl) gl.forEach((t) => { if (t.din === OPP[d]) return; const c = g + t.c + (t.din === d ? 0 : 5) + pass(e, x, y, d, t.din); if (c < best) { best = c; end = { s, t }; } });
        for (let q = 0; q < 4; q++) {
          if (q === OPP[d]) continue; const X = x + DX[q], Y = y + DY[q]; if (X < 0 || Y < 0 || X >= nx || Y >= ny || blocked[id(X, Y)]) continue;
          const c = g + step(e, x, y, q) + pass(e, x, y, d, q) + (q === d ? 0 : 5), t = id(X, Y) * 4 + q; if (c < dist[t] - 1e-9) { dist[t] = c; prev[t] = s; push(c + h(X, Y), t, c); }
        }
      }
      if (!end) return null;
      const pts = []; let s = end.s, first = s; while (s >= 0) { const i = (s - (s % 4)) / 4; pts.unshift([i % nx, (i - (i % nx)) / nx]); first = s; s = prev[s]; }
      const p = from.get(first), q = end.t.p; return { c: best, pts: [[p.x, p.y], [p.x + DX[p.d], p.y + DY[p.d]], ...pts, [q.x + DX[q.d], q.y + DY[q.d]], [q.x, q.y]], da: p.d, db: q.d };
    }
    function loop(e) { // a line from a box to itself
      const n = K[e.a]; let best = null; const mx = Math.round(n.ux), my = Math.round(n.uy);
      const C = [[[mx + 1, n.T], [mx + 1, n.T - 3], [mx + 3, n.T - 3], [mx + 3, n.T], 0], [[mx - 3, n.T], [mx - 3, n.T - 3], [mx - 1, n.T - 3], [mx - 1, n.T], 0], [[mx + 1, n.B], [mx + 1, n.B + 3], [mx + 3, n.B + 3], [mx + 3, n.B], 2], [[n.R, my - 1], [n.R + 3, my - 1], [n.R + 3, my + 1], [n.R, my + 1], 1], [[n.L, my - 1], [n.L - 3, my - 1], [n.L - 3, my + 1], [n.L, my + 1], 3]];
      C.forEach((c, i) => {
        const d = c[4]; let cost = i * 0.5 + (o.loopSide === "x" && d % 2 === 0 ? 6 : 0); const pts = [];
        for (let s = 0; s < 3; s++) { const [a, b] = [c[s], c[s + 1]], L = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); for (let t = s ? 1 : 0; t <= L; t++) pts.push([a[0] + Math.sign(b[0] - a[0]) * t, a[1] + Math.sign(b[1] - a[1]) * t]); }
        pts.forEach(([x, y], j) => { if (x < 0 || y < 0 || x >= nx || y >= ny) cost += 100; else { if (j && j < pts.length - 1 && blocked[id(x, y)]) cost += 1000; if (use.get(id(x, y))) cost += 30; } });
        if (!best || cost < best.c) best = { c: cost, pts, da: d, db: d };
      });
      return best;
    }
    const mark = (e, on) => { const P = e.path; if (!P) return; P.forEach(([x, y], i) => { let m = 0; for (const j of [i - 1, i + 1]) { const q = P[j]; if (q) m |= bits[q[0] > x ? 1 : q[0] < x ? 3 : q[1] > y ? 2 : 0]; } const k = id(x, y); if (on) { if (!use.has(k)) use.set(k, []); use.get(k).push({ e, m }); } else use.set(k, (use.get(k) || []).filter((u) => u.e !== e)); }); };
    const far = (e) => Math.abs(K[e.a].ux - K[e.b].ux) + Math.abs(K[e.a].uy - K[e.b].uy) * 1.2 + (e.a === e.b ? -999 : 0), ord = E.slice().sort((p, q) => far(p) - far(q)); let bad = 0;
    for (let round = 0; round < 4; round++) ord.forEach((e) => { if (round && e.a === e.b) return; mark(e, false); const old = e.path; const r = e.a === e.b ? loop(e) : search(e); if (r) { e.path = r.pts; e.da = r.da; e.db = r.db; } else if (!old) e.path = null; mark(e, true); });
    E.forEach((e) => { if (!e.path) { bad += 5000; return; } e.path.forEach(([x, y], i) => { if (!i) return; const [px, py] = e.path[i - 1], d = x > px ? 1 : x < px ? 3 : y > py ? 2 : 0; (use.get(id(px, py)) || []).forEach((u) => { if (u.e !== e && u.m & bits[d] && !(u.e.grp && u.e.grp === e.grp)) bad += 40; }); }); });
    /* ---------- 3. from grid points to lines, then a place for each text ---------- */
    const px = (v) => v * G; N.forEach((n) => { n.x = px(n.L); n.y = px(n.T); n.W = px(n.R - n.L); n.H = px(n.B - n.T); });
    const segs = [], sym = [], put = [];
    E.forEach((e) => { if (!e.path) return; const P = e.path.map(([x, y]) => [px(x), px(y)]), Q = P.filter((p, i) => !i || i === P.length - 1 || !((P[i - 1][0] === p[0] && P[i + 1][0] === p[0]) || (P[i - 1][1] === p[1] && P[i + 1][1] === p[1]))); e.pts = Q; for (let i = 1; i < Q.length; i++) segs.push({ e, a: Q[i - 1], b: Q[i], i, n: Q.length - 1 }); });
    const endOf = (e, w) => { const p = w === "a" ? e.pts[0] : e.pts[e.pts.length - 1], d = w === "a" ? e.da : e.db; return { x: p[0], y: p[1], d }; };
    E.forEach((e) => { if (!e.path) return; ["a", "b"].forEach((w) => { const s = e["e" + w]; if (!s) return; const p = endOf(e, w), L = Math.max(10, SYM[s]), q = 8, X = p.x + DX[p.d] * L, Y = p.y + DY[p.d] * L; sym.push({ e, x: Math.min(p.x, X) - (p.d % 2 ? 0 : q), y: Math.min(p.y, Y) - (p.d % 2 ? q : 0), w: p.d % 2 ? L : 2 * q, h: p.d % 2 ? 2 * q : L }); }); });
    const hit = (a, b, p) => a.x < b.x + b.w + p && a.x + a.w + p > b.x && a.y < b.y + b.h + p && a.y + a.h + p > b.y, boxes = N.map((n) => ({ x: n.x, y: n.y, w: n.W, h: n.H }));
    const lineBox = (s) => ({ x: Math.min(s.a[0], s.b[0]) - 1, y: Math.min(s.a[1], s.b[1]) - 1, w: Math.abs(s.a[0] - s.b[0]) + 2, h: Math.abs(s.a[1] - s.b[1]) + 2 });
    const price = (r, e, own) => { let c = 0; boxes.forEach((b) => { if (hit(r, b, 3)) c += 1000; }); put.forEach((q) => { if (hit(r, q, 3)) c += 1000; }); segs.forEach((s) => { if (s === own) return; if (hit(r, lineBox(s), 2)) c += s.e === e ? 55 : 200; }); sym.forEach((q) => { if (hit(r, q, 1)) c += 300; }); return c; };
    E.forEach((e) => { if (!e.path) return; [["a", e.ma, e.maw], ["b", e.mb, e.mbw]].forEach(([w, t, tw0]) => {
      if (!t) return; const p = endOf(e, w), s0 = segs.find((s) => s.e === e && (w === "a" ? s.i === 1 : s.i === s.n)), h = 16; let best = null;
      for (const side of [1, -1]) for (const out of [0, 1, 2]) { const r = p.d % 2 ? { x: p.x + DX[p.d] * (4 + out * 8) - (p.d === 3 ? tw0 : 0), y: side > 0 ? p.y - 9 - h : p.y + 9, w: tw0, h } : { x: side > 0 ? p.x + 11 : p.x - 11 - tw0, y: p.y + DY[p.d] * (4 + out * 7) - (p.d === 0 ? h : 0), w: tw0, h }; const c = price(r, e, s0) + (side > 0 ? 0 : 1) + out * 0.7; if (!best || c < best.c) best = { c, r }; }
      if (best.c >= 50) bad += best.c; put.push(best.r); e["m" + w + "r"] = best.r;
    }); });
    E.slice().sort((p, q) => q.lw - p.lw).forEach((e) => {
      if (!e.path || !e.label) return; const L = segs.filter((s) => s.e === e), len = (s) => Math.abs(s.a[0] - s.b[0]) + Math.abs(s.a[1] - s.b[1]), tot = L.reduce((s, x) => s + len(x), 0); let best = null, run = 0;
      L.forEach((s) => {
        const hz = s.a[1] === s.b[1], ln = len(s), e0 = s.i === 1 ? (SYM[e.ea] || 0) + 5 : 0, e1 = s.i === s.n ? Math.max(8, SYM[e.eb] || 0) + 5 : 0, dir = hz ? Math.sign(s.b[0] - s.a[0]) : Math.sign(s.b[1] - s.a[1]), need = hz ? e.lw : e.lh, shared = segs.some((q) => q.e !== e && q.e.grp && q.e.grp === e.grp && hit(lineBox(q), lineBox(s), -1) && (q.a[1] === q.b[1]) === hz);
        const spots = []; if (ln - e0 - e1 >= need) { for (let t = e0 + need / 2; t <= ln - e1 - need / 2 + 0.01; t += 6) spots.push([t, 0]); } else spots.push([(e0 + ln - e1) / 2, 14]);
        spots.forEach(([t, extra]) => {
          const mx = hz ? s.a[0] + dir * t : s.a[0], my = hz ? s.a[1] : s.a[1] + dir * t, room = ln - e0 - e1 - need;
          const T = hz ? [[mx - e.lw / 2, my - e.lh - 2, 0], [mx - e.lw / 2, my - e.lh / 2, room > 20 ? 3 : 30], [mx - e.lw / 2, my + 3, 4]] : [[mx - e.lw / 2, my - e.lh / 2, room > 12 ? 0 : 30], [mx + 6, my - e.lh / 2, 2], [mx - 6 - e.lw, my - e.lh / 2, 3]];
          T.forEach(([x, y, c0]) => { const r = { x, y, w: e.lw, h: e.lh }, c = c0 + extra + (shared ? 70 : 0) + 0.02 * Math.abs(run + t - tot / 2) + price(r, e, s); if (!best || c < best.c) best = { c, r }; });
        });
        run += ln;
      });
      if (best.c >= 50) bad += best.c; put.push(best.r); e.lr = best.r;
    });
    return { bad, N: N.map((n) => ({ ...n })), E: E.map((e) => ({ ...e })), put, segs, sym };
  }

  function graph(N, E, o) {
    const seen = {}; N.forEach((n) => { const k = n.c + "," + n.r; if (seen[k]) throw new Error(`two boxes in one place: ${n.k} and ${seen[k]}`); seen[k] = n.k; });
    E.forEach((e) => { e.ls = e.label ? wrap(e.label, EF, o.lw || 150) : []; e.lw = e.label ? up(wide(e.ls, EF) + 8, 1) : 0; e.lh = e.ls.length * 16 + 3; e.maw = e.ma ? tw(e.ma, BF) + 2 : 0; e.mbw = e.mb ? tw(e.mb, BF) + 2 : 0; });
    E.forEach((e) => { e.fam = e.grp ? E.filter((x) => x.grp === e.grp).length : 1; }); let best = null;
    for (const [ex, ey] of [[0, 0], [0, 1], [1, 0], [1, 1], [0, 3], [2, 0], [2, 2], [3, 1], [1, 4], [3, 3], [5, 2], [5, 5], [8, 4]]) { E.forEach((e) => { e.path = null; e.lr = e.mar = e.mbr = null; }); const R = attempt(N, E, o, ex, ey); if (!best || R.bad < best.bad - 0.5) best = R; if (best.bad < 1) break; }
    if (best.bad >= 5000) throw new Error("no way found for a line"); return best;
  }

  /* ---------- drawing ---------- */
  function roundPath(p) {
    let d = `M${r1(p[0][0])},${r1(p[0][1])}`;
    for (let i = 1; i < p.length; i++) {
      const [x, y] = p[i];
      if (i < p.length - 1) { const [a, b] = p[i - 1], [m, n] = p[i + 1], r = Math.min(6, Math.hypot(x - a, y - b) / 2, Math.hypot(m - x, n - y) / 2); d += ` L${r1(x - Math.sign(x - a) * r)},${r1(y - Math.sign(y - b) * r)} Q${r1(x)},${r1(y)} ${r1(x + Math.sign(m - x) * r)},${r1(y + Math.sign(n - y) * r)}`; }
      else d += ` L${r1(x)},${r1(y)}`;
    }
    return d;
  }
  const symbol = (s, p, cls) => {
    const u = [DX[p.d], DY[p.d]], v = [-u[1], u[0]], at = (l, q) => `${r1(p.x + u[0] * l + v[0] * q)},${r1(p.y + u[1] * l + v[1] * q)}`;
    if (s === "tri") return `<path class="ue hol${cls}" d="M${at(0, 0)} L${at(14, 8)} L${at(14, -8)} Z"/>`;
    if (s === "dia" || s === "odia") return `<path class="ue ${s === "dia" ? "ful" : "hol"}${cls}" d="M${at(0, 0)} L${at(10, 6.5)} L${at(20, 0)} L${at(10, -6.5)} Z"/>`;
    if (s === "arr") return `<path class="ue opn${cls}" d="M${at(10, 5.5)} L${at(0.5, 0)} L${at(10, -5.5)}"/>`;
    return "";
  };
  function paint(R, id, node, o) {
    let wires = "", ends = "", labels = "", back = ""; const done = new Set(), drawn = {};
    R.E.forEach((e) => {
      let join = null; if (e.grp) { const D = (drawn[e.grp] = drawn[e.grp] || new Set()), U = e.path.slice(1).map((q, i) => { const p = e.path[i]; return p[0] < q[0] || p[1] < q[1] ? p + ">" + q : q + ">" + p; }); let i = U.length; while (i > 0 && D.has(U[i - 1])) i--; if (i < U.length) join = i; U.forEach((u) => D.add(u)); }
      const cls = (e.dash ? " async" : "") + (e.cls ? " " + e.cls : ""), P = e.pts.map((p) => p.slice()), cut = (i, j, l) => { const L = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) || 1; P[i] = [P[i][0] - ((P[i][0] - P[j][0]) / L) * l, P[i][1] - ((P[i][1] - P[j][1]) / L) * l]; };
      ["a", "b"].forEach((w) => { const s = e["e" + w]; if (!s) return; const p = { x: (w === "a" ? e.pts[0] : e.pts[e.pts.length - 1])[0], y: (w === "a" ? e.pts[0] : e.pts[e.pts.length - 1])[1], d: w === "a" ? e.da : e.db }, k = [s, p.x, p.y, e.cls].join(); if (!done.has(k)) { done.add(k); ends += symbol(s, p, e.cls ? " " + e.cls : ""); } w === "a" ? cut(0, 1, SYM[s]) : cut(P.length - 1, P.length - 2, SYM[s]); });
      if (join !== null) { const J = [e.path[join][0] * G, e.path[join][1] * G]; let k = 1; for (; k < P.length; k++) { const a = e.pts[k - 1], b = e.pts[k]; if ((a[0] === b[0] && J[0] === a[0] && (J[1] - a[1]) * (J[1] - b[1]) <= 0) || (a[1] === b[1] && J[1] === a[1] && (J[0] - a[0]) * (J[0] - b[0]) <= 0)) break; } P.splice(k, P.length, J); if (P.length > 1 && P[P.length - 2][0] === J[0] && P[P.length - 2][1] === J[1]) P.pop(); if (P.length < 2) return; }
      const m = id + (e.cls === "hot" ? "h" : e.cls === "good" ? "g" : "a");
      wires += `<path class="wire${cls}" data-a="${esc(e.a)}" data-b="${esc(e.b)}" data-o="${esc(e.op)}" d="${roundPath(P)}"${e.eb === "head" && join === null ? ` marker-end="url(#${m})"` : ""}${e.ea === "head" ? ` marker-start="url(#${m})"` : ""}/>`;
      if (e.lr) labels += `<g class="lbl${e.cls ? " " + e.cls : ""}">${box(e.lr.x, e.lr.y, e.lr.w, e.lr.h, "ul0", 4)}${txt(e.lr.x + e.lr.w / 2, e.lr.y + e.lr.h / 2 + 0.5, e.ls, "el", { lh: 16 })}</g>`;
      [["mar", e.ma], ["mbr", e.mb]].forEach(([k, t]) => { if (e[k]) labels += `<text class="mu${e.cls ? " " + e.cls : ""}" x="${r1(e[k].x + e[k].w / 2)}" y="${r1(e[k].y + 8.5)}" text-anchor="middle" dominant-baseline="central">${esc(t)}</text>`; });
    });
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const see = (x, y, w, h) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h); };
    R.N.forEach((n) => see(n.x, n.y, n.W, n.H)); R.put.forEach((q) => see(q.x, q.y, q.w, q.h)); R.E.forEach((e) => e.pts.forEach((p) => see(p[0] - 2, p[1] - 2, 4, 4)));
    const inside = (z) => R.N.filter((n) => n.c >= z.c0 && n.c <= z.c1 && n.r >= z.r0 && n.r <= z.r1), wp = R.segs.map((s) => ({ x: Math.min(s.a[0], s.b[0]) - 1, y: Math.min(s.a[1], s.b[1]) - 1, w: Math.abs(s.a[0] - s.b[0]) + 2, h: Math.abs(s.a[1] - s.b[1]) + 2 }));
    (o.zones || []).forEach((z) => {
      const L = inside(z); if (!L.length) throw new Error("empty zone " + z.t); const a = Math.min(...L.map((n) => n.x)) - 14, b = Math.min(...L.map((n) => n.y)) - 32, c = Math.max(...L.map((n) => n.x + n.W)) + 14, d = Math.max(...L.map((n) => n.y + n.H)) + 14, w = tw(z.t, BF) + 8; let px = a + 10, low = Infinity;
      for (let x = a + 10; x + w < c - 4 || x === a + 10; x += 6) { const r = { x, y: b + 6, w, h: 18 }; let s = (x - a) / 100; wp.concat(R.put).forEach((q) => { if (r.x < q.x + q.w + 3 && r.x + r.w + 3 > q.x && r.y < q.y + q.h + 2 && r.y + r.h + 2 > q.y) s += 10; }); if (s < low) { low = s; px = x; } }
      back += `<rect class="zone" x="${r1(a)}" y="${r1(b)}" width="${r1(c - a)}" height="${r1(d - b)}" rx="12"/><text class="zl" x="${r1(px)}" y="${r1(b + 15)}" dominant-baseline="central">${esc(z.t)}</text>`; see(a, b, c - a, d - b);
    });
    if (o.lanes && o.lanes.length) {
      const L = o.lanes.map((l) => { const q = R.N.filter((n) => n.c >= l.c0 && n.c <= l.c1 && !n.bar); return { t: l.t, a: Math.min(...q.map((n) => n.x)), b: Math.max(...q.map((n) => n.x + n.W)) }; }), top = y0 - 44, bot = y1 + 12; L.forEach((l, i) => { l.x0 = i ? L[i - 1].x1 : Math.min(l.a, x0) - 16; l.x1 = i < L.length - 1 ? (l.b + L[i + 1].a) / 2 : Math.max(l.b, x1) + 16; const w = tw(l.t, BF) + 24; if (!i) l.x0 = Math.min(l.x0, (l.a + l.b) / 2 - w / 2); if (i === L.length - 1) l.x1 = Math.max(l.x1, (l.a + l.b) / 2 + w / 2); });
      L.forEach((l, i) => { back += `<rect class="swim${i % 2 ? " odd" : ""}" x="${r1(l.x0)}" y="${r1(top)}" width="${r1(l.x1 - l.x0)}" height="${r1(bot - top)}"/><rect class="swimh" x="${r1(l.x0)}" y="${r1(top)}" width="${r1(l.x1 - l.x0)}" height="30"/>${txt((l.x0 + l.x1) / 2, top + 15.5, [l.t], "bl")}`; }); see(L[0].x0, top, L[L.length - 1].x1 - L[0].x0, bot - top);
    }
    const pad = 12; return { inner: back + wires + ends + R.N.map(node).join("") + labels, W: x1 - x0 + 2 * pad, H: y1 - y0 + 2 * pad, x0: x0 - pad, y0: y0 - pad };
  }
  const finish = (R, cap, node, o, words) => { const id = S.id("u"), P = paint(R, id, node, o); return { html: svg(P.W, P.H, P.inner, cap, id, { x0: P.x0, y0: P.y0 }), words }; };
  const COL = { hl: "hl", new: "new", ok: "ok", dim: "dim", bad: "hl" };
  const grid = (m) => ({ c: +m[1], r: +m[2] });
  const zoneOf = (l) => { const m = l.match(/^zone\s+(.*?)@(-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)$/); if (!m) throw new Error("bad zone " + l); return { t: m[1].trim(), c0: +m[2], r0: +m[3], c1: +m[4], r1: +m[5] }; };

  /* ---------- uml: class diagrams ----------
     interface Discount:hl@1,0 | + apply(total): int          first word: class (may be left out), interface, abstract, enum, record, object, note
     Cart@0,0 | - rule: Discount | !+ total(): int            members after |; ! in front = red; $ at the end = static, * = abstract; no ( ) = a field
     Cart 1 *-- 1..* Item: contains                           --|> extends, ..|> implements, *-- composition, o-- aggregation, --> knows, ..> uses, -- link, .. note
     ! A --> B   red line        + A --> B   green line       zone Title@c0,r0,c1,r1   frame      Name#2 = a second box with the same name   */
  const OPS = { "--|>": { eb: "tri", up: 1, say: "extends" }, "..|>": { eb: "tri", up: 1, dash: 1, say: "implements" }, "*--": { ea: "dia", say: "owns, as a part of itself (composition)," }, "*-->": { ea: "dia", eb: "arr", say: "owns, as a part of itself (composition)," }, "o--": { ea: "odia", say: "has, but does not own (aggregation)," }, "o-->": { ea: "odia", eb: "arr", say: "has, but does not own (aggregation)," }, "-->": { eb: "arr", say: "knows" }, "<-->": { ea: "arr", eb: "arr", say: "knows, and is known by," }, "--": { say: "is linked with" }, "..>": { eb: "arr", dash: 1, say: "uses for a moment (dependency)" }, "..": { dash: 1, say: "is the note for" } };
  const TYPES = { interface: "«interface»", abstract: "«abstract»", enum: "«enum»", record: "«record»", object: "", class: "", note: "" };
  function uml(src, cap) {
    const N = [], E = [], Z = [], by = {};
    const lines = []; src.map((l) => l.trim()).filter(Boolean).forEach((l) => { if (l[0] === "|" && lines.length) lines[lines.length - 1] += " " + l; else lines.push(l); });
    const each = []; lines.forEach((l) => { const T = l.split(/\s+\|\s*|\s*\|\s+/); if (T.length > 1 && /@-?[\d.]+,-?[\d.]+$/.test(T[0]) && !/^zone\s/.test(l)) { let cur = [T[0]]; T.slice(1).forEach((x) => { if (/@-?[\d.]+,-?[\d.]+$/.test(x.trim())) { each.push(cur.join(" | ")); cur = [x.trim()]; } else cur.push(x); }); each.push(cur.join(" | ")); } else each.push(l); });
    each.forEach((l) => {
      if (/^zone\s/.test(l)) { Z.push(zoneOf(l)); return; }
      const [h, ...mem] = l.split(/\s+\|\s*|\s*\|\s+/), m = h.match(/^(?:(interface|abstract|enum|record|object|class|note)\s+)?(.*?)(?::(\w+))?@(-?[\d.]+),(-?[\d.]+)$/);
      if (m) {
        const n = { k: m[2].trim(), type: m[1] || "class", col: m[3] || "", c: +m[4], r: +m[5], m: mem.map((t) => t.trim()).filter(Boolean) }; if (by[n.k]) throw new Error("twice " + n.k); if (n.col && !COL[n.col]) throw new Error("no such colour " + h); by[n.k] = n; N.push(n); return;
      }
      const q = l.match(/^([!+])?\s*(\S.*)$/), line = q[2], OPR = /\s(--\|>|\.\.\|>|\*-->|\*--|o-->|o--|<-->|-->|\.\.>|--|\.\.)\s/, w = line.match(OPR); if (!w) throw new Error("bad line " + l);
      const left = line.slice(0, w.index).trim(), right = line.slice(w.index + w[0].length).trim(), names = N.map((n) => n.k).sort((a, b) => b.length - a.length);
      const a = names.find((k) => left === k || left.startsWith(k + " ")); if (!a) throw new Error("unknown class on the left: " + l); const ma = left.slice(a.length).trim();
      let b = null, mb = "", label = ""; for (const k of names) { const re = new RegExp("^(?:(\\S+)\\s+)?" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?:\\s*:\\s*(.*))?$"), t = right.match(re); if (t) { b = k; mb = t[1] || ""; label = t[2] || ""; break; } }
      if (!b) throw new Error("unknown class on the right: " + l);
      const op = OPS[w[1]]; E.push({ a, b, op: w[1], ea: op.ea, eb: op.eb, dash: !!op.dash, up: !!op.up, cls: q[1] === "!" ? "hot" : q[1] === "+" ? "good" : "", grp: op.up ? w[1] + b + (q[1] || "") : null, ma, mb, label, say: op.say });
    });
    N.forEach((n) => {
      if (n.type === "note") { n.ls = wrap(n.m.join(" "), SF, 170); n.w = up(wide(n.ls, SF) + 26, 24); n.h = up(n.ls.length * 17 + 16, 12); return; }
      n.st = TYPES[n.type]; n.ms = n.m.map((t) => { const hot = t[0] === "!"; if (hot) t = t.slice(1).trim(); const stat = /\$$/.test(t), abs = /\*$/.test(t); if (stat || abs) t = t.slice(0, -1).trim(); const q = t.match(/^([+\-#~])\s*(.*)$/); return { hot, stat, abs, sign: q ? q[1] : "", t: q ? q[2] : t, op: /\(/.test(t) && !/=/.test(t.split("(")[0]) }; });
      n.f = n.ms.filter((x) => !x.op); n.o = n.ms.filter((x) => x.op); n.sg = n.ms.some((x) => x.sign);
      n.nm = n.k.replace(/#\d+$/, ""); n.w = Math.max(96, up(Math.max(tw(n.nm, HF) + 26, n.st ? tw(n.st, SF) + 26 : 0, ...n.ms.map((x) => tw(x.t, x.hot ? BF : SF) + (n.sg ? 36 : 24))), 24));
      n.hh = n.st ? 48 : 36; n.parts = [n.f, n.o].filter((p) => p.length); const h = n.hh + n.parts.reduce((s, p) => s + 12 + 18 * p.length, 0); n.h = up(h, 12); n.add = n.parts.length ? (n.h - h) / n.parts.length : 0; if (!n.parts.length) n.hh = n.h;
      const ups = E.some((e) => e.up && e.a === n.k && by[e.b].r < n.r), dn = E.some((e) => e.up && e.b === n.k && by[e.a].r > n.r); n.va = ups ? "top" : dn ? "bottom" : "";
    });
    const o = { gx: 60, gy: 60, zones: Z, lw: 140 }, R = graph(N, E, o);
    const node = (n) => {
      const x = n.x, y = n.y, w = n.W, h = n.H;
      if (n.type === "note") return `<g class="node unote"><path d="M${x},${y} H${x + w - 11} L${x + w},${y + 11} V${y + h} H${x} Z"/><path class="fold" d="M${x + w - 11},${y} V${y + 11} H${x + w}"/>${txt(x + w / 2, y + h / 2 + 0.5, n.ls, "tl", { lh: 17 })}</g>`;
      const tone = COL[n.col] || { interface: "int", abstract: "int", enum: "enu", object: "obj" }[n.type] || "cls"; let out = `<g class="node uc u-${tone}">${box(x, y, w, h, "", 5)}<path class="uh" d="M${x},${y + n.hh} V${y + 5} q0,-5 5,-5 H${x + w - 5} q5,0 5,5 V${y + n.hh}${n.parts.length ? "" : `${""}`} Z"/>`;
      if (!n.parts.length) out = `<g class="node uc u-${tone}">${box(x, y, w, h, "uall", 5)}`;
      if (n.st) out += `<text class="us" x="${r1(x + w / 2)}" y="${y + 14}" text-anchor="middle" dominant-baseline="central">${n.st}</text>`;
      out += `<text class="un${n.type === "object" ? " ob" : ""}${n.type === "abstract" ? " ab" : ""}" x="${r1(x + w / 2)}" y="${r1(n.st ? y + 32.5 : y + n.hh / 2 + 0.5)}" text-anchor="middle" dominant-baseline="central">${esc(n.nm)}</text>`;
      let yy = y + n.hh; n.parts.forEach((p) => { out += `<line x1="${x}" y1="${yy}" x2="${x + w}" y2="${yy}"/>`; yy += 6 + n.add / 2; p.forEach((q) => { const c = `um${q.hot ? " hot" : ""}${q.abs ? " ab" : ""}`; if (q.sign) out += `<text class="${c}" x="${x + 10}" y="${r1(yy + 9)}" dominant-baseline="central">${esc(q.sign === "-" ? "−" : q.sign)}</text>`; out += `<text class="${c}${q.stat ? " sta" : ""}" x="${x + (n.sg ? 23 : 12)}" y="${r1(yy + 9)}" dominant-baseline="central">${esc(q.t)}</text>`; yy += 18; }); yy += 6 + n.add / 2; });
      return out + "</g>";
    };
    const V = { "+": "public", "-": "private", "#": "protected", "~": "package" }, one = (x) => `${x.sign ? V[x.sign] + " " : ""}${x.t}${x.stat ? " [static]" : ""}${x.abs ? " [abstract]" : ""}${x.hot ? " [highlighted]" : ""}`, isObj = N.some((n) => n.type === "object");
    const words = `${isObj ? "Objects" : "Classes"}: ${N.filter((n) => n.type !== "note").map((n) => `${n.k}${n.type !== "class" && n.type !== "object" ? ` (${n.type})` : ""}${n.col && n.col !== "dim" ? ` [${n.col === "new" ? "new" : "highlighted"}]` : ""}${n.f.length ? ` with ${n.type === "enum" ? "values" : "fields"} ${n.f.map(one).join(", ")}` : ""}${n.o.length ? `${n.f.length ? " and" : " with"} methods ${n.o.map(one).join(", ")}` : ""}`).join("; ")}.${E.length ? ` Lines: ${E.map((e) => by[e.a].type === "note" ? `note for ${e.b}: ${by[e.a].m.join(" ").replace(/\.$/, "")}` : by[e.b].type === "note" ? `note for ${e.a}: ${by[e.b].m.join(" ").replace(/\.$/, "")}` : `${e.ma ? e.ma + " " : ""}${e.a} ${e.say} ${e.mb ? e.mb + " " : ""}${e.b}${e.label ? ` (${e.label})` : ""}${e.cls === "hot" ? " [red]" : ""}`).join("; ")}.` : ""}${Z.length ? ` Groups: ${Z.map((z) => `${z.t} (${N.filter((n) => n.c >= z.c0 && n.c <= z.c1 && n.r >= z.r0 && n.r <= z.r1).map((n) => n.k).join(", ")})`).join("; ")}.` : ""}`;
    return finish(R, cap, node, o, words.replace(/(\S)#(\d+)/g, "$1 ($2)"));
  }

  /* ---------- state and activity ----------
     Idle@0,0 | Paid:ok@1,0 | s:start@0,-1 | e:end@2,0         kinds: start end (dots), d = decision, bar = fork or join, hl ok new dim bad = colours, t = plain text
     Moving{entry / close doors; exit / open doors}@1,1        a second line of small text inside a state
     Idle > Paid: insert coin [enough] / count it              arrows as in flow: > => +> ~> ; a line to itself is a loop
     lane Customer@0,0                                         activity: swim lane over the columns 0 to 0                                             */
  function steps(src, cap, mode) {
    const N = [], E = [], Z = [], L = [], by = {};
    src.map((l) => l.trim()).filter(Boolean).forEach((l) => {
      if (/^zone\s/.test(l)) { Z.push(zoneOf(l)); return; }
      let m = l.match(/^lane\s+(.*?)@(-?[\d.]+)(?:,(-?[\d.]+))?$/); if (m) { L.push({ t: m[1], c0: +m[2], c1: +(m[3] || m[2]) }); return; }
      if (/@-?[\d.]+,-?[\d.]+\s*(\||$)/.test(l)) { l.split("|").map((s) => s.trim()).filter(Boolean).forEach((t) => { const q = t.match(/^(.*?)(?:\{(.*?)\})?(?::(\w+))?@(-?[\d.]+),(-?[\d.]+)$/); if (!q) throw new Error("bad box " + t); const n = { k: q[1].trim(), sub: q[2] ? q[2].split(";").map((s) => s.trim()) : [], kind: q[3] || "", c: +q[4], r: +q[5] }; if (by[n.k]) throw new Error("twice " + n.k); if (n.kind && !["start", "end", "d", "bar", "t", "hl", "ok", "new", "dim", "bad"].includes(n.kind)) throw new Error("no such kind " + t); by[n.k] = n; N.push(n); }); return; }
      const q = l.match(/^(.*?)\s*(<>|~>|=>|\+>|>)\s*(.*)$/), names = N.map((n) => n.k).sort((a, b) => b.length - a.length); let to = null; if (q) to = names.find((k) => q[3] === k || q[3].startsWith(k + ":") || q[3].startsWith(k + " :")); if (!q || !by[q[1]] || !to) throw new Error("bad arrow " + l);
      const label = q[3].slice(to.length).replace(/^\s*:\s*/, "").trim(); E.push({ a: q[1], b: to, op: q[2], eb: "head", ea: q[2] === "<>" ? "head" : "", dash: q[2] === "~>", cls: q[2] === "=>" ? "hot" : q[2] === "+>" ? "good" : "", grp: mode === "activity" && !label ? "in" + to + q[2] : null, label });
    });
    N.forEach((n) => {
      const nm = n.k.replace(/#\d+$/, "");
      if (n.kind === "start" || n.kind === "end") { n.w = n.h = 24; n.mid = 1; return; } if (n.kind === "bar") { n.bar = 1; n.w = 96; n.h = 12; return; }
      if (n.kind === "t") { n.ls = wrap(nm, SF, 170); n.w = up(wide(n.ls, SF) + 8, 24); n.h = up(n.ls.length * 17 + 4, 24); return; }
      if (n.kind === "d") { n.ls = wrap(nm, EF, 104); const t = wide(n.ls, EF), th = n.ls.length * 16; n.h = n.ls.length < 2 ? 72 : n.ls.length < 3 ? 96 : 120; n.w = up((t + 10) / (1 - th / n.h), 24); n.mid = 1; return; }
      n.ls = wrap(nm, NF, 150); n.w = Math.max(96, up(Math.max(wide(n.ls, NF) + 28, ...n.sub.map((s) => tw(s, SF) + 26)), 24)); n.h = Math.max(48, up(n.ls.length * 18 + 14 + (n.sub.length ? n.sub.length * 17 + 14 : 0), 24));
    });
    const o = { gx: 60, gy: 48, zones: Z, lanes: L, lw: 130, loopSide: "y" }, R = graph(N, E, o);
    const node = (n) => {
      const x = n.x, y = n.y, w = n.W, h = n.H, mx = x + w / 2, my = y + h / 2;
      if (n.kind === "start") return `<g class="node ustart"><circle cx="${mx}" cy="${my}" r="10"/></g>`; if (n.kind === "end") return `<g class="node uend"><circle cx="${mx}" cy="${my}" r="11"/><circle class="in" cx="${mx}" cy="${my}" r="6.5"/></g>`;
      if (n.kind === "bar") return `<g class="node ubar">${box(x, y + 1, w, h - 2, "", 3)}</g>`; if (n.kind === "t") return `<g class="note">${txt(mx, my, n.ls, "tl", { lh: 17 })}</g>`;
      if (n.kind === "d") return `<g class="node udec"><path d="M${mx},${y} L${x + w},${my} L${mx},${y + h} L${x},${my} Z"/>${txt(mx, my + 0.5, n.ls, "el", { lh: 16 })}</g>`;
      const tone = COL[n.kind] || (mode === "state" ? "st" : "act"), s = n.sub.length * 17 + 12, th = n.sub.length ? h - s : h;
      return `<g class="node us-${tone}">${box(x, y, w, h, "", mode === "state" ? 16 : 10)}${txt(mx, y + th / 2 + 0.5, n.ls, "nl")}${n.sub.length ? `<line x1="${x}" y1="${y + th}" x2="${x + w}" y2="${y + th}"/>${n.sub.map((t, i) => `<text class="um" x="${x + 13}" y="${r1(y + th + 6 + 17 * i + 8.5)}" dominant-baseline="central">${esc(t)}</text>`).join("")}` : ""}</g>`;
    };
    const nm = (k) => { const n = by[k]; return n.kind === "start" ? "[start]" : n.kind === "end" ? "[end]" : n.kind === "bar" ? "[fork or join]" : n.kind === "d" ? `question "${k.replace(/\^/g, " ")}"` : k.replace(/\^/g, " ").replace(/#(\d+)$/, " ($1)"); };
    const words = `${mode === "state" ? "States" : "Steps"}: ${N.filter((n) => !["start", "end", "bar", "d", "t"].includes(n.kind)).map((n) => nm(n.k) + (n.sub.length ? ` (${n.sub.join("; ")})` : "")).join(", ")}. ${mode === "state" ? "Changes" : "Order"}: ${E.map((e) => `${nm(e.a)} -> ${nm(e.b)}${e.label ? `: ${e.label}` : ""}`).join("; ")}.${L.length ? ` Who does it: ${L.map((l) => `${l.t}: ${N.filter((n) => n.c >= l.c0 && n.c <= l.c1 && !["start", "end", "bar"].includes(n.kind)).map((n) => nm(n.k)).join(", ")}`).join("; ")}.` : ""}${Z.length ? ` Groups: ${Z.map((z) => `${z.t} (${N.filter((n) => n.c >= z.c0 && n.c <= z.c1 && n.r >= z.r0 && n.r <= z.r1).map((n) => nm(n.k)).join(", ")})`).join("; ")}.` : ""}${N.some((n) => n.kind === "t") ? ` Notes: ${N.filter((n) => n.kind === "t").map((n) => n.k).join("; ")}.` : ""}`;
    return finish(R, cap, node, o, words.replace(/(\S)#(\d+)/g, "$1 ($2)"));
  }

  /* ---------- usecase ----------
     Member:actor@0,1 | Borrow a book@1,0        ovals; actor = a person or another system outside
     system Library@1,0,2,3                      the frame around the use cases
     Member -- Borrow a book                     a ..> b: «include»     Student --|> Member                                                         */
  function usecase(src, cap) {
    const N = [], E = [], by = {}; let sys = null;
    src.map((l) => l.trim()).filter(Boolean).forEach((l) => {
      if (/^system\s/.test(l)) { sys = zoneOf(l.replace(/^system/, "zone")); return; }
      if (/@-?[\d.]+,-?[\d.]+\s*(\||$)/.test(l)) { l.split("|").map((s) => s.trim()).filter(Boolean).forEach((t) => { const q = t.match(/^(.*?)(?::(\w+))?@(-?[\d.]+),(-?[\d.]+)$/); const n = { k: q[1].trim(), kind: q[2] || "", c: +q[3], r: +q[4] }; if (by[n.k]) throw new Error("twice " + n.k); by[n.k] = n; N.push(n); }); return; }
      const w = l.match(/\s(--\|>|\.\.>|--)\s/); if (!w) throw new Error("bad line " + l); const a = l.slice(0, w.index).trim(), R = l.slice(w.index + w[0].length).trim(), b = N.map((n) => n.k).sort((p, q) => q.length - p.length).find((k) => R === k || R.startsWith(k + ":")); if (!by[a] || !b) throw new Error("unknown name " + l); E.push({ a, b, op: w[1], label: R.slice(b.length).replace(/^\s*:\s*/, "") });
    });
    N.forEach((n) => { if (n.kind === "actor") { n.ls = wrap(n.k, EF, 110); n.w = Math.max(48, wide(n.ls, EF) + 6); n.h = 62 + n.ls.length * 16; } else { n.ls = wrap(n.k, EF, 128); n.w = wide(n.ls, EF) * 1.28 + 44; n.h = n.ls.length * 17 + 30; } });
    const cx = [], cy = [], lab = Math.max(0, ...E.map((e) => (e.label ? tw(e.label, EF) + 44 : 0)));
    N.forEach((a) => N.forEach((b) => { if (a.c < b.c) cx.push([a.c, b.c, a.w / 2 + b.w / 2 + (a.kind === "actor" || b.kind === "actor" ? 86 : Math.max(56, a.c + 1 === b.c ? lab : 0))]); if (a.r < b.r && a.c === b.c) cy.push([a.r, b.r, a.h / 2 + b.h / 2 + (E.some((e) => e.label && ((e.a === a.k && e.b === b.k) || (e.b === a.k && e.a === b.k))) ? 56 : 24)]); if (a.r < b.r) cy.push([a.r, b.r, 30]); }));
    const sx = solve(N.map((n) => n.c), cx), sy = solve(N.map((n) => n.r), cy); N.forEach((n) => { n.cx = sx(n.c); n.cy = sy(n.r); });
    const edge = (n, tx, ty) => { const dx = tx - n.cx, dy = ty - n.cy; if (n.kind === "actor") { const k = Math.min((n.w / 2 + 4) / (Math.abs(dx) || 1e-9), (n.h / 2 + 4) / (Math.abs(dy) || 1e-9)); return [n.cx + dx * k, n.cy + dy * k]; } const k = 1 / Math.sqrt((dx / (n.w / 2)) ** 2 + (dy / (n.h / 2)) ** 2); return [n.cx + dx * k, n.cy + dy * k]; };
    const id = S.id("u"); let back = "", wires = "", ends = "", labels = "", x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const see = (x, y, w, h) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h); };
    N.forEach((n) => see(n.cx - n.w / 2, n.cy - n.h / 2, n.w, n.h));
    if (sys) { const Q = N.filter((n) => n.kind !== "actor" && n.c >= sys.c0 && n.c <= sys.c1 && n.r >= sys.r0 && n.r <= sys.r1), a = Math.min(...Q.map((n) => n.cx - n.w / 2)) - 22, b = Math.min(...Q.map((n) => n.cy - n.h / 2)) - 42, c = Math.max(...Q.map((n) => n.cx + n.w / 2)) + 22, d = Math.max(...Q.map((n) => n.cy + n.h / 2)) + 20; back = `<rect class="usys" x="${r1(a)}" y="${r1(b)}" width="${r1(c - a)}" height="${r1(d - b)}" rx="8"/><text class="un" x="${r1((a + c) / 2)}" y="${r1(b + 20)}" text-anchor="middle" dominant-baseline="central">${esc(sys.t)}</text>`; see(a, b, c - a, d - b); }
    E.forEach((e) => {
      const A = by[e.a], B = by[e.b], p = edge(A, B.cx, B.cy), q = edge(B, A.cx, A.cy), L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = [(p[0] - q[0]) / L, (p[1] - q[1]) / L], v = [-u[1], u[0]], at = (l, s) => `${r1(q[0] + u[0] * l + v[0] * s)},${r1(q[1] + u[1] * l + v[1] * s)}`; let t = q;
      if (e.op === "--|>") { ends += `<path class="ue hol" d="M${at(0, 0)} L${at(14, 8)} L${at(14, -8)} Z"/>`; t = [q[0] + u[0] * 14, q[1] + u[1] * 14]; } if (e.op === "..>") ends += `<path class="ue opn" d="M${at(10, 5.5)} L${at(0.5, 0)} L${at(10, -5.5)}"/>`;
      wires += `<path class="wire${e.op === "..>" ? " async" : ""}" data-a="${esc(e.a)}" data-b="${esc(e.b)}" data-o="${esc(e.op)}" d="M${r1(p[0])},${r1(p[1])} L${r1(t[0])},${r1(t[1])}"/>`;
      if (e.label) { const w = tw(e.label, EF) + 8, mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; labels += `<g class="lbl">${box(mx - w / 2, my - 10, w, 20, "ul0", 4)}${txt(mx, my + 0.5, [e.label], "el")}</g>`; }
    });
    const ns = N.map((n) => { if (n.kind === "actor") { const t = n.cy - n.h / 2, x = n.cx; return `<g class="uact"><rect class="uhit" x="${r1(x - n.w / 2)}" y="${r1(t)}" width="${r1(n.w)}" height="${r1(n.h)}"/><circle cx="${r1(x)}" cy="${r1(t + 11)}" r="9"/><path d="M${r1(x)},${r1(t + 20)} V${r1(t + 38)} M${r1(x - 15)},${r1(t + 27)} H${r1(x + 15)} M${r1(x)},${r1(t + 38)} L${r1(x - 12)},${r1(t + 55)} M${r1(x)},${r1(t + 38)} L${r1(x + 12)},${r1(t + 55)}"/>${txt(x, t + 60 + n.ls.length * 8, n.ls, "el", { lh: 16 })}</g>`; } return `<g class="node uuse${n.kind ? " u-" + n.kind : ""}"><path d="M${r1(n.cx - n.w / 2)},${r1(n.cy)} a${r1(n.w / 2)},${r1(n.h / 2)} 0 1,1 ${r1(n.w)},0 a${r1(n.w / 2)},${r1(n.h / 2)} 0 1,1 ${r1(-n.w)},0 Z"/>${txt(n.cx, n.cy + 0.5, n.ls, "el", { lh: 17 })}</g>`; }).join("");
    const say = { "--": "takes part in", "..>": "->", "--|>": "is a kind of" };
    return { html: svg(x1 - x0 + 24, y1 - y0 + 24, back + wires + ends + ns + labels, cap, id, { x0: x0 - 12, y0: y0 - 12 }), words: `${sys ? `Inside the system "${sys.t}": ` : "Use cases: "}${N.filter((n) => n.kind !== "actor").map((n) => n.k).join(", ")}. Outside: ${N.filter((n) => n.kind === "actor").map((n) => n.k).join(", ")}. Lines: ${E.map((e) => `${e.a} ${say[e.op]} ${e.b}${e.label ? ` (${e.label})` : ""}`).join("; ")}.` };
  }

  /* ---------- useq: a UML sequence diagram ----------
     anna:actor | desk: Desk | book: Book        who takes part (at most 5)
     0>1: borrow(book)                           a call: opens a bar on the receiver      1-->0: ok   the answer: closes it
     0>>1: notify()                              a message without waiting (open arrow)    1>1: check()   a call to itself
     alt [free] / else [taken] / opt [..] / loop [..] / end       frames                  0: text   a small note         x 2   the end of an object  new 1>2: create   */
  function useq(src, cap) {
    const id = S.id("q"), L0 = src.map((s) => s.trim()).filter(Boolean), P = L0.shift().split("|").map((s) => { const m = s.trim().match(/^(.*?)(?::(actor))?$/); return { t: m[1].trim(), actor: !!m[2] }; }), n = P.length, ev = [];
    L0.forEach((l) => {
      let m;
      if ((m = l.match(/^(alt|opt|loop|par)\s*(\[.*\])?$/))) ev.push({ t: "open", k: m[1], g: m[2] || "" }); else if ((m = l.match(/^else\s*(\[.*\])?$/))) ev.push({ t: "else", g: m[1] || "" }); else if (l === "end") ev.push({ t: "close" });
      else if ((m = l.match(/^x\s*(\d)$/))) ev.push({ t: "x", a: +m[1] });
      else if ((m = l.match(/^(new\s+)?(\d)\s*(-->|>>|>)\s*(\d)\s*:\s*(.*)$/))) ev.push({ t: "msg", make: !!m[1], a: +m[2], op: m[3], b: +m[4], s: m[5] }); else if ((m = l.match(/^(\d)\s*:\s*(.*)$/))) ev.push({ t: "note", a: +m[1], s: m[2] }); else throw new Error("bad line " + l);
    });
    ev.forEach((e) => [e.a, e.b].forEach((i) => { if (i !== undefined && i >= n) throw new Error("no such lane " + i); }));
    P.forEach((p) => { p.ls = p.actor ? [p.t] : wrap(p.t, NF, 150); p.w = Math.max(p.actor ? 50 : 92, wide(p.ls, NF) + (p.actor ? 6 : 26)); }); const top = Math.max(...P.map((p) => (p.actor ? 70 : p.ls.length * 18 + 20))), gap = P.slice(1).map((p, i) => Math.max(n > 3 ? 130 : 170, (p.w + P[i].w) / 2 + 24));
    ev.forEach((e) => { if (e.t === "msg" && e.a !== e.b) { const lo = Math.min(e.a, e.b), hi = Math.max(e.a, e.b), need = tw(e.s, EF) + 40 + (e.make ? P[e.b].w / 2 : 0); let have = 0; for (let i = lo; i < hi; i++) have += gap[i]; if (have < need) for (let i = lo; i < hi; i++) gap[i] += (need - have) / (hi - lo); } if (e.t === "msg" && e.a === e.b && e.a < n - 1) gap[e.a] = Math.max(gap[e.a], tw(e.s, EF) + 52); if (e.t === "note") { e.ls = wrap(e.s, SF, 170); e.w = wide(e.ls, SF) + 20; if (e.a < n - 1) gap[e.a] = Math.max(gap[e.a], e.w / 2 + 40); if (e.a) gap[e.a - 1] = Math.max(gap[e.a - 1], e.w / 2 + 40); } });
    { const st2 = []; ev.forEach((e, i) => { if (e.t === "open") { let d = 0, more = false; for (let j = i + 1; j < ev.length; j++) { if (ev[j].t === "open") d++; else if (ev[j].t === "close") { if (!d) break; d--; } else if (ev[j].t === "else" && !d) more = ev[j]; } st2.push({ last: more, open: more === false }); } else if (e.t === "else") { const f = st2[st2.length - 1]; if (f && f.last === e) f.open = true; } else if (e.t === "close") st2.pop(); else if (e.op === "-->") e.keep = st2.some((f) => !f.open); }); }
    let depth = 0, maxD = 0; ev.forEach((e) => { if (e.t === "open") maxD = Math.max(maxD, ++depth); if (e.t === "close") depth--; }); if (depth) throw new Error("a frame is not closed");
    const selfR = Math.max(0, ...ev.filter((e) => e.t === "msg" && e.a === e.b && e.a === n - 1).map((e) => tw(e.s, EF) + 50 - P[n - 1].w / 2)), noteR = Math.max(0, ...ev.filter((e) => e.t === "note" && e.a === n - 1).map((e) => e.w / 2 - P[n - 1].w / 2)), noteL = Math.max(0, ...ev.filter((e) => e.t === "note" && e.a === 0).map((e) => e.w / 2 - P[0].w / 2)), side = 14 + maxD * 12;
    const X = [side + noteL + P[0].w / 2]; gap.forEach((g, i) => X.push(X[i] + g)); let W = X[n - 1] + P[n - 1].w / 2 + Math.max(selfR, noteR) + side; ev.forEach((e) => { if ((e.t === "open" || e.t === "else") && e.g) W = Math.max(W, side + tw(e.g, BF) + 90); });
    let y = 10 + top + 18, body = "", fr = "", bars = "", lab = ""; const act = P.map(() => []), born = P.map(() => 10 + top), dead = {}, st = []; const close = (i, yy) => { const b = act[i].pop(); if (!b) return; bars += `<rect class="uact2" x="${r1(X[i] - 5 + act[i].length * 5)}" y="${r1(b)}" width="10" height="${r1(Math.max(10, yy - b))}" rx="2"/>`; }, off = (i, dir) => { const k = act[i].length; return k ? (dir > 0 ? 5 + (k - 1) * 5 : -5 + (k - 1) * 5) : 0; }; let headLater = {};
    ev.forEach((e) => {
      if (e.t === "open") { st.push({ k: e.k, y, d: st.length, cuts: [], lv: act.map((q) => q.length) }); const w = tw(e.k, BF) + 20, x = 6 + (st.length - 1) * 12; lab += `<path class="uft" d="M${x},${r1(y)} h${r1(w)} v14 l-8,8 h${r1(-(w - 8))} Z"/>${txt(x + (w - 6) / 2, y + 11, [e.k], "bl")}${e.g ? `<g class="lbl">${box(x + w + 6, y + 2, tw(e.g, BF) + 8, 19, "ul0", 3)}${txt(x + w + 10 + tw(e.g, BF) / 2, y + 12, [e.g], "zl2")}</g>` : ""}`; y += 34; return; }
      if (e.t === "else") { const f = st[st.length - 1]; f.cuts.push(y); if (e.g) lab += `<g class="lbl">${box(14 + f.d * 12, y + 4, tw(e.g, BF) + 8, 19, "ul0", 3)}${txt(18 + f.d * 12 + tw(e.g, BF) / 2, y + 14, [e.g], "zl2")}</g>`; y += 32; return; }
      if (e.t === "close") { const f = st.pop(), x = 6 + f.d * 12; fr += `<rect class="ufr" x="${x}" y="${r1(f.y)}" width="${r1(W - 2 * x)}" height="${r1(y - f.y + 4)}" rx="3"/>${f.cuts.map((c) => `<line class="ucut" x1="${x}" y1="${r1(c)}" x2="${r1(W - x)}" y2="${r1(c)}"/>`).join("")}`; y += 18; return; }
      if (e.t === "x") { while (act[e.a].length) close(e.a, y); body += `<path class="cross" d="M${r1(X[e.a] - 8)},${r1(y)} l16,16 m0,-16 l-16,16"/>`; dead[e.a] = y + 8; y += 26; return; }
      if (e.t === "note") { const h = e.ls.length * 17 + 12; lab += `<g class="self">${box(X[e.a] - e.w / 2, y, e.w, h, "", 6)}${txt(X[e.a], y + h / 2 + 0.5, e.ls, "tl", { lh: 17 })}</g>`; y += h + 12; return; }
      if (e.a === e.b) { const x = X[e.a] + off(e.a, 1), h = 24; body += `<path class="wire" d="M${r1(x)},${r1(y + 10)} h28 v${h - 4} h${r1(-(28 - 8))}" marker-end="url(#${id}a)"/>`; lab += txt(X[e.a] + off(e.a, 1) + 36, y + 20, [e.s], "el", { a: "start" }); bars += `<rect class="uact2" x="${r1(X[e.a] + act[e.a].length * 5 - 5)}" y="${r1(y + 28)}" width="10" height="16" rx="2"/>`; y += 56; return; }
      const dir = e.b > e.a ? 1 : -1, ly = y + 20, x1 = X[e.a] + off(e.a, dir); let x2;
      if (e.make) { x2 = X[e.b] - dir * P[e.b].w / 2; headLater[e.b] = ly - (P[e.b].ls.length * 18 + 20) / 2; born[e.b] = ly + (P[e.b].ls.length * 18 + 20) / 2; } else { if (e.op === ">") act[e.b].push(ly); x2 = X[e.b] + (act[e.b].length ? off(e.b, -dir) : 0); }
      const tip = x2 - dir * 1; body += `<line class="wire${e.op === "-->" || e.make ? " async" : ""}" x1="${r1(x1)}" y1="${r1(ly)}" x2="${r1(e.op === ">" && !e.make ? x2 - dir * 3 : tip)}" y2="${r1(ly)}"${e.op === ">" && !e.make ? ` marker-end="url(#${id}a)"` : ""}/>${e.op === ">" && !e.make ? "" : `<path class="ue opn" d="M${r1(tip - dir * 9)},${r1(ly - 5)} L${r1(tip)},${r1(ly)} L${r1(tip - dir * 9)},${r1(ly + 5)}"/>`}`;
      const mid = e.make ? (x1 + x2) / 2 : (X[e.a] + X[e.b]) / 2, w = tw(e.s, EF) + 8; lab += `<rect class="mbg" x="${r1(mid - w / 2)}" y="${r1(ly - 19)}" width="${r1(w)}" height="16"/>${txt(mid, ly - 10, [e.s], "el")}`;
      if (e.op === "-->" && !(e.keep && act[e.a].length <= Math.min(...st.map((f) => f.lv[e.a])))) close(e.a, ly); y += e.make ? 44 : 36;
    });
    P.forEach((_, i) => { while (act[i].length) close(i, y); }); const H = y + 8;
    const heads = P.map((p, i) => { const h = p.actor ? 70 : p.ls.length * 18 + 20, t = headLater[i] !== undefined ? headLater[i] : 10 + top - h, e = dead[i] || H - 4; return `<line class="life" x1="${r1(X[i])}" y1="${r1(born[i])}" x2="${r1(X[i])}" y2="${r1(e)}"/>` + (p.actor ? `<g class="uact"><rect class="uhit" x="${r1(X[i] - p.w / 2)}" y="${r1(t)}" width="${r1(p.w)}" height="70"/><circle cx="${r1(X[i])}" cy="${r1(t + 10)}" r="8"/><path d="M${r1(X[i])},${r1(t + 18)} v15 m-13,-9 h26 m-13,9 l-10,14 m10,-14 l10,14"/>${txt(X[i], t + 60, p.ls, "nl")}</g>` : `<g class="node g-s">${box(X[i] - p.w / 2, t, p.w, h, "", 4)}${txt(X[i], t + h / 2 + 0.5, p.ls, "nl")}</g>`); }).join("");
    const nm = (i) => P[i].t; let k = 0;
    const words = `Between ${P.map((p) => p.t).join(", ")}. In order: ${ev.map((e) => e.t === "open" ? `[${e.k} ${e.g}:` : e.t === "else" ? `; otherwise ${e.g}:` : e.t === "close" ? "end of the frame]" : e.t === "x" ? `${nm(e.a)} ends` : e.t === "note" ? `(${nm(e.a)}: ${e.s})` : `${++k}) ${nm(e.a)} ${e.op === "-->" ? "answers" : e.op === ">>" ? "tells, without waiting," : e.make ? "creates" : "calls"} ${e.a === e.b ? "itself" : nm(e.b)}: ${e.s}`).join("; ")}.`;
    return { html: svg(W, H, fr + heads + body + bars + lab, cap, id), words };
  }

  Object.assign(S.KINDS, { uml, state: (s, c) => steps(s, c, "state"), activity: (s, c) => steps(s, c, "activity"), usecase, useq });
})();
