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

export const INK = {
  puzzle: ['#f2b632', '#16211f', '#fdf3d6'],
  roguelike: ['#8f2d2a', '#1d1413', '#f0c9a8'],
  party: ['#2f7fb8', '#f7f8f4', '#ffd23f'],
  simulation: ['#6d7f52', '#1c2417', '#e6ead2'],
  horror: ['#3d2c52', '#120c1a', '#d6ec7a'],
  racing: ['#d4552a', '#22282c', '#f7f8f4'],
  strategy: ['#2f5d7c', '#ead9b4', '#b5352c'],
  rpg: ['#2f8074', '#f4e3b5', '#1d2c44'],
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
  // eyes in the dark
  horror(r, [, dark, glow]) {
    let s = `<path d="M0 ${H}V${(20 + r() * 20).toFixed(1)}L${W / 2} 4 ${W} ${(20 + r() * 20).toFixed(1)}V${H}z" fill="${dark}"/>`;
    for (let row = 0; row < 5; row++) {
      if (r() < 0.2) continue;
      const x = 14 + r() * 56;
      const y = 34 + row * 19;
      const size = 3 + r() * 4;
      for (const side of [0, size * 2.6]) {
        s += `<circle cx="${(x + side).toFixed(1)}" cy="${y}" r="${size.toFixed(1)}" fill="${glow}"/><rect x="${(x + side - 0.8).toFixed(1)}" y="${(y - size * 0.8).toFixed(1)}" width="1.6" height="${(size * 1.6).toFixed(1)}" fill="${dark}"/>`;
      }
    }
    return s;
  },
  // a road into the distance with a chequered line
  racing(r, [, tar, white]) {
    const top = 20 + r() * 56;
    let s = `<path d="M${(top - 6).toFixed(1)} 34h12L${W + 8} ${H}H-8z" fill="${tar}"/>`;
    for (let i = 0; i < 5; i++) {
      const at = i / 5;
      const y = 38 + 90 * at * at + 6 * at;
      s += `<rect x="${(top + (W / 2 - top) * ((y - 34) / 94) - 1 - at * 3).toFixed(1)}" y="${y.toFixed(1)}" width="${(2 + at * 6).toFixed(1)}" height="${(5 + at * 11).toFixed(1)}" fill="${white}"/>`;
    }
    for (let i = 0; i < 24; i++) s += `<rect x="${(i % 12) * 8}" y="${10 + Math.floor(i / 12) * 8}" width="8" height="8" fill="${(i + Math.floor(i / 12)) % 2 ? tar : white}"/>`;
    return s;
  },
  // a map of hexagons with flags
  strategy(r, [, land, flag]) {
    let s = '';
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 4; x++) {
        const cx = x * 28 + (y % 2) * 14;
        const cy = y * 24 + 4;
        if (r() < 0.4) continue;
        s += `<path d="M${cx} ${cy - 14}l12 7v14l-12 7-12-7v-14z" fill="${land}"/>`;
        if (r() < 0.3) s += `<path d="M${cx - 4} ${cy + 8}v-17l11 5-9 5v7z" fill="${flag}"/>`;
      }
    }
    return s;
  },
  // mountains, a moon and a path
  rpg(r, [, light, dark]) {
    let s = `<circle cx="${(18 + r() * 60).toFixed(1)}" cy="${(20 + r() * 14).toFixed(1)}" r="${(9 + r() * 6).toFixed(1)}" fill="${light}"/>`;
    for (let i = 0; i < 3; i++) {
      const x = -10 + i * 34 + r() * 14;
      const y = 42 + r() * 24;
      s += `<path d="M${(x - 34).toFixed(1)} ${H}L${x.toFixed(1)} ${y.toFixed(1)} ${(x + 40).toFixed(1)} ${H}z" fill="${dark}"/><path d="M${x.toFixed(1)} ${y.toFixed(1)}l-7 17 8-5 8 5z" fill="${light}"/>`;
    }
    const end = 20 + r() * 56;
    return `${s}<path d="M${(end - 12).toFixed(1)} ${H}q26-14 6-24t10-20" fill="none" stroke="${light}" stroke-width="4" stroke-dasharray="6 4"/>`;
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
