import * as THREE from 'three';
import { createCardboardStandee } from '../assets/cardboardProcessor.js';
import { getWeaponTier } from './StageConfig.js';
import { createCardboardWeaponMesh } from './WeaponBuilder.js';

export class Player {
  constructor(scene, processedSprite, vfx, audio) {
    this.scene = scene;
    this.vfx = vfx;
    this.audio = audio;

    this.baseMaxHp = 100;
    this.maxHp = 100;
    this.hp = 100;
    this.maxStamina = 100;
    this.stamina = 100;
    this.staminaRegenDelay = 0;

    this.maxFlasks = 5;
    this.flasks = 5;

    this.weaponLevel = 1;
    this.weaponTier = getWeaponTier(1);
    this.attackDamage = 1.0; // Stage 1: exactly 1 point per hit!
    this.attackRange = 3.2;

    // Temporary Attack Potion buff (+1 ATK for 5 seconds)
    this.atkBuffBonus = 0;
    this.atkBuffTimer = 0;

    this.root = new THREE.Group();
    this.flipGroup = new THREE.Group();
    this.tiltGroup = new THREE.Group();

    this.standee = createCardboardStandee(processedSprite, {
      height: 2.35,
      thickness: 0.085,
      includeBase: true,
      baseRadius: 0.62,
    });

    // Weapon pivot attached to Tarnished so weapon visually evolves & swings!
    this.weaponPivot = new THREE.Group();
    this.weaponPivot.position.set(0.56, 1.02, 0.11);
    this.weaponMeshData = null;

    this.tiltGroup.add(this.standee.group);
    this.tiltGroup.add(this.weaponPivot);
    this.flipGroup.add(this.tiltGroup);
    this.root.add(this.flipGroup);
    this.scene.add(this.root);

    this.facing = 1;
    this.flipAngle = 0;
    this.targetFlipAngle = 0;

    this.moveSpeed = 6.4;
    this.walkPhase = 0;
    this.lastMoveDir = new THREE.Vector3(1, 0, 0);

    this.state = 'idle'; // 'idle' | 'roll' | 'attack' | 'drink' | 'dead'
    this.stateTime = 0;

    this.rollDuration = 0.44;
    this.rollDir = new THREE.Vector3(1, 0, 0);
    this.rollSpeed = 12.0;
    this.iFrameStart = 0.02;
    this.iFrameEnd = 0.36;
    this.invincible = false;

    this.attackDuration = 0.38;
    this.attackDir = new THREE.Vector3(1, 0, 0);
    this.attackCombo = 0;
    this.attackHitTargets = new Set();
    this.attackSlashSpawned = false;

    this.drinkDuration = 0.54;
    this.drinkHealed = false;

    this.hitFlashTimer = 0;
    this.knockbackVel = new THREE.Vector3();

    this.setStageGear(1, true);
    this.placeAt(0, 12);
  }

  setStageGear(stageNumber, fullRestore = true) {
    this.weaponLevel = stageNumber;
    this.weaponTier = getWeaponTier(stageNumber);

    // Every cleared stage multiplies Player Attack x 1.25 and Max HP x 1.25!
    this.attackDamage = this.weaponTier.atkMultiplier; // 1.0, 1.25, 1.5625, 1.953125, 2.4414
    this.maxHp = Math.round(this.baseMaxHp * this.weaponTier.hpMultiplier);
    this.attackRange = 3.25 + this.weaponTier.rangeBonus;

    if (fullRestore) {
      this.hp = this.maxHp;
      this.stamina = this.maxStamina;
      this.flasks = this.maxFlasks;
      this.atkBuffBonus = 0;
      this.atkBuffTimer = 0;
    }

    // Swap visible 3D cardboard cutout weapon model!
    if (this.weaponMeshData) {
      this.weaponPivot.remove(this.weaponMeshData.group);
      this.weaponMeshData.geo.dispose();
      this.weaponMeshData.mat.dispose();
      this.weaponMeshData.texture.dispose();
    }
    this.weaponMeshData = createCardboardWeaponMesh(
      this.weaponTier.level,
      this.weaponTier.auraColor,
      this.weaponTier.auraIntensity
    );
    this.weaponPivot.add(this.weaponMeshData.group);
    this.weaponPivot.rotation.set(0, 0, -0.58);
  }

  placeAt(x, z) {
    this.state = 'idle';
    this.stateTime = 0;
    this.invincible = false;
    this.hitFlashTimer = 0;
    this.knockbackVel.set(0, 0, 0);
    this.facing = 1;
    this.flipAngle = 0;
    this.targetFlipAngle = 0;
    this.lastMoveDir.set(1, 0, 0);
    this.root.position.set(x, 0, z);
    this.flipGroup.rotation.set(0, 0, 0);
    this.tiltGroup.rotation.set(0, 0, 0);
    this.tiltGroup.position.set(0, 0, 0);
    this.weaponPivot.rotation.set(0, 0, -0.58);
    this.standee.setTint(0xffffff, 0x000000, 0);
    this.standee.setOpacity(1);
  }

  setFacing(dirX) {
    if (Math.abs(dirX) < 0.05) return;
    const next = dirX >= 0 ? 1 : -1;
    if (next !== this.facing) {
      this.facing = next;
      this.targetFlipAngle = next === 1 ? 0 : Math.PI;
      this.audio.playFlip();
    }
  }

  tryRoll(inputVec) {
    if (this.state !== 'idle') return false;
    const cost = 20;
    if (this.stamina < cost) return false;

    this.stamina -= cost;
    this.staminaRegenDelay = 0.42;
    this.state = 'roll';
    this.stateTime = 0;
    this.invincible = true;

    if (inputVec.lengthSq() > 0.01) {
      this.rollDir.copy(inputVec).normalize();
    } else {
      this.rollDir.copy(this.lastMoveDir).normalize();
    }
    this.setFacing(this.rollDir.x);

    this.audio.playRoll();
    this.vfx.spawnDustPuff(this.root.position, 6);
    return true;
  }

  tryAttack(aimDir) {
    if (this.state !== 'idle') return false;
    const cost = 15;
    if (this.stamina < cost) return false;

    this.stamina -= cost;
    this.staminaRegenDelay = 0.45;
    this.state = 'attack';
    this.stateTime = 0;
    this.attackHitTargets.clear();
    this.attackSlashSpawned = false;
    this.attackCombo = (this.attackCombo + 1) % 2;

    if (aimDir && aimDir.lengthSq() > 0.01) {
      this.attackDir.copy(aimDir).normalize();
      this.setFacing(this.attackDir.x);
    } else {
      this.attackDir.set(this.facing, 0, 0);
    }

    this.audio.playSwordSwing();
    return true;
  }

  tryDrinkFlask(hud) {
    if (this.state !== 'idle') return false;
    if (this.flasks <= 0 || this.hp >= this.maxHp) {
      hud.shakeFlask();
      return false;
    }

    this.flasks -= 1;
    this.state = 'drink';
    this.stateTime = 0;
    this.drinkHealed = false;
    this.audio.playFlask();
    hud.flashHeal();
    this.vfx.spawnHealAura(this.root.position);
    return true;
  }

  takeDamage(amount, fromPos, hud, sceneMgr) {
    if (this.state === 'dead') return false;
    const dmg = Number.isFinite(amount) ? amount : 0;
    if (dmg <= 0) return false;
    if (this.invincible) {
      this.vfx.spawnDustPuff(this.root.position, 4);
      return false;
    }

    this.hp = Math.max(0, (Number.isFinite(this.hp) ? this.hp : this.maxHp) - dmg);
    this.hitFlashTimer = 0.22;
    this.audio.playHit(true);
    hud.flashHurt();
    sceneMgr.addShake(0.42, 0.22);
    this.vfx.spawnPaperBurst(
      new THREE.Vector3(this.root.position.x, 1.2, this.root.position.z),
      12,
      [0xf6f1e4, 0xb52222, 0xc79a63],
      6.0
    );

    const push = new THREE.Vector3().subVectors(this.root.position, fromPos);
    push.y = 0;
    if (push.lengthSq() < 0.001) push.set(-this.facing, 0, 0);
    push.normalize();
    this.knockbackVel.copy(push).multiplyScalar(6.5);

    if (this.hp <= 0) {
      this.state = 'dead';
      this.stateTime = 0;
      this.invincible = false;
      this.audio.playYouDied();
      this.vfx.spawnPaperBurst(
        new THREE.Vector3(this.root.position.x, 1.1, this.root.position.z),
        26,
        [0xf6f1e4, 0xb52222, 0x8e6742],
        7.5
      );
      return true;
    }
    return false;
  }

  getEffectiveAttackDamage() {
    return Number((this.attackDamage + (this.atkBuffTimer > 0 ? this.atkBuffBonus : 0)).toFixed(3));
  }

  applyAttackBuff(bonus = 1, duration = 5) {
    this.atkBuffBonus = bonus;
    this.atkBuffTimer = duration;
  }

  healFromPotion(ratio = 0.45) {
    const amount = Math.max(30, Math.round(this.maxHp * ratio));
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    return Math.round(this.hp - before);
  }

  getStatusLabel() {
    if (this.state === 'roll' && this.invincible) return '無敵翻滾 I-FRAMES';
    if (this.state === 'drink') return '飲用聖杯瓶⋯';
    if (this.atkBuffTimer > 0) return `⚔️ 攻擊+${this.atkBuffBonus} (${this.atkBuffTimer.toFixed(1)}s)`;
    return '';
  }

  update(dt, inputVec, clampCenter, clampRadius, targets, onHitTarget) {
    const flipLerp = 1 - Math.exp(-15 * dt);
    this.flipAngle += (this.targetFlipAngle - this.flipAngle) * flipLerp;
    this.flipGroup.rotation.y = this.flipAngle;

    if (this.atkBuffTimer > 0) {
      this.atkBuffTimer = Math.max(0, this.atkBuffTimer - dt);
      if (this.atkBuffTimer <= 0) {
        this.atkBuffBonus = 0;
      }
    }

    if (this.weaponMeshData) {
      if (this.atkBuffTimer > 0) {
        this.weaponMeshData.mat.emissive.setHex(0xffae24);
        this.weaponMeshData.mat.emissiveIntensity = 0.72;
      } else {
        this.weaponMeshData.mat.emissive.setHex(this.weaponTier.auraColor);
        this.weaponMeshData.mat.emissiveIntensity = this.weaponTier.auraIntensity;
      }
    }

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      this.standee.setTint(0xffb8b8, 0xd82828, 0.55);
    } else if (this.invincible) {
      this.standee.setTint(0xffffff, 0xfff2cf, 0.58);
    } else if (this.state === 'drink') {
      this.standee.setTint(0xfff5dc, 0xffae42, 0.38);
    } else if (this.atkBuffTimer > 0) {
      this.standee.setTint(0xfff8e6, 0xff9f24, 0.22);
    } else {
      this.standee.setTint(0xffffff, 0x000000, 0);
    }

    if (this.knockbackVel.lengthSq() > 0.01) {
      this.root.position.addScaledVector(this.knockbackVel, dt);
      this.knockbackVel.multiplyScalar(Math.exp(-10 * dt));
    }

    if (this.state === 'idle' || this.state === 'drink') {
      if (this.staminaRegenDelay > 0) {
        this.staminaRegenDelay -= dt;
      } else {
        this.stamina = Math.min(this.maxStamina, this.stamina + 38 * dt);
      }
    }

    this.stateTime += dt;

    if (this.state === 'dead') {
      const t = Math.min(1, this.stateTime / 0.55);
      const ease = 1 - Math.pow(1 - t, 3);
      this.tiltGroup.rotation.x = -Math.PI * 0.48 * ease;
      this.tiltGroup.rotation.z = 0.25 * ease;
      this.tiltGroup.position.y = 0.08 * ease;
      this._clampToCircle(clampCenter, clampRadius);
      return;
    }

    if (this.state === 'idle') {
      const moving = inputVec.lengthSq() > 0.01;
      if (moving) {
        const dir = inputVec.clone().normalize();
        const mag = Math.min(1, inputVec.length());
        this.lastMoveDir.copy(dir);
        this.root.position.addScaledVector(dir, this.moveSpeed * mag * dt);
        this.setFacing(dir.x);

        this.walkPhase += dt * 13.5 * Math.max(0.5, mag);
        this.tiltGroup.rotation.z = Math.sin(this.walkPhase) * 0.14;
        this.tiltGroup.rotation.x = Math.cos(this.walkPhase * 0.5) * 0.04;
        this.tiltGroup.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.14;
        this.weaponPivot.rotation.z = -0.58 + Math.sin(this.walkPhase) * 0.16;
      } else {
        this.tiltGroup.rotation.z *= Math.exp(-12 * dt);
        this.tiltGroup.rotation.x *= Math.exp(-12 * dt);
        this.tiltGroup.position.y *= Math.exp(-12 * dt);
        this.weaponPivot.rotation.z += (-0.58 - this.weaponPivot.rotation.z) * (1 - Math.exp(-10 * dt));
      }
      this.invincible = false;
      this.standee.setOpacity(1);
    } else if (this.state === 'roll') {
      const t = Math.min(1, this.stateTime / this.rollDuration);
      this.invincible = this.stateTime >= this.iFrameStart && this.stateTime <= this.iFrameEnd;

      const speedMul = Math.sin((1 - t * 0.65) * Math.PI * 0.5);
      this.root.position.addScaledVector(this.rollDir, this.rollSpeed * speedMul * dt);

      this.tiltGroup.position.y = Math.sin(t * Math.PI) * 0.55;
      this.tiltGroup.rotation.z = -t * Math.PI * 2;
      this.tiltGroup.rotation.x = Math.sin(t * Math.PI) * 0.22;

      if (Math.random() < 0.35) {
        this.vfx.spawnDustPuff(this.root.position, 1);
      }

      if (this.stateTime >= this.rollDuration) {
        this.state = 'idle';
        this.invincible = false;
        this.tiltGroup.rotation.set(0, 0, 0);
        this.tiltGroup.position.y = 0;
        this.standee.setOpacity(1);
      }
    } else if (this.state === 'attack') {
      const t = Math.min(1, this.stateTime / this.attackDuration);
      const comboSign = this.attackCombo === 0 ? 1 : -1;

      if (t < 0.24) {
        const k = t / 0.24;
        this.tiltGroup.rotation.z = 0.26 * k;
        this.tiltGroup.position.y = 0.08 * k;
        this.weaponPivot.rotation.z = -0.58 + 1.45 * k;
      } else if (t < 0.64) {
        const k = (t - 0.24) / 0.4;
        this.root.position.addScaledVector(this.attackDir, 5.2 * (1 - k) * dt);
        this.tiltGroup.rotation.z = 0.26 - 0.7 * k;
        this.tiltGroup.rotation.x = 0.16 * comboSign * Math.sin(k * Math.PI);
        this.tiltGroup.position.y = Math.sin(k * Math.PI) * 0.18;
        this.weaponPivot.rotation.z = 0.87 - 2.95 * k;

        if (!this.attackSlashSpawned) {
          this.attackSlashSpawned = true;
          const slashAngle = Math.atan2(this.attackDir.z, this.attackDir.x);
          const slashOrigin = this.root.position.clone().addScaledVector(this.attackDir, 0.95);
          this.vfx.spawnSlash(slashOrigin, slashAngle, {
            radius: 2.35 + this.weaponTier.rangeBonus * 0.65,
            isBoss: false,
            duration: 0.22,
            tiltZ: 0.24 * comboSign,
            height: 1.2,
            coreColor: this.weaponTier.slashCore,
            edgeColor: this.weaponTier.slashEdge,
          });
        }

        // Check cleave hits against all active targets (mobs or boss)
        for (const target of targets) {
          if (!target || target.state === 'dead' || this.attackHitTargets.has(target)) continue;
          const toTarget = new THREE.Vector3().subVectors(target.root.position, this.root.position);
          toTarget.y = 0;
          const dist = toTarget.length();
          const targetRadius = target.hitRadius || 0.85;
          const dirNorm = dist > 0.001 ? toTarget.clone().normalize() : this.attackDir;
          const dot = dirNorm.dot(this.attackDir);
          if (dist <= this.attackRange + targetRadius && (dot > -0.2 || dist < 1.9)) {
            this.attackHitTargets.add(target);
            if (onHitTarget) onHitTarget(target, this.getEffectiveAttackDamage());
          }
        }
      } else {
        const k = (t - 0.64) / 0.36;
        this.tiltGroup.rotation.z = -0.44 * (1 - k);
        this.tiltGroup.rotation.x *= 1 - k;
        this.tiltGroup.position.y *= 1 - k;
        this.weaponPivot.rotation.z = -2.08 + 1.5 * k;
      }

      if (this.stateTime >= this.attackDuration) {
        this.state = 'idle';
        this.tiltGroup.rotation.set(0, 0, 0);
        this.tiltGroup.position.y = 0;
        this.weaponPivot.rotation.set(0, 0, -0.58);
      }
    } else if (this.state === 'drink') {
      const t = Math.min(1, this.stateTime / this.drinkDuration);
      if (inputVec.lengthSq() > 0.01) {
        this.root.position.addScaledVector(inputVec.clone().normalize(), 1.8 * dt);
      }
      this.tiltGroup.rotation.z = Math.sin(t * Math.PI) * 0.24;
      this.tiltGroup.position.y = Math.sin(t * Math.PI) * 0.1;

      if (!this.drinkHealed && t >= 0.42) {
        this.drinkHealed = true;
        this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.5));
      }

      if (this.stateTime >= this.drinkDuration) {
        this.state = 'idle';
        this.tiltGroup.rotation.set(0, 0, 0);
        this.tiltGroup.position.y = 0;
      }
    }

    this._clampToCircle(clampCenter, clampRadius);
  }

  _clampToCircle(center, radius) {
    const dx = this.root.position.x - center.x;
    const dz = this.root.position.z - center.z;
    const rSq = dx * dx + dz * dz;
    if (rSq > radius * radius) {
      const len = Math.sqrt(rSq);
      this.root.position.x = center.x + (dx / len) * radius;
      this.root.position.z = center.z + (dz / len) * radius;
    }
  }
}
