/**
 * Generates ALL QUADRA icons (pure Node.js, zero external dependencies):
 * - electron/icon.png (512x512 rounded desktop icon)
 * - public/pwa-512x512.png (512x512 purpose: any)
 * - public/pwa-192x192.png (192x192 purpose: any)
 * - public/pwa-maskable-512x512.png (512x512 full-bleed with 18% safe-zone padding)
 * - public/apple-touch-icon.png (180x180 full-bleed PNG for iOS Safari)
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function clamp(v, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, v));
}

function sdRoundedBox(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq === 0 ? 0 : clamp(((px - x1) * dx + (py - y1) * dy) / lenSq);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// CRC32 table for PNG encoding
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(size, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8-bit
  ihdr[9] = 6; // RGBA
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0;
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderIcon({ size, rounded, paddingRatio }) {
  const pixels = Buffer.alloc(size * size * 4);
  const blend = (x, y, r, g, b, alpha) => {
    if (x < 0 || y < 0 || x >= size || y >= size || alpha <= 0) return;
    const idx = (y * size + x) * 4;
    const a = clamp(alpha);
    const inv = 1 - a;
    const prevA = pixels[idx + 3] / 255;
    const outA = a + prevA * inv;
    if (outA <= 0) return;
    pixels[idx] = Math.round((r * a + pixels[idx] * prevA * inv) / outA);
    pixels[idx + 1] = Math.round((g * a + pixels[idx + 1] * prevA * inv) / outA);
    pixels[idx + 2] = Math.round((b * a + pixels[idx + 2] * prevA * inv) / outA);
    pixels[idx + 3] = Math.round(outA * 255);
  };

  // Inner drawing coordinate system mapped from 36x36 viewBox with optional safe-zone padding
  const padPx = size * paddingRatio;
  const innerSize = size - padPx * 2;
  const scale = innerSize / 36;
  const ox = padPx;
  const oy = padPx;

  const P0Y = 8.5;
  const P1Y = 39.0;
  const P2Y = 8.5;
  const curvePts = [];
  const STEPS = 180;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const u = 1 - t;
    const x = ox + (u * u * 8.5 + 2 * u * t * 18 + t * t * 27.5) * scale;
    const y = oy + (u * u * P0Y + 2 * u * t * P1Y + t * t * P2Y) * scale;
    curvePts.push([x, y]);
  }

  const minDistToCurve = (px, py) => {
    let minD = Infinity;
    for (let i = 0; i < curvePts.length - 1; i++) {
      const d = sdSegment(px, py, curvePts[i][0], curvePts[i][1], curvePts[i + 1][0], curvePts[i + 1][1]);
      if (d < minD) minD = d;
    }
    return minD;
  };

  // Exact intersections of B_y(t) = 22
  const axisYUnit = 22;
  const aq = P0Y - 2 * P1Y + P2Y;
  const bq = 2 * (P1Y - P0Y);
  const cq = P0Y - axisYUnit;
  const disc = Math.sqrt(Math.max(0, bq * bq - 4 * aq * cq));
  const t1 = (-bq - disc) / (2 * aq);
  const t2 = (-bq + disc) / (2 * aq);
  const bezierX = (t) => (1 - t) * (1 - t) * 8.5 + 2 * (1 - t) * t * 18 + t * t * 27.5;

  const half = size / 2;
  const cornerR = (8 / 36) * size;
  const axisY = oy + axisYUnit * scale;
  const axisX = ox + 18 * scale;
  const axisStartX = ox + 7 * scale;
  const axisEndX = ox + 29 * scale;
  const axisStartY = oy + 7 * scale;
  const axisEndY = oy + 29 * scale;
  const root1X = ox + bezierX(t1) * scale;
  const root2X = ox + bezierX(t2) * scale;
  const rootR = 2.0 * scale;
  const curveHalfW = 1.15 * scale;
  const axisHalfW = 0.55 * scale;
  const aa = Math.max(1.0, size / 320);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sheen = (1 - y / size) * 14;
      if (rounded) {
        const boxD = sdRoundedBox(x, y, half, half, half - 2, half - 2, cornerR);
        if (boxD > aa) continue;
        const bgA = clamp(0.5 - boxD / aa);
        blend(x, y, 15 + sheen * 0.6, 23 + sheen * 0.8, 42 + sheen, bgA);
        if (boxD > -3 && boxD < 0.5) {
          blend(x, y, 96, 165, 250, clamp(1 - Math.abs(boxD + 1.2) / 1.4) * 0.22);
        }
      } else {
        blend(x, y, 15 + sheen * 0.6, 23 + sheen * 0.8, 42 + sheen, 1);
      }

      // Crosshair axes
      const dH = sdSegment(x, y, axisStartX, axisY, axisEndX, axisY);
      if (dH < axisHalfW + aa) {
        blend(x, y, 255, 255, 255, clamp(0.5 - (dH - axisHalfW) / aa) * 0.34);
      }
      const dV = sdSegment(x, y, axisX, axisStartY, axisX, axisEndY);
      if (dV < axisHalfW + aa) {
        blend(x, y, 255, 255, 255, clamp(0.5 - (dV - axisHalfW) / aa) * 0.34);
      }

      // Quadratic curve
      if (
        x > ox + 5.5 * scale &&
        x < ox + 30.5 * scale &&
        y > oy + 6.5 * scale &&
        y < oy + 30.5 * scale
      ) {
        const dC = minDistToCurve(x, y);
        if (dC < curveHalfW + aa) {
          blend(x, y, 255, 255, 255, clamp(0.5 - (dC - curveHalfW) / aa));
        }
      }

      // Exact root intercept dots (#60A5FA)
      for (const rx of [root1X, root2X]) {
        const dR = Math.hypot(x - rx, y - axisY);
        if (dR < rootR + aa) {
          blend(x, y, 96, 165, 250, clamp(0.5 - (dR - rootR) / aa));
        }
      }
    }
  }

  return encodePng(size, pixels);
}

const outputs = [
  { file: 'electron/icon.png', size: 512, rounded: true, paddingRatio: 0 },
  { file: 'public/pwa-512x512.png', size: 512, rounded: true, paddingRatio: 0 },
  { file: 'public/pwa-192x192.png', size: 192, rounded: true, paddingRatio: 0 },
  { file: 'public/pwa-maskable-512x512.png', size: 512, rounded: false, paddingRatio: 0.16 },
  { file: 'public/apple-touch-icon.png', size: 180, rounded: false, paddingRatio: 0.08 },
];

for (const out of outputs) {
  const fullPath = path.resolve(process.cwd(), out.file);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  const buf = renderIcon(out);
  fs.writeFileSync(fullPath, buf);
  console.log(`Generated ${out.file} (${out.size}x${out.size}, ${buf.length} bytes)`);
}
