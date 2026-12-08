import './style.css';
import * as THREE from 'three';
import { processCardboardSprite } from './assets/cardboardProcessor.js';
import { SceneManager } from './game/SceneManager.js';
import { CombatVfx } from './game/CombatVfx.js';
import { AudioManager } from './game/AudioManager.js';
import { Player } from './game/Player.js';
import { Boss } from './game/Boss.js';
import { HudManager } from './ui/HudManager.js';

async function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const audio = new AudioManager();
  const sceneMgr = new SceneManager(canvas);
  const vfx = new CombatVfx(sceneMgr.scene);

  let player = null;
  let boss = null;
  let gameOver = false;
  let hitstopTimer = 0;

  const hud = new HudManager(() => {
    resetBattle();
  });

  hud.setLoadingProgress(18);

  // Load & process all 4 cardboard cutout assets with crisp white die-cut borders
  const assetUrl = (filename) => `${import.meta.env.BASE_URL}assets/${filename}`;
  const texLoader = new THREE.TextureLoader();
  const loadGroundTex = () =>
    new Promise((resolve, reject) => {
      texLoader.load(assetUrl('ground_kraft.jpg'), resolve, undefined, reject);
    });

  const [tarnishedSprite, bossSprite, erdtreeSprite, groundTex] = await Promise.all([
    processCardboardSprite(assetUrl('tarnished.jpg'), {
      chromaMode: 'green',
      maxSize: 720,
      borderRatio: 0.028,
    }).then((res) => {
      hud.setLoadingProgress(44);
      return res;
    }),
    processCardboardSprite(assetUrl('boss_knight.jpg'), {
      chromaMode: 'green',
      maxSize: 800,
      borderRatio: 0.026,
    }).then((res) => {
      hud.setLoadingProgress(68);
      return res;
    }),
    processCardboardSprite(assetUrl('erdtree.jpg'), {
      chromaMode: 'blue',
      maxSize: 900,
      borderRatio: 0.022,
    }).then((res) => {
      hud.setLoadingProgress(88);
      return res;
    }),
    loadGroundTex().then((res) => {
      hud.setLoadingProgress(96);
      return res;
    }),
  ]);

  sceneMgr.buildStage(groundTex, erdtreeSprite);

  player = new Player(sceneMgr.scene, tarnishedSprite, vfx, audio);
  boss = new Boss(sceneMgr.scene, bossSprite, vfx, audio);

  hud.setLoadingProgress(100);
  hud.hideLoading();

  // Input state
  const keys = new Set();
  const raycaster = new THREE.Raycaster();
  const mouseNdc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const mouseWorld = new THREE.Vector3();

  function getMoveInput() {
    const v = new THREE.Vector3();
    if (keys.has('KeyW') || keys.has('ArrowUp')) v.z -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) v.z += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) v.x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) v.x += 1;
    return v;
  }

  function resetBattle() {
    audio.unlock();
    gameOver = false;
    hitstopTimer = 0;
    player.reset();
    boss.reset();
    hud.hideEndScreen();
    hud.updatePlayer(player.hp, player.maxHp, player.stamina, player.maxStamina, player.flasks, player.maxFlasks);
    hud.updateBoss(boss.hp, boss.maxHp, false);
  }

  window.addEventListener('keydown', (e) => {
    audio.unlock();
    keys.add(e.code);

    if (gameOver) {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        resetBattle();
      }
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      player.tryRoll(getMoveInput());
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

  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return; // Left mouse click only
    audio.unlock();
    if (gameOver) return;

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
    player.tryAttack(aimDir);
  });

  // Expose light state handle for easy QA/testing
  window.__ELDEN_CARDBOARD__ = {
    getState: () => ({
      playerHp: player.hp,
      playerStamina: player.stamina,
      flasks: player.flasks,
      playerState: player.state,
      playerFacing: player.facing,
      bossHp: boss.hp,
      bossPhase2: boss.phase2,
      bossState: boss.state,
      gameOver,
    }),
    triggerPlayerDeathForTest: () => {
      if (!gameOver) {
        const died = player.takeDamage(999, boss.root.position, hud, sceneMgr);
        if (died) {
          gameOver = true;
          setTimeout(() => hud.showEndScreen('died'), 420);
        }
      }
    },
    resetBattle,
  };

  // Main animation loop
  const clock = new THREE.Clock();
  let elapsed = 0;

  function animate() {
    requestAnimationFrame(animate);
    const rawDt = Math.min(0.05, clock.getDelta());

    if (hitstopTimer > 0) {
      hitstopTimer -= rawDt;
      sceneMgr.update(rawDt * 0.25, elapsed, player.root.position, boss.root.position);
      sceneMgr.render();
      return;
    }

    elapsed += rawDt;
    const moveInput = gameOver ? new THREE.Vector3() : getMoveInput();

    player.update(rawDt, moveInput, sceneMgr.arenaRadius, boss, (dmg) => {
      hitstopTimer = 0.045;
      const bossDefeated = boss.takeDamage(dmg, player.root.position, hud, sceneMgr);
      if (bossDefeated && !gameOver) {
        gameOver = true;
        setTimeout(() => hud.showEndScreen('victory'), 680);
      }
    });

    boss.update(rawDt, elapsed, player, sceneMgr.arenaRadius, (dmg, fromPos) => {
      const playerDied = player.takeDamage(dmg, fromPos, hud, sceneMgr);
      if (playerDied && !gameOver) {
        gameOver = true;
        setTimeout(() => hud.showEndScreen('died'), 520);
      }
    });

    // Soft unit separation so player and boss cardboard bases don't overlap awkwardly
    if (player.state !== 'dead' && boss.state !== 'dead' && player.state !== 'roll') {
      const sep = new THREE.Vector3().subVectors(player.root.position, boss.root.position);
      sep.y = 0;
      const d = sep.length();
      const minSep = 1.65;
      if (d > 0.001 && d < minSep) {
        const push = (minSep - d) * 0.5;
        sep.normalize();
        player.root.position.addScaledVector(sep, push);
        boss.root.position.addScaledVector(sep, -push * 0.35);
      }
    }

    vfx.update(rawDt);
    sceneMgr.update(rawDt, elapsed, player.root.position, boss.root.position);

    hud.updatePlayer(
      player.hp,
      player.maxHp,
      player.stamina,
      player.maxStamina,
      player.flasks,
      player.maxFlasks,
      player.getStatusLabel()
    );
    hud.updateBoss(boss.hp, boss.maxHp, boss.phase2);

    sceneMgr.render();
  }

  animate();
}

bootstrap().catch((err) => {
  console.error('Elden Cardboard init error:', err);
  const sub = document.querySelector('.loading-sub');
  if (sub) sub.textContent = `載入失敗：${err.message}`;
});
