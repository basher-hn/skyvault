// SkyVault Built-in Offline QR Code Engine (ISO/IEC 18004, Versions 1..10, ECC-M, UTF-8 Byte Mode)

const VER_M = {
  1:  [26,  10, 1, 16, 0, 0,  []],
  2:  [44,  16, 1, 28, 0, 0,  [6, 18]],
  3:  [70,  26, 1, 44, 0, 0,  [6, 22]],
  4:  [100, 18, 2, 32, 0, 0,  [6, 26]],
  5:  [134, 24, 2, 43, 0, 0,  [6, 30]],
  6:  [172, 16, 4, 27, 0, 0,  [6, 34]],
  7:  [196, 18, 4, 31, 0, 0,  [6, 22, 38]],
  8:  [242, 22, 2, 38, 2, 39, [6, 24, 42]],
  9:  [292, 22, 3, 36, 2, 37, [6, 26, 46]],
  10: [346, 26, 4, 43, 1, 44, [6, 28, 50]]
};

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
}

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGenPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecLen) {
  const gen = rsGenPoly(ecLen);
  const res = data.concat(new Array(ecLen).fill(0));
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

export function generateQrMatrix(text) {
  const raw = Array.from(new TextEncoder().encode(String(text || "")));
  let ver = 0;
  for (let v = 1; v <= 10; v++) {
    const [, , nb1, dc1, nb2, dc2] = VER_M[v];
    const capBytes = nb1 * dc1 + nb2 * dc2;
    const ccBits = v <= 9 ? 8 : 16;
    if (4 + ccBits + raw.length * 8 <= capBytes * 8) {
      ver = v;
      break;
    }
  }
  if (!ver) throw new Error("الرابط طويل جداً لإنشاء كود QR.");

  const [, ecPb, nb1, dc1, nb2, dc2, align] = VER_M[ver];
  const capBytes = nb1 * dc1 + nb2 * dc2;
  const ccBits = ver <= 9 ? 8 : 16;

  const bits = [];
  const pushBits = (val, n) => {
    for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4);
  pushBits(raw.length, ccBits);
  for (const b of raw) pushBits(b, 8);
  pushBits(0, Math.min(4, capBytes * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCw = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    dataCw.push(v);
  }
  const pad = [0xec, 0x11];
  let pIdx = 0;
  while (dataCw.length < capBytes) {
    dataCw.push(pad[pIdx & 1]);
    pIdx++;
  }

  const blocksData = [];
  const blocksEc = [];
  let offset = 0;
  for (let i = 0; i < nb1; i++) {
    const b = dataCw.slice(offset, offset + dc1);
    offset += dc1;
    blocksData.push(b);
    blocksEc.push(rsEncode(b, ecPb));
  }
  for (let i = 0; i < nb2; i++) {
    const b = dataCw.slice(offset, offset + dc2);
    offset += dc2;
    blocksData.push(b);
    blocksEc.push(rsEncode(b, ecPb));
  }

  const finalCw = [];
  const maxDc = Math.max(dc1, dc2);
  for (let i = 0; i < maxDc; i++) {
    for (const b of blocksData) {
      if (i < b.length) finalCw.push(b[i]);
    }
  }
  for (let i = 0; i < ecPb; i++) {
    for (const ec of blocksEc) finalCw.push(ec[i]);
  }

  const size = ver * 4 + 17;
  const mat = Array.from({ length: size }, () => new Uint8Array(size));
  const func = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r, c, dark) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      mat[r][c] = dark ? 1 : 0;
      func[r][c] = 1;
    }
  };

  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r >= 0 && r < size && c >= 0 && c < size) {
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, inOuter && (isBorder || inCenter));
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  for (const r of align) {
    for (const c of align) {
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setFunc(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
    }
  }

  for (let i = 8; i < size - 8; i++) {
    if (!func[6][i]) setFunc(6, i, i % 2 === 0);
    if (!func[i][6]) setFunc(i, 6, i % 2 === 0);
  }

  setFunc(size - 8, 8, true);

  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      func[8][i] = 1;
      func[i][8] = 1;
    }
  }
  for (let i = 0; i < 8; i++) func[8][size - 1 - i] = 1;
  for (let i = 0; i < 7; i++) func[size - 1 - i][8] = 1;

  if (ver >= 7) {
    let vRem = ver;
    for (let i = 0; i < 12; i++) {
      vRem = (vRem << 1) ^ ((vRem >> 11) ? 0x1f25 : 0);
    }
    const vBits = (ver << 12) | vRem;
    for (let i = 0; i < 18; i++) {
      const bit = Boolean((vBits >> i) & 1);
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  const allBits = [];
  for (const cw of finalCw) {
    for (let i = 7; i >= 0; i--) allBits.push((cw >> i) & 1);
  }

  let bitIdx = 0;
  let up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (const c of [col, col - 1]) {
        if (!func[r][c]) {
          mat[r][c] = bitIdx < allBits.length ? allBits[bitIdx] : 0;
          bitIdx++;
        }
      }
    }
    up = !up;
  }

  const writeFormat = (m, mask) => {
    const data5 = (0b00 << 3) | mask;
    let rem = data5;
    for (let i = 0; i < 10; i++) {
      rem = (rem << 1) ^ ((rem >> 9) ? 0x537 : 0);
    }
    const fmt = ((data5 << 10) | rem) ^ 0x5412;
    const c1 = [
      [8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],
      [7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]
    ];
    const c2 = [
      [size-1,8],[size-2,8],[size-3,8],[size-4,8],[size-5,8],[size-6,8],[size-7,8],
      [8,size-8],[8,size-7],[8,size-6],[8,size-5],[8,size-4],[8,size-3],[8,size-2],[8,size-1]
    ];
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> (14 - i)) & 1;
      m[c1[i][0]][c1[i][1]] = bit;
      m[c2[i][0]][c2[i][1]] = bit;
    }
  };

  const masks = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
  ];

  const penalty = (m) => {
    let score = 0;
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (m[r][c] === m[r][c - 1]) {
          run++;
          if (run === 5) score += 3;
          else if (run > 5) score += 1;
        } else run = 1;
      }
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (m[r][c] === m[r - 1][c]) {
          run++;
          if (run === 5) score += 3;
          else if (run > 5) score += 1;
        } else run = 1;
      }
    }
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const s = m[r][c] + m[r][c + 1] + m[r + 1][c] + m[r + 1][c + 1];
        if (s === 0 || s === 4) score += 3;
      }
    }
    return score;
  };

  let best = null;
  let bestScore = Infinity;
  for (let mk = 0; mk < masks.length; mk++) {
    const cand = mat.map((row) => Uint8Array.from(row));
    const fn = masks[mk];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!func[r][c] && fn(r, c)) cand[r][c] ^= 1;
      }
    }
    writeFormat(cand, mk);
    const sc = penalty(cand);
    if (sc < bestScore) {
      bestScore = sc;
      best = cand;
    }
  }
  return best;
}

export function renderQrToCanvas(canvas, text, { sizePx = 320, fg = "#0f172a", bg = "#ffffff" } = {}) {
  const matrix = generateQrMatrix(text);
  const n = matrix.length;
  const quiet = 4;
  const total = n + quiet * 2;
  const scale = Math.max(4, Math.floor(sizePx / total));
  const actualPx = total * scale;

  canvas.width = actualPx;
  canvas.height = actualPx;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, actualPx, actualPx);

  ctx.fillStyle = fg;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
  }
  return actualPx;
}

export function downloadQrPng(text, filename = "skyvault-qr.png", label = "SkyVault") {
  const qrCanvas = document.createElement("canvas");
  const qrPx = renderQrToCanvas(qrCanvas, text, { sizePx: 420, fg: "#0f172a", bg: "#ffffff" });

  const pad = 28;
  const footerH = 54;
  const out = document.createElement("canvas");
  out.width = qrPx + pad * 2;
  out.height = qrPx + pad * 2 + footerH;
  const ctx = out.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(qrCanvas, pad, pad);

  ctx.fillStyle = "#2563eb";
  ctx.font = "bold 20px Cairo, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(String(label || "SkyVault").slice(0, 38), out.width / 2, qrPx + pad + 34);

  const link = document.createElement("a");
  link.href = out.toDataURL("image/png");
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
