import * as THREE from 'three';

/**
 * Multi-touch friendly mobile virtual joystick + Attack / Roll / Flask buttons.
 * Uses Pointer Events (with touch-action: none) so left thumb movement and right thumb
 * actions work simultaneously without interfering with each other or scrolling the page.
 */
export class TouchControls {
  constructor(callbacks = {}) {
    this.onAttack = callbacks.onAttack || (() => {});
    this.onRoll = callbacks.onRoll || (() => {});
    this.onFlask = callbacks.onFlask || (() => {});
    this.onAnyGesture = callbacks.onAnyGesture || (() => {});

    this.root = document.getElementById('touch-controls');
    this.joyZone = document.getElementById('joy-zone');
    this.joyKnob = document.getElementById('joy-knob');
    this.btnAttack = document.getElementById('touch-attack');
    this.btnRoll = document.getElementById('touch-roll');
    this.btnFlask = document.getElementById('touch-flask');
    this.btnFlaskNum = document.getElementById('touch-flask-num');
    this.btnToggle = document.getElementById('toggle-touch-btn');

    this.moveVec = new THREE.Vector3();
    this.joyPointerId = null;
    this.joyCenter = { x: 0, y: 0 };
    this.maxRadius = 46;

    this._bindJoystick();
    this._bindButtons();
    this._setupAutoShow();
  }

  _setupAutoShow() {
    const isMobileLike =
      window.matchMedia('(pointer: coarse)').matches ||
      window.innerWidth <= 900;

    if (isMobileLike) {
      this.root.classList.add('active');
    }

    // Automatically activate on very first touch anywhere (for hybrid tablets/phones)
    window.addEventListener(
      'touchstart',
      () => {
        this.root.classList.add('active');
        this.onAnyGesture();
      },
      { passive: true, once: true }
    );

    if (this.btnToggle) {
      this.btnToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        this.root.classList.toggle('active');
      });
    }
  }

  _bindJoystick() {
    if (!this.joyZone || !this.joyKnob) return;

    const updateKnob = (clientX, clientY) => {
      const dx = clientX - this.joyCenter.x;
      const dy = clientY - this.joyCenter.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(this.maxRadius, dist);
      const angle = Math.atan2(dy, dx);
      const kx = Math.cos(angle) * clamped;
      const ky = Math.sin(angle) * clamped;

      this.joyKnob.style.transform = `translate(${kx}px, ${ky}px)`;

      if (dist > 6) {
        const strength = clamped / this.maxRadius;
        this.moveVec.set(Math.cos(angle) * strength, 0, Math.sin(angle) * strength);
      } else {
        this.moveVec.set(0, 0, 0);
      }
    };

    const resetKnob = () => {
      this.joyPointerId = null;
      this.moveVec.set(0, 0, 0);
      this.joyKnob.style.transform = 'translate(0px, 0px)';
      this.joyZone.classList.remove('dragging');
    };

    this.joyZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onAnyGesture();
      if (this.joyPointerId !== null) return;
      this.joyPointerId = e.pointerId;
      this.joyZone.setPointerCapture(e.pointerId);
      this.joyZone.classList.add('dragging');
      const rect = this.joyZone.getBoundingClientRect();
      this.joyCenter.x = rect.left + rect.width / 2;
      this.joyCenter.y = rect.top + rect.height / 2;
      this.maxRadius = Math.max(36, rect.width * 0.36);
      updateKnob(e.clientX, e.clientY);
    });

    this.joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      updateKnob(e.clientX, e.clientY);
    });

    this.joyZone.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      resetKnob();
    });

    this.joyZone.addEventListener('pointercancel', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      resetKnob();
    });
  }

  _bindButtons() {
    const wireBtn = (el, handler) => {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.onAnyGesture();
        el.classList.add('pressed');
        handler();
      });
      const release = () => el.classList.remove('pressed');
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('pointerleave', release);
    };

    wireBtn(this.btnAttack, () => this.onAttack());
    wireBtn(this.btnRoll, () => this.onRoll());
    wireBtn(this.btnFlask, () => this.onFlask());
  }

  setFlaskCount(count) {
    if (this.btnFlaskNum) {
      this.btnFlaskNum.textContent = String(count);
    }
    if (this.btnFlask) {
      this.btnFlask.classList.toggle('empty', count <= 0);
    }
  }

  getMoveVector() {
    return this.moveVec;
  }
}
