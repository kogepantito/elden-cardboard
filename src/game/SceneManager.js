import * as THREE from 'three';
import { createCardboardStandee } from '../assets/cardboardProcessor.js';

function createSoftGlowTexture(innerColor, outerColor) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.38, outerColor);
  grad.addColorStop(1, 'rgba(255, 200, 80, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPropCutoutTexture(type) {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 200;
  const ctx = c.getContext('2d');

  ctx.clearRect(0, 0, c.width, c.height);

  if (type === 'gravestone') {
    // White paper cutout border
    ctx.fillStyle = '#f6f1e4';
    ctx.beginPath();
    ctx.moveTo(28, 194);
    ctx.lineTo(36, 48);
    ctx.quadraticCurveTo(80, 14, 124, 48);
    ctx.lineTo(132, 194);
    ctx.closePath();
    ctx.fill();

    // Inner corrugated kraft gravestone
    ctx.fillStyle = '#8b6a49';
    ctx.beginPath();
    ctx.moveTo(40, 188);
    ctx.lineTo(46, 54);
    ctx.quadraticCurveTo(80, 26, 114, 54);
    ctx.lineTo(120, 188);
    ctx.closePath();
    ctx.fill();

    // Ink shading & cracks
    ctx.strokeStyle = '#2c1e12';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(44, 30, 18, 0.55)';
    ctx.lineWidth = 2;
    for (let y = 70; y < 180; y += 16) {
      ctx.beginPath();
      ctx.moveTo(48, y);
      ctx.lineTo(112, y);
      ctx.stroke();
    }
    // Cross rune
    ctx.strokeStyle = '#24160b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(80, 65);
    ctx.lineTo(80, 125);
    ctx.moveTo(62, 85);
    ctx.lineTo(98, 85);
    ctx.stroke();
  } else {
    // Torn paper grass tuft with white border
    const drawTuft = (expand, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(24 - expand, 192);
      ctx.lineTo(42 - expand, 92 - expand);
      ctx.lineTo(66, 140);
      ctx.lineTo(82, 54 - expand);
      ctx.lineTo(100, 136);
      ctx.lineTo(122 + expand, 84 - expand);
      ctx.lineTo(138 + expand, 192);
      ctx.closePath();
      ctx.fill();
    };
    drawTuft(10, '#f6f1e4');
    drawTuft(0, '#78623d');
    ctx.strokeStyle = '#2b1e10';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class SceneManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.arenaRadius = 11.6;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1f1710);
    this.scene.fog = new THREE.FogExp2(0x211810, 0.022);

    this.camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / window.innerHeight,
      0.1,
      120
    );
    this.camera.position.set(0, 6.8, 14.5);
    this.cameraTarget = new THREE.Vector3(0, 1.5, 0);
    this.cameraLookAt = new THREE.Vector3(0, 1.5, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.shakeTime = 0;
    this.shakeIntensity = 0;

    this.erdtreeGroup = null;
    this.erdtreeGlow = null;
    this.erdtreeLight = null;
    this.goldenEmbers = [];

    this._setupLights();
    this._setupResize();
  }

  _setupLights() {
    // Soft warm tabletop ambient hemisphere
    const hemi = new THREE.HemisphereLight(0xffe7b8, 0x3b2a1c, 0.92);
    this.scene.add(hemi);

    // Main directional theatrical spotlight casting sharp cardboard shadows
    const dir = new THREE.DirectionalLight(0xfff1d2, 1.65);
    dir.position.set(8, 16, 10);
    dir.castShadow = true;
    dir.shadow.mapSize.width = 2048;
    dir.shadow.mapSize.height = 2048;
    dir.shadow.camera.near = 2;
    dir.shadow.camera.far = 42;
    const d = 15;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    dir.shadow.bias = -0.0005;
    this.scene.add(dir);

    // Golden rim backlight from the Erdtree behind the arena
    const rim = new THREE.DirectionalLight(0xffbe4a, 0.95);
    rim.position.set(0, 10, -16);
    this.scene.add(rim);

    this.erdtreeLight = new THREE.PointLight(0xffc957, 4.5, 40, 1.3);
    this.erdtreeLight.position.set(0, 9.5, -14.5);
    this.scene.add(this.erdtreeLight);
  }

  _setupResize() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  buildStage(groundTexture, erdtreeProcessed) {
    // 1. Circular kraft cardboard boss arena board (mapped 1:1 to our hand-drawn rune circle!)
    const boardRadius = 13.4;
    const boardThickness = 0.55;

    groundTexture.colorSpace = THREE.SRGBColorSpace;
    groundTexture.anisotropy = 8;

    const topMat = new THREE.MeshStandardMaterial({
      map: groundTexture,
      roughness: 0.94,
      metalness: 0.02,
    });

    const sideMat = new THREE.MeshStandardMaterial({
      color: 0x6b4b2e,
      roughness: 0.98,
    });

    const arenaGeo = new THREE.CylinderGeometry(boardRadius, boardRadius + 0.18, boardThickness, 64);
    const arenaMesh = new THREE.Mesh(arenaGeo, [sideMat, topMat, sideMat]);
    arenaMesh.position.y = -boardThickness * 0.5;
    arenaMesh.receiveShadow = true;
    this.scene.add(arenaMesh);

    // Subtle white paper cut-rim ring around the arena edge
    const rimGeo = new THREE.RingGeometry(boardRadius - 0.14, boardRadius + 0.04, 64);
    const rimMat = new THREE.MeshBasicMaterial({
      color: 0xf4ecdc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.rotation.x = -Math.PI / 2;
    rimMesh.position.y = 0.015;
    this.scene.add(rimMesh);

    // Outer tabletop kraft desk surface beneath the raised arena board
    const tableGeo = new THREE.PlaneGeometry(110, 110);
    const tableMat = new THREE.MeshStandardMaterial({
      color: 0x261a11,
      roughness: 0.98,
    });
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.rotation.x = -Math.PI / 2;
    table.position.y = -boardThickness - 0.02;
    table.receiveShadow = true;
    this.scene.add(table);

    // 2. Distant Towering Glowing Cardboard Erdtree
    const erdtreeStandee = createCardboardStandee(erdtreeProcessed, {
      height: 19.5,
      thickness: 0.24,
      includeBase: false,
      emissiveColor: 0xffb838,
      emissiveIntensity: 0.36,
      castShadow: false,
      receiveShadow: false,
    });

    this.erdtreeGroup = erdtreeStandee.group;
    this.erdtreeGroup.position.set(0, -0.55, -18.5);
    this.scene.add(this.erdtreeGroup);

    // Radiant golden aura behind the Erdtree
    const glowTex = createSoftGlowTexture(
      'rgba(255, 240, 168, 0.95)',
      'rgba(255, 178, 52, 0.42)'
    );
    const glowMat = new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.88,
    });
    this.erdtreeGlow = new THREE.Sprite(glowMat);
    this.erdtreeGlow.position.set(0, 10.6, -19.8);
    this.erdtreeGlow.scale.set(27, 25, 1);
    this.scene.add(this.erdtreeGlow);

    // Secondary soft horizon golden haze behind arena
    const hazeMat = new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.38,
    });
    const haze = new THREE.Sprite(hazeMat);
    haze.position.set(0, 4.2, -16.2);
    haze.scale.set(34, 14, 1);
    this.scene.add(haze);

    // 3. Peripheral Cardboard Diorama Props (gravestones & torn grass tufts around the rim)
    this._addDioramaProps();

    // 4. Floating Golden Erdtree Paper Confetti / Embers
    this._addGoldenEmbers();
  }

  _addDioramaProps() {
    const graveTex = createPropCutoutTexture('gravestone');
    const grassTex = createPropCutoutTexture('grass');

    const props = [
      { type: 'gravestone', x: -11.4, z: -5.4, h: 2.35, rot: 0.25 },
      { type: 'gravestone', x: 11.2, z: -5.8, h: 2.55, rot: -0.28 },
      { type: 'gravestone', x: -9.5, z: -8.8, h: 1.9, rot: 0.18 },
      { type: 'gravestone', x: 9.8, z: -8.6, h: 2.1, rot: -0.2 },
      { type: 'gravestone', x: -12.1, z: 2.8, h: 1.85, rot: 0.35 },
      { type: 'gravestone', x: 12.0, z: 3.1, h: 1.95, rot: -0.32 },
      { type: 'grass', x: -10.5, z: -4.4, h: 1.05, rot: 0.1 },
      { type: 'grass', x: 10.4, z: -4.8, h: 1.15, rot: -0.1 },
      { type: 'grass', x: -8.2, z: -9.5, h: 1.0, rot: 0.08 },
      { type: 'grass', x: 8.4, z: -9.2, h: 1.1, rot: -0.12 },
      { type: 'grass', x: -11.6, z: 1.8, h: 0.95, rot: 0.2 },
      { type: 'grass', x: 11.5, z: 2.0, h: 1.05, rot: -0.2 },
    ];

    for (const p of props) {
      const tex = p.type === 'gravestone' ? graveTex : grassTex;
      const w = p.h * 0.8;
      const geo = new THREE.PlaneGeometry(w, p.h);
      geo.translate(0, p.h * 0.5, 0);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.45,
        roughness: 0.92,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(p.x, 0, p.z);
      mesh.rotation.y = p.rot;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: tex,
        alphaTest: 0.45,
      });
      this.scene.add(mesh);
    }
  }

  _addGoldenEmbers() {
    const geo = new THREE.PlaneGeometry(0.16, 0.16);
    for (let i = 0; i < 42; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xfff3ba : 0xf4bd4b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      });
      const mote = new THREE.Mesh(geo, mat);
      mote.position.set(
        (Math.random() - 0.5) * 28,
        Math.random() * 13 + 0.5,
        (Math.random() - 0.5) * 24 - 4
      );
      mote.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      this.scene.add(mote);
      this.goldenEmbers.push({
        mesh: mote,
        speedY: 0.35 + Math.random() * 0.55,
        driftX: (Math.random() - 0.5) * 0.55,
        phase: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 2.5,
      });
    }
  }

  addShake(intensity, duration = 0.2) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  update(dt, elapsed, playerPos, bossPos) {
    // Animate Erdtree warm golden breathing glow
    if (this.erdtreeGlow) {
      const pulse = 1 + Math.sin(elapsed * 1.6) * 0.055;
      this.erdtreeGlow.scale.set(27 * pulse, 25 * pulse, 1);
      this.erdtreeGlow.material.opacity = 0.8 + Math.sin(elapsed * 2.1) * 0.09;
    }
    if (this.erdtreeLight) {
      this.erdtreeLight.intensity = 4.3 + Math.sin(elapsed * 2.2) * 0.65;
    }
    if (this.erdtreeGroup) {
      this.erdtreeGroup.rotation.z = Math.sin(elapsed * 0.6) * 0.008;
    }

    // Drift golden Erdtree paper leaves / embers
    for (const e of this.goldenEmbers) {
      e.mesh.position.y -= e.speedY * dt;
      e.mesh.position.x += (Math.sin(elapsed * 1.1 + e.phase) * 0.35 + e.driftX) * dt;
      e.mesh.rotation.y += e.spin * dt;
      e.mesh.rotation.x += e.spin * 0.6 * dt;
      if (e.mesh.position.y < 0.1) {
        e.mesh.position.y = 12 + Math.random() * 4;
        e.mesh.position.x = (Math.random() - 0.5) * 26;
        e.mesh.position.z = (Math.random() - 0.5) * 22 - 4;
      }
    }

    // Smooth 2.5D tabletop camera tracking midpoint of Player & Boss (biased slightly to player)
    const focusX = playerPos.x * 0.6 + bossPos.x * 0.4;
    const focusZ = playerPos.z * 0.58 + bossPos.z * 0.42;
    const dist = playerPos.distanceTo(bossPos);
    const zoomOut = Math.max(0, Math.min(4.2, (dist - 6.0) * 0.36));

    const desiredPos = new THREE.Vector3(
      focusX * 0.72,
      6.4 + zoomOut * 0.42,
      focusZ + 12.6 + zoomOut
    );
    const desiredLook = new THREE.Vector3(focusX * 0.82, 1.75, focusZ - 1.2);

    const smooth = 1 - Math.exp(-5.2 * dt);
    this.cameraTarget.lerp(desiredPos, smooth);
    this.cameraLookAt.lerp(desiredLook, smooth);

    this.camera.position.copy(this.cameraTarget);

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeIntensity * (this.shakeTime > 0 ? 1 : 0);
      this.camera.position.x += (Math.random() - 0.5) * decay;
      this.camera.position.y += (Math.random() - 0.5) * decay * 0.85;
      this.shakeIntensity *= Math.exp(-6 * dt);
    }

    this.camera.lookAt(this.cameraLookAt);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
