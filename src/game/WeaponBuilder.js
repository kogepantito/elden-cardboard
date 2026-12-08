import * as THREE from 'three';

/**
 * Generates crisp hand-inked corrugated cardboard cutout weapon textures (with white die-cut border)
 * for all 5 upgrade tiers so the Tarnished's weapon visibly evolves after every stage clear!
 */
function createWeaponCanvasTexture(level) {
  const w = 220;
  const h = 440;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const drawShape = (isBorder) => {
    ctx.save();
    ctx.translate(w / 2, h - 42);
    if (isBorder) {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#f7f2e6';
      ctx.fillStyle = '#f7f2e6';
      ctx.lineWidth = 24;
    }

    if (level === 1) {
      // Lv.1: Corrugated Iron Greatsword
      const traceBlade = () => {
        ctx.beginPath();
        ctx.moveTo(0, -350);
        ctx.lineTo(24, -305);
        ctx.lineTo(20, -64);
        ctx.lineTo(-20, -64);
        ctx.lineTo(-24, -305);
        ctx.closePath();
      };
      const traceGuard = () => {
        ctx.beginPath();
        ctx.rect(-54, -74, 108, 20);
        ctx.rect(-10, -54, 20, 62);
        ctx.arc(0, 14, 14, 0, Math.PI * 2);
      };
      traceBlade();
      if (isBorder) {
        ctx.stroke();
        ctx.fill();
        traceGuard();
        ctx.stroke();
        ctx.fill();
      } else {
        const grad = ctx.createLinearGradient(-24, 0, 24, 0);
        grad.addColorStop(0, '#9c8364');
        grad.addColorStop(0.5, '#d6cfc2');
        grad.addColorStop(1, '#7e6a52');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#1e150e';
        ctx.lineWidth = 5;
        ctx.stroke();

        // Center fuller line
        ctx.beginPath();
        ctx.moveTo(0, -330);
        ctx.lineTo(0, -76);
        ctx.strokeStyle = '#3c2c1e';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Corrugated cardboard crossguard
        ctx.fillStyle = '#8b6540';
        ctx.fillRect(-54, -74, 108, 20);
        ctx.strokeStyle = '#1e150e';
        ctx.lineWidth = 5;
        ctx.strokeRect(-54, -74, 108, 20);

        ctx.fillStyle = '#5e3b24';
        ctx.fillRect(-10, -54, 20, 62);
        ctx.strokeRect(-10, -54, 20, 62);
      }
    } else if (level === 2) {
      // Lv.2: Bloodhound's Fang (curved notched fang greatsword)
      const traceFang = () => {
        ctx.beginPath();
        ctx.moveTo(22, -365);
        ctx.quadraticCurveTo(56, -240, 22, -68);
        ctx.lineTo(-22, -68);
        ctx.quadraticCurveTo(6, -190, -14, -265);
        ctx.lineTo(-2, -280);
        ctx.lineTo(-22, -312);
        ctx.quadraticCurveTo(-4, -342, 22, -365);
        ctx.closePath();
      };
      const traceHilt = () => {
        ctx.beginPath();
        ctx.moveTo(-48, -76);
        ctx.lineTo(48, -64);
        ctx.lineTo(42, -46);
        ctx.lineTo(-50, -58);
        ctx.closePath();
        ctx.rect(-10, -54, 20, 64);
      };
      traceFang();
      if (isBorder) {
        ctx.stroke();
        ctx.fill();
        traceHilt();
        ctx.stroke();
        ctx.fill();
      } else {
        const grad = ctx.createLinearGradient(-20, -350, 45, -70);
        grad.addColorStop(0, '#f0d8c8');
        grad.addColorStop(0.45, '#b64336');
        grad.addColorStop(1, '#5c251c');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#1e120d';
        ctx.lineWidth = 5;
        ctx.stroke();

        // Crimson edge streak
        ctx.beginPath();
        ctx.moveTo(16, -345);
        ctx.quadraticCurveTo(42, -230, 12, -80);
        ctx.strokeStyle = '#ff9d7a';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = '#c8923e';
        traceHilt();
        ctx.fill();
        ctx.strokeStyle = '#1e120d';
        ctx.lineWidth = 4.5;
        ctx.stroke();
      }
    } else if (level === 3) {
      // Lv.3: Moonveil Katana (long sleek glowing cerulean katana)
      const traceKatana = () => {
        ctx.beginPath();
        ctx.moveTo(26, -378);
        ctx.quadraticCurveTo(36, -220, 12, -72);
        ctx.lineTo(-10, -72);
        ctx.quadraticCurveTo(10, -220, 4, -365);
        ctx.closePath();
      };
      const traceTsuba = () => {
        ctx.beginPath();
        ctx.ellipse(2, -70, 34, 11, 0, 0, Math.PI * 2);
        ctx.rect(-8, -62, 18, 72);
      };
      traceKatana();
      if (isBorder) {
        ctx.stroke();
        ctx.fill();
        traceTsuba();
        ctx.stroke();
        ctx.fill();
      } else {
        const grad = ctx.createLinearGradient(-8, -370, 32, -70);
        grad.addColorStop(0, '#dff8ff');
        grad.addColorStop(0.5, '#47b8ff');
        grad.addColorStop(1, '#264b8a');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#14223b';
        ctx.lineWidth = 4.5;
        ctx.stroke();

        // Glowing moonlight hamon wave
        ctx.beginPath();
        ctx.moveTo(18, -356);
        ctx.quadraticCurveTo(25, -220, 5, -82);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        ctx.fillStyle = '#d9b14a';
        ctx.beginPath();
        ctx.ellipse(2, -70, 34, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1a120a';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = '#2d234a';
        ctx.fillRect(-8, -62, 18, 72);
        ctx.strokeRect(-8, -62, 18, 72);
      }
    } else if (level === 4) {
      // Lv.4: Blasphemous Blade (serrated molten ember greatsword)
      const traceFlameBlade = () => {
        ctx.beginPath();
        ctx.moveTo(0, -378);
        ctx.lineTo(28, -330);
        ctx.lineTo(18, -295);
        ctx.lineTo(34, -255);
        ctx.lineTo(20, -215);
        ctx.lineTo(36, -170);
        ctx.lineTo(20, -125);
        ctx.lineTo(32, -74);
        ctx.lineTo(-32, -74);
        ctx.lineTo(-20, -125);
        ctx.lineTo(-36, -170);
        ctx.lineTo(-20, -215);
        ctx.lineTo(-34, -255);
        ctx.lineTo(-18, -295);
        ctx.lineTo(-28, -330);
        ctx.closePath();
      };
      const traceGuard = () => {
        ctx.beginPath();
        ctx.moveTo(-64, -84);
        ctx.lineTo(0, -56);
        ctx.lineTo(64, -84);
        ctx.lineTo(54, -54);
        ctx.lineTo(-54, -54);
        ctx.closePath();
        ctx.rect(-12, -56, 24, 68);
      };
      traceFlameBlade();
      if (isBorder) {
        ctx.stroke();
        ctx.fill();
        traceGuard();
        ctx.stroke();
        ctx.fill();
      } else {
        const grad = ctx.createLinearGradient(0, -378, 0, -70);
        grad.addColorStop(0, '#ffe47a');
        grad.addColorStop(0.42, '#f04c24');
        grad.addColorStop(1, '#751212');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#240b08';
        ctx.lineWidth = 5;
        ctx.stroke();

        // Molten gold core vein
        ctx.beginPath();
        ctx.moveTo(0, -352);
        ctx.lineTo(0, -82);
        ctx.strokeStyle = '#ffdf78';
        ctx.lineWidth = 6;
        ctx.stroke();

        ctx.fillStyle = '#c88d32';
        traceGuard();
        ctx.fill();
        ctx.strokeStyle = '#240b08';
        ctx.lineWidth = 4.5;
        ctx.stroke();
      }
    } else {
      // Lv.5: Dark Moon Greatsword (broad crystalline frost-moon & gold legendary greatsword)
      const traceMoonBlade = () => {
        ctx.beginPath();
        ctx.moveTo(0, -386);
        ctx.lineTo(38, -328);
        ctx.lineTo(32, -74);
        ctx.lineTo(-32, -74);
        ctx.lineTo(-38, -328);
        ctx.closePath();
      };
      const traceGuard = () => {
        ctx.beginPath();
        ctx.moveTo(-72, -92);
        ctx.quadraticCurveTo(0, -48, 72, -92);
        ctx.lineTo(58, -56);
        ctx.quadraticCurveTo(0, -38, -58, -56);
        ctx.closePath();
        ctx.rect(-12, -54, 24, 68);
      };
      traceMoonBlade();
      if (isBorder) {
        ctx.stroke();
        ctx.fill();
        traceGuard();
        ctx.stroke();
        ctx.fill();
      } else {
        const grad = ctx.createLinearGradient(-34, -386, 34, -74);
        grad.addColorStop(0, '#effdff');
        grad.addColorStop(0.4, '#72e3ff');
        grad.addColorStop(0.75, '#3b82d6');
        grad.addColorStop(1, '#a9f5ff');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#122944';
        ctx.lineWidth = 5;
        ctx.stroke();

        // Lunar crystalline leaf veins
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(0, -364);
        ctx.lineTo(0, -84);
        for (let y = -310; y <= -120; y += 46) {
          ctx.moveTo(0, y);
          ctx.lineTo(22, y - 20);
          ctx.moveTo(0, y);
          ctx.lineTo(-22, y - 20);
        }
        ctx.stroke();

        ctx.fillStyle = '#e8c15a';
        traceGuard();
        ctx.fill();
        ctx.strokeStyle = '#1b160c';
        ctx.lineWidth = 4.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  drawShape(true);
  drawShape(false);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createCardboardWeaponMesh(level, auraColor = 0x000000, auraIntensity = 0) {
  const tex = createWeaponCanvasTexture(level);
  const scaleHeight = 1.75 + (level - 1) * 0.22; // Visibly grows grander each stage!
  const width = scaleHeight * 0.5;

  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(width, scaleHeight);
  // Pivot near the hilt so swinging rotates cleanly from the hand
  geo.translate(0, scaleHeight * 0.42, 0);

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: false,
    alphaTest: 0.45,
    roughness: 0.72,
    metalness: level >= 3 ? 0.25 : 0.08,
    emissive: new THREE.Color(auraColor),
    emissiveIntensity: auraIntensity,
    side: THREE.DoubleSide,
  });

  const front = new THREE.Mesh(geo, mat);
  front.position.z = 0.02;
  front.castShadow = true;
  group.add(front);

  const back = new THREE.Mesh(geo, mat);
  back.position.z = -0.02;
  group.add(back);

  return { group, mat, texture: tex, geo };
}
