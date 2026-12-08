import './style.css';
import * as THREE from 'three';
import { processCardboardSprite } from './assets/cardboardProcessor.js';
import { generateProceduralCardboardSprites } from './assets/cardboardArtGenerator.js';
import { STAGES, getStageConfig, getWeaponTier } from './game/StageConfig.js';
import { SceneManager } from './game/SceneManager.js';
import { CombatVfx } from './game/CombatVfx.js';
import { AudioManager } from './game/AudioManager.js';
import { Player } from './game/Player.js';
import { Boss } from './game/Boss.js';
import { MobManager } from './game/MobManager.js';
import { DropManager } from './game/DropManager.js';
import { HudManager } from './ui/HudManager.js';
import { TouchControls } from './ui/TouchControls.js';

async function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const audio = new AudioManager();
  const sceneMgr = new SceneManager(canvas);
  const vfx = new CombatVfx(sceneMgr.scene);

  let currentStage = 1;
  let stageScore = 0;
  let phase = 'field'; // 'field' | 'boss' | 'ended'
  let endMode = null; // 'died' | 'stageClear' | 'allClear'
  let portalAnnounced = false;
  let hitstopTimer = 0;

  let player = null;
  let boss = null;
  let mobMgr = null;
  let dropMgr = null;
  let spriteMap = {};

  const hud = new HudManager({
    onPrimaryAction: () => {
      audio.unlock();
      if (endMode === 'stageClear') {
        startStage(currentStage + 1, true);
      } else if (endMode === 'allClear') {
        startStage(1, true);
      } else {
        // Retry current stage keeping your unlocked weapon tier!
        startStage(currentStage, true);
      }
    },
    onSecondaryAction: () => {
      audio.unlock();
      startStage(1, true);
    },
    onWarpToErdtree: () => {
      audio.unlock();
      if (phase === 'field' && stageScore >= getStageConfig(currentStage).scoreTarget) {
        enterBossFight();
      }
    },
  });

  hud.setLoadingProgress(15);

  const assetUrl = (filename) => `${import.meta.env.BASE_URL}assets/${filename}`;
  const texLoader = new THREE.TextureLoader();
  const loadGroundTex = () =>
    new Promise((resolve, reject) => {
      texLoader.load(assetUrl('ground_kraft.jpg'), resolve, undefined, reject);
    });

  // Load real generated cardboard cutouts + procedural Elden Ring bosses & mobs
  const [tarnishedSprite, knightSprite, erdtreeSprite, groundTex] = await Promise.all([
    processCardboardSprite(assetUrl('tarnished.jpg'), {
      chromaMode: 'green',
      maxSize: 680,
      borderRatio: 0.028,
    }).then((res) => {
      hud.setLoadingProgress(36);
      return res;
    }),
    processCardboardSprite(assetUrl('boss_knight.jpg'), {
      chromaMode: 'green',
      maxSize: 740,
      borderRatio: 0.026,
    }).then((res) => {
      hud.setLoadingProgress(56);
      return res;
    }),
    processCardboardSprite(assetUrl('erdtree.jpg'), {
      chromaMode: 'blue',
      maxSize: 820,
      borderRatio: 0.022,
    }).then((res) => {
      hud.setLoadingProgress(74);
      return res;
    }),
    loadGroundTex().then((res) => {
      hud.setLoadingProgress(84);
      return res;
    }),
  ]);

  const proceduralSprites = generateProceduralCardboardSprites();
  spriteMap = {
    'boss_knight.jpg': knightSprite,
    ...proceduralSprites,
  };
  hud.setLoadingProgress(96);

  sceneMgr.buildStage(groundTex, erdtreeSprite);

  player = new Player(sceneMgr.scene, tarnishedSprite, vfx, audio);
  boss = new Boss(sceneMgr.scene, vfx, audio);
  mobMgr = new MobManager(sceneMgr.scene, spriteMap, vfx, audio);
  dropMgr = new DropManager(sceneMgr.scene, vfx, audio);

  function startStage(stageNum, upgradeAndHeal = true) {
    currentStage = Math.max(1, Math.min(STAGES.length, stageNum));
    const stageCfg = getStageConfig(currentStage);

    stageScore = 0;
    phase = 'field';
    endMode = null;
    portalAnnounced = false;
    hitstopTimer = 0;

    sceneMgr.applyStageTheme(stageCfg);
    sceneMgr.setPortalUnlocked(false);
    sceneMgr.setBossModeVisual(false);

    boss.hide();
    dropMgr.clearAll();
    player.setStageGear(currentStage, upgradeAndHeal);
    player.placeAt(0, 12.5);

    mobMgr.startStageField(stageCfg, player.root.position, sceneMgr.fieldRadius);

    hud.hideEndScreen();
    hud.setBossVisible(false);
    hud.updateWeapon(player.weaponTier);
    hud.updateStageAndScore(stageCfg, stageScore, false);
    hud.updatePlayer(player.hp, player.maxHp, player.stamina, player.maxStamina, player.flasks, player.maxFlasks);
    touchControls.setFlaskCount(player.flasks);

    hud.showToast(
      `第 ${currentStage} 關・${stageCfg.regionZh}（目標 ${stageCfg.scoreTarget} 分）`,
      2600
    );
  }

  function enterBossFight() {
    if (phase !== 'field') return;
    const stageCfg = getStageConfig(currentStage);
    phase = 'boss';

    mobMgr.clearAll();
    dropMgr.clearAll();
    sceneMgr.setBossModeVisual(true);

    // Position Tarnished and Boss facing each other beneath the glowing Erdtree
    player.placeAt(-4.6, sceneMgr.bossCenter.z + 2.4);
    const bossSpawn = new THREE.Vector3(4.6, 0, sceneMgr.bossCenter.z - 1.2);
    boss.spawnForStage(stageCfg, spriteMap[stageCfg.boss.asset], bossSpawn);

    hud.setBossVisible(true, stageCfg.boss);
    hud.updateBoss(boss.hp, boss.maxHp, false);
    hud.updateStageAndScore(stageCfg, stageScore, true);
    hud.showToast(`⚔️ ${stageCfg.boss.nameZh} 降臨黃金樹！`, 2600);
    audio.playBossSlam();
    sceneMgr.addShake(0.42, 0.28);
  }

  // Helper to compute auto-aim direction (ideal for mobile touch Attack button!)
  function computeAutoAimDir() {
    if (phase === 'boss' && boss.active && boss.state !== 'dead') {
      const v = new THREE.Vector3().subVectors(boss.root.position, player.root.position);
      v.y = 0;
      if (v.lengthSq() > 0.01) return v.normalize();
    } else if (phase === 'field') {
      const nearest = mobMgr.getNearestAliveMob(player.root.position, 7.5);
      if (nearest) {
        const v = new THREE.Vector3().subVectors(nearest.root.position, player.root.position);
        v.y = 0;
        if (v.lengthSq() > 0.01) return v.normalize();
      }
    }
    const move = getCombinedMoveInput();
    if (move.lengthSq() > 0.04) return move.clone().normalize();
    return new THREE.Vector3(player.facing, 0, 0);
  }

  // Mobile Touch Controls
  const touchControls = new TouchControls({
    onAnyGesture: () => audio.unlock(),
    onAttack: () => {
      if (phase === 'ended') return;
      player.tryAttack(computeAutoAimDir());
    },
    onRoll: () => {
      if (phase === 'ended') return;
      player.tryRoll(getCombinedMoveInput());
    },
    onFlask: () => {
      if (phase === 'ended') return;
      player.tryDrinkFlask(hud);
    },
  });

  // Keyboard & Mouse Input
  const keys = new Set();
  const raycaster = new THREE.Raycaster();
  const mouseNdc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const mouseWorld = new THREE.Vector3();

  function getCombinedMoveInput() {
    const v = new THREE.Vector3();
    if (keys.has('KeyW') || keys.has('ArrowUp')) v.z -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) v.z += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) v.x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) v.x += 1;
    if (v.lengthSq() > 0.01) {
      v.normalize();
    }
    const joy = touchControls.getMoveVector();
    if (joy.lengthSq() > 0.01) {
      v.copy(joy);
    }
    return v;
  }

  window.addEventListener('keydown', (e) => {
    audio.unlock();
    keys.add(e.code);

    if (phase === 'ended') {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        hud.onPrimaryAction();
      }
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      player.tryRoll(getCombinedMoveInput());
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      player.tryDrinkFlask(hud);
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
  });

  // Desktop left-click sword slash (ignores touch events so touch UI buttons don't double-fire)
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
    audio.unlock();
    if (phase === 'ended') return;

    mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouseNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouseNdc, sceneMgr.camera);
    let aimDir = null;
    if (raycaster.ray.intersectPlane(groundPlane, mouseWorld)) {
      const toMouse = new THREE.Vector3().subVectors(mouseWorld, player.root.position);
      toMouse.y = 0;
      if (toMouse.lengthSq() > 0.04) {
        aimDir = toMouse.normalize();
      }
    }
    player.tryAttack(aimDir || computeAutoAimDir());
  });

  // Start Stage 1!
  startStage(1, true);
  hud.setLoadingProgress(100);
  hud.hideLoading();

  // QA & Debug Helper for automated testing
  window.__ELDEN_CARDBOARD__ = {
    getState: () => ({
      stage: currentStage,
      phase,
      stageScore,
      scoreTarget: getStageConfig(currentStage).scoreTarget,
      playerHp: player.hp,
      playerMaxHp: player.maxHp,
      weaponLevel: player.weaponLevel,
      weaponName: player.weaponTier.nameZh,
      attackDamage: player.attackDamage,
      flasks: player.flasks,
      mobCount: mobMgr.mobs.length,
      bossActive: boss.active,
      bossHp: boss.hp,
      bossMaxHp: boss.maxHp,
    }),
    addScoreForTest: (pts) => {
      stageScore += pts;
    },
    enterBossForTest: () => {
      stageScore = getStageConfig(currentStage).scoreTarget;
      enterBossFight();
    },
    jumpStageForTest: (s) => startStage(s, true),
    toggleTouchForTest: (show) => {
      document.getElementById('touch-controls').classList.toggle('active', show);
    },
  };

  function handlePlayerHit(dmg, fromPos) {
    if (phase === 'ended') return;
    const died = player.takeDamage(dmg, fromPos, hud, sceneMgr);
    if (died) {
      phase = 'ended';
      endMode = 'died';
      setTimeout(() => {
        hud.showEndScreen('died', { stage: currentStage });
      }, 520);
    }
  }

  const clock = new THREE.Clock();
  const fieldCenter = new THREE.Vector3(0, 0, 0);
  let elapsed = 0;

  function animate() {
    requestAnimationFrame(animate);
    const rawDt = Math.min(0.05, clock.getDelta());

    if (hitstopTimer > 0) {
      hitstopTimer -= rawDt;
      sceneMgr.update(
        rawDt * 0.25,
        elapsed,
        player.root.position,
        boss.active ? boss.root.position : null,
        phase === 'boss'
      );
      sceneMgr.render();
      return;
    }

    elapsed += rawDt;
    const stageCfg = getStageConfig(currentStage);
    const moveInput = phase === 'ended' ? new THREE.Vector3() : getCombinedMoveInput();

    const clampCenter = phase === 'boss' ? sceneMgr.bossCenter : fieldCenter;
    const clampRadius = phase === 'boss' ? sceneMgr.bossArenaRadius - 0.6 : sceneMgr.fieldRadius;
    const activeTargets = phase === 'boss' ? [boss] : mobMgr.mobs;

    player.update(rawDt, moveInput, clampCenter, clampRadius, activeTargets, (target, dmg) => {
      hitstopTimer = 0.038;
      if (target === boss) {
        const defeated = boss.takeDamage(dmg, player.root.position, hud, sceneMgr);
        if (defeated && phase === 'boss') {
          phase = 'ended';
          if (currentStage >= STAGES.length) {
            endMode = 'allClear';
            setTimeout(() => hud.showEndScreen('allClear'), 700);
          } else {
            endMode = 'stageClear';
            const nextStage = currentStage + 1;
            const nextWeapon = getWeaponTier(nextStage);
            const nextMaxHp = Math.round(player.baseMaxHp * nextWeapon.hpMultiplier);
            setTimeout(() => {
              hud.showEndScreen('stageClear', {
                stage: currentStage,
                bossNameZh: stageCfg.boss.nameZh,
                nextStage,
                nextWeapon,
                nextMaxHp,
              });
            }, 720);
          }
        }
      } else {
        // Hit a field mob!
        audio.playHit(false);
        sceneMgr.addShake(0.14, 0.09);
        const killed = target.takeDamage(dmg, player.root.position);
        if (killed) {
          stageScore += target.points;
          if (target.typeCfg.id === 'large') {
            dropMgr.spawnLargeMobDrop(target.root.position);
            hud.showToast(`+${target.points} 分！擊敗 巨魔山妖（掉落藥水！）`, 1500);
          } else {
            hud.showToast(`+${target.points} 分！擊敗 ${target.typeCfg.nameZh}`, 1100);
          }
        }
      }
    });

    if (phase === 'field') {
      const scoreReady = stageScore >= stageCfg.scoreTarget;
      if (scoreReady && !portalAnnounced) {
        portalAnnounced = true;
        sceneMgr.setPortalUnlocked(true);
        audio.playVictory();
        hud.showToast(`✨ 積分達標！前往北方黃金樹挑戰 ${stageCfg.boss.nameZh}！`, 3400);
      }

      mobMgr.update(rawDt, elapsed, player, sceneMgr.fieldRadius, scoreReady, handlePlayerHit);

      dropMgr.update(rawDt, elapsed, player, (dropType, dropPos) => {
        audio.playFlask();
        if (dropType === 'heal') {
          const healed = player.healFromPotion(0.45);
          hud.flashHeal();
          vfx.spawnHealAura(player.root.position);
          hud.showToast(
            healed > 0 ? `❤️ 執到回血藥水！回復 +${healed} 血量` : '❤️ 執到回血藥水！（血量已滿）',
            1800
          );
        } else {
          player.applyAttackBuff(1, 5);
          vfx.spawnPaperBurst(
            new THREE.Vector3(dropPos.x, 1.0, dropPos.z),
            14,
            [0xffe478, 0xff9a24, 0xf6f1e4],
            6.0
          );
          hud.showToast('⚔️ 執到攻擊藥水！攻擊力 +1（持續 5 秒）', 2000);
        }
      });

      // Check if Player walked into the unlocked Golden Erdtree Boss Portal!
      if (scoreReady && player.root.position.distanceTo(sceneMgr.portalPosition) <= sceneMgr.portalTriggerRadius) {
        enterBossFight();
      }
    } else if (phase === 'boss') {
      boss.update(
        rawDt,
        elapsed,
        player,
        sceneMgr.bossCenter,
        sceneMgr.bossArenaRadius - 0.8,
        handlePlayerHit
      );

      // Soft separation in Boss duel
      if (player.state !== 'dead' && boss.state !== 'dead' && player.state !== 'roll') {
        const sep = new THREE.Vector3().subVectors(player.root.position, boss.root.position);
        sep.y = 0;
        const d = sep.length();
        const minSep = 1.75;
        if (d > 0.001 && d < minSep) {
          const push = (minSep - d) * 0.5;
          sep.normalize();
          player.root.position.addScaledVector(sep, push);
          boss.root.position.addScaledVector(sep, -push * 0.35);
        }
      }

      hud.updateBoss(boss.hp, boss.maxHp, boss.phase2);
    }

    vfx.update(rawDt);
    sceneMgr.update(
      rawDt,
      elapsed,
      player.root.position,
      boss.active ? boss.root.position : null,
      phase === 'boss'
    );

    hud.updateStageAndScore(stageCfg, stageScore, phase === 'boss');
    hud.updateWeapon(player.weaponTier, player.getEffectiveAttackDamage(), player.atkBuffTimer);
    hud.updatePlayer(
      player.hp,
      player.maxHp,
      player.stamina,
      player.maxStamina,
      player.flasks,
      player.maxFlasks,
      player.getStatusLabel()
    );
    touchControls.setFlaskCount(player.flasks);

    sceneMgr.render();
  }

  animate();
}

bootstrap().catch((err) => {
  console.error('Elden Cardboard init error:', err);
  const sub = document.querySelector('.loading-sub');
  if (sub) sub.textContent = `載入失敗：${err.message}`;
});
