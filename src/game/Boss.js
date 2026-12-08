import * as THREE from 'three';
import { createCardboardStandee } from '../assets/cardboardProcessor.js';

export class Boss {
  constructor(scene, vfx, audio) {
    this.scene = scene;
    this.vfx = vfx;
    this.audio = audio;

    this.root = new THREE.Group();
    this.flipGroup = new THREE.Group();
    this.tiltGroup = new THREE.Group();
    this.flipGroup.add(this.tiltGroup);
    this.root.add(this.flipGroup);
    this.scene.add(this.root);

    this.standee = null;
    this.active = false;
    this.stageCfg = null;
    this.bossCfg = null;

    this.maxHp = 20;
    this.hp = 20;
    this.damageScale = 1;
    this.hitRadius = 1.25;
    this.phase2 = false;

    this.facing = -1;
    this.flipAngle = 0;
    this.targetFlipAngle = 0;
    this.walkPhase = 0;
    this.baseSpeed = 3.1;

    this.state = 'idle'; // 'idle' | 'stalk' | 'windup' | 'strike' | 'recover' | 'dead'
    this.stateTime = 0;
    this.attackCooldown = 1.1;
    this.currentAttack = 'cleave';
    this.attackDir = new THREE.Vector3(-1, 0, 0);
    this.attackDealt = false;
    this.strikeVfxSpawned = false;
    this.flurryCount = 0;

    this.hitFlashTimer = 0;
    this.staggerWobble = 0;
    this.root.visible = false;
  }

  hide() {
    this.active = false;
    this.root.visible = false;
    this.state = 'idle';
  }

  spawnForStage(stageCfg, processedSprite, spawnPos) {
    this.stageCfg = stageCfg;
    this.bossCfg = stageCfg.boss;
    const scale = stageCfg.difficultyScale;

    this.maxHp = Number((this.bossCfg.baseHp * scale).toFixed(2));
    this.hp = this.maxHp;
    this.damageScale = scale;
    this.baseSpeed = this.bossCfg.speed;
    this.hitRadius = this.bossCfg.baseRadius + 0.15;
    this.phase2 = false;

    // Replace 2.5D cardboard standee with this stage's Boss sprite!
    if (this.standee) {
      this.tiltGroup.remove(this.standee.group);
      if (this.standee.dispose) this.standee.dispose();
    }
    this.standee = createCardboardStandee(processedSprite, {
      height: this.bossCfg.height,
      thickness: 0.15,
      includeBase: true,
      baseRadius: this.bossCfg.baseRadius,
    });
    this.tiltGroup.add(this.standee.group);

    this.active = true;
    this.root.visible = true;
    this.state = 'stalk';
    this.stateTime = 0;
    this.attackCooldown = 1.25;
    this.attackDealt = false;
    this.strikeVfxSpawned = false;
    this.hitFlashTimer = 0;
    this.staggerWobble = 0;
    this.facing = -1;
    this.flipAngle = 0;
    this.targetFlipAngle = 0;

    this.root.position.copy(spawnPos);
    this.flipGroup.rotation.set(0, 0, 0);
    this.tiltGroup.rotation.set(0, 0, 0);
    this.tiltGroup.position.set(0, 0, 0);
    this.standee.setTint(0xffffff, 0x000000, 0);

    // Dramatic entrance shockwave & golden sparks
    this.vfx.spawnShockwave(spawnPos, 5.5, this.bossCfg.shockwaveColor, 0.52);
    this.vfx.spawnPaperBurst(
      new THREE.Vector3(spawnPos.x, 2.2, spawnPos.z),
      18,
      [0xf6f1e4, this.bossCfg.shockwaveColor, 0x8e6742],
      7.0
    );
  }

  setFacing(dirX) {
    if (Math.abs(dirX) < 0.08) return;
    const next = dirX >= 0 ? 1 : -1;
    if (next !== this.facing) {
      this.facing = next;
      this.targetFlipAngle = next === -1 ? 0 : Math.PI;
      this.audio.playFlip();
    }
  }

  takeDamage(amount, hitFromPos, hud, sceneMgr) {
    if (!this.active || this.state === 'dead') return false;

    this.hp = Math.max(0, Number((this.hp - amount).toFixed(3)));
    this.hitFlashTimer = 0.14;
    this.staggerWobble = 0.24;

    this.audio.playHit(false);
    hud.showBossDamage(amount);
    sceneMgr.addShake(0.24, 0.14);

    this.vfx.spawnPaperBurst(
      new THREE.Vector3(this.root.position.x, 2.0, this.root.position.z),
      10,
      [0xf6f1e4, this.bossCfg.shockwaveColor, 0x8e6742],
      5.8
    );

    const push = new THREE.Vector3().subVectors(this.root.position, hitFromPos);
    push.y = 0;
    if (push.lengthSq() > 0.001) {
      push.normalize();
      this.root.position.addScaledVector(push, 0.24);
    }

    if (!this.phase2 && this.hp > 0.001 && this.hp <= this.maxHp * 0.5) {
      this.phase2 = true;
      this.audio.playBossSlam();
      sceneMgr.addShake(0.55, 0.35);
      this.vfx.spawnShockwave(this.root.position, 6.4, this.bossCfg.shockwaveColor, 0.55);
      this.vfx.spawnPaperBurst(
        new THREE.Vector3(this.root.position.x, 2.2, this.root.position.z),
        22,
        [0xffe38a, 0xf6f1e4, this.bossCfg.shockwaveColor],
        7.8
      );
    }

    if (this.hp <= 0.001) {
      this.hp = 0;
      this.state = 'dead';
      this.stateTime = 0;
      this.audio.playVictory();
      sceneMgr.addShake(0.65, 0.42);
      this.vfx.spawnPaperBurst(
        new THREE.Vector3(this.root.position.x, 2.2, this.root.position.z),
        38,
        [0xffe38a, 0xf6f1e4, this.bossCfg.shockwaveColor, 0xb52222],
        8.8
      );
      return true;
    }

    return false;
  }

  update(dt, elapsed, player, arenaCenter, arenaRadius, onPlayerHit) {
    if (!this.active || !this.standee) return;

    const flipLerp = 1 - Math.exp(-10 * dt);
    this.flipAngle += (this.targetFlipAngle - this.flipAngle) * flipLerp;
    this.flipGroup.rotation.y = this.flipAngle;

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      this.standee.setTint(0xffffff, 0xfff3d4, 0.85);
    } else if (this.state === 'windup') {
      const pulse = 0.35 + Math.sin(elapsed * 26) * 0.2;
      this.standee.setTint(0xfff0d4, this.bossCfg.shockwaveColor, pulse);
    } else if (this.phase2) {
      const glow = 0.18 + Math.sin(elapsed * 5.2) * 0.08;
      this.standee.setTint(0xfff5e0, this.bossCfg.shockwaveColor, glow);
    } else {
      this.standee.setTint(0xffffff, 0x000000, 0);
    }

    if (this.staggerWobble > 0) {
      this.staggerWobble = Math.max(0, this.staggerWobble - dt * 1.4);
    }

    this.stateTime += dt;

    if (this.state === 'dead') {
      const t = Math.min(1, this.stateTime / 0.85);
      const ease = 1 - Math.pow(1 - t, 3);
      this.tiltGroup.rotation.x = -Math.PI * 0.48 * ease;
      this.tiltGroup.rotation.z = -0.18 * ease;
      this.tiltGroup.position.y = 0.12 * ease;
      return;
    }

    if (player.state === 'dead') {
      this.tiltGroup.rotation.z = Math.sin(elapsed * 2.2) * 0.04;
      this.tiltGroup.position.y *= Math.exp(-8 * dt);
      return;
    }

    const toPlayer = new THREE.Vector3().subVectors(player.root.position, this.root.position);
    toPlayer.y = 0;
    const dist = toPlayer.length();
    const dirToPlayer = dist > 0.01 ? toPlayer.clone().normalize() : new THREE.Vector3(-1, 0, 0);
    const speedMul = this.phase2 ? 1.24 : 1.0;

    if (this.state === 'stalk') {
      this.setFacing(dirToPlayer.x);
      this.attackCooldown -= dt;

      if (dist > 3.2) {
        this.root.position.addScaledVector(dirToPlayer, this.baseSpeed * speedMul * dt);
        this.walkPhase += dt * (this.phase2 ? 9.2 : 7.5);
        this.tiltGroup.rotation.z =
          Math.sin(this.walkPhase) * 0.095 + Math.sin(elapsed * 40) * this.staggerWobble * 0.35;
        this.tiltGroup.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.16;
      } else {
        const strafe = new THREE.Vector3(-dirToPlayer.z, 0, dirToPlayer.x);
        this.root.position.addScaledVector(strafe, 1.3 * dt);
        this.tiltGroup.rotation.z *= Math.exp(-8 * dt);
        this.tiltGroup.position.y *= Math.exp(-8 * dt);
      }

      if (this.attackCooldown <= 0 && dist < 6.8) {
        this._startWindup(dist, dirToPlayer);
      }
    } else if (this.state === 'windup') {
      const styleSpeed = this.bossCfg.style === 'malenia' ? 0.85 : 1.0;
      const windupDur =
        (this.currentAttack === 'slam'
          ? this.phase2
            ? 0.68
            : 0.78
          : this.currentAttack === 'cleave'
            ? this.phase2
              ? 0.56
              : 0.66
            : this.phase2
              ? 0.48
              : 0.56) * styleSpeed;

      const t = Math.min(1, this.stateTime / windupDur);
      if (t < 0.45) {
        this.attackDir.copy(dirToPlayer);
        this.setFacing(this.attackDir.x);
      }

      if (this.currentAttack === 'slam') {
        this.tiltGroup.position.y = Math.sin(t * Math.PI * 0.5) * 1.05;
        this.tiltGroup.rotation.z = -0.18 * t;
      } else {
        this.tiltGroup.rotation.z = -0.34 * t;
        this.tiltGroup.position.y = 0.24 * t;
      }

      if (this.stateTime >= windupDur) {
        this.state = 'strike';
        this.stateTime = 0;
        this.attackDealt = false;
        this.strikeVfxSpawned = false;
        this.audio.playSwordSwing();
      }
    } else if (this.state === 'strike') {
      const strikeDur = this.currentAttack === 'sweep' ? 0.34 : 0.28;
      const t = Math.min(1, this.stateTime / strikeDur);

      if (this.currentAttack === 'sweep') {
        const dashSpd = this.bossCfg.style === 'malenia' ? 14.5 : this.phase2 ? 12.6 : 10.6;
        this.root.position.addScaledVector(this.attackDir, dashSpd * (1 - t * 0.4) * dt);
        this.tiltGroup.rotation.z = -0.34 + 0.82 * t;
        this.tiltGroup.position.y = Math.sin(t * Math.PI) * 0.22;
      } else if (this.currentAttack === 'slam') {
        this.root.position.addScaledVector(this.attackDir, 5.8 * (1 - t) * dt);
        this.tiltGroup.position.y = Math.max(0, 1.05 * (1 - t * 2.2));
        this.tiltGroup.rotation.z = -0.18 + 0.52 * t;
      } else {
        this.root.position.addScaledVector(this.attackDir, 6.4 * (1 - t) * dt);
        this.tiltGroup.rotation.z = -0.34 + 0.78 * t;
        this.tiltGroup.position.y = Math.max(0, 0.24 * (1 - t * 2));
      }

      if (!this.strikeVfxSpawned && t >= 0.26) {
        this.strikeVfxSpawned = true;
        const strikeAngle = Math.atan2(this.attackDir.z, this.attackDir.x);

        if (this.currentAttack === 'slam') {
          const rad = this.bossCfg.style === 'godfrey' || this.bossCfg.style === 'radahn' ? 6.4 : 5.4;
          this.audio.playBossSlam();
          this.vfx.spawnShockwave(this.root.position, rad, this.bossCfg.shockwaveColor, 0.5);
          this.vfx.spawnPaperBurst(
            new THREE.Vector3(this.root.position.x, 0.4, this.root.position.z),
            16,
            [this.bossCfg.shockwaveColor, 0xf6f1e4, 0x8e6742],
            7.2
          );
        } else if (this.currentAttack === 'cleave') {
          const hitCenter = this.root.position.clone().addScaledVector(this.attackDir, 2.0);
          this.audio.playBossSlam();
          this.vfx.spawnSlash(hitCenter, strikeAngle, {
            radius: 3.2,
            isBoss: true,
            duration: 0.26,
            tiltZ: 0.35,
            height: 1.5,
            coreColor: this.bossCfg.slashCore,
          });
          this.vfx.spawnShockwave(hitCenter, 3.8, this.bossCfg.shockwaveColor, 0.36);
        } else {
          const hitCenter = this.root.position.clone().addScaledVector(this.attackDir, 1.6);
          this.vfx.spawnSlash(hitCenter, strikeAngle, {
            radius: 3.55,
            isBoss: true,
            duration: 0.26,
            tiltZ: 0.1,
            height: 1.38,
            coreColor: this.bossCfg.slashCore,
          });
        }
      }

      if (!this.attackDealt && t >= 0.25 && t <= 0.78) {
        let hit = false;
        let dmgMul = 1.0;

        if (this.currentAttack === 'slam') {
          const slamRange = this.bossCfg.style === 'godfrey' || this.bossCfg.style === 'radahn' ? 5.2 : 4.6;
          if (dist <= slamRange) {
            hit = true;
            dmgMul = 1.3;
          }
        } else if (this.currentAttack === 'cleave') {
          const impactPos = this.root.position.clone().addScaledVector(this.attackDir, 1.9);
          if (player.root.position.distanceTo(impactPos) <= 3.0) {
            hit = true;
            dmgMul = 1.12;
          }
        } else {
          const dot = dirToPlayer.dot(this.attackDir);
          if (dist <= 3.85 && (dot > -0.1 || dist < 1.9)) {
            hit = true;
            dmgMul = 0.95;
          }
        }

        if (hit) {
          this.attackDealt = true;
          const dmg = Math.round(this.bossCfg.baseDamage * this.damageScale * dmgMul);
          if (onPlayerHit) onPlayerHit(dmg, this.root.position);
        }
      }

      if (this.stateTime >= strikeDur) {
        // Malenia Phase 2 Waterfowl quick chain strike!
        if (this.bossCfg.style === 'malenia' && this.phase2 && this.currentAttack === 'sweep' && this.flurryCount < 1) {
          this.flurryCount += 1;
          this.state = 'windup';
          this.stateTime = 0.24;
          this.attackDir.copy(dirToPlayer);
          this.setFacing(this.attackDir.x);
        } else {
          this.flurryCount = 0;
          this.state = 'recover';
          this.stateTime = 0;
        }
      }
    } else if (this.state === 'recover') {
      const recDur = this.phase2 ? 0.58 : 0.85;
      const t = Math.min(1, this.stateTime / recDur);
      this.tiltGroup.rotation.z *= Math.exp(-6 * dt);
      this.tiltGroup.position.y *= Math.exp(-8 * dt);

      if (t >= 1) {
        this.state = 'stalk';
        this.stateTime = 0;
        this.attackCooldown = this.phase2 ? 0.5 + Math.random() * 0.42 : 0.85 + Math.random() * 0.5;
      }
    }

    // Clamp to Boss Arena circle
    const dx = this.root.position.x - arenaCenter.x;
    const dz = this.root.position.z - arenaCenter.z;
    const rSq = dx * dx + dz * dz;
    if (rSq > arenaRadius * arenaRadius) {
      const len = Math.sqrt(rSq);
      this.root.position.x = arenaCenter.x + (dx / len) * arenaRadius;
      this.root.position.z = arenaCenter.z + (dz / len) * arenaRadius;
    }
  }

  _startWindup(dist, dirToPlayer) {
    this.state = 'windup';
    this.stateTime = 0;
    this.flurryCount = 0;
    this.attackDir.copy(dirToPlayer);
    this.setFacing(this.attackDir.x);

    const roll = Math.random();
    const preferSlam = this.bossCfg.style === 'godfrey' || this.bossCfg.style === 'radahn';
    if ((this.phase2 || preferSlam) && dist < 5.0 && roll < (preferSlam ? 0.45 : 0.36)) {
      this.currentAttack = 'slam';
      const r = preferSlam ? 5.2 : 4.6;
      this.vfx.spawnTelegraphRing(this.root.position, r, 0.7);
    } else if (dist > 4.0 || roll < 0.54) {
      this.currentAttack = 'sweep';
    } else {
      this.currentAttack = 'cleave';
      const targetSpot = this.root.position.clone().addScaledVector(this.attackDir, 1.9);
      this.vfx.spawnTelegraphRing(targetSpot, 3.0, 0.62);
    }

    this.vfx.spawnGlint(
      new THREE.Vector3(this.root.position.x, this.bossCfg.height * 0.9, this.root.position.z),
      this.bossCfg.shockwaveColor
    );
  }
}
