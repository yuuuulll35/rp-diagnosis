const Sprites = (() => {
  const BASE = {
    o: '#6b4552', e: '#5a3743', w: '#ffffff', p: '#f6a9bd',
    k: '#4a3236', r: '#e58aa4', g: '#9a7f83', l: '#e9f6f1', i: '#f6b8c8'
  };
  const W = 32;

  class G {
    constructor() { this.c = new Array(W * W).fill(null); }
    set(x, y, k) { if (x >= 0 && y >= 0 && x < W && y < W) this.c[y * W + x] = k; return this; }
    get(x, y) { return (x < 0 || y < 0 || x >= W || y >= W) ? null : this.c[y * W + x]; }
    rect(x, y, w, h, k) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, k); return this; }
    ell(cx, cy, rx, ry, k) {
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, k);
      }
      return this;
    }
    egg(cx, cy, rx, rt, rb, k) {
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / (y + .5 < cy ? rt : rb);
        if (dx * dx + dy * dy <= 1) this.set(x, y, k);
      }
      return this;
    }
    tri(a, b, c, k) {
      const sd = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const p = [x + .5, y + .5], d1 = sd(p, a, b), d2 = sd(p, b, c), d3 = sd(p, c, a);
        if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) this.set(x, y, k);
      }
      return this;
    }
    px(list, k) { list.forEach(([x, y]) => this.set(x, y, k)); return this; }
    sym(list, k) { list.forEach(([x, y]) => { this.set(x, y, k); this.set(W - 1 - x, y, k); }); return this; }
    rows(x0, y0, arr) {
      arr.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') this.set(x0 + i, y0 + j, ch); }));
      return this;
    }
    outline(k = 'o') {
      const add = [];
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        if (this.get(x, y)) continue;
        if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push([x, y]);
      }
      add.forEach(([x, y]) => this.set(x, y, k));
      return this;
    }
    layer(fn) {
      const l = new G(); fn(l); l.outline();
      l.c.forEach((v, i) => { if (v) this.c[i] = v; });
      return this;
    }
  }

  const body = (g) => g.ell(16, 19.5, 12.2, 9.2, 'b');
  const limbs = (g, arms = true) => {
    if (arms) g.rect(2, 20, 2, 2, 'b').rect(28, 20, 2, 2, 'b');
    g.rect(9, 28, 4, 2, 'b').rect(19, 28, 4, 2, 'b');
  };
  const dotEyes = (g, y = 20) => g.rect(9, y, 2, 2, 'e').rect(21, y, 2, 2, 'e');
  const blush = (g, y = 22) => g.rect(6, y, 2, 1, 'p').rect(24, y, 2, 1, 'p');
  const MOUTH = {
    u: (g, y) => g.sym([[14, y], [15, y + 1]], 'e'),
    w: (g, y) => g.sym([[13, y], [14, y + 1], [15, y]], 'e'),
    dot: (g, y) => g.rect(15, y, 2, 1, 'e'),
    o: (g, y) => g.rect(15, y, 2, 2, 'e')
  };

  const DRAW = {
    bunny(g) {
      g.ell(11, 6.5, 2.4, 6.8, 'b').ell(21, 6.5, 2.4, 6.8, 'b');
      g.rect(10, 3, 2, 6, 'i').rect(20, 3, 2, 6, 'i');
      body(g); limbs(g); g.outline();
      dotEyes(g); blush(g); MOUTH.u(g, 22);
      g.layer(l => l.rows(24, 22, ['aa.aa', 'aaaaa', '.aaa.', '..a..']));
      return { b: '#fde8ee', a: '#e58aa4' };
    },
    fox(g) {
      g.ell(28.5, 22, 3.2, 5.2, 'b').ell(29.5, 17.6, 1.9, 1.7, 'w');
      g.tri([6.5, 2.5], [4.2, 14.5], [14, 11], 'b').tri([25.5, 2.5], [27.8, 14.5], [18, 11], 'b');
      g.tri([7, 6.5], [5.8, 12.4], [11, 11.2], 'i').tri([25, 6.5], [26.2, 12.4], [21, 11.2], 'i');
      body(g); limbs(g); g.outline();
      g.ell(16, 24.6, 4.6, 2.8, 'w');
      g.rect(8, 21, 3, 1, 'e').rect(21, 21, 3, 1, 'e');
      blush(g, 22);
      g.rect(15, 23, 2, 1, 'e').sym([[15, 25]], 'e');
      return { b: '#f9cbd7', i: '#ffffff' };
    },
    duck(g) {
      g.rows(14, 6, ['..b.', '.bb.', 'bbbb']);
      body(g); limbs(g); g.outline();
      dotEyes(g, 19); blush(g, 21);
      g.layer(l => l.ell(16, 22.6, 3.6, 1.7, 'a'));
      g.layer(l => l.ell(27, 25.5, 3, 3, 'k').set(26, 24, 'w').px([[28, 22], [29, 21]], 'g'));
      g.px([[30, 19], [29, 18], [31, 18], [30, 17]], 'r');
      return { b: '#ffffff', a: '#f6b8c8' };
    },
    octo(g) {
      g.ell(16, 17.5, 12, 9.5, 'b');
      [7, 13, 19, 25].forEach(x => g.ell(x, 26.5, 2.2, 3, 'b'));
      g.outline();
      g.rect(9, 18, 2, 2, 'e').rect(21, 18, 2, 2, 'e');
      blush(g, 20); MOUTH.dot(g, 21);
      g.px([[20, 17], [21, 16], [22, 16], [23, 17], [20, 20], [21, 21], [22, 21], [23, 20], [19, 18], [19, 19], [24, 18], [24, 19]], 'r');
      g.px([[25, 21], [25, 22], [26, 23]], 'r');
      g.layer(l => l.rect(11, 2, 10, 5, 'k').rect(11, 5, 10, 1, 'r').rect(8, 7, 16, 1, 'k'));
      return { b: '#a2d3c2' };
    },
    dog(g) {
      body(g); limbs(g);
      g.ell(5, 17.5, 2.6, 5, 'a').ell(27, 17.5, 2.6, 5, 'a');
      g.outline();
      g.ell(21.5, 20.5, 2.6, 2.4, 'c');
      dotEyes(g); blush(g, 22);
      g.rect(15, 22, 2, 1, 'e').sym([[14, 23], [15, 24]], 'e').rect(15, 25, 2, 1, 'r');
      return { b: '#ffffff', a: '#a2d3c2', c: '#d6ede4' };
    },
    cat(g) {
      g.tri([7, 5], [4.2, 14.5], [14.5, 11], 'b').tri([25, 5], [27.8, 14.5], [17.5, 11], 'b');
      g.set(7, 5, null).set(24, 5, null);
      g.tri([7.3, 8.2], [5.6, 12.6], [11.4, 11.2], 'i').tri([24.7, 8.2], [26.4, 12.6], [20.6, 11.2], 'i');
      body(g); limbs(g); g.outline();
      g.px([[8, 21], [9, 20], [10, 20], [11, 21]], 'e');
      g.rect(21, 20, 2, 2, 'e');
      blush(g, 22); MOUTH.w(g, 22);
      g.rect(15, 27, 2, 1, 'r');
      return { b: '#a2d3c2', i: '#f6b8c8' };
    },
    frog(g) {
      g.ell(10, 11.5, 3.9, 3.6, 'b').ell(22, 11.5, 3.9, 3.6, 'b');
      body(g); limbs(g); g.outline();
      g.rect(9, 11, 2, 2, 'e').rect(21, 11, 2, 2, 'e');
      blush(g, 21);
      g.rect(12, 22, 8, 1, 'e').set(11, 21, 'e').set(20, 21, 'e');
      g.layer(l => l.ell(27, 24.5, 2.9, 2.9, 'k').ell(27, 24.5, 1.9, 1.9, 'l').px([[25, 27], [24, 28]], 'g'));
      return { b: '#c6e8db' };
    },
    ghost(g) {
      g.ell(16, 13.5, 11, 10, 'b');
      g.rect(5, 13, 22, 12, 'b');
      [5, 6, 7, 11, 12, 13, 18, 19, 20, 24, 25, 26].forEach(x => g.set(x, 25, 'b'));
      [6, 12, 19, 25].forEach(x => g.set(x, 26, 'b'));
      g.rect(3, 17, 2, 2, 'b').rect(27, 17, 2, 2, 'b');
      g.outline();
      g.rect(9, 16, 2, 2, 'e').rect(21, 16, 2, 2, 'e');
      blush(g, 18); MOUTH.dot(g, 19);
      g.layer(l => l.rows(24, 21, ['.wiw.', 'iwwiw', 'rwrwr', 'rwrwr', '.rwr.']));
      return { b: '#ffffff' };
    },
    egg(g, opt = {}) {
      g.egg(16, 17, 11.6, 13, 10.6, 'b');
      g.rows(9, 10, ['.aa.', 'aaaa', 'aaaa', '.aa.']).rows(18, 17, ['.ii.', 'iiii', 'iiii', '.ii.']).rows(11, 22, ['aa', 'aa']).rows(20, 8, ['ii', 'ii']);
      g.outline();
      if (opt.crack) {
        const z = [[4, 17], [5, 16], [6, 17], [7, 18], [8, 17], [9, 16], [10, 17], [11, 18], [12, 17], [13, 16], [14, 17], [15, 18], [16, 17], [17, 16], [18, 17], [19, 18], [20, 17], [21, 16], [22, 17], [23, 18], [24, 17], [25, 16], [26, 17], [27, 18]];
        z.forEach(([x, y]) => { if (g.get(x, y) && g.get(x, y) !== 'o') g.set(x, y, 'o'); });
      }
      return { b: '#ffffff', a: '#a2d3c2', i: '#f8c5d2' };
    }
  };

  function toSVG(g, pal, cls) {
    let out = '';
    for (let y = 0; y < W; y++) {
      let x = 0;
      while (x < W) {
        const k = g.get(x, y);
        if (!k) { x++; continue; }
        let n = 1; while (x + n < W && g.get(x + n, y) === k) n++;
        out += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${pal[k] || '#f0f'}"/>`;
        x += n;
      }
    }
    return `<svg class="sprite ${cls}" viewBox="0 0 ${W} ${W}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${out}</svg>`;
  }

  const cache = {};
  function svg(name, opt = {}) {
    const key = name + JSON.stringify(opt);
    if (cache[key]) return cache[key];
    const g = new G();
    const pal = Object.assign({}, BASE, DRAW[name](g, opt));
    return (cache[key] = toSVG(g, pal, opt.cls || ''));
  }
  const ICONS = {
    heart: ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'],
    spark: ['...x...', '...x...', '..xxx..', 'xxxxxxx', '..xxx..', '...x...', '...x...'],
    note: ['...xxx', '...x.x', '...x..', '...x..', '.xxx..', 'xxxx..', '.xx...'],
    gem: ['.xxxxx.', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'],
    star: ['...x...', '..xxx..', 'xxxxxxx', '.xxxxx.', '.xx.xx.', 'x.....x'],
    dots: ['xxxxxxxxx', 'x.......x', 'x.x.x.x.x', 'x.......x', 'xxxxxxxxx', '.xx......', 'x........']
  };
  function icon(name, color, cls = '') {
    const rows = ICONS[name], w = rows[0].length, h = rows.length;
    let out = '';
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'x') out += `<rect x="${x}" y="${y}" width="1" height="1"/>`; }));
    return `<svg class="picon ${cls}" viewBox="0 0 ${w} ${h}" fill="${color}" shape-rendering="crispEdges" aria-hidden="true">${out}</svg>`;
  }
  return { svg, icon };
})();
