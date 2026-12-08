export class HudManager {
  constructor(callbacks = {}) {
    this.onPrimaryAction = callbacks.onPrimaryAction || (() => {});
    this.onSecondaryAction = callbacks.onSecondaryAction || (() => {});
    this.onWarpToErdtree = callbacks.onWarpToErdtree || (() => {});

    this.elPlayerHp = document.getElementById('player-hp-fill');
    this.elPlayerHpDelay = document.getElementById('player-hp-delay');
    this.elPlayerHpText = document.getElementById('player-hp-text');

    this.elPlayerSt = document.getElementById('player-st-fill');
    this.elPlayerStDelay = document.getElementById('player-st-delay');

    this.elFlaskWidget = document.getElementById('flask-widget');
    this.elFlaskCount = document.getElementById('flask-count');
    this.elFlaskLiquid = document.getElementById('flask-liquid');
    this.elWeaponName = document.getElementById('weapon-name');
    this.elWeaponAtk = document.getElementById('weapon-atk');
    this.elStatusBadge = document.getElementById('status-badge');

    this.elStageLabel = document.getElementById('stage-label');
    this.elStageRegion = document.getElementById('stage-region');
    this.elScorePanel = document.getElementById('score-panel');
    this.elScoreFill = document.getElementById('score-bar-fill');
    this.elScoreText = document.getElementById('score-text');
    this.elBossGatePrompt = document.getElementById('boss-gate-prompt');
    this.elWarpBtn = document.getElementById('warp-erdtree-btn');

    this.elToast = document.getElementById('center-toast');

    this.elBossHud = document.getElementById('boss-hud');
    this.elBossNameEn = document.getElementById('boss-name-en');
    this.elBossNameZh = document.getElementById('boss-name-zh');
    this.elBossFrame = document.getElementById('boss-bar-frame');
    this.elBossHp = document.getElementById('boss-hp-fill');
    this.elBossHpDelay = document.getElementById('boss-hp-delay');
    this.elBossHpNum = document.getElementById('boss-hp-num');
    this.elBossDmgPopup = document.getElementById('boss-damage-popup');

    this.elHurtFlash = document.getElementById('hurt-flash');
    this.elHealFlash = document.getElementById('heal-flash');

    this.elEndOverlay = document.getElementById('end-overlay');
    this.elEndTitle = document.getElementById('end-title');
    this.elEndSubtitle = document.getElementById('end-subtitle');
    this.elEndRewards = document.getElementById('end-rewards');
    this.elPrimaryBtn = document.getElementById('primary-action-btn');
    this.elSecondaryBtn = document.getElementById('secondary-action-btn');

    this.elLoading = document.getElementById('loading-overlay');
    this.elLoadingFill = document.getElementById('loading-bar-fill');

    this._bossAccumDmg = 0;
    this._bossDmgTimer = null;
    this._toastTimer = null;

    this.elPrimaryBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onPrimaryAction();
    });
    this.elSecondaryBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onSecondaryAction();
    });
    if (this.elWarpBtn) {
      this.elWarpBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onWarpToErdtree();
      });
    }
  }

  setLoadingProgress(pct) {
    if (this.elLoadingFill) {
      this.elLoadingFill.style.width = `${Math.min(100, Math.max(0, pct))}%`;
    }
  }

  hideLoading() {
    if (this.elLoading) {
      this.elLoading.classList.add('fade-out');
      setTimeout(() => {
        this.elLoading.style.display = 'none';
      }, 480);
    }
  }

  showToast(text, duration = 2200) {
    if (!this.elToast) return;
    this.elToast.textContent = text;
    this.elToast.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.elToast.classList.add('hidden');
    }, duration);
  }

  updateStageAndScore(stageCfg, score, isBossPhase) {
    this.elStageLabel.textContent = `第 ${stageCfg.stage} / 5 關`;
    this.elStageRegion.textContent = stageCfg.regionZh;

    const target = stageCfg.scoreTarget;
    const pct = Math.min(100, (score / target) * 100);
    this.elScoreFill.style.width = `${pct}%`;

    if (isBossPhase) {
      this.elScoreText.textContent = `⚔️ 黃金樹 BOSS 決戰中！（強度 ×${stageCfg.difficultyScale.toFixed(2)}）`;
      this.elBossGatePrompt.classList.add('hidden');
    } else if (score >= target) {
      this.elScoreText.textContent = `✅ 積分達標 ${score} / ${target}！`;
      this.elBossGatePrompt.classList.remove('hidden');
    } else {
      this.elScoreText.textContent = `積分 ${score} / ${target}（小2・中5・大10）`;
      this.elBossGatePrompt.classList.add('hidden');
    }
  }

  updateWeapon(weaponTier, effectiveAtk = null, buffTimer = 0) {
    this.elWeaponName.textContent = `Lv.${weaponTier.level} ${weaponTier.nameZh}`;
    this.elWeaponName.style.color = buffTimer > 0 ? '#ffe478' : weaponTier.badgeColor;
    const atkVal = effectiveAtk !== null ? effectiveAtk : weaponTier.atkMultiplier;
    this.elWeaponAtk.textContent =
      buffTimer > 0
        ? `攻擊 ${atkVal.toFixed(2)}（+1 · ${buffTimer.toFixed(1)}s）`
        : `攻擊 ${atkVal.toFixed(2)} / 一下`;
  }

  updatePlayer(hp, maxHp, stamina, maxStamina, flasks, maxFlasks, statusText = '') {
    const hpPct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    const stPct = Math.max(0, Math.min(100, (stamina / maxStamina) * 100));

    this.elPlayerHp.style.width = `${hpPct}%`;
    this.elPlayerHpDelay.style.width = `${hpPct}%`;
    this.elPlayerHpText.textContent = `${Math.ceil(hp)} / ${maxHp}`;

    this.elPlayerSt.style.width = `${stPct}%`;
    this.elPlayerStDelay.style.width = `${stPct}%`;

    this.elFlaskCount.textContent = String(flasks);
    this.elFlaskWidget.classList.toggle('empty', flasks <= 0);
    if (this.elFlaskLiquid) {
      this.elFlaskLiquid.setAttribute('opacity', flasks > 0 ? '1' : '0.15');
    }

    if (statusText) {
      this.elStatusBadge.textContent = statusText;
      this.elStatusBadge.classList.remove('hidden');
    } else {
      this.elStatusBadge.classList.add('hidden');
    }
  }

  setBossVisible(visible, bossCfg = null) {
    this.elBossHud.classList.toggle('hidden', !visible);
    if (visible && bossCfg) {
      this.elBossNameEn.textContent = bossCfg.nameEn;
      this.elBossNameZh.textContent = bossCfg.nameZh;
    }
  }

  updateBoss(hp, maxHp, phase2 = false) {
    const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    this.elBossHp.style.width = `${pct}%`;
    this.elBossHpDelay.style.width = `${pct}%`;
    this.elBossFrame.classList.toggle('phase2', phase2);
    if (this.elBossHpNum) {
      const hpStr = hp % 1 === 0 ? String(hp) : hp.toFixed(1);
      const maxStr = maxHp % 1 === 0 ? String(maxHp) : maxHp.toFixed(1);
      this.elBossHpNum.textContent = `${hpStr} / ${maxStr}`;
    }
  }

  showBossDamage(amount) {
    this._bossAccumDmg = Number((this._bossAccumDmg + amount).toFixed(2));
    this.elBossDmgPopup.textContent = `-${this._bossAccumDmg}`;
    this.elBossDmgPopup.classList.add('visible');
    clearTimeout(this._bossDmgTimer);
    this._bossDmgTimer = setTimeout(() => {
      this.elBossDmgPopup.classList.remove('visible');
      this._bossAccumDmg = 0;
    }, 1150);
  }

  flashHurt() {
    this.elHurtFlash.style.opacity = '1';
    setTimeout(() => {
      this.elHurtFlash.style.opacity = '0';
    }, 170);
  }

  flashHeal() {
    this.elHealFlash.style.opacity = '1';
    this.elFlaskWidget.classList.add('drinking');
    setTimeout(() => {
      this.elHealFlash.style.opacity = '0';
      this.elFlaskWidget.classList.remove('drinking');
    }, 360);
  }

  shakeFlask() {
    this.elFlaskWidget.classList.remove('shake');
    void this.elFlaskWidget.offsetWidth;
    this.elFlaskWidget.classList.add('shake');
  }

  showEndScreen(mode, info = {}) {
    this.elEndOverlay.classList.remove('hidden');

    if (mode === 'died') {
      this.elEndTitle.textContent = 'YOU DIED';
      this.elEndTitle.className = 'end-title died';
      this.elEndSubtitle.textContent = `倒在 第 ${info.stage} 關 · 褪色者化作碎紙片`;
      this.elEndRewards.classList.add('hidden');
      this.elPrimaryBtn.querySelector('span').textContent = `再戰第 ${info.stage} 關 · RETRY`;
      this.elSecondaryBtn.classList.remove('hidden');
      this.elSecondaryBtn.querySelector('span').textContent = '從第 1 關重來';
    } else if (mode === 'stageClear') {
      this.elEndTitle.textContent = 'GREAT ENEMY FELLED';
      this.elEndTitle.className = 'end-title victory';
      this.elEndSubtitle.textContent = `第 ${info.stage} 關通關！已擊破 ${info.bossNameZh}`;
      this.elEndRewards.classList.remove('hidden');
      this.elEndRewards.innerHTML =
        `⚔️ 武器進化：<b>Lv.${info.nextWeapon.level} ${info.nextWeapon.nameZh}</b>（攻擊 ×1.25 → ${info.nextWeapon.atkMultiplier.toFixed(2)}）<br/>` +
        `❤️ 最大血量 ×1.25（→ ${info.nextMaxHp}）並完全回復＋補滿聖杯瓶！<br/>` +
        `🔥 第 ${info.nextStage} 關敵人與 Boss 強度再提升 ×1.5`;
      this.elPrimaryBtn.querySelector('span').textContent = `進入第 ${info.nextStage} 關 · NEXT STAGE`;
      this.elSecondaryBtn.classList.add('hidden');
    } else if (mode === 'allClear') {
      this.elEndTitle.textContent = 'ELDEN LORD';
      this.elEndTitle.className = 'end-title victory';
      this.elEndSubtitle.textContent = '恭喜！你已制霸全部 5 關並登基為紙板艾爾登之王！';
      this.elEndRewards.classList.remove('hidden');
      this.elEndRewards.innerHTML =
        `👑 終極神兵：<b>Lv.5 暗月大劍</b>（攻擊 2.44 · 血量 244）<br/>` +
        `已全數擊破：紙板騎士、瑪爾基特、拉塔恩、葛孚雷、瑪蓮妮亞！`;
      this.elPrimaryBtn.querySelector('span').textContent = '重新展開 5 關冒險 · NEW GAME';
      this.elSecondaryBtn.classList.add('hidden');
    }
  }

  hideEndScreen() {
    this.elEndOverlay.classList.add('hidden');
  }
}
