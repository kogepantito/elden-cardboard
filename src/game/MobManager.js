import * as THREE from 'three';
import { createCardboardStandee } from '../assets/cardboardProcessor.js';
import { MOB_TYPES } from './StageConfig.js';

function createMobHpBarSprite(labelText) {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 44;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.75, 0.48, 1);

  const redraw = (hp, maxHp) => {
    ctx.clearRect(0, 0, c.width, c.height);
    // Label + points
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1b120b';
    ctx.fillText(labelText, 81, 15);
    ctx.fillStyle = '#ffe59c';
    ctx.fillText(labelText, 80, 14);

    // White paper-bordered mini bar
    ctx.fillStyle = '#f6f1e4';
    ctx.fillRect(18, 22, 124, 16);
    ctx.fillStyle = '#24170e';
    ctx.fillRect(21, 25, 118, 10);
    const ratio = Math.max(0, Math.min(1, hp / maxHp));
    ctx.fillStyle = '#d4332a';
    ctx.fillRect(21, 25, Math.round(118 * ratio), 10);

    tex.needsUpdate = true;
  };

  return { sprite, redraw, tex, mat };
}

class FieldMob {
  constructor(scene, typeCfg, processedSprite, stageCfg, spawnPos, vfx, audio) {
    this.scene = scene;
    this.typeCfg = typeCfg;
    this.vfx = vfx;
    this.audio = audio;

    const isObj = stageCfg && typeof stageCfg === 'object';
    const difficultyScale = Number(isObj ? stageCfg.difficultyScale : stageCfg) || 1.0;
    this.speedScale = Number(isObj ? stageCfg.mobSpeedScale : 1.0) || 1.0;
    this.cooldownScale = Number(isObj ? stageCfg.mobCooldownScale : 1.0) || 1.0;

    this.points = typeCfg.points;
    this.maxHp = Number((typeCfg.baseHp * difficultyScale).toFixed(2));
    this.hp = this.maxHp;
    this.damage = Math.round(typeCfg.baseDamage * difficultyScale);
    this.moveSpeed = typeCfg.speed * this.speedScale;
    this.windupDur = typeCfg.windupDur * Math.max(1, (this.cooldownScale + 1) * 0.5);
    this.baseAttackCooldown = typeCfg.attackCooldown * this.cooldownScale;

    this.root = new THREE.Group();
    this.root.position.copy(spawnPos);
    this.flipGroup = new THREE.Group();
    this.tiltGroup = new THREE.Group();

    this.standee = createCardboardStandee(processedSprite, {
      height: typeCfg.height,
      thickness: typeCfg.id === 'large' ? 0.12 : 0.08,
      includeBase: true,
      baseRadius: typeCfg.baseRadius,
    });

    this.tiltGroup.add(this.standee.group);
    this.flipGroup.add(this.tiltGroup);
    this.root.add(this.flipGroup);

    // Overhead mini HP + points tag
    this.hpBar = createMobHpBarSprite(`${typeCfg.nameZh} (+${typeCfg.points}分)`);
    this.hpBar.sprite.position.set(0, typeCfg.height + 0.48, 0);
    this.hpBar.redraw(this.hp, this.maxHp);
    this.root.add(this.hpBar.sprite);

    this.scene.add(this.root);

    // Natural art faces LEFT (-1 -> 0, +1 -> Math.PI)
    this.facing = -1;
    this.flipAngle = 0;
    this.targetFlipAngle = 0;
    this.walkPhase = Math.random() * Math.PI * 2;

    this.state = 'roam'; // 'roam' | 'chase' | 'windup' | 'strike' | 'recover' | 'dead'
    this.stateTime = 0;
    this.deadTimer = 0;
    this.attackCooldown = 0.6 + Math.random() * 0.8;
    this.attackDir = new THREE.Vector3(-1, 0, 0);
    this.attackDealt = false;
    this.hitFlashTimer = 0;
    this.knockbackVel = new THREE.Vector3();

    this.roamTarget = spawnPos.clone();
    this.roamTimer = Math.random() * 2.5;
  }

  setFacing(dirX) {
    if (Math.abs(dirX) < 0.08) return;
    const next = dirX >= 0 ? 1 : -1;
    if (next !== this.facing) {
      this.facing = next;
      this.targetFlipAngle = next === -1 ? 0 : Math.PI;
    }
  }

  takeDamage(amount, fromPos) {
    if (this.state === 'dead') return false;
    const dmg = Number.isFinite(amount) ? amount : 1;
    this.hp = Math.max(0, Number(((Number.isFinite(this.hp) ? this.hp : 0) - dmg).toFixed(3)));
    this.hpBar.redraw(this.hp, this.maxHp);
    this.hitFlashTimer = 0.16;

    this.vfx.spawnPaperBurst(
      new THREE.Vector3(this.root.position.x, this.typeCfg.height * 0.55, this.root.position.z),
      8,
      this.typeCfg.tintPalette,
      5.2
    );

    const push = new THREE.Vector3().subVectors(this.root.position, fromPos);
    push.y = 0;
    if (push.lengthSq() > 0.001) {
      push.normalize();
      this.knockbackVel.copy(push).multiplyScalar(this.typeCfg.id === 'large' ? 3.2 : 6.0);
    }

    if (this.hp <= 0.001) {
      this.state = 'dead';
      this.deadTimer = 0;
      this.hpBar.sprite.visible = false;
      this.vfx.spawnPaperBurst(
        new THREE.Vector3(this.root.position.x, this.typeCfg.height * 0.5, this.root.position.z),
        16,
        this.typeCfg.tintPalette,
        6.5
      );
      return true; // killed!
    }
    return false;
  }

  update(dt, elapsed, player, fieldRadius, onPlayerHit) {
    const flipLerp = 1 - Math.exp(-12 * dt);
    this.flipAngle += (this.targetFlipAngle - this.flipAngle) * flipLerp;
    this.flipGroup.rotation.y = this.flipAngle;

    if (this.state === 'dead') {
      this.deadTimer += dt;
      const t = Math.min(1, this.deadTimer / 0.42);
      this.tiltGroup.rotation.x = -Math.PI * 0.48 * t;
      const shrink = Math.max(0.01, 1 - Math.max(0, (this.deadTimer - 0.35) / 0.32));
      this.tiltGroup.scale.setScalar(shrink);
      return this.deadTimer < 0.68;
    }

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      this.standee.setTint(0xffffff, 0xfff0cc, 0.82);
    } else if (this.state === 'windup') {
      this.standee.setTint(0xffe9c4, 0xff7b29, 0.42);
    } else {
      this.standee.setTint(0xffffff, 0x000000, 0);
    }

    if (this.knockbackVel.lengthSq() > 0.01) {
      this.root.position.addScaledVector(this.knockbackVel, dt);
      this.knockbackVel.multiplyScalar(Math.exp(-10 * dt));
    }

    this.stateTime += dt;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);

    const toPlayer = new THREE.Vector3().subVectors(player.root.position, this.root.position);
    toPlayer.y = 0;
    const dist = toPlayer.length();
    const dirToPlayer = dist > 0.01 ? toPlayer.clone().normalize() : new THREE.Vector3(-1, 0, 0);

    const aggroDist = 11.5;

    if (this.state === 'roam') {
      if (player.state !== 'dead' && dist < aggroDist) {
        this.state = 'chase';
        this.stateTime = 0;
      } else {
        this.roamTimer -= dt;
        if (this.roamTimer <= 0) {
          this.roamTimer = 2.4 + Math.random() * 2.5;
          const a = Math.random() * Math.PI * 2;
          const r = 3 + Math.random() * 5;
          this.roamTarget.set(
            this.root.position.x + Math.cos(a) * r,
            0,
            this.root.position.z + Math.sin(a) * r
          );
        }
        const toTarget = new THREE.Vector3().subVectors(this.roamTarget, this.root.position);
        toTarget.y = 0;
        if (toTarget.length() > 0.6) {
          toTarget.normalize();
          this.root.position.addScaledVector(toTarget, this.moveSpeed * 0.42 * dt);
          this.setFacing(toTarget.x);
          this.walkPhase += dt * 7;
          this.tiltGroup.rotation.z = Math.sin(this.walkPhase) * 0.09;
          this.tiltGroup.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.08;
        } else {
          this.tiltGroup.rotation.z *= Math.exp(-8 * dt);
          this.tiltGroup.position.y *= Math.exp(-8 * dt);
        }
      }
    } else if (this.state === 'chase') {
      if (player.state === 'dead' || dist > aggroDist * 1.45) {
        this.state = 'roam';
      } else if (dist <= this.typeCfg.attackRange && this.attackCooldown <= 0) {
        this.state = 'windup';
        this.stateTime = 0;
        this.attackDir.copy(dirToPlayer);
        this.setFacing(this.attackDir.x);
        this.vfx.spawnGlint(
          new THREE.Vector3(this.root.position.x, this.typeCfg.height * 0.92, this.root.position.z)
        );
      } else if (dist > this.typeCfg.attackRange * 0.78) {
        this.root.position.addScaledVector(dirToPlayer, this.moveSpeed * dt);
        this.setFacing(dirToPlayer.x);
        this.walkPhase += dt * (this.typeCfg.id === 'small' ? 14 : 9.5);
        this.tiltGroup.rotation.z = Math.sin(this.walkPhase) * 0.12;
        this.tiltGroup.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.12;
      }
    } else if (this.state === 'windup') {
      const t = Math.min(1, this.stateTime / this.windupDur);
      this.tiltGroup.rotation.z = -0.3 * t;
      this.tiltGroup.position.y = 0.14 * t;
      if (this.stateTime >= this.windupDur) {
        this.state = 'strike';
        this.stateTime = 0;
        this.attackDealt = false;
        const angle = Math.atan2(this.attackDir.z, this.attackDir.x);
        this.vfx.spawnSlash(
          this.root.position.clone().addScaledVector(this.attackDir, 0.9),
          angle,
          {
            radius: this.typeCfg.id === 'large' ? 2.5 : 1.55,
            isBoss: true,
            duration: 0.2,
            height: this.typeCfg.height * 0.5,
            coreColor: '#ff9642',
            edgeColor: '#fff3d6',
          }
        );
        if (this.typeCfg.id === 'large') {
          this.vfx.spawnShockwave(this.root.position, 3.4, 0xffb84d, 0.34);
          this.audio.playBossSlam();
        } else {
          this.audio.playSwordSwing();
        }
      }
    } else if (this.state === 'strike') {
      const strikeDur = 0.24;
      const t = Math.min(1, this.stateTime / strikeDur);
      this.root.position.addScaledVector(this.attackDir, 4.0 * this.speedScale * (1 - t) * dt);
      this.tiltGroup.rotation.z = -0.3 + 0.68 * t;

      if (!this.attackDealt && t >= 0.2 && t <= 0.78) {
        if (dist <= this.typeCfg.attackRange + 0.45) {
          this.attackDealt = true;
          if (onPlayerHit) onPlayerHit(this.damage, this.root.position);
        }
      }

      if (this.stateTime >= strikeDur) {
        this.state = 'recover';
        this.stateTime = 0;
      }
    } else if (this.state === 'recover') {
      this.tiltGroup.rotation.z *= Math.exp(-8 * dt);
      this.tiltGroup.position.y *= Math.exp(-8 * dt);
      if (this.stateTime >= 0.55 * this.cooldownScale) {
        this.state = 'chase';
        this.attackCooldown = this.baseAttackCooldown;
      }
    }

    // Clamp to 4x field
    const rSq = this.root.position.x ** 2 + this.root.position.z ** 2;
    if (rSq > fieldRadius * fieldRadius) {
      const len = Math.sqrt(rSq);
      this.root.position.x = (this.root.position.x / len) * fieldRadius;
      this.root.position.z = (this.root.position.z / len) * fieldRadius;
    }

    return true;
  }

  dispose() {
    this.scene.remove(this.root);
    if (this.standee && this.standee.dispose) this.standee.dispose();
    this.hpBar.tex.dispose();
    this.hpBar.mat.dispose();
  }
}

export class MobManager {
  constructor(scene, spriteMap, vfx, audio) {
    this.scene = scene;
    this.spriteMap = spriteMap;
    this.vfx = vfx;
    this.audio = audio;
    this.mobs = [];
    this.stageCfg = null;
    this.spawnTimer = 0;
    this.maxActiveMobs = 13;
  }

  clearAll() {
    for (const m of this.mobs) m.dispose();
    this.mobs = [];
  }

  startStageField(stageCfg, playerPos, fieldRadius) {
    this.clearAll();
    this.stageCfg = stageCfg;
    this.maxActiveMobs = stageCfg.maxActiveMobs ?? 10;
    this.spawnInterval = stageCfg.mobSpawnInterval ?? 2.2;
    this.spawnTimer = this.spawnInterval;

    // Seed initial spread of Small, Medium, and Large mobs across the 4x field!
    const initialSpots = [
      { type: 'small', x: -4.8, z: 3.5 },
      { type: 'medium', x: 5.2, z: 2.2 },
      { type: 'large', x: -7.5, z: -5.5 },
      { type: 'small', x: 1.5, z: -3.2 },
      { type: 'large', x: 8.2, z: -7.5 },
      { type: 'medium', x: -12.0, z: 4.0 },
      { type: 'small', x: 12.2, z: 5.2 },
      { type: 'medium', x: -1.5, z: -10.5 },
      { type: 'small', x: -14.2, z: -11.0 },
      { type: 'large', x: 14.5, z: -12.0 },
      { type: 'medium', x: -15.5, z: 10.5 },
      { type: 'small', x: 15.0, z: 11.2 },
    ];

    const count = Math.min(this.maxActiveMobs, initialSpots.length);
    for (let i = 0; i < count; i++) {
      const s = initialSpots[i];
      const pos = new THREE.Vector3(s.x, 0, s.z);
      if (pos.distanceTo(playerPos) < 6.5) {
        pos.z -= 6.0;
      }
      this._spawnOne(s.type, pos);
    }
  }

  _pickWeightedType() {
    const w = this.stageCfg.mobWeights;
    const r = Math.random();
    if (r < w.small) return 'small';
    if (r < w.small + w.medium) return 'medium';
    return 'large';
  }

  _spawnOne(typeId, pos) {
    const cfg = MOB_TYPES[typeId];
    const sprite = this.spriteMap[cfg.asset];
    const mob = new FieldMob(
      this.scene,
      cfg,
      sprite,
      this.stageCfg,
      pos,
      this.vfx,
      this.audio
    );
    this.mobs.push(mob);
    return mob;
  }

  getNearestAliveMob(fromPos, maxDist = 7.5) {
    let best = null;
    let bestD = maxDist;
    for (const m of this.mobs) {
      if (m.state === 'dead') continue;
      const d = m.root.position.distanceTo(fromPos);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return best;
  }

  update(dt, elapsed, player, fieldRadius, scoreUnlocked, onPlayerHit) {
    // Keep field lively while player is farming score
    if (this.stageCfg && !scoreUnlocked) {
      const aliveCount = this.mobs.filter((m) => m.state !== 'dead').length;
      if (aliveCount < this.maxActiveMobs) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this.spawnTimer = this.spawnInterval;
          const angle = Math.random() * Math.PI * 2;
          const dist = 8.5 + Math.random() * 9.5;
          const pos = new THREE.Vector3(
            player.root.position.x + Math.cos(angle) * dist,
            0,
            player.root.position.z + Math.sin(angle) * dist
          );
          const r = Math.hypot(pos.x, pos.z);
          if (r > fieldRadius - 2.0) {
            pos.multiplyScalar((fieldRadius - 2.5) / r);
          }
          // Keep clear of Erdtree portal center
          if (pos.z < -16 && Math.abs(pos.x) < 4) pos.z = -12;
          this._spawnOne(this._pickWeightedType(), pos);
        }
      }
    }

    // Update all mobs + soft separation between mobs
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      const keep = m.update(dt, elapsed, player, fieldRadius, onPlayerHit);
      if (!keep) {
        m.dispose();
        this.mobs.splice(i, 1);
      }
    }

    for (let i = 0; i < this.mobs.length; i++) {
      const a = this.mobs[i];
      if (a.state === 'dead') continue;
      for (let j = i + 1; j < this.mobs.length; j++) {
        const b = this.mobs[j];
        if (b.state === 'dead') continue;
        const dx = a.root.position.x - b.root.position.x;
        const dz = a.root.position.z - b.root.position.z;
        const dSq = dx * dx + dz * dz;
        const minSep = a.typeCfg.baseRadius + b.typeCfg.baseRadius + 0.3;
        if (dSq > 0.0001 && dSq < minSep * minSep) {
          const d = Math.sqrt(dSq);
          const push = (minSep - d) * 0.45;
          const nx = dx / d;
          const nz = dz / d;
          a.root.position.x += nx * push;
          a.root.position.z += nz * push;
          b.root.position.x -= nx * push;
          b.root.position.z -= nz * push;
        }
      }
    }
  }
}
