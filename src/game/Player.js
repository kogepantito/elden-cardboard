import * as THREE from 'three';
import { createCardboardStandee } from '../assets/cardboardProcessor.js';

export class Player {
  constructor(scene, processedSprite, vfx, audio) {
    this.scene = scene;
    this.vfx = vfx;
    this.audio = audio;

    this.maxHp = 100;
    this.hp = 100;
    this.maxStamina = 100;
    this.stamina = 100;
    this.staminaRegenDelay = 0;

    this.maxFlasks = 5;
    this.flasks = 5;

    // Root moves on XZ plane; flipGroup handles 180-deg card flip; tiltGroup handles waddle/roll/attack
    this.root = new THREE.Group();
    this.flipGroup = new THREE.Group();
    this.tiltGroup = new THREE.Group();

    this.standee = createCardboardStandee(processedSprite, {
      height: 2.35,
      thickness: 0.085,
      includeBase: true,
      baseRadius: 0.62,
    });

    this.tiltGroup.add(this.standee.group);
    this.flipGroup.add(this.tiltGroup);
    this.root.add(this.flipGroup);
    this.scene.add(this.root);

    // Facing: +1 = right (sprite natural facing), -1 = left (180-deg flip)
    this.facing = 1;
    this.flipAngle = 0;
    this.targetFlipAngle = 0;

    // Locomotion & wobble
    this.moveSpeed = 5.9;
    this.walkPhase = 0;
    this.lastMoveDir = new THREE.Vector3(1, 0, 0);

    // Action state machine: 'idle' | 'roll' | 'attack' | 'drink' | 'dead'
    this.state = 'idle';
    this.stateTime = 0;

    // Roll (Space)
    this.rollDuration = 0.46;
    this.rollDir = new THREE.Vector3(1, 0, 0);
    this.rollSpeed = 11.4;
    this.iFrameStart = 0.03;
    this.iFrameEnd = 0.36;
    this.invincible = false;

    // Sword Attack (LMB)
    this.attackDuration = 0.42;
    this.attackDir = new THREE.Vector3(1, 0, 0);
    this.attackCombo = 0;
    this.attackHasHit = false;
    this.attackSlashSpawned = false;
    this.attackDamage = 36;
    this.attackRange = 3.15;

    // Crimson Flask (R)
    this.drinkDuration = 0.56;
    this.drinkHealed = false;

    // Hit flash & knockback
    this.hitFlashTimer = 0;
    this.knockbackVel = new THREE.Vector3();

    this.reset();
  }

  reset() {
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.staminaRegenDelay = 0;
    this.flasks = this.maxFlasks;
    this.state = 'idle';
    this.stateTime = 0;
    this.invincible = false;
    this.hitFlashTimer = 0;
    this.knockbackVel.set(0, 0, 0);

    this.facing = 1;
    this.flipAngle = 0;
    this.targetFlipAngle = 0;
    this.lastMoveDir.set(1, 0, 0);

    this.root.position.set(-4.8, 0, 1.2);
    this.flipGroup.rotation.set(0, 0, 0);
    this.tiltGroup.rotation.set(0, 0, 0);
    this.tiltGroup.position.set(0, 0, 0);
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
    const cost = 22;
    if (this.stamina < cost) return false;

    this.stamina -= cost;
    this.staminaRegenDelay = 0.45;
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
    const cost = 18;
    if (this.stamina < cost) return false;

    this.stamina -= cost;
    this.staminaRegenDelay = 0.5;
    this.state = 'attack';
    this.stateTime = 0;
    this.attackHasHit = false;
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
    if (this.flasks <= 0) {
      hud.shakeFlask();
      return false;
    }
    if (this.hp >= this.maxHp) {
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
    if (this.invincible) {
      // Reward visual feedback on perfect i-frame dodge!
      this.vfx.spawnDustPuff(this.root.position, 4);
      return false;
    }

    this.hp = Math.max(0, this.hp - amount);
    this.hitFlashTimer = 0.22;
    this.audio.playHit(true);
    hud.flashHurt();
    sceneMgr.addShake(0.45, 0.24);
    this.vfx.spawnPaperBurst(
      new THREE.Vector3(this.root.position.x, 1.2, this.root.position.z),
      14,
      [0xf6f1e4, 0xb52222, 0xc79a63],
      6.2
    );

    const push = new THREE.Vector3().subVectors(this.root.position, fromPos);
    push.y = 0;
    if (push.lengthSq() < 0.001) push.set(-this.facing, 0, 0);
    push.normalize();
    this.knockbackVel.copy(push).multiplyScalar(7.5);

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
      return true; // died
    }
    return false;
  }

  getStatusLabel() {
    if (this.state === 'roll' && this.invincible) return '無敵翻滾 I-FRAMES';
    if (this.state === 'drink') return '飲用聖杯瓶⋯';
    return '';
  }

  update(dt, inputVec, arenaRadius, boss, onBossHit) {
    // 1. Smooth 180-degree cardboard card-flip rotation
    const flipLerp = 1 - Math.exp(-15 * dt);
    this.flipAngle += (this.targetFlipAngle - this.flipAngle) * flipLerp;
    this.flipGroup.rotation.y = this.flipAngle;

    // 2. Hit flash & knockback decay
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      this.standee.setTint(0xffb8b8, 0xd82828, 0.55);
    } else if (this.invincible) {
      this.standee.setTint(0xffffff, 0xfff0c8, 0.48);
    } else if (this.state === 'drink') {
      this.standee.setTint(0xfff5dc, 0xffae42, 0.38);
    } else {
      this.standee.setTint(0xffffff, 0x000000, 0);
    }

    if (this.knockbackVel.lengthSq() > 0.01) {
      this.root.position.addScaledVector(this.knockbackVel, dt);
      this.knockbackVel.multiplyScalar(Math.exp(-10 * dt));
    }

    // 3. Stamina regeneration
    if (this.state === 'idle' || this.state === 'drink') {
      if (this.staminaRegenDelay > 0) {
        this.staminaRegenDelay -= dt;
      } else {
        this.stamina = Math.min(this.maxStamina, this.stamina + 34 * dt);
      }
    }

    // 4. State machine updates
    this.stateTime += dt;

    if (this.state === 'dead') {
      const t = Math.min(1, this.stateTime / 0.55);
      // Knocked-over cardboard standee flat on floor
      const ease = 1 - Math.pow(1 - t, 3);
      this.tiltGroup.rotation.x = -Math.PI * 0.48 * ease;
      this.tiltGroup.rotation.z = 0.25 * ease;
      this.tiltGroup.position.y = 0.08 * ease;
      this._clampToArena(arenaRadius);
      return;
    }

    if (this.state === 'idle') {
      const moving = inputVec.lengthSq() > 0.01;
      if (moving) {
        const dir = inputVec.clone().normalize();
        this.lastMoveDir.copy(dir);
        this.root.position.addScaledVector(dir, this.moveSpeed * dt);
        this.setFacing(dir.x);

        // Signature cardboard cutout waddle rocking + little tabletop hop!
        this.walkPhase += dt * 13.5;
        this.tiltGroup.rotation.z = Math.sin(this.walkPhase) * 0.14;
        this.tiltGroup.rotation.x = Math.cos(this.walkPhase * 0.5) * 0.04;
        this.tiltGroup.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.14;
      } else {
        // Gentle idle cardboard breathing settle
        this.tiltGroup.rotation.z *= Math.exp(-12 * dt);
        this.tiltGroup.rotation.x *= Math.exp(-12 * dt);
        this.tiltGroup.position.y *= Math.exp(-12 * dt);
      }
      this.invincible = false;
      this.standee.setOpacity(1);
    } else if (this.state === 'roll') {
      const t = Math.min(1, this.stateTime / this.rollDuration);
      this.invincible = this.stateTime >= this.iFrameStart && this.stateTime <= this.iFrameEnd;

      // Fast burst early, tapering smoothly at landing
      const speedMul = Math.sin((1 - t * 0.65) * Math.PI * 0.5);
      this.root.position.addScaledVector(this.rollDir, this.rollSpeed * speedMul * dt);

      // 360-degree cardboard tumble flip + arc hop
      this.tiltGroup.position.y = Math.sin(t * Math.PI) * 0.55;
      this.tiltGroup.rotation.z = -t * Math.PI * 2;
      this.tiltGroup.rotation.x = Math.sin(t * Math.PI) * 0.22;
      this.standee.setOpacity(this.invincible ? 0.62 : 1);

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

      if (t < 0.26) {
        // Snappy windup tilt back
        const k = t / 0.26;
        this.tiltGroup.rotation.z = 0.28 * k;
        this.tiltGroup.position.y = 0.08 * k;
      } else if (t < 0.62) {
        // Active slash lunge!
        const k = (t - 0.26) / 0.36;
        this.root.position.addScaledVector(this.attackDir, 5.2 * (1 - k) * dt);
        this.tiltGroup.rotation.z = 0.28 - 0.72 * k;
        this.tiltGroup.rotation.x = 0.16 * comboSign * Math.sin(k * Math.PI);
        this.tiltGroup.position.y = Math.sin(k * Math.PI) * 0.18;

        if (!this.attackSlashSpawned) {
          this.attackSlashSpawned = true;
          const slashAngle = Math.atan2(this.attackDir.z, this.attackDir.x);
          const slashOrigin = this.root.position.clone().addScaledVector(this.attackDir, 0.9);
          this.vfx.spawnSlash(slashOrigin, slashAngle, {
            radius: 2.35,
            isBoss: false,
            duration: 0.22,
            tiltZ: 0.24 * comboSign,
            height: 1.2,
          });
        }

        // Hit detection against Boss during active slash frames
        if (!this.attackHasHit && boss && boss.state !== 'dead') {
          const toBoss = new THREE.Vector3().subVectors(boss.root.position, this.root.position);
          toBoss.y = 0;
          const dist = toBoss.length();
          const dirNorm = toBoss.clone().normalize();
          const dot = dirNorm.dot(this.attackDir);
          if (dist <= this.attackRange + 0.9 && (dot > -0.15 || dist < 1.8)) {
            this.attackHasHit = true;
            const dmg = this.attackDamage + (this.attackCombo === 1 ? 8 : 0);
            if (onBossHit) onBossHit(dmg);
          }
        }
      } else {
        // Recovery settle
        const k = (t - 0.62) / 0.38;
        this.tiltGroup.rotation.z = -0.44 * (1 - k);
        this.tiltGroup.rotation.x *= 1 - k;
        this.tiltGroup.position.y *= 1 - k;
      }

      if (this.stateTime >= this.attackDuration) {
        this.state = 'idle';
        this.tiltGroup.rotation.set(0, 0, 0);
        this.tiltGroup.position.y = 0;
      }
    } else if (this.state === 'drink') {
      const t = Math.min(1, this.stateTime / this.drinkDuration);
      // Slow movement allowed while sipping Crimson Flask
      if (inputVec.lengthSq() > 0.01) {
        this.root.position.addScaledVector(inputVec.clone().normalize(), 1.65 * dt);
      }
      // Tilts cardboard hero slightly back as if chugging the flask
      this.tiltGroup.rotation.z = Math.sin(t * Math.PI) * 0.24;
      this.tiltGroup.position.y = Math.sin(t * Math.PI) * 0.1;

      if (!this.drinkHealed && t >= 0.42) {
        this.drinkHealed = true;
        this.hp = Math.min(this.maxHp, this.hp + 48);
      }

      if (this.stateTime >= this.drinkDuration) {
        this.state = 'idle';
        this.tiltGroup.rotation.set(0, 0, 0);
        this.tiltGroup.position.y = 0;
      }
    }

    this._clampToArena(arenaRadius);
  }

  _clampToArena(radius) {
    const rSq = this.root.position.x ** 2 + this.root.position.z ** 2;
    if (rSq > radius * radius) {
      const len = Math.sqrt(rSq);
      this.root.position.x = (this.root.position.x / len) * radius;
      this.root.position.z = (this.root.position.z / len) * radius;
    }
  }
}
