// Printed cover art for the game cases, drawn from the game's id. Decorative only.
const W = 96;
const H = 128;

function random(seed) {
  let a = Math.imul(seed + 11, 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const INK = {
  puzzle: ['#f2b632', '#16211f', '#fdf3d6'],
  roguelike: ['#8f2d2a', '#1d1413', '#f0c9a8'],
  party: ['#2f7fb8', '#f7f8f4', '#ffd23f'],
  simulation: ['#6d7f52', '#1c2417', '#e6ead2'],
};

const motifs = {
  puzzle(r, [, dark, light]) {
    let s = '';
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 3; x++) {
        const cx = x * 32;
        const cy = y * 32;
        const turn = Math.floor(r() * 4) * 90;
        s += `<path transform="rotate(${turn} ${cx + 16} ${cy + 16})" d="M${cx} ${cy}h32a32 32 0 0 1-32 32z" fill="${r() < 0.5 ? dark : light}"/>`;
      }
    }
    return s;
  },
  roguelike(r, [, dark, light]) {
    let s = `<rect width="${W}" height="${H}" fill="${dark}"/>`;
    let x = 5;
    let y = 0;
    for (let i = 0; i < 46; i++) {
      s += `<rect x="${x * 8}" y="${y * 8}" width="8" height="8" fill="${i % 9 === 8 ? light : INK.roguelike[0]}"/>`;
      if (r() < 0.45) y = Math.min(15, y + 1);
      else x = Math.max(1, Math.min(10, x + (r() < 0.5 ? -1 : 1)));
    }
    return `${s}<circle cx="${x * 8 + 4}" cy="${y * 8 + 4}" r="8" fill="${light}"/>`;
  },
  party(r, [, white, yellow]) {
    let s = '';
    for (let i = 0; i < 16; i++) {
      const x = r() * W;
      const y = r() * H;
      const size = 6 + r() * 15;
      const fill = r() < 0.5 ? white : yellow;
      s += r() < 0.5
        ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(size / 2).toFixed(1)}" fill="${fill}"/>`
        : `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${size.toFixed(1)}" height="4" transform="rotate(${Math.floor(r() * 180)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${fill}"/>`;
    }
    return s;
  },
  simulation(r, [, dark, light]) {
    let s = '';
    for (let i = 0; i < 6; i++) {
      const h = 18 + r() * 74;
      s += `<rect x="${i * 16}" y="${(H - h).toFixed(1)}" width="16" height="${h.toFixed(1)}" fill="${i % 2 ? dark : light}"/>`;
      for (let w = 0; w < h / 14 - 1; w++) {
        if (r() < 0.6) s += `<rect x="${i * 16 + 5}" y="${(H - h + 6 + w * 14).toFixed(1)}" width="6" height="6" fill="${INK.simulation[0]}"/>`;
      }
    }
    return s;
  },
};

export function cover(id, genre) {
  const colours = INK[genre];
  return `<svg class="cover" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">`
    + `<rect width="${W}" height="${H}" fill="${colours[0]}"/>${motifs[genre](random(id), colours)}</svg>`;
}

// Profit history: one bar per day, losses hang below the line with a hatched fill.
export function history(list, slots, label, titleOf) {
  const w = 14;
  const h = 44;
  const max = Math.max(1, ...list.map((d) => d.net));
  const min = Math.min(0, ...list.map((d) => d.net));
  const scale = h / (max - min);
  const zero = max * scale;
  const offset = slots - list.length;
  const bars = list.map((d, i) => {
    const size = Math.max(1.5, Math.abs(d.net) * scale);
    const x = (offset + i) * w;
    const y = d.net >= 0 ? zero - size : zero;
    return `<g><title>${titleOf(d)}</title><rect class="hit" x="${x}" y="0" width="${w}" height="${h}"/>`
      + `<rect class="${d.net >= 0 ? 'gain' : 'loss'}" x="${x + 1}" y="${y.toFixed(1)}" width="${w - 2}" height="${size.toFixed(1)}"/></g>`;
  }).join('');
  return `<svg class="history" viewBox="0 0 ${slots * w} ${h + 1}" preserveAspectRatio="none" role="img" aria-label="${label}">`
    + `<defs><pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="4" fill="#b3261e"/></pattern></defs>`
    + `${bars}<path d="M0 ${zero.toFixed(1)}H${slots * w}" class="zero"/></svg>`;
}
