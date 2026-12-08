import * as THREE from 'three';
import { createCardboardStandee } from '../assets/cardboardProcessor.js';

export class Boss {
  constructor(scene, processedSprite, vfx, audio) {
    this.scene = scene;
    this.vfx = vfx;
    this.audio = audio;

    this.maxHp = 520;
    this.hp = 520;
    this.phase2 = false;

    this.root = new THREE.Group();
    this.flipGroup = new THREE.Group();
    this.tiltGroup = new THREE.Group();

    // Towering Cardboard Knight Boss standee
    this.standee = createCardboardStandee(processedSprite, {
      height: 4.1,
      thickness: 0.14,
      includeBase: true,
      baseRadius: 1.15,
    });

    this.tiltGroup.add(this.standee.group);
    this.flipGroup.add(this.tiltGroup);
    this.root.add(this.flipGroup);
    this.scene.add(this.root);

    // Boss sprite naturally faces LEFT (-1 = flipAngle 0, +1 = flipAngle Math.PI)
    this.facing = -1;
    this.flipAngle = 0;
    this.targetFlipAngle = 0;

    this.walkPhase = 0;
    this.baseSpeed = 3.1;

    // AI States: 'stalk' | 'windup' | 'strike' | 'recover' | 'dead'
    this.state = 'stalk';
    this.stateTime = 0;
    this.attackCooldown = 1.15;
    this.currentAttack = 'cleave'; // 'cleave' | 'sweep' | 'slam'
    this.attackDir = new THREE.Vector3(-1, 0, 0);
    this.attackDealt = false;
    this.strikeVfxSpawned = false;

    this.hitFlashTimer = 0;
    this.staggerWobble = 0;

    this.reset();
  }

  reset() {
    this.hp = this.maxHp;
    this.phase2 = false;
    this.state = 'stalk';
    this.stateTime = 0;
    this.attackCooldown = 1.2;
    this.attackDealt = false;
    this.strikeVfxSpawned = false;
    this.hitFlashTimer = 0;
    this.staggerWobble = 0;

    this.facing = -1;
    this.flipAngle = 0;
    this.targetFlipAngle = 0;

    this.root.position.set(4.8, 0, -0.8);
    this.flipGroup.rotation.set(0, 0, 0);
    this.tiltGroup.rotation.set(0, 0, 0);
    this.tiltGroup.position.set(0, 0, 0);
    this.standee.setTint(0xffffff, 0x000000, 0);
  }

  setFacing(dirX) {
    if (Math.abs(dirX) < 0.08) return;
    const next = dirX >= 0 ? 1 : -1;
    if (next !== this.facing) {
      this.facing = next;
      // Natural art faces LEFT (-1 -> 0 rad, +1 -> Math.PI rad)
      this.targetFlipAngle = next === -1 ? 0 : Math.PI;
      this.audio.playFlip();
    }
  }

  takeDamage(amount, hitFromPos, hud, sceneMgr) {
    if (this.state === 'dead') return false;

    this.hp = Math.max(0, this.hp - amount);
    this.hitFlashTimer = 0.14;
    this.staggerWobble = 0.24;

    this.audio.playHit(false);
    hud.showBossDamage(amount);
    sceneMgr.addShake(0.24, 0.14);

    // Burst kraft cardboard & gold-foil shards
    this.vfx.spawnPaperBurst(
      new THREE.Vector3(this.root.position.x, 1.9, this.root.position.z),
      10,
      [0xf6f1e4, 0xe8b94c, 0x8e6742],
      5.8
    );

    // Subtle pushback
    const push = new THREE.Vector3().subVectors(this.root.position, hitFromPos);
    push.y = 0;
    if (push.lengthSq() > 0.001) {
      push.normalize();
      this.root.position.addScaledVector(push, 0.25);
    }

    // Trigger Phase 2 awakening below 50% HP
    if (!this.phase2 && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
      this.phase2 = true;
      this.audio.playBossSlam();
      sceneMgr.addShake(0.55, 0.35);
      this.vfx.spawnShockwave(this.root.position, 6.2, 0xffd25a, 0.55);
      this.vfx.spawnPaperBurst(
        new THREE.Vector3(this.root.position.x, 2.2, this.root.position.z),
        20,
        [0xffe38a, 0xf6f1e4, 0xd99b26],
        7.5
      );
    }

    if (this.hp <= 0) {
      this.state = 'dead';
      this.stateTime = 0;
      this.audio.playVictory();
      sceneMgr.addShake(0.6, 0.4);
      this.vfx.spawnPaperBurst(
        new THREE.Vector3(this.root.position.x, 2.2, this.root.position.z),
        34,
        [0xffe38a, 0xf6f1e4, 0xc79a63, 0xb52222],
        8.5
      );
      return true; // boss defeated
    }

    return false;
  }

  update(dt, elapsed, player, arenaRadius, onPlayerHit) {
    // 1. Smooth 180-deg cardboard flip
    const flipLerp = 1 - Math.exp(-10 * dt);
    this.flipAngle += (this.targetFlipAngle - this.flipAngle) * flipLerp;
    this.flipGroup.rotation.y = this.flipAngle;

    // 2. Hit flash / Phase 2 golden emissive glow / windup telegraph glow
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      this.standee.setTint(0xffffff, 0xfff3d4, 0.85);
    } else if (this.state === 'windup') {
      const pulse = 0.35 + Math.sin(elapsed * 26) * 0.2;
      this.standee.setTint(0xfff0d4, 0xff9f2e, pulse);
    } else if (this.phase2) {
      const glow = 0.16 + Math.sin(elapsed * 5.2) * 0.08;
      this.standee.setTint(0xfff5e0, 0xffb830, glow);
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
      // Victorious menacing idle sway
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
        // Subtle menacing strafe
        const strafe = new THREE.Vector3(-dirToPlayer.z, 0, dirToPlayer.x);
        this.root.position.addScaledVector(strafe, 1.2 * dt);
        this.tiltGroup.rotation.z *= Math.exp(-8 * dt);
        this.tiltGroup.position.y *= Math.exp(-8 * dt);
      }

      // Choose an attack when within range and cooldown ready
      if (this.attackCooldown <= 0 && dist < 6.4) {
        this._startWindup(dist, dirToPlayer);
      }
    } else if (this.state === 'windup') {
      const windupDur =
        this.currentAttack === 'slam'
          ? this.phase2
            ? 0.72
            : 0.82
          : this.currentAttack === 'cleave'
            ? this.phase2
              ? 0.58
              : 0.68
            : this.phase2
              ? 0.5
              : 0.58;

      const t = Math.min(1, this.stateTime / windupDur);
      // Slight tracking early in windup, locked in late windup so player can roll past!
      if (t < 0.45) {
        this.attackDir.copy(dirToPlayer);
        this.setFacing(this.attackDir.x);
      }

      // Dramatic cardboard lean-back telegraph
      if (this.currentAttack === 'slam') {
        this.tiltGroup.position.y = Math.sin(t * Math.PI * 0.5) * 0.95;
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
        // Lunge sweep forward
        this.root.position.addScaledVector(this.attackDir, (this.phase2 ? 12.8 : 10.6) * (1 - t * 0.4) * dt);
        this.tiltGroup.rotation.z = -0.34 + 0.82 * t;
        this.tiltGroup.position.y = Math.sin(t * Math.PI) * 0.2;
      } else if (this.currentAttack === 'slam') {
        this.root.position.addScaledVector(this.attackDir, 5.5 * (1 - t) * dt);
        this.tiltGroup.position.y = Math.max(0, 0.95 * (1 - t * 2.2));
        this.tiltGroup.rotation.z = -0.18 + 0.52 * t;
      } else {
        // Overhead cleave
        this.root.position.addScaledVector(this.attackDir, 6.2 * (1 - t) * dt);
        this.tiltGroup.rotation.z = -0.34 + 0.78 * t;
        this.tiltGroup.position.y = Math.max(0, 0.24 * (1 - t * 2));
      }

      // Spawn strike VFX near impact peak
      if (!this.strikeVfxSpawned && t >= 0.28) {
        this.strikeVfxSpawned = true;
        const strikeAngle = Math.atan2(this.attackDir.z, this.attackDir.x);

        if (this.currentAttack === 'slam') {
          this.audio.playBossSlam();
          this.vfx.spawnShockwave(this.root.position, 5.6, 0xffc845, 0.48);
          this.vfx.spawnPaperBurst(
            new THREE.Vector3(this.root.position.x, 0.4, this.root.position.z),
            16,
            [0xffe184, 0xf6f1e4, 0x8e6742],
            7.2
          );
        } else if (this.currentAttack === 'cleave') {
          const hitCenter = this.root.position.clone().addScaledVector(this.attackDir, 2.0);
          this.audio.playBossSlam();
          this.vfx.spawnSlash(hitCenter, strikeAngle, {
            radius: 3.1,
            isBoss: true,
            duration: 0.26,
            tiltZ: 0.35,
            height: 1.45,
          });
          this.vfx.spawnShockwave(hitCenter, 3.6, 0xffe08a, 0.35);
        } else {
          const hitCenter = this.root.position.clone().addScaledVector(this.attackDir, 1.5);
          this.vfx.spawnSlash(hitCenter, strikeAngle, {
            radius: 3.4,
            isBoss: true,
            duration: 0.26,
            tiltZ: 0.1,
            height: 1.35,
          });
        }
      }

      // Active damage window
      if (!this.attackDealt && t >= 0.26 && t <= 0.78) {
        let hit = false;
        let dmg = 24;

        if (this.currentAttack === 'slam') {
          if (dist <= 4.7) {
            hit = true;
            dmg = 30;
          }
        } else if (this.currentAttack === 'cleave') {
          const impactPos = this.root.position.clone().addScaledVector(this.attackDir, 1.9);
          if (player.root.position.distanceTo(impactPos) <= 2.95) {
            hit = true;
            dmg = 26;
          }
        } else {
          // Wide sweep arc in front of boss
          const dot = dirToPlayer.dot(this.attackDir);
          if (dist <= 3.75 && (dot > -0.1 || dist < 1.9)) {
            hit = true;
            dmg = 22;
          }
        }

        if (hit) {
          this.attackDealt = true;
          if (onPlayerHit) onPlayerHit(dmg, this.root.position);
        }
      }

      if (this.stateTime >= strikeDur) {
        this.state = 'recover';
        this.stateTime = 0;
      }
    } else if (this.state === 'recover') {
      const recDur = this.phase2 ? 0.62 : 0.88;
      const t = Math.min(1, this.stateTime / recDur);
      this.tiltGroup.rotation.z *= Math.exp(-6 * dt);
      this.tiltGroup.position.y *= Math.exp(-8 * dt);

      if (t >= 1) {
        this.state = 'stalk';
        this.stateTime = 0;
        this.attackCooldown = this.phase2 ? 0.55 + Math.random() * 0.45 : 0.9 + Math.random() * 0.55;
      }
    }

    this._clampToArena(arenaRadius);
  }

  _startWindup(dist, dirToPlayer) {
    this.state = 'windup';
    this.stateTime = 0;
    this.attackDir.copy(dirToPlayer);
    this.setFacing(this.attackDir.x);

    const roll = Math.random();
    if (this.phase2 && dist < 4.5 && roll < 0.38) {
      this.currentAttack = 'slam';
      this.vfx.spawnTelegraphRing(this.root.position, 4.7, 0.7);
    } else if (dist > 4.0 || roll < 0.52) {
      this.currentAttack = 'sweep';
    } else {
      this.currentAttack = 'cleave';
      const targetSpot = this.root.position.clone().addScaledVector(this.attackDir, 1.9);
      this.vfx.spawnTelegraphRing(targetSpot, 2.95, 0.62);
    }

    // Crisp amber glint cue above boss's sword/helmet
    this.vfx.spawnGlint(new THREE.Vector3(this.root.position.x, 3.65, this.root.position.z));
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
