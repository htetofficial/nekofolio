/**
 * Zero-Dependency Pure-JS ISO-18004 QR Code SVG Renderer (Versions 1..10, Byte Mode, EC Level M)
 * Works 100% offline in Web PWA, Android, iPadOS & Tauri Desktop without external CDN scripts.
 */
(function (global) {
  "use strict";

  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGenerator(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Versions 1..10, EC Level M: [totalDataBytes, ecBytesPerBlock, blocks]
  // Using single/uniform EC block counts per ISO 18004 Table 9 for Level M
  const SPEC_M = [
    null,
    [16, 10, 1],   // v1 (21x21)
    [28, 16, 1],   // v2 (25x25)
    [44, 26, 1],   // v3 (29x29)
    [64, 18, 2],   // v4 (33x33)
    [86, 24, 2],   // v5 (37x37)
    [108, 16, 4],  // v6 (41x41)
    [124, 18, 4],  // v7 (45x45)
    [154, 22, 4],  // v8 (49x49)
    [182, 22, 4],  // v9 (53x53)
    [216, 26, 4],  // v10 (57x57)
  ];

  // For versions where groups split (v7: 4+1, v8: 2+2, v9: 3+2, v10: 4+1), simplified uniform support up to v6 (106 UTF-8 bytes)
  // and exact group table for v7..v10:
  const GROUPS_M = {
    1: [[16, 10, 1]],
    2: [[28, 16, 1]],
    3: [[44, 26, 1]],
    4: [[32, 18, 2]],
    5: [[43, 24, 2]],
    6: [[27, 16, 4]],
    7: [[31, 18, 4]],
    8: [[38, 22, 2], [39, 22, 2]],
    9: [[36, 22, 3], [37, 22, 2]],
    10: [[43, 26, 4], [44, 26, 1]],
  };

  const ALIGN_POS = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
  };

  function selectVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const cap = GROUPS_M[v].reduce((sum, [dc, , cnt]) => sum + dc * cnt, 0);
      const headerBytes = v <= 9 ? 2 : 3; // 4-bit mode + 8/16-bit len + 4-bit terminator ~= 2..3 bytes
      if (byteLen + headerBytes <= cap) return v;
    }
    return 10;
  }

  function makeBitWriter() {
    const bits = [];
    return {
      push(val, len) {
        for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
      },
      toBytes(targetBytes) {
        while (bits.length % 8 !== 0) bits.push(0);
        const out = new Uint8Array(targetBytes);
        const byteCount = Math.min(targetBytes, bits.length / 8);
        for (let i = 0; i < byteCount; i++) {
          let b = 0;
          for (let j = 0; j < 8; j++) b = (b << 1) | (bits[i * 8 + j] || 0);
          out[i] = b;
        }
        const pads = [0xec, 0x11];
        for (let i = byteCount; i < targetBytes; i++) {
          out[i] = pads[(i - byteCount) & 1];
        }
        return out;
      },
    };
  }

  function encodeMatrix(text) {
    const utf8 = new TextEncoder().encode(String(text || ""));
    const version = selectVersion(utf8.length);
    const groups = GROUPS_M[version];
    const totalData = groups.reduce((s, [dc, , cnt]) => s + dc * cnt, 0);
    const maxLen = Math.min(utf8.length, totalData - (version <= 9 ? 2 : 3));

    const bw = makeBitWriter();
    bw.push(0b0100, 4); // Byte mode
    bw.push(maxLen, version <= 9 ? 8 : 16);
    for (let i = 0; i < maxLen; i++) bw.push(utf8[i], 8);
    bw.push(0, 4);
    const dataBytes = bw.toBytes(totalData);

    const blocks = [];
    const ecs = [];
    let offset = 0;
    for (const [dc, ecLen, cnt] of groups) {
      for (let i = 0; i < cnt; i++) {
        const blk = dataBytes.slice(offset, offset + dc);
        offset += dc;
        blocks.push(blk);
        ecs.push(rsEncode(blk, ecLen));
      }
    }

    const interleaved = [];
    const maxDc = Math.max(...blocks.map((b) => b.length));
    for (let i = 0; i < maxDc; i++) {
      for (const b of blocks) if (i < b.length) interleaved.push(b[i]);
    }
    const maxEc = Math.max(...ecs.map((e) => e.length));
    for (let i = 0; i < maxEc; i++) {
      for (const e of ecs) if (i < e.length) interleaved.push(e[i]);
    }

    const size = 17 + version * 4;
    const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const reserved = Array.from({ length: size }, () => new Uint8Array(size));

    function setMod(r, c, v, res = true) {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      grid[r][c] = v ? 1 : 0;
      if (res) reserved[r][c] = 1;
    }

    function placeFinder(r0, c0) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark =
            inBox &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setMod(r, c, dark ? 1 : 0, true);
        }
      }
    }

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    // Alignment patterns
    const posList = ALIGN_POS[version] || [];
    for (const r of posList) {
      for (const c of posList) {
        if (reserved[r][c]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
            setMod(r + dr, c + dc, dark ? 1 : 0, true);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      if (!reserved[6][i]) setMod(6, i, i % 2 === 0 ? 1 : 0, true);
      if (!reserved[i][6]) setMod(i, 6, i % 2 === 0 ? 1 : 0, true);
    }

    // Dark module + format reserve
    setMod(size - 8, 8, 1, true);
    for (let i = 0; i < 9; i++) {
      if (!reserved[8][i]) reserved[8][i] = 1;
      if (!reserved[i][8]) reserved[i][8] = 1;
    }
    for (let i = 0; i < 8; i++) {
      reserved[8][size - 1 - i] = 1;
      if (i < 7) reserved[size - 1 - i][8] = 1;
    }

    // Version info reserve (v7..10)
    if (version >= 7) {
      let rem = version;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
      const vBits = (version << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const bit = (vBits >> i) & 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setMod(a, b, bit, true);
        setMod(b, a, bit, true);
      }
    }

    // Place data bits with mask 0 ((r + c) % 2 === 0)
    const msgBits = [];
    for (const byte of interleaved) {
      for (let b = 7; b >= 0; b--) msgBits.push((byte >> b) & 1);
    }

    let bitIdx = 0;
    let upward = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const row = upward ? size - 1 - step : step;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (reserved[row][c]) continue;
          const rawBit = bitIdx < msgBits.length ? msgBits[bitIdx++] : 0;
          const masked = ((row + c) & 1) === 0 ? rawBit ^ 1 : rawBit;
          grid[row][c] = masked;
        }
      }
      upward = !upward;
    }

    // Format info for EC Level M (00) + Mask 0 (000) -> 0x5412 after BCH + mask 0x5412? Let's compute exact BCH(15,5):
    const data5 = 0b00_000; // EC=M (00), Mask=000
    let rem = data5 << 10;
    for (let i = 4; i >= 0; i--) {
      if ((rem >> (i + 10)) & 1) rem ^= 0x537 << i;
    }
    const fmt = ((data5 << 10) | rem) ^ 0x5412;

    // Exact standard placement of 15 format bits:
    const fmtCoordsA = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    const fmtCoordsB = [
      [size - 1, 8], [size - 2, 8], [size - 3, 8], [size - 4, 8], [size - 5, 8], [size - 6, 8], [size - 7, 8],
      [8, size - 8], [8, size - 7], [8, size - 6], [8, size - 5], [8, size - 4], [8, size - 3], [8, size - 2], [8, size - 1],
    ];
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> i) & 1;
      const [ra, ca] = fmtCoordsA[i];
      const [rb, cb] = fmtCoordsB[i];
      grid[ra][ca] = bit;
      grid[rb][cb] = bit;
    }

    return grid;
  }

  function renderSvg(text, px = 196) {
    const grid = encodeMatrix(text);
    const n = grid.length;
    const quiet = 3;
    const total = n + quiet * 2;
    let d = "";
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (grid[r][c] === 1) {
          d += `M${c + quiet},${r + quiet}h1v1h-1z`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" role="img" aria-label="Neko Connect QR Pairing Code" shape-rendering="crispEdges"><rect width="${total}" height="${total}" rx="2" fill="#ffffff"/><path d="${d}" fill="#0f172a"/></svg>`;
  }

  global.NekoQR = { renderSvg };
})(window);
