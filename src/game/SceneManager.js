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
    ctx.fillStyle = '#f6f1e4';
    ctx.beginPath();
    ctx.moveTo(28, 194);
    ctx.lineTo(36, 48);
    ctx.quadraticCurveTo(80, 14, 124, 48);
    ctx.lineTo(132, 194);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#8b6a49';
    ctx.beginPath();
    ctx.moveTo(40, 188);
    ctx.lineTo(46, 54);
    ctx.quadraticCurveTo(80, 26, 114, 54);
    ctx.lineTo(120, 188);
    ctx.closePath();
    ctx.fill();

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
    ctx.strokeStyle = '#24160b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(80, 65);
    ctx.lineTo(80, 125);
    ctx.moveTo(62, 85);
    ctx.lineTo(98, 85);
    ctx.stroke();
  } else if (type === 'pillar') {
    ctx.fillStyle = '#f6f1e4';
    ctx.fillRect(28, 22, 104, 172);
    ctx.fillStyle = '#997753';
    ctx.fillRect(40, 34, 80, 154);
    ctx.strokeStyle = '#2a1c10';
    ctx.lineWidth = 4;
    ctx.strokeRect(40, 34, 80, 154);
    ctx.fillStyle = '#b4926c';
    ctx.fillRect(34, 30, 92, 24);
    ctx.strokeRect(34, 30, 92, 24);
    ctx.beginPath();
    ctx.moveTo(64, 54); ctx.lineTo(64, 188);
    ctx.moveTo(96, 54); ctx.lineTo(96, 188);
    ctx.stroke();
  } else {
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
    // 4x larger field area (radius 27 vs original 13.4 -> 4.06x area!)
    this.fieldRadius = 25.0;
    this.boardRadius = 27.0;

    // Boss sanctuary centered in front of the towering Erdtree at the north edge
    this.bossCenter = new THREE.Vector3(0, 0, -13.5);
    this.bossArenaRadius = 11.5;
    this.portalPosition = new THREE.Vector3(0, 0, -18.5);
    this.portalTriggerRadius = 3.4;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1f1710);
    this.scene.fog = new THREE.FogExp2(0x211810, 0.014);

    this.camera = new THREE.PerspectiveCamera(
      44,
      window.innerWidth / window.innerHeight,
      0.1,
      150
    );
    this.camera.position.set(0, 7.6, 22);
    this.cameraTarget = new THREE.Vector3(0, 7.6, 22);
    this.cameraLookAt = new THREE.Vector3(0, 1.5, 8);

    const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || window.innerWidth < 860;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobile,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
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
    this.dirLight = null;
    this.rimLight = null;
    this.goldenEmbers = [];

    // Erdtree Boss Portal Gate visual group
    this.portalGroup = null;
    this.portalRing = null;
    this.portalBeam = null;
    this.bossBoundaryRing = null;
    this.portalUnlocked = false;

    this._setupLights(isMobile);
    this._setupResize();
  }

  _setupLights(isMobile) {
    const hemi = new THREE.HemisphereLight(0xffe7b8, 0x3b2a1c, 0.96);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xfff1d2, 1.6);
    dir.position.set(14, 24, 16);
    dir.castShadow = true;
    const shadowSize = isMobile ? 1024 : 2048;
    dir.shadow.mapSize.width = shadowSize;
    dir.shadow.mapSize.height = shadowSize;
    dir.shadow.camera.near = 2;
    dir.shadow.camera.far = 75;
    const d = 29;
    dir.shadow.camera.left = -d;
    dir.shadow.camera.right = d;
    dir.shadow.camera.top = d;
    dir.shadow.camera.bottom = -d;
    dir.shadow.bias = -0.0005;
    this.scene.add(dir);
    this.dirLight = dir;

    const rim = new THREE.DirectionalLight(0xffbe4a, 0.98);
    rim.position.set(0, 14, -28);
    this.scene.add(rim);
    this.rimLight = rim;

    this.erdtreeLight = new THREE.PointLight(0xffc957, 6.0, 56, 1.2);
    this.erdtreeLight.position.set(0, 12, -25);
    this.scene.add(this.erdtreeLight);
  }

  _setupResize() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  applyStageTheme(stageCfg) {
    this.scene.background.setHex(stageCfg.skyBg);
    this.scene.fog.color.setHex(stageCfg.fogColor);
    if (this.dirLight) this.dirLight.color.setHex(stageCfg.sunColor);
    if (this.rimLight) this.rimLight.color.setHex(stageCfg.rimColor);
  }

  setPortalUnlocked(unlocked) {
    this.portalUnlocked = unlocked;
    if (this.portalBeam) this.portalBeam.visible = unlocked;
    if (this.portalRing) {
      this.portalRing.material.color.setHex(unlocked ? 0xffe066 : 0x7c6038);
      this.portalRing.material.opacity = unlocked ? 0.92 : 0.35;
    }
  }

  setBossModeVisual(isBossPhase) {
    if (this.bossBoundaryRing) {
      this.bossBoundaryRing.visible = isBossPhase;
    }
    if (this.portalBeam) {
      this.portalBeam.visible = !isBossPhase && this.portalUnlocked;
    }
  }

  buildStage(groundTexture, erdtreeProcessed) {
    const boardRadius = this.boardRadius;
    const boardThickness = 0.72;

    groundTexture.colorSpace = THREE.SRGBColorSpace;
    groundTexture.wrapS = THREE.RepeatWrapping;
    groundTexture.wrapT = THREE.RepeatWrapping;
    groundTexture.repeat.set(2, 2);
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

    // Main 4x larger kraft cardboard field disc
    const arenaGeo = new THREE.CylinderGeometry(boardRadius, boardRadius + 0.25, boardThickness, 72);
    const arenaMesh = new THREE.Mesh(arenaGeo, [sideMat, topMat, sideMat]);
    arenaMesh.position.y = -boardThickness * 0.5;
    arenaMesh.receiveShadow = true;
    this.scene.add(arenaMesh);

    // Outer white paper-cut rim
    const rimGeo = new THREE.RingGeometry(boardRadius - 0.18, boardRadius + 0.08, 72);
    const rimMat = new THREE.MeshBasicMaterial({
      color: 0xf4ecdc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.rotation.x = -Math.PI / 2;
    rimMesh.position.y = 0.02;
    this.scene.add(rimMesh);

    // Golden guidance road strips leading north toward the Erdtree Gate
    const roadMat = new THREE.MeshBasicMaterial({
      color: 0xeac25e,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let z = 12; z >= -14; z -= 4.2) {
      const chevronGeo = new THREE.RingGeometry(0.45, 0.75, 3);
      const chev = new THREE.Mesh(chevronGeo, roadMat);
      chev.rotation.x = -Math.PI / 2;
      chev.rotation.z = Math.PI / 2;
      chev.position.set(0, 0.03, z);
      this.scene.add(chev);
    }

    // Tabletop desk plane underneath
    const tableGeo = new THREE.PlaneGeometry(180, 180);
    const tableMat = new THREE.MeshStandardMaterial({
      color: 0x241810,
      roughness: 0.98,
    });
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.rotation.x = -Math.PI / 2;
    table.position.y = -boardThickness - 0.02;
    table.receiveShadow = true;
    this.scene.add(table);

    // Towering Distant Glowing Cardboard Erdtree at North edge
    const erdtreeStandee = createCardboardStandee(erdtreeProcessed, {
      height: 25.0,
      thickness: 0.3,
      includeBase: false,
      emissiveColor: 0xffb838,
      emissiveIntensity: 0.38,
      castShadow: false,
      receiveShadow: false,
    });
    this.erdtreeGroup = erdtreeStandee.group;
    this.erdtreeGroup.position.set(0, -0.5, -28.5);
    this.scene.add(this.erdtreeGroup);

    const glowTex = createSoftGlowTexture(
      'rgba(255, 240, 168, 0.95)',
      'rgba(255, 178, 52, 0.42)'
    );
    const glowMat = new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.9,
    });
    this.erdtreeGlow = new THREE.Sprite(glowMat);
    this.erdtreeGlow.position.set(0, 13.5, -30.2);
    this.erdtreeGlow.scale.set(36, 33, 1);
    this.scene.add(this.erdtreeGlow);

    // Erdtree Boss Portal Gate (at north edge in front of Erdtree)
    this.portalGroup = new THREE.Group();
    this.portalGroup.position.copy(this.portalPosition);

    const pRingGeo = new THREE.RingGeometry(2.3, 3.05, 48);
    const pRingMat = new THREE.MeshBasicMaterial({
      color: 0x7c6038,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.portalRing = new THREE.Mesh(pRingGeo, pRingMat);
    this.portalRing.rotation.x = -Math.PI / 2;
    this.portalRing.position.y = 0.05;
    this.portalGroup.add(this.portalRing);

    const beamGeo = new THREE.CylinderGeometry(2.2, 2.7, 13, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffdc72,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.portalBeam = new THREE.Mesh(beamGeo, beamMat);
    this.portalBeam.position.y = 6.5;
    this.portalBeam.visible = false;
    this.portalGroup.add(this.portalBeam);
    this.scene.add(this.portalGroup);

    // Boss Battle Golden Ring Boundary (visible during Boss phase)
    const bRingGeo = new THREE.RingGeometry(this.bossArenaRadius - 0.22, this.bossArenaRadius + 0.12, 64);
    const bRingMat = new THREE.MeshBasicMaterial({
      color: 0xffc852,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.bossBoundaryRing = new THREE.Mesh(bRingGeo, bRingMat);
    this.bossBoundaryRing.rotation.x = -Math.PI / 2;
    this.bossBoundaryRing.position.set(this.bossCenter.x, 0.06, this.bossCenter.z);
    this.bossBoundaryRing.visible = false;
    this.scene.add(this.bossBoundaryRing);

    this._addDioramaProps();
    this._addGoldenEmbers();
  }

  _addDioramaProps() {
    const graveTex = createPropCutoutTexture('gravestone');
    const pillarTex = createPropCutoutTexture('pillar');
    const grassTex = createPropCutoutTexture('grass');

    const props = [
      // Outer rim ruins & gravestones around the 4x map
      { type: 'pillar', x: -16, z: -18, h: 4.2, rot: 0.2 },
      { type: 'pillar', x: 16, z: -18, h: 4.4, rot: -0.22 },
      { type: 'pillar', x: -21, z: -4, h: 3.9, rot: 0.3 },
      { type: 'pillar', x: 21, z: -3, h: 4.1, rot: -0.28 },
      { type: 'pillar', x: -17, z: 14, h: 3.6, rot: 0.18 },
      { type: 'pillar', x: 17, z: 14, h: 3.7, rot: -0.16 },
      // Mid-field cardboard gravestones for depth & landmark orientation
      { type: 'gravestone', x: -11, z: 5, h: 2.3, rot: 0.2 },
      { type: 'gravestone', x: 12, z: 6, h: 2.5, rot: -0.2 },
      { type: 'gravestone', x: -13, z: -9, h: 2.1, rot: 0.15 },
      { type: 'gravestone', x: 13, z: -9, h: 2.2, rot: -0.15 },
      { type: 'gravestone', x: -7, z: 18, h: 2.0, rot: 0.12 },
      { type: 'gravestone', x: 8, z: 17, h: 2.1, rot: -0.14 },
      { type: 'gravestone', x: -22, z: 7, h: 2.4, rot: 0.35 },
      { type: 'gravestone', x: 22, z: 6, h: 2.4, rot: -0.35 },
      // Torn paper grass tufts scattered across field
      { type: 'grass', x: -9.5, z: 5.5, h: 1.1, rot: 0.1 },
      { type: 'grass', x: 10.6, z: 6.4, h: 1.15, rot: -0.1 },
      { type: 'grass', x: -12, z: -7.8, h: 1.05, rot: 0.15 },
      { type: 'grass', x: 11.8, z: -8.2, h: 1.1, rot: -0.15 },
      { type: 'grass', x: -4.5, z: 10.2, h: 0.95, rot: 0.08 },
      { type: 'grass', x: 5.2, z: 9.8, h: 1.0, rot: -0.1 },
      { type: 'grass', x: -17, z: 2, h: 1.2, rot: 0.2 },
      { type: 'grass', x: 17.5, z: 1.5, h: 1.15, rot: -0.2 },
      { type: 'grass', x: -8.5, z: -17.5, h: 1.15, rot: 0.15 },
      { type: 'grass', x: 8.5, z: -17.5, h: 1.15, rot: -0.15 },
    ];

    for (const p of props) {
      const tex = p.type === 'pillar' ? pillarTex : p.type === 'gravestone' ? graveTex : grassTex;
      const w = p.h * 0.8;
      const geo = new THREE.PlaneGeometry(w, p.h);
      geo.translate(0, p.h * 0.5, 0);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        transparent: false,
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
    const geo = new THREE.PlaneGeometry(0.18, 0.18);
    for (let i = 0; i < 55; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xfff3ba : 0xf4bd4b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      });
      const mote = new THREE.Mesh(geo, mat);
      mote.position.set(
        (Math.random() - 0.5) * 52,
        Math.random() * 15 + 0.5,
        (Math.random() - 0.5) * 52 - 4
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

  update(dt, elapsed, playerPos, bossPos, isBossPhase) {
    if (this.erdtreeGlow) {
      const pulse = 1 + Math.sin(elapsed * 1.6) * 0.055;
      this.erdtreeGlow.scale.set(36 * pulse, 33 * pulse, 1);
      this.erdtreeGlow.material.opacity = 0.8 + Math.sin(elapsed * 2.1) * 0.09;
    }
    if (this.erdtreeLight) {
      this.erdtreeLight.intensity = 5.6 + Math.sin(elapsed * 2.2) * 0.75;
    }
    if (this.erdtreeGroup) {
      this.erdtreeGroup.rotation.z = Math.sin(elapsed * 0.6) * 0.008;
    }
    if (this.portalBeam && this.portalBeam.visible) {
      this.portalBeam.rotation.y += dt * 1.1;
      const s = 1 + Math.sin(elapsed * 3.5) * 0.08;
      this.portalBeam.scale.set(s, 1, s);
      this.portalRing.scale.set(s, s, 1);
    }

    for (const e of this.goldenEmbers) {
      e.mesh.position.y -= e.speedY * dt;
      e.mesh.position.x += (Math.sin(elapsed * 1.1 + e.phase) * 0.35 + e.driftX) * dt;
      e.mesh.rotation.y += e.spin * dt;
      e.mesh.rotation.x += e.spin * 0.6 * dt;
      if (e.mesh.position.y < 0.1) {
        e.mesh.position.y = 14 + Math.random() * 5;
        e.mesh.position.x = (Math.random() - 0.5) * 50;
        e.mesh.position.z = (Math.random() - 0.5) * 50 - 4;
      }
    }

    // Dynamic camera framing: adapts smoothly for portrait mobile screens too!
    const aspect = this.camera.aspect;
    const portraitZoom = aspect < 0.9 ? (0.9 - aspect) * 9.5 : 0;

    let desiredPos;
    let desiredLook;

    if (isBossPhase && bossPos) {
      const focusX = playerPos.x * 0.58 + bossPos.x * 0.42;
      const focusZ = playerPos.z * 0.58 + bossPos.z * 0.42;
      const dist = playerPos.distanceTo(bossPos);
      const zoomOut = Math.max(0, Math.min(4.8, (dist - 5.8) * 0.38)) + portraitZoom;
      desiredPos = new THREE.Vector3(focusX * 0.85, 6.7 + zoomOut * 0.42, focusZ + 12.8 + zoomOut);
      desiredLook = new THREE.Vector3(focusX * 0.9, 1.8, focusZ - 1.4);
    } else {
      // Field exploration camera smoothly follows Tarnished across the 4x map
      desiredPos = new THREE.Vector3(
        playerPos.x * 0.96,
        7.8 + portraitZoom * 0.45,
        playerPos.z + 13.8 + portraitZoom
      );
      desiredLook = new THREE.Vector3(playerPos.x, 1.45, playerPos.z - 2.2);
    }

    const smooth = 1 - Math.exp(-5.4 * dt);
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
