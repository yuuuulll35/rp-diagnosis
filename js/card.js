const ShareCard = (() => {
  const W = 1080, H = 1350;
  const C = { plum: '#7a4f5c', ink: '#5a3743', ink2: '#8a6a73', ink3: '#b89ea6', cream: '#fffaf3', pink: '#f7a8c4', pinkD: '#ee86ac', pinkL: '#fde9ef', pinkLine: '#f4cad8', back: '#fde3ec', blue: '#6fa8dc', track: '#f3e6ea' };
  const PIX = "'Galmuri11', 'Pretendard', sans-serif", TX = "'Pretendard', system-ui, sans-serif";

  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function lines(g, text, max) {
    const words = String(text).split(/\s+/), out = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (g.measureText(t).width <= max || !cur) cur = t; else { out.push(cur); cur = w; }
    }
    if (cur) out.push(cur);
    if (out.length === 2) {
      let best = out, bw = Infinity;
      for (let i = 1; i < words.length; i++) {
        const l1 = words.slice(0, i).join(' '), l2 = words.slice(i).join(' ');
        const m = Math.max(g.measureText(l1).width, g.measureText(l2).width);
        if (m <= max && m < bw) { bw = m; best = [l1, l2]; }
      }
      return best;
    }
    return out;
  }
  function textBlock(g, text, x, y, max, lh, maxLines = 3) {
    let ls = lines(g, text, max);
    if (ls.length > maxLines) { ls = ls.slice(0, maxLines); ls[maxLines - 1] = ls[maxLines - 1].replace(/\s*\S*$/, '…'); }
    ls.forEach((l, i) => g.fillText(l, x, y + i * lh));
    return ls.length * lh;
  }
  function fitLine(g, text, x, y, max, weight, size, min, family) {
    let s = size;
    for (; s > min; s -= 2) { g.font = `${weight} ${s}px ${family}`; if (g.measureText(text).width <= max) break; }
    g.font = `${weight} ${s}px ${family}`;
    let t = String(text);
    if (g.measureText(t).width > max) { while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1); t += '…'; }
    g.fillText(t, x, y);
  }
  function spark(g, x, y, s, color) {
    g.save(); g.translate(x, y); g.scale(s / 24, s / 24); g.translate(-12, -12); g.fillStyle = color;
    g.fill(new Path2D('M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z')); g.restore();
  }
  function burst(g, cx, cy, r1, r2, n) {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = Math.PI * i / n - Math.PI / 2, r = i % 2 ? r2 : r1;
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.closePath(); g.fillStyle = '#ffe39a'; g.fill();
  }
  function img(svg, size) {
    return new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i); i.onerror = no;
      i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', `<svg width="${size}" height="${size}" `));
    });
  }
  function ribbon(g, text, cx, y) {
    g.font = `700 30px ${PIX}`;
    const w = g.measureText(text).width + 72, h = 62, x = cx - w / 2;
    g.fillStyle = C.plum;
    [[x - 40, 1], [x + w + 40, -1]].forEach(([tx, d]) => {
      g.beginPath(); g.moveTo(tx, y + 16); g.lineTo(tx + d * 44, y + 16); g.lineTo(tx + d * 44, y + h + 10); g.lineTo(tx, y + h + 10); g.lineTo(tx + d * 18, y + 16 + (h - 6) / 2); g.closePath(); g.fill();
    });
    rr(g, x, y, w, h, 16); g.fillStyle = C.pinkD; g.fill(); g.lineWidth = 5; g.strokeStyle = C.plum; g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cx, y + h / 2 + 2);
    g.textBaseline = 'alphabetic';
  }
  function gauge(g, ax, s, r, x, y, w) {
    g.textAlign = 'left'; g.font = `700 27px ${TX}`; g.fillStyle = C.ink; g.fillText(ax.name, x, y);
    g.textAlign = 'right'; g.font = `700 22px ${TX}`;
    if (r == null) { g.fillStyle = C.pinkD; g.fillText(String(s), x + w, y); }
    else {
      const t2 = `로그 ${r}`; g.fillStyle = C.blue; g.fillText(t2, x + w, y);
      const w2 = g.measureText(t2).width; g.fillStyle = C.ink3; g.fillText('·', x + w - w2 - 12, y);
      g.fillStyle = C.pinkD; g.fillText(`본인 ${s}`, x + w - w2 - 30, y);
    }
    g.font = `500 20px ${TX}`; g.fillStyle = C.ink3;
    const lw = 118, ty = y + 26, th = 14, tx = x + lw, tw = w - lw * 2;
    g.textAlign = 'left'; g.fillText(ax.left, x, ty + 12);
    g.textAlign = 'right'; g.fillText(ax.right, x + w, ty + 12);
    rr(g, tx, ty, tw, th, th / 2); g.fillStyle = C.track; g.fill();
    const a = r == null ? Math.min(s, 50) : Math.min(s, r), b = r == null ? Math.max(s, 50) : Math.max(s, r);
    const grd = g.createLinearGradient(tx + tw * a / 100, 0, tx + tw * b / 100, 0);
    grd.addColorStop(0, C.pink); grd.addColorStop(1, r == null ? C.pink : '#bcd8f2');
    rr(g, tx + tw * a / 100, ty, Math.max(th, tw * (b - a) / 100), th, th / 2); g.fillStyle = grd; g.fill();
    const mk = (v, col) => { g.beginPath(); g.arc(tx + tw * v / 100, ty + th / 2, 14, 0, Math.PI * 2); g.fillStyle = col; g.fill(); g.lineWidth = 4.5; g.strokeStyle = C.plum; g.stroke(); };
    mk(s, C.pinkD); if (r != null) mk(r, C.blue);
  }

  async function draw(o) {
    try { await Promise.all([`700 40px Galmuri11`, `700 30px Pretendard`, `500 30px Pretendard`].map(f => document.fonts.load(f))); } catch {}
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');

    const bg = g.createLinearGradient(0, 0, W * .2, H);
    bg.addColorStop(0, '#cfeaff'); bg.addColorStop(.48, '#e6defe'); bg.addColorStop(1, '#ffd9e7');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    [[70, 70, 46, '#fff'], [1010, 120, 34, C.pink], [40, 640, 30, '#fff'], [1040, 760, 40, '#fff'], [90, 1290, 28, C.pink], [1000, 1300, 30, '#fff']].forEach(([x, y, s, c]) => spark(g, x, y, s, c));

    const cx = 80, cy = 70, cw = W - 160, ch = H - 140;
    g.save(); g.translate(W / 2, H / 2); g.rotate(-1.6 * Math.PI / 180); g.translate(-W / 2 - 6, -H / 2 + 14);
    rr(g, cx, cy, cw, ch, 48); g.fillStyle = C.back; g.fill(); g.lineWidth = 5; g.strokeStyle = C.plum; g.stroke(); g.restore();
    rr(g, cx, cy, cw, ch, 48); g.fillStyle = C.cream; g.fill(); g.lineWidth = 5; g.strokeStyle = C.plum; g.stroke();

    ribbon(g, `부화 증명서 No.${o.T.no}`, W / 2, cy + 44);

    const roomy = !(o.role || o.nick), fs = roomy ? 270 : 196, fx = W / 2 - fs / 2, fy = cy + (roomy ? 214 : 200);
    rr(g, fx, fy, fs, fs, 36);
    const fg = g.createLinearGradient(fx, fy, fx + fs * .5, fy + fs);
    fg.addColorStop(0, '#cfeaff'); fg.addColorStop(.55, '#e8ddff'); fg.addColorStop(1, '#ffd3e4');
    g.fillStyle = fg; g.fill(); g.lineWidth = 5; g.strokeStyle = C.plum; g.stroke();
    g.save(); rr(g, fx, fy, fs, fs, 36); g.clip(); burst(g, W / 2, fy + fs / 2, fs * .45, fs * .33, 12); g.restore();
    try { const ss = Math.round(fs * .74), sp = await img(Sprites.svg(o.T.sprite), ss); g.imageSmoothingEnabled = false; g.drawImage(sp, W / 2 - ss / 2, fy + (fs - ss) / 2, ss, ss); } catch {}

    g.font = `700 24px ${TX}`;
    const sw = g.measureText(o.T.say).width + 40, sx = fx + fs * .6, sy = fy - 34;
    rr(g, sx, sy, sw, 54, 26); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 5; g.strokeStyle = C.plum; g.stroke();
    g.beginPath(); g.moveTo(sx + 24, sy + 52); g.lineTo(sx + 46, sy + 52); g.lineTo(sx + 24, sy + 74); g.closePath(); g.fillStyle = C.plum; g.fill();
    g.beginPath(); g.moveTo(sx + 28, sy + 49); g.lineTo(sx + 41, sy + 49); g.lineTo(sx + 28, sy + 63); g.closePath(); g.fillStyle = '#fff'; g.fill();
    g.fillStyle = C.plum; g.textAlign = 'left'; g.fillText(o.T.say, sx + 20, sy + 36);

    g.textAlign = 'center';
    let y = fy + fs + 54;
    g.font = `700 28px ${TX}`; g.fillStyle = C.pinkD; g.fillText(o.T.creature, W / 2, y);
    y += 70; g.font = `700 60px ${PIX}`; g.fillStyle = C.plum; g.fillText(o.T.name, W / 2, y);
    y += 54; g.font = `500 26px ${TX}`; g.fillStyle = C.ink2; y += textBlock(g, o.T.sub, W / 2, y, cw - 220, 38, 2);

    y += roomy ? 10 : 2;
    const bx = cx + 70, bw = cw - 140;
    if (o.role || o.nick) {
      const bh = o.role && o.nick ? 154 : 120;
      rr(g, bx, y, bw, bh, 28); g.fillStyle = C.pinkL; g.fill();
      g.font = `700 22px ${TX}`; g.fillStyle = C.pinkD; g.fillText(o.role ? '로그가 본 캐릭터성' : '로그가 붙여준 별명', W / 2, y + 40);
      g.fillStyle = o.role ? C.pinkD : C.plum;
      fitLine(g, o.role || `“${o.nick}”`, W / 2, y + 100, bw - 60, 700, o.role ? 46 : 36, 28, PIX);
      if (o.role && o.nick) { g.fillStyle = C.ink; fitLine(g, `“${o.nick}”`, W / 2, y + 136, bw - 60, 600, 24, 20, TX); }
      y += bh + 52;
    } else {
      g.font = `700 24px ${TX}`;
      const tags = o.tags.map(t => t.length > 12 ? t.slice(0, 11) + '…' : t);
      while (tags.length > 1 && tags.reduce((s, t) => s + g.measureText(t).width + 58, -14) > bw) tags.pop();
      o = Object.assign({}, o, { tags });
      const pads = o.tags.map(t => g.measureText(t).width + 44), gap = 14, tot = pads.reduce((a, b) => a + b, 0) + gap * (pads.length - 1);
      let tx = W / 2 - tot / 2;
      o.tags.forEach((t, i) => {
        rr(g, tx, y, pads[i], 52, 26); g.fillStyle = C.pinkL; g.fill(); g.lineWidth = 4; g.strokeStyle = C.pinkLine; g.stroke();
        g.fillStyle = C.plum; g.fillText(t, tx + pads[i] / 2, y + 35); tx += pads[i] + gap;
      });
      y += 52 + 84;
    }

    const rows = o.axes.length, gapY = Math.min(112, (cy + ch - 104 - y) / (rows - .35));
    o.axes.forEach((ax, i) => gauge(g, ax, o.self[i], o.rec ? o.rec[i] : null, bx, y + i * gapY, bw));

    g.textAlign = 'center'; g.font = `700 22px ${PIX}`; g.fillStyle = C.ink3;
    g.fillText(`EGG LOG · ${o.date}`, W / 2, cy + ch - 44);
    return cv;
  }
  return { draw, W, H };
})();
