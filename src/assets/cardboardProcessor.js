import * as THREE from 'three';

/**
 * Exact 1D squared Euclidean distance transform (Felzenszwalb & Huttenlocher).
 * Runs in O(n) time so a 2D EDT over a 768x768 sprite completes in ~10ms.
 */
function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const dx = q - v[k];
    d[q] = dx * dx + f[v[k]];
  }
}

function computeDistanceField(mask, w, h) {
  const INF = 1e12;
  const grid = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    grid[i] = mask[i] ? 0 : INF;
  }

  const maxDim = Math.max(w, h);
  const f = new Float32Array(maxDim);
  const d = new Float32Array(maxDim);
  const v = new Int32Array(maxDim);
  const z = new Float32Array(maxDim + 1);

  // Columns
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }

  // Rows
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) f[x] = grid[row + x];
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) grid[row + x] = Math.sqrt(d[x]);
  }

  return grid;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(new Error(`Failed to load image: ${url} (${err})`));
    img.src = url;
  });
}

/**
 * Removes solid chroma-key background, despills fringes, trims to character bounds,
 * and paints a crisp white paper die-cut cutout border around the silhouette.
 */
export async function processCardboardSprite(url, options = {}) {
  const {
    chromaMode = 'green', // 'green' | 'blue'
    maxSize = 768,
    borderRatio = 0.026,
    paperColor = [248, 244, 234], // Warm cardstock off-white
    edgeRimColor = [212, 196, 168], // Subtle kraft paper edge rim
    despillStrength = 1.0,
  } = options;

  const img = await loadImage(url);

  // Downscale cleanly for fast processing while keeping high crispness
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const sw = Math.max(1, Math.round(img.width * scale));
  const sh = Math.max(1, Math.round(img.height * scale));

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = sw;
  srcCanvas.height = sh;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  srcCtx.drawImage(img, 0, 0, sw, sh);

  const imgData = srcCtx.getImageData(0, 0, sw, sh);
  const data = imgData.data;

  // Sample average corner color to calibrate background detection
  const sampleCoords = [
    [2, 2],
    [sw - 3, 2],
    [2, sh - 3],
    [sw - 3, sh - 3],
  ];
  let bgR = 0, bgG = 0, bgB = 0;
  for (const [cx, cy] of sampleCoords) {
    const idx = (cy * sw + cx) * 4;
    bgR += data[idx];
    bgG += data[idx + 1];
    bgB += data[idx + 2];
  }
  bgR /= sampleCoords.length;
  bgG /= sampleCoords.length;
  bgB /= sampleCoords.length;

  const isChromaPixel = (r, g, b, strict = false) => {
    const dr = r - bgR;
    const dg = g - bgG;
    const db = b - bgB;
    const distSq = dr * dr + dg * dg + db * db;

    if (chromaMode === 'green') {
      const greenDom = g - Math.max(r, b);
      if (strict) {
        return (g > 110 && greenDom > 36) || distSq < 95 * 95;
      }
      return (g > 85 && greenDom > 22) || distSq < 125 * 125;
    } else if (chromaMode === 'blue') {
      const blueDom = b - Math.max(r, g);
      if (strict) {
        return (b > 110 && blueDom > 36) || distSq < 95 * 95;
      }
      return (b > 85 && blueDom > 22) || distSq < 125 * 125;
    }
    return distSq < (strict ? 55 * 55 : 85 * 85);
  };

  // Step 1: Flood-fill background from image borders + remove enclosed strong chroma pockets
  const bgMask = new Uint8Array(sw * sh);
  const queue = new Int32Array(sw * sh);
  let head = 0;
  let tail = 0;

  const pushIfBg = (x, y) => {
    const i = y * sw + x;
    if (bgMask[i]) return;
    const p = i * 4;
    if (isChromaPixel(data[p], data[p + 1], data[p + 2], false)) {
      bgMask[i] = 1;
      queue[tail++] = i;
    }
  };

  for (let x = 0; x < sw; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, sh - 1);
  }
  for (let y = 0; y < sh; y++) {
    pushIfBg(0, y);
    pushIfBg(sw - 1, y);
  }

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % sw;
    const cy = (curr - cx) / sw;
    if (cx > 0) pushIfBg(cx - 1, cy);
    if (cx < sw - 1) pushIfBg(cx + 1, cy);
    if (cy > 0) pushIfBg(cx, cy - 1);
    if (cy < sh - 1) pushIfBg(cx, cy + 1);
  }

  // Also clear enclosed chroma pockets (between legs, inside weapon gaps, tree branches)
  for (let i = 0; i < sw * sh; i++) {
    if (bgMask[i]) continue;
    const p = i * 4;
    if (isChromaPixel(data[p], data[p + 1], data[p + 2], true)) {
      bgMask[i] = 1;
    }
  }

  // Foreground binary mask + slight 1px erosion to kill anti-aliased green/blue fringe
  const fgRaw = new Uint8Array(sw * sh);
  for (let i = 0; i < sw * sh; i++) {
    fgRaw[i] = bgMask[i] ? 0 : 1;
  }

  const fgMask = new Uint8Array(sw * sh);
  for (let y = 1; y < sh - 1; y++) {
    for (let x = 1; x < sw - 1; x++) {
      const i = y * sw + x;
      if (!fgRaw[i]) continue;
      // Keep pixel if its 4-neighbors are foreground, or if it has very low chroma spill
      const hasBgNeighbor =
        !fgRaw[i - 1] || !fgRaw[i + 1] || !fgRaw[i - sw] || !fgRaw[i + sw];
      if (!hasBgNeighbor) {
        fgMask[i] = 1;
      } else {
        const p = i * 4;
        const r = data[p], g = data[p + 1], b = data[p + 2];
        const spill =
          chromaMode === 'green'
            ? g - Math.max(r, b)
            : chromaMode === 'blue'
              ? b - Math.max(r, g)
              : 0;
        if (spill < 12) fgMask[i] = 1;
      }
    }
  }

  // Filter out tiny stray specks using connected-component area check
  const visited = new Uint8Array(sw * sh);
  const compPixels = new Int32Array(sw * sh);
  const minIslandSize = Math.max(60, Math.floor(sw * sh * 0.0005));
  for (let i = 0; i < sw * sh; i++) {
    if (!fgMask[i] || visited[i]) continue;
    let cHead = 0, cTail = 0;
    visited[i] = 1;
    compPixels[cTail++] = i;
    while (cHead < cTail) {
      const curr = compPixels[cHead++];
      const cx = curr % sw;
      const cy = (curr - cx) / sw;
      const neighbors = [curr - 1, curr + 1, curr - sw, curr + sw];
      if (cx > 0 && fgMask[neighbors[0]] && !visited[neighbors[0]]) {
        visited[neighbors[0]] = 1;
        compPixels[cTail++] = neighbors[0];
      }
      if (cx < sw - 1 && fgMask[neighbors[1]] && !visited[neighbors[1]]) {
        visited[neighbors[1]] = 1;
        compPixels[cTail++] = neighbors[1];
      }
      if (cy > 0 && fgMask[neighbors[2]] && !visited[neighbors[2]]) {
        visited[neighbors[2]] = 1;
        compPixels[cTail++] = neighbors[2];
      }
      if (cy < sh - 1 && fgMask[neighbors[3]] && !visited[neighbors[3]]) {
        visited[neighbors[3]] = 1;
        compPixels[cTail++] = neighbors[3];
      }
    }
    if (cTail < minIslandSize) {
      for (let k = 0; k < cTail; k++) {
        fgMask[compPixels[k]] = 0;
      }
    }
  }

  // Step 2: Find tight bounding box of the cleaned foreground
  let minX = sw, minY = sh, maxX = 0, maxY = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (fgMask[y * sw + x]) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    minX = 0;
    minY = 0;
    maxX = sw - 1;
    maxY = sh - 1;
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const borderPx = Math.max(8, Math.round(Math.max(cropW, cropH) * borderRatio));
  const pad = borderPx + 6;
  const outW = cropW + pad * 2;
  const outH = cropH + pad * 2;

  // Build padded foreground mask for exact Euclidean Distance Transform
  const paddedMask = new Uint8Array(outW * outH);
  for (let y = 0; y < cropH; y++) {
    for (let x = 0; x < cropW; x++) {
      paddedMask[(y + pad) * outW + (x + pad)] = fgMask[(minY + y) * sw + (minX + x)];
    }
  }

  // Distance outside silhouette (for drawing the white cutout border)
  const distOut = computeDistanceField(paddedMask, outW, outH);

  // Distance inside silhouette (for edge despill)
  const invMask = new Uint8Array(outW * outH);
  for (let i = 0; i < outW * outH; i++) invMask[i] = paddedMask[i] ? 0 : 1;
  const distIn = computeDistanceField(invMask, outW, outH);

  // Step 3: Compose final die-cut sticker/cardboard sprite with crisp white paper border
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(outW, outH);
  const out = outImg.data;

  const rimStart = borderPx - 2.2;
  const aaOuter = borderPx + 0.8;

  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const oi = y * outW + x;
      const op = oi * 4;
      const d = distOut[oi];

      if (d > aaOuter) {
        out[op + 3] = 0;
        continue;
      }

      // Subtle paper grain modulation for authentic cardstock feel
      const grain = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 7 - 3.5;

      if (paddedMask[oi]) {
        const sx = minX + (x - pad);
        const sy = minY + (y - pad);
        const sp = (sy * sw + sx) * 4;
        let r = data[sp];
        let g = data[sp + 1];
        let b = data[sp + 2];

        // Despill near silhouette edge so zero green/blue fringe survives
        const edgeProx = Math.max(0, 1 - distIn[oi] / 5.5) * despillStrength;
        if (edgeProx > 0) {
          if (chromaMode === 'green') {
            const maxRB = Math.max(r, b);
            if (g > maxRB) {
              g = Math.round(g - (g - maxRB) * Math.min(1, edgeProx * 1.15));
            }
          } else if (chromaMode === 'blue') {
            const maxRG = Math.max(r, g);
            if (b > maxRG) {
              b = Math.round(b - (b - maxRG) * Math.min(1, edgeProx * 1.15));
            }
          }
        }

        // Blend inner 1.4px smoothly into paper white border for clean die-cut print edge
        const innerBlend = Math.min(1, Math.max(0, (distIn[oi] - 0.5) / 1.4));
        out[op] = Math.round(paperColor[0] * (1 - innerBlend) + r * innerBlend);
        out[op + 1] = Math.round(paperColor[1] * (1 - innerBlend) + g * innerBlend);
        out[op + 2] = Math.round(paperColor[2] * (1 - innerBlend) + b * innerBlend);
        out[op + 3] = 255;
      } else {
        // White paper cutout border + thin kraft-beige outer rim
        let r = paperColor[0] + grain;
        let g = paperColor[1] + grain;
        let b = paperColor[2] + grain;

        if (d > rimStart) {
          const rimT = Math.min(1, (d - rimStart) / (borderPx - rimStart + 0.01));
          r = r * (1 - rimT) + edgeRimColor[0] * rimT;
          g = g * (1 - rimT) + edgeRimColor[1] * rimT;
          b = b * (1 - rimT) + edgeRimColor[2] * rimT;
        }

        // Subtle shadow crease just outside the art contour to pop the paper layering
        if (d < 2.2) {
          const innerShade = 1 - (1 - d / 2.2) * 0.07;
          r *= innerShade;
          g *= innerShade;
          b *= innerShade;
        }

        const alpha =
          d <= borderPx - 0.6
            ? 255
            : Math.round(255 * Math.max(0, Math.min(1, (aaOuter - d) / (aaOuter - (borderPx - 0.6)))));

        out[op] = Math.max(0, Math.min(255, Math.round(r)));
        out[op + 1] = Math.max(0, Math.min(255, Math.round(g)));
        out[op + 2] = Math.max(0, Math.min(255, Math.round(b)));
        out[op + 3] = alpha;
      }
    }
  }

  outCtx.putImageData(outImg, 0, 0);

  const texture = new THREE.CanvasTexture(outCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;

  return {
    texture,
    aspect: outW / outH,
    width: outW,
    height: outH,
    canvas: outCanvas,
  };
}

/**
 * Takes an already-transparent HTML5 Canvas illustration and applies the exact same
 * Euclidean Distance Transform white die-cut paper cutout border + kraft edge rim.
 */
export function applyDieCutBorderToCanvas(srcCanvas, options = {}) {
  const {
    borderRatio = 0.028,
    paperColor = [248, 244, 234],
    edgeRimColor = [212, 196, 168],
  } = options;

  const sw = srcCanvas.width;
  const sh = srcCanvas.height;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  const data = srcCtx.getImageData(0, 0, sw, sh).data;

  const fgMask = new Uint8Array(sw * sh);
  let minX = sw, minY = sh, maxX = 0, maxY = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = y * sw + x;
      if (data[i * 4 + 3] > 28) {
        fgMask[i] = 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    minX = 0; minY = 0; maxX = sw - 1; maxY = sh - 1;
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const borderPx = Math.max(9, Math.round(Math.max(cropW, cropH) * borderRatio));
  const pad = borderPx + 6;
  const outW = cropW + pad * 2;
  const outH = cropH + pad * 2;

  const paddedMask = new Uint8Array(outW * outH);
  for (let y = 0; y < cropH; y++) {
    for (let x = 0; x < cropW; x++) {
      paddedMask[(y + pad) * outW + (x + pad)] = fgMask[(minY + y) * sw + (minX + x)];
    }
  }

  const distOut = computeDistanceField(paddedMask, outW, outH);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(outW, outH);
  const out = outImg.data;

  const rimStart = borderPx - 2.2;
  const aaOuter = borderPx + 0.8;

  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const oi = y * outW + x;
      const op = oi * 4;
      const d = distOut[oi];
      if (d > aaOuter) {
        out[op + 3] = 0;
        continue;
      }
      const grain = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 7 - 3.5;

      let r = paperColor[0] + grain;
      let g = paperColor[1] + grain;
      let b = paperColor[2] + grain;

      if (d > rimStart) {
        const rimT = Math.min(1, (d - rimStart) / (borderPx - rimStart + 0.01));
        r = r * (1 - rimT) + edgeRimColor[0] * rimT;
        g = g * (1 - rimT) + edgeRimColor[1] * rimT;
        b = b * (1 - rimT) + edgeRimColor[2] * rimT;
      }

      if (d < 2.2 && !paddedMask[oi]) {
        const shade = 1 - (1 - d / 2.2) * 0.07;
        r *= shade; g *= shade; b *= shade;
      }

      const sx = minX + (x - pad);
      const sy = minY + (y - pad);
      if (sx >= 0 && sx < sw && sy >= 0 && sy < sh) {
        const sp = (sy * sw + sx) * 4;
        const sa = data[sp + 3] / 255;
        if (sa > 0.01) {
          r = r * (1 - sa) + data[sp] * sa;
          g = g * (1 - sa) + data[sp + 1] * sa;
          b = b * (1 - sa) + data[sp + 2] * sa;
        }
      }

      const alpha =
        d <= borderPx - 0.6
          ? 255
          : Math.round(255 * Math.max(0, Math.min(1, (aaOuter - d) / (aaOuter - (borderPx - 0.6)))));

      out[op] = Math.max(0, Math.min(255, Math.round(r)));
      out[op + 1] = Math.max(0, Math.min(255, Math.round(g)));
      out[op + 2] = Math.max(0, Math.min(255, Math.round(b)));
      out[op + 3] = alpha;
    }
  }

  outCtx.putImageData(outImg, 0, 0);

  const texture = new THREE.CanvasTexture(outCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;

  return {
    texture,
    aspect: outW / outH,
    width: outW,
    height: outH,
    canvas: outCanvas,
  };
}

/**
 * Builds a physical 2.5D tabletop cardboard standee with:
 * - Front white-bordered cutout face
 * - Back cutout face (for clean 180-degree card flip)
 * - Middle kraft corrugated cardboard core slices for true side thickness
 * - Optional round cardboard stand base
 * - True silhouette shadow casting via customDepthMaterial
 */
export function createCardboardStandee(processed, options = {}) {
  const {
    height = 2.4,
    thickness = 0.09,
    includeBase = true,
    baseRadius = 0.65,
    emissiveColor = 0x000000,
    emissiveIntensity = 0.0,
    castShadow = true,
    receiveShadow = true,
  } = options;

  const width = height * processed.aspect;
  const group = new THREE.Group();

  const planeGeo = new THREE.PlaneGeometry(width, height);
  // Shift geometry so feet rest cleanly at y = 0
  planeGeo.translate(0, height * 0.5, 0);

  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: processed.texture,
    alphaTest: 0.45,
  });

  const frontMat = new THREE.MeshStandardMaterial({
    map: processed.texture,
    transparent: false,
    alphaTest: 0.45,
    roughness: 0.86,
    metalness: 0.04,
    emissive: new THREE.Color(emissiveColor),
    emissiveIntensity,
    side: THREE.FrontSide,
  });

  const frontMesh = new THREE.Mesh(planeGeo, frontMat);
  frontMesh.position.z = thickness * 0.5;
  frontMesh.castShadow = castShadow;
  frontMesh.receiveShadow = receiveShadow;
  frontMesh.customDepthMaterial = depthMat;
  group.add(frontMesh);

  // Back face uses THREE.BackSide on the exact same geometry so a 180-deg Y flip
  // mirrors the character horizontally just like a double-sided printed cardboard standee,
  // while staying 100% aligned with the corrugated kraft core slices.
  const backMat = new THREE.MeshStandardMaterial({
    map: processed.texture,
    color: new THREE.Color(0xf6eedf),
    transparent: false,
    alphaTest: 0.45,
    roughness: 0.9,
    metalness: 0.03,
    emissive: new THREE.Color(emissiveColor),
    emissiveIntensity: emissiveIntensity * 0.85,
    side: THREE.BackSide,
  });

  const backMesh = new THREE.Mesh(planeGeo, backMat);
  backMesh.position.z = -thickness * 0.5;
  backMesh.castShadow = castShadow;
  backMesh.receiveShadow = receiveShadow;
  backMesh.customDepthMaterial = depthMat;
  group.add(backMesh);

  // Corrugated kraft cardboard core slices between front and back
  const coreMat = new THREE.MeshStandardMaterial({
    map: processed.texture,
    color: new THREE.Color(0x6d4c2f),
    transparent: false,
    alphaTest: 0.45,
    roughness: 0.98,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const coreSlices = 4;
  for (let i = 1; i <= coreSlices; i++) {
    const t = i / (coreSlices + 1) - 0.5;
    const slice = new THREE.Mesh(planeGeo, coreMat);
    slice.position.z = t * thickness;
    // Slightly brighten alternating slices to evoke corrugated cardboard ribs
    if (i % 2 === 0) {
      slice.scale.set(1.002, 1.002, 1);
    }
    group.add(slice);
  }

  let baseMesh = null;
  const disposableGeos = [planeGeo];
  const disposableMats = [frontMat, backMat, coreMat, depthMat];

  if (includeBase) {
    const baseGroup = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(baseRadius, baseRadius * 1.05, 0.075, 24);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x9b7653,
      roughness: 0.95,
      metalness: 0.0,
    });
    const disc = new THREE.Mesh(baseGeo, baseMat);
    disc.position.y = 0.038;
    disc.receiveShadow = true;
    disc.castShadow = true;
    baseGroup.add(disc);

    // Paper slot clip on top of base holding the cardboard figure
    const slotGeo = new THREE.BoxGeometry(baseRadius * 1.15, 0.09, thickness + 0.08);
    const slotMat = new THREE.MeshStandardMaterial({
      color: 0x6f4e32,
      roughness: 0.96,
    });
    const slot = new THREE.Mesh(slotGeo, slotMat);
    slot.position.y = 0.06;
    slot.castShadow = true;
    slot.receiveShadow = true;
    baseGroup.add(slot);

    group.add(baseGroup);
    baseMesh = baseGroup;
    disposableGeos.push(baseGeo, slotGeo);
    disposableMats.push(baseMat, slotMat);
  }

  return {
    group,
    frontMat,
    backMat,
    width,
    height,
    baseMesh,
    setTint(hex, emissiveHex = 0x000000, eIntensity = 0) {
      frontMat.color.setHex(hex);
      frontMat.emissive.setHex(emissiveHex);
      frontMat.emissiveIntensity = eIntensity;
      backMat.emissive.setHex(emissiveHex);
      backMat.emissiveIntensity = eIntensity * 0.85;
    },
    setOpacity(alpha) {
      const wantTransparent = alpha < 0.99;
      if (frontMat.transparent !== wantTransparent) {
        frontMat.transparent = wantTransparent;
        backMat.transparent = wantTransparent;
        frontMat.needsUpdate = true;
        backMat.needsUpdate = true;
      }
      frontMat.opacity = alpha;
      backMat.opacity = alpha;
    },
    dispose() {
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}
