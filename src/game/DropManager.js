import * as THREE from 'three';

function createPotionCutoutTexture(type) {
  const w = 180;
  const h = 210;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const drawBottle = (isBorder) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(72, 26);
    ctx.lineTo(108, 26);
    ctx.lineTo(108, 56);
    ctx.lineTo(140, 96);
    ctx.quadraticCurveTo(156, 134, 134, 174);
    ctx.quadraticCurveTo(90, 192, 46, 174);
    ctx.quadraticCurveTo(24, 134, 40, 96);
    ctx.lineTo(72, 56);
    ctx.closePath();

    if (isBorder) {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#f7f2e6';
      ctx.fillStyle = '#f7f2e6';
      ctx.lineWidth = 22;
      ctx.stroke();
      ctx.fill();
    } else {
      // Bottle dark glass backing
      ctx.fillStyle = '#38271c';
      ctx.fill();

      // Glowing potion liquid inside
      ctx.save();
      ctx.clip();
      const grad = ctx.createLinearGradient(0, 88, 0, 184);
      if (type === 'heal') {
        grad.addColorStop(0, '#ff645e');
        grad.addColorStop(0.55, '#d12626');
        grad.addColorStop(1, '#7a1010');
      } else {
        grad.addColorStop(0, '#fff08a');
        grad.addColorStop(0.5, '#f29f24');
        grad.addColorStop(1, '#b84c0c');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(20, 94, 140, 98);

      // Highlight bubbles
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.beginPath();
      ctx.arc(70, 128, 9, 0, Math.PI * 2);
      ctx.arc(82, 150, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Bold ink contour
      ctx.strokeStyle = '#1c120a';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Cork / Gold stopper
      ctx.fillStyle = type === 'heal' ? '#d9a441' : '#ffe078';
      ctx.fillRect(68, 22, 44, 18);
      ctx.strokeRect(68, 22, 44, 18);

      // Symbol badge on bottle center
      ctx.font = 'bold 42px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff9eb';
      ctx.strokeStyle = '#1c120a';
      ctx.lineWidth = 6;
      const sym = type === 'heal' ? '+' : '⚔';
      ctx.strokeText(sym, 90, 140);
      ctx.fillText(sym, 90, 140);
    }
    ctx.restore();
  };

  drawBottle(true);
  drawBottle(false);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDropLabelSprite(text, textColor) {
  const c = document.createElement('canvas');
  c.width = 220;
  c.height = 46;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.fillStyle = 'rgba(26, 17, 10, 0.85)';
  ctx.strokeStyle = '#f6f1e4';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(8, 6, 204, 34, 8);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(text, 110, 23);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.85, 0.4, 1);
  return { sprite, tex, mat };
}

export class DropManager {
  constructor(scene, vfx, audio) {
    this.scene = scene;
    this.vfx = vfx;
    this.audio = audio;
    this.drops = [];

    this.healTex = createPotionCutoutTexture('heal');
    this.atkTex = createPotionCutoutTexture('atk');
  }

  clearAll() {
    for (const d of this.drops) {
      this._disposeDrop(d);
    }
    this.drops = [];
  }

  _disposeDrop(d) {
    this.scene.remove(d.group);
    d.mesh.geometry.dispose();
    d.mesh.material.dispose();
    d.ring.geometry.dispose();
    d.ring.material.dispose();
    d.label.tex.dispose();
    d.label.mat.dispose();
  }

  /**
   * Spawns either a Health Potion ('heal') or Attack Potion ('atk': +1 ATK for 5s)
   * with a bouncy cardboard pop-out arc when a Large Mob is defeated.
   */
  spawnLargeMobDrop(origin) {
    const type = Math.random() < 0.5 ? 'heal' : 'atk';
    const group = new THREE.Group();
    group.position.set(origin.x, 0, origin.z);

    const geo = new THREE.PlaneGeometry(1.0, 1.16);
    geo.translate(0, 0.58, 0);
    const mat = new THREE.MeshStandardMaterial({
      map: type === 'heal' ? this.healTex : this.atkTex,
      transparent: false,
      alphaTest: 0.45,
      roughness: 0.7,
      emissive: new THREE.Color(type === 'heal' ? 0xc42020 : 0xe8961c),
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    group.add(mesh);

    const ringGeo = new THREE.RingGeometry(0.52, 0.78, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: type === 'heal' ? 0xff5a54 : 0xffcf4a,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    group.add(ring);

    const label = createDropLabelSprite(
      type === 'heal' ? '❤️ 回血藥水' : '⚔️ 攻擊+1 (5秒)',
      type === 'heal' ? '#ff9d98' : '#ffe382'
    );
    label.sprite.position.set(0, 1.68, 0);
    group.add(label.sprite);

    this.scene.add(group);

    // Pop outward slightly with a fun bounce
    const angle = Math.random() * Math.PI * 2;
    this.drops.push({
      type,
      group,
      mesh,
      ring,
      label,
      age: 0,
      lifetime: 24,
      vx: Math.cos(angle) * 2.2,
      vz: Math.sin(angle) * 2.2,
      vy: 4.8,
      y: 0.4,
      landed: false,
    });
  }

  update(dt, elapsed, player, onPickup) {
    const pickupRadius = 1.75;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;

      if (!d.landed) {
        d.vy -= 14.0 * dt;
        d.y += d.vy * dt;
        d.group.position.x += d.vx * dt;
        d.group.position.z += d.vz * dt;
        if (d.y <= 0) {
          d.y = 0;
          d.landed = true;
        }
        d.mesh.position.y = d.y;
      } else {
        // Gentle floating bob & spin
        d.mesh.position.y = 0.14 + Math.sin(elapsed * 4.2 + i) * 0.12;
        d.mesh.rotation.y = Math.sin(elapsed * 2.2 + i) * 0.45;
      }

      const pulse = 1 + Math.sin(elapsed * 5 + i) * 0.12;
      d.ring.scale.set(pulse, pulse, 1);

      // Blink gently when about to expire
      if (d.age > d.lifetime - 4) {
        d.group.visible = Math.floor(d.age * 8) % 2 === 0;
      }

      // Pickup check (once briefly popped out so player sees it drop!)
      if (d.age > 0.28 && player.state !== 'dead') {
        const dist = Math.hypot(
          player.root.position.x - d.group.position.x,
          player.root.position.z - d.group.position.z
        );
        if (dist <= pickupRadius) {
          if (onPickup) onPickup(d.type, d.group.position);
          this._disposeDrop(d);
          this.drops.splice(i, 1);
          continue;
        }
      }

      if (d.age >= d.lifetime) {
        this._disposeDrop(d);
        this.drops.splice(i, 1);
      }
    }
  }
}
