/**
 * Generates electron/icon.png (512x512 RGBA PNG) matching QUADRA's geometric SVG logo.
 * Pure Node.js with zero external dependencies.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZE = 512;
const pixels = Buffer.alloc(SIZE * SIZE * 4);

// Helpers
function clamp(v, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, v));
}

function blendPixel(x, y, r, g, b, alpha) {
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || alpha <= 0) return;
  const idx = (y * SIZE + x) * 4;
  const a = clamp(alpha);
  const inv = 1 - a;
  const prevA = pixels[idx + 3] / 255;
  const outA = a + prevA * inv;
  if (outA <= 0) return;
  pixels[idx] = Math.round((r * a + pixels[idx] * prevA * inv) / outA);
  pixels[idx + 1] = Math.round((g * a + pixels[idx + 1] * prevA * inv) / outA);
  pixels[idx + 2] = Math.round((b * a + pixels[idx + 2] * prevA * inv) / outA);
  pixels[idx + 3] = Math.round(outA * 255);
}

// Signed distance to rounded rectangle centered at (cx, cy)
function sdRoundedBox(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  const outX = Math.max(qx, 0);
  const outY = Math.max(qy, 0);
  return Math.hypot(outX, outY) + Math.min(Math.max(qx, qy), 0) - r;
}

// Signed distance to line segment
function sdSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq === 0 ? 0 : clamp(((px - x1) * dx + (py - y1) * dy) / lenSq);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// Map 36x36 viewBox coordinates to 512x512
const scale = SIZE / 36;

// Pre-sample quadratic Bézier path: M8.5 8.5 Q18 39 27.5 8.5
// At y = 22, solve (1-t)^2*8.5 + 2(1-t)t*39 + t^2*8.5 = 22 for exact root intercepts!
const P0Y = 8.5;
const P1Y = 39.0;
const P2Y = 8.5;
const curvePts = [];
const STEPS = 180;
for (let i = 0; i <= STEPS; i++) {
  const t = i / STEPS;
  const u = 1 - t;
  const x = (u * u * 8.5 + 2 * u * t * 18 + t * t * 27.5) * scale;
  const y = (u * u * P0Y + 2 * u * t * P1Y + t * t * P2Y) * scale;
  curvePts.push([x, y]);
}

function minDistToCurve(px, py) {
  let minD = Infinity;
  for (let i = 0; i < curvePts.length - 1; i++) {
    const d = sdSegment(
      px,
      py,
      curvePts[i][0],
      curvePts[i][1],
      curvePts[i + 1][0],
      curvePts[i + 1][1]
    );
    if (d < minD) minD = d;
  }
  return minD;
}

// Compute exact intersections of B_y(t) = 22
const axisYUnit = 22;
const aq = P0Y - 2 * P1Y + P2Y;
const bq = 2 * (P1Y - P0Y);
const cq = P0Y - axisYUnit;
const disc = Math.sqrt(Math.max(0, bq * bq - 4 * aq * cq));
const t1 = (-bq - disc) / (2 * aq);
const t2 = (-bq + disc) / (2 * aq);
const bezierX = (t) => (1 - t) * (1 - t) * 8.5 + 2 * (1 - t) * t * 18 + t * t * 27.5;

// Render icon pixel-by-pixel with smooth anti-aliasing
const half = SIZE / 2;
const cornerR = 8 * scale;
const axisY = axisYUnit * scale;
const axisX = 18 * scale;
const axisStart = 7 * scale;
const axisEnd = 29 * scale;
const root1X = bezierX(t1) * scale;
const root2X = bezierX(t2) * scale;
const rootR = 2.0 * scale;
const curveHalfW = 1.15 * scale;
const axisHalfW = 0.55 * scale;

for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    // 1. Background rounded square (#0F172A with subtle top sheen)
    const boxD = sdRoundedBox(x, y, half, half, half - 4, half - 4, cornerR);
    if (boxD > 1.5) continue;
    const bgA = clamp(0.5 - boxD / 1.5);
    const sheen = (1 - y / SIZE) * 14;
    blendPixel(x, y, 15 + sheen * 0.6, 23 + sheen * 0.8, 42 + sheen, bgA);

    // 2. Subtle inner rim highlight
    if (boxD > -3 && boxD < 0.5) {
      blendPixel(x, y, 96, 165, 250, clamp(1 - Math.abs(boxD + 1.2) / 1.4) * 0.25);
    }

    // 3. Crosshair coordinate axes
    const dH = sdSegment(x, y, axisStart, axisY, axisEnd, axisY);
    if (dH < axisHalfW + 1.5) {
      blendPixel(x, y, 255, 255, 255, clamp(0.5 - (dH - axisHalfW) / 1.5) * 0.34);
    }
    const dV = sdSegment(x, y, axisX, axisStart, axisX, axisEnd);
    if (dV < axisHalfW + 1.5) {
      blendPixel(x, y, 255, 255, 255, clamp(0.5 - (dV - axisHalfW) / 1.5) * 0.34);
    }

    // 4. Quadratic curve (white)
    if (x > 6 * scale && x < 30 * scale && y > 7 * scale && y < 29 * scale) {
      const dC = minDistToCurve(x, y);
      if (dC < curveHalfW + 1.8) {
        blendPixel(x, y, 255, 255, 255, clamp(0.5 - (dC - curveHalfW) / 1.8));
      }
    }

    // 5. Blue root intercept nodes (#60A5FA)
    for (const rx of [root1X, root2X]) {
      const dR = Math.hypot(x - rx, y - axisY);
      if (dR < rootR + 1.6) {
        blendPixel(x, y, 96, 165, 250, clamp(0.5 - (dR - rootR) / 1.6));
      }
    }
  }
}

// Encode PNG manually with CRC32
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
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

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

// Add PNG scanline filter byte (0) per row
const stride = SIZE * 4;
const raw = Buffer.alloc((stride + 1) * SIZE);
for (let y = 0; y < SIZE; y++) {
  raw[y * (stride + 1)] = 0;
  pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
}

const idat = zlib.deflateSync(raw, { level: 9 });
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const png = Buffer.concat([
  signature,
  pngChunk('IHDR', ihdr),
  pngChunk('IDAT', idat),
  pngChunk('IEND', Buffer.alloc(0)),
]);

const outPath = path.resolve(process.cwd(), 'electron', 'icon.png');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, png);
console.log(`Generated ${outPath} (${SIZE}x${SIZE}, ${png.length} bytes)`);
