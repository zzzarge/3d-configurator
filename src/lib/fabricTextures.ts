// Процедурные карты нормалей для тканей — генерируются в браузере, без загрузки файлов.
import * as THREE from "three";
import type { FabricId } from "./config";

const S = 256;

function hash(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Тайлящийся value noise: x, y — в клетках, period — клеток на тайл
function noise(x: number, y: number, period: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = (a: number) => ((a % period) + period) % period;
  const a = hash(w(xi), w(yi), seed);
  const b = hash(w(xi + 1), w(yi), seed);
  const c = hash(w(xi), w(yi + 1), seed);
  const d = hash(w(xi + 1), w(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(px: number, py: number, period: number, octaves: number, seed: number) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = period;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise((px / S) * p, (py / S) * p, p, seed + o * 17);
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

function heightMap(fabric: FabricId) {
  const h = new Float32Array(S * S);
  if (fabric === "linen") {
    const T = 32; // нитей на тайл
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const u = (x / S) * T;
        const v = (y / S) * T;
        const cx = Math.floor(u);
        const cy = Math.floor(v);
        const fx = u - cx;
        const fy = v - cy;
        const over = (cx + cy) % 2 === 0;
        const warp = Math.sqrt(Math.sin(Math.PI * fx));
        const weft = Math.sqrt(Math.sin(Math.PI * fy));
        const base = over ? warp * (0.75 + 0.25 * Math.sin(Math.PI * fy)) : weft * (0.75 + 0.25 * Math.sin(Math.PI * fx));
        h[y * S + x] = base * 0.85 + fbm(x, y, 16, 3, 3) * 0.3;
      }
  } else if (fabric === "boucle") {
    for (let i = 0; i < S * S; i++) h[i] = fbm(i % S, Math.floor(i / S), 8, 3, 5) * 0.25;
    const count = 4200;
    for (let i = 0; i < count; i++) {
      const cx = hash(i, 1, 9) * S;
      const cy = hash(i, 2, 9) * S;
      const r = 2.2 + hash(i, 3, 9) * 2.6;
      const R = Math.ceil(r * 2);
      for (let dy = -R; dy <= R; dy++)
        for (let dx = -R; dx <= R; dx++) {
          const d2 = (dx * dx + dy * dy) / (r * r);
          if (d2 > 4) continue;
          const val = Math.exp(-d2 * 1.4) * (0.7 + 0.3 * hash(i, 4, 9));
          const x = ((Math.floor(cx) + dx) % S + S) % S;
          const y = ((Math.floor(cy) + dy) % S + S) % S;
          const k = y * S + x;
          if (val > h[k]) h[k] = val;
        }
    }
  } else if (fabric === "velvet") {
    for (let i = 0; i < S * S; i++) h[i] = fbm(i % S, Math.floor(i / S), 24, 4, 11);
  } else {
    // кожа: «морщинистое» зерно
    for (let i = 0; i < S * S; i++) {
      const n = fbm(i % S, Math.floor(i / S), 28, 4, 21);
      h[i] = 1 - Math.abs(n - 0.5) * 2;
    }
  }
  return h;
}

const STRENGTH: Record<FabricId, number> = { linen: 2.4, boucle: 3.2, velvet: 0.7, leather: 1.1 };
export const FABRIC_REPEAT: Record<FabricId, number> = { linen: 3.2, boucle: 2.6, velvet: 2, leather: 2.2 };

const cache = new Map<FabricId, THREE.DataTexture>();

export function getFabricNormal(fabric: FabricId) {
  const hit = cache.get(fabric);
  if (hit) return hit;
  const h = heightMap(fabric);
  const s = STRENGTH[fabric];
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const l = h[y * S + ((x - 1 + S) % S)];
      const r = h[y * S + ((x + 1) % S)];
      const d = h[((y - 1 + S) % S) * S + x];
      const u = h[((y + 1) % S) * S + x];
      let nx = (l - r) * s;
      let ny = (d - u) * s;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const k = (y * S + x) * 4;
      data[k] = (nx * 0.5 + 0.5) * 255;
      data[k + 1] = (ny * 0.5 + 0.5) * 255;
      data[k + 2] = (nz * 0.5 + 0.5) * 255;
      data[k + 3] = 255;
    }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.repeat.set(FABRIC_REPEAT[fabric], FABRIC_REPEAT[fabric]);
  tex.needsUpdate = true;
  cache.set(fabric, tex);
  return tex;
}
