import * as THREE from 'three';

function createSlashArcTexture(coreColor, edgeColor) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  ctx.save();
  ctx.translate(128, 128);

  ctx.beginPath();
  ctx.arc(0, 0, 112, -Math.PI * 0.44, Math.PI * 0.44);
  ctx.arc(-18, 0, 82, Math.PI * 0.37, -Math.PI * 0.37, true);
  ctx.closePath();
  ctx.fillStyle = edgeColor;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(-4, 0, 102, -Math.PI * 0.4, Math.PI * 0.4);
  ctx.arc(-18, 0, 86, Math.PI * 0.34, -Math.PI * 0.34, true);
  ctx.closePath();
  ctx.fillStyle = coreColor;
  ctx.fill();

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CombatVfx {
  constructor(scene) {
    this.scene = scene;
    this.effects = [];
    this.slashCache = new Map();

    // Reusable shared geometries — NEVER disposed per particle!
    this.slashGeo = new THREE.PlaneGeometry(2, 2);
    this.burstGeo = new THREE.PlaneGeometry(0.22, 0.18);
    this.ringGeo = new THREE.RingGeometry(0.68, 1.0, 40);
    this.telegraphGeo = new THREE.RingGeometry(0.92, 1.0, 40);
    this.healGeo = new THREE.OctahedronGeometry(0.14, 0);
    this.dustGeo = new THREE.CircleGeometry(0.24, 10);
    this.glintGeo = new THREE.OctahedronGeometry(0.32, 0);
  }

  _getSlashTex(coreColor, edgeColor) {
    const key = `${coreColor}_${edgeColor}`;
    if (!this.slashCache.has(key)) {
      this.slashCache.set(key, createSlashArcTexture(coreColor, edgeColor));
    }
    return this.slashCache.get(key);
  }

  spawnSlash(origin, angleY, options = {}) {
    const {
      radius = 2.6,
      isBoss = false,
      duration = 0.22,
      tiltZ = 0.15,
      height = 1.25,
      coreColor = isBoss ? '#ffbe3d' : '#fff2cc',
      edgeColor = '#ffffff',
    } = options;

    const mat = new THREE.MeshBasicMaterial({
      map: this._getSlashTex(coreColor, edgeColor),
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(this.slashGeo, mat);
    mesh.position.set(origin.x, height, origin.z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.x = -Math.PI / 2 + tiltZ;
    mesh.rotation.z = -angleY;
    mesh.scale.set(radius * 0.82, radius * 0.82, 1);

    this.scene.add(mesh);

    this.effects.push({
      mesh,
      age: 0,
      duration,
      update: (ef, dt, t) => {
        ef.mesh.rotation.z -= (isBoss ? 5.4 : 7.8) * dt;
        const s = radius * (0.82 + t * 0.4);
        ef.mesh.scale.set(s, s, 1);
        ef.mesh.material.opacity = Math.max(0, 1 - Math.pow(t, 1.8));
      },
    });
  }

  spawnPaperBurst(origin, count = 12, palette = [0xf6f1e4, 0xc79a63, 0xe8b94c], spread = 5.5) {
    for (let i = 0; i < count; i++) {
      const color = palette[i % palette.length];
      const mat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.burstGeo, mat);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.5,
        origin.y + Math.random() * 0.6,
        origin.z + (Math.random() - 0.5) * 0.5
      );
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * spread;
      const vel = new THREE.Vector3(
        Math.cos(angle) * spd,
        2.2 + Math.random() * 3.8,
        Math.sin(angle) * spd
      );
      const spin = new THREE.Vector3(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12
      );
      this.scene.add(mesh);
      this.effects.push({
        mesh,
        age: 0,
        duration: 0.52 + Math.random() * 0.32,
        update: (ef, dt, t) => {
          vel.y -= 13.5 * dt;
          ef.mesh.position.addScaledVector(vel, dt);
          if (ef.mesh.position.y < 0.05) {
            ef.mesh.position.y = 0.05;
            vel.multiplyScalar(0.4);
          }
          ef.mesh.rotation.x += spin.x * dt;
          ef.mesh.rotation.y += spin.y * dt;
          ef.mesh.rotation.z += spin.z * dt;
          ef.mesh.material.opacity = Math.max(0, 1 - Math.pow(t, 2.2));
        },
      });
    }
  }

  spawnShockwave(origin, maxRadius = 4.6, color = 0xffcf60, duration = 0.42) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(origin.x, 0.08, origin.z);
    this.scene.add(mesh);

    this.effects.push({
      mesh,
      age: 0,
      duration,
      update: (ef, _dt, t) => {
        const s = 0.6 + maxRadius * (1 - Math.pow(1 - t, 2.5));
        ef.mesh.scale.set(s, s, 1);
        ef.mesh.material.opacity = (1 - t) * 0.85;
      },
    });
  }

  spawnTelegraphRing(origin, radius = 3.6, duration = 0.62) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff5a36,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.telegraphGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(origin.x, 0.06, origin.z);
    this.scene.add(mesh);

    this.effects.push({
      mesh,
      age: 0,
      duration,
      update: (ef, _dt, t) => {
        const s = radius * (0.35 + 0.65 * t);
        ef.mesh.scale.set(s, s, 1);
        ef.mesh.material.opacity = 0.25 + 0.55 * Math.sin(t * Math.PI);
      },
    });
  }

  spawnHealAura(origin) {
    const ox = origin.x;
    const oz = origin.z;
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffd76b : 0xff594f,
        transparent: true,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(this.healGeo, mat);
      const angle = (i / 14) * Math.PI * 2;
      const r = 0.55 + Math.random() * 0.55;
      mesh.position.set(ox + Math.cos(angle) * r, 0.25 + Math.random() * 0.4, oz + Math.sin(angle) * r);
      this.scene.add(mesh);

      let curAngle = angle;
      this.effects.push({
        mesh,
        age: 0,
        duration: 0.62 + Math.random() * 0.2,
        update: (ef, dt, t) => {
          curAngle += 4.2 * dt;
          ef.mesh.position.x = origin.x + Math.cos(curAngle) * r * (1 - t * 0.4);
          ef.mesh.position.z = origin.z + Math.sin(curAngle) * r * (1 - t * 0.4);
          ef.mesh.position.y += 2.6 * dt;
          ef.mesh.rotation.y += 6 * dt;
          ef.mesh.material.opacity = Math.max(0, 1 - t);
        },
      });
    }
  }

  spawnDustPuff(origin, count = 5) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf4ecdc,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.dustGeo, mat);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.6,
        0.2 + Math.random() * 0.25,
        origin.z + (Math.random() - 0.5) * 0.6
      );
      const vx = (Math.random() - 0.5) * 1.6;
      const vz = (Math.random() - 0.5) * 1.6;
      this.scene.add(mesh);
      this.effects.push({
        mesh,
        age: 0,
        duration: 0.35 + Math.random() * 0.15,
        update: (ef, dt, t) => {
          ef.mesh.position.x += vx * dt;
          ef.mesh.position.z += vz * dt;
          ef.mesh.position.y += 0.9 * dt;
          const s = 0.7 + t * 1.2;
          ef.mesh.scale.set(s, s, 1);
          ef.mesh.material.opacity = 0.7 * (1 - t);
        },
      });
    }
  }

  spawnGlint(origin, color = 0xffe482) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(this.glintGeo, mat);
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.effects.push({
      mesh,
      age: 0,
      duration: 0.32,
      update: (ef, dt, t) => {
        ef.mesh.rotation.z += 9 * dt;
        const s = Math.sin(t * Math.PI) * 1.65;
        ef.mesh.scale.set(s, s * 1.8, s);
        ef.mesh.material.opacity = Math.sin(t * Math.PI);
      },
    });
  }

  update(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const ef = this.effects[i];
      ef.age += dt;
      const t = Math.min(1, ef.age / ef.duration);
      ef.update(ef, dt, t);
      if (ef.age >= ef.duration) {
        this.scene.remove(ef.mesh);
        // Only dispose per-effect material; shared geometries live for the app lifetime!
        ef.mesh.material.dispose();
        this.effects.splice(i, 1);
      }
    }
  }
}
