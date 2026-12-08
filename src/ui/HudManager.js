export class HudManager {
  constructor(onRestart) {
    this.elPlayerHp = document.getElementById('player-hp-fill');
    this.elPlayerHpDelay = document.getElementById('player-hp-delay');
    this.elPlayerHpText = document.getElementById('player-hp-text');

    this.elPlayerSt = document.getElementById('player-st-fill');
    this.elPlayerStDelay = document.getElementById('player-st-delay');

    this.elFlaskWidget = document.getElementById('flask-widget');
    this.elFlaskCount = document.getElementById('flask-count');
    this.elFlaskLiquid = document.getElementById('flask-liquid');
    this.elStatusBadge = document.getElementById('status-badge');

    this.elBossFrame = document.getElementById('boss-bar-frame');
    this.elBossHp = document.getElementById('boss-hp-fill');
    this.elBossHpDelay = document.getElementById('boss-hp-delay');
    this.elBossDmgPopup = document.getElementById('boss-damage-popup');

    this.elHurtFlash = document.getElementById('hurt-flash');
    this.elHealFlash = document.getElementById('heal-flash');

    this.elEndOverlay = document.getElementById('end-overlay');
    this.elEndTitle = document.getElementById('end-title');
    this.elEndSubtitle = document.getElementById('end-subtitle');
    this.elRestartBtn = document.getElementById('restart-btn');

    this.elLoading = document.getElementById('loading-overlay');
    this.elLoadingFill = document.getElementById('loading-bar-fill');

    this._bossAccumDmg = 0;
    this._bossDmgTimer = null;

    this.elRestartBtn.addEventListener('click', () => {
      if (onRestart) onRestart();
    });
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

  updateBoss(hp, maxHp, phase2 = false) {
    const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    this.elBossHp.style.width = `${pct}%`;
    this.elBossHpDelay.style.width = `${pct}%`;
    this.elBossFrame.classList.toggle('phase2', phase2);
  }

  showBossDamage(amount) {
    this._bossAccumDmg += Math.round(amount);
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

  showEndScreen(type) {
    this.elEndOverlay.classList.remove('hidden');
    if (type === 'died') {
      this.elEndTitle.textContent = 'YOU DIED';
      this.elEndTitle.className = 'end-title died';
      this.elEndSubtitle.textContent = '褪色者已化作碎紙片';
      this.elRestartBtn.querySelector('span').textContent = '再戰一次 · TRY AGAIN';
    } else {
      this.elEndTitle.textContent = 'GREAT ENEMY FELLED';
      this.elEndTitle.className = 'end-title victory';
      this.elEndSubtitle.textContent = '紙板騎士・瓦楞守衛 已擊破';
      this.elRestartBtn.querySelector('span').textContent = '再玩一次 · PLAY AGAIN';
    }
  }

  hideEndScreen() {
    this.elEndOverlay.classList.add('hidden');
  }
}
