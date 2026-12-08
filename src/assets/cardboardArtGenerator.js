import { applyDieCutBorderToCanvas } from './cardboardProcessor.js';

/**
 * Hand-inked corrugated cardboard papercraft sprite generator for Elden Ring
 * field monsters (Fanged Imp, Godrick Soldier, Cardboard Troll) and Stage 2–5 Bosses
 * (Margit, Starscourge Radahn, Godfrey + Serosh, Malenia).
 *
 * Every sprite is drawn with layered paper shading, corrugated kraft ribs, bold charcoal
 * ink outlines, and then passed through the exact same EDT white die-cut border pipeline.
 */

function createCanvas(w = 640, h = 640) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return { c, ctx };
}

function fillCorrugated(ctx, baseHex, ribHex, inkHex = '#1d140c', lineWidth = 6) {
  ctx.save();
  ctx.fillStyle = baseHex;
  ctx.fill();
  ctx.clip();

  // Subtle corrugated cardboard horizontal ribs & paper speckle
  ctx.strokeStyle = ribHex;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.24;
  for (let y = 0; y < 700; y += 9) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(700, y);
    ctx.stroke();
  }
  ctx.restore();

  if (lineWidth > 0) {
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

// ============================================================
// SMALL MOB: FANGED IMP (尖牙小惡魔) — faces LEFT
// ============================================================
function drawFangedImp() {
  const { c, ctx } = createCanvas(520, 520);

  // Tail
  poly(ctx, [[340, 355], [430, 330], [452, 290], [420, 368], [338, 385]]);
  fillCorrugated(ctx, '#6e685f', '#3b3630', '#1b1612', 6);

  // Back leg
  poly(ctx, [[295, 365], [335, 365], [352, 445], [308, 452]]);
  fillCorrugated(ctx, '#666058', '#3c3732', '#1b1612', 6);

  // Stone-cardboard hunched body
  poly(ctx, [[195, 245], [322, 240], [348, 362], [218, 372]]);
  fillCorrugated(ctx, '#878075', '#524c44', '#1b1612', 6);

  // Ribs & carved stone cracks
  ctx.strokeStyle = '#2d2721';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(235, 285); ctx.lineTo(295, 292);
  ctx.moveTo(240, 315); ctx.lineTo(300, 322);
  ctx.stroke();

  // Front leg
  poly(ctx, [[215, 365], [262, 365], [242, 455], [192, 455]]);
  fillCorrugated(ctx, '#8d867b', '#524c44', '#1b1612', 6);

  // Oversized gargoyle ears + horned head
  poly(ctx, [[210, 175], [148, 108], [230, 145]]);
  fillCorrugated(ctx, '#7a7368', '#48433c', '#1b1612', 6);
  poly(ctx, [[295, 165], [362, 100], [318, 190]]);
  fillCorrugated(ctx, '#7a7368', '#48433c', '#1b1612', 6);

  // Gargoyle head
  poly(ctx, [[182, 165], [265, 132], [328, 178], [312, 252], [214, 258], [172, 220]]);
  fillCorrugated(ctx, '#999286', '#5c564e', '#1b1612', 6);

  // Glowing hollow imp eyes + jagged fangs
  ctx.fillStyle = '#ff9f38';
  ctx.beginPath();
  ctx.ellipse(214, 198, 11, 8, -0.15, 0, Math.PI * 2);
  ctx.ellipse(254, 198, 9, 7, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1b1612'; ctx.lineWidth = 3; ctx.stroke();

  poly(ctx, [[192, 224], [268, 228], [254, 246], [202, 242]]);
  ctx.fillStyle = '#241b16'; ctx.fill();
  // Little paper fangs
  ctx.fillStyle = '#f6f1e4';
  poly(ctx, [[204, 226], [214, 241], [222, 227]]); ctx.fill();
  poly(ctx, [[242, 227], [250, 242], [258, 228]]); ctx.fill();

  // Arm + Jagged Stone Hatchet
  poly(ctx, [[195, 265], [132, 295], [148, 325], [218, 302]]);
  fillCorrugated(ctx, '#878075', '#4c463f', '#1b1612', 6);

  // Hatchet shaft
  poly(ctx, [[118, 156], [138, 156], [150, 358], [130, 358]]);
  fillCorrugated(ctx, '#7c5634', '#4d331d', '#1b1612', 5);
  // Jagged blade
  poly(ctx, [[122, 165], [56, 178], [66, 212], [50, 232], [72, 262], [126, 250]]);
  fillCorrugated(ctx, '#b8b2a6', '#726c63', '#1b1612', 6);

  return applyDieCutBorderToCanvas(c, { borderRatio: 0.036 });
}

// ============================================================
// MEDIUM MOB: GODRICK SOLDIER (葛瑞克士兵) — faces LEFT
// ============================================================
function drawGodrickSoldier() {
  const { c, ctx } = createCanvas(560, 580);

  // Tattered olive-green paper cloak
  poly(ctx, [[295, 210], [425, 265], [452, 435], [372, 405], [342, 448], [290, 415]]);
  fillCorrugated(ctx, '#4f6440', '#2f3d25', '#1a150e', 6);

  // Legs (corrugated kraft greaves)
  poly(ctx, [[288, 395], [336, 395], [362, 515], [310, 518]]);
  fillCorrugated(ctx, '#8b6844', '#5c4228', '#1a150e', 6);
  poly(ctx, [[215, 395], [268, 395], [244, 518], [188, 515]]);
  fillCorrugated(ctx, '#9c7750', '#63482d', '#1a150e', 6);

  // Surcoat torso (Godrick green-and-crimson heraldic cardboard)
  poly(ctx, [[208, 210], [342, 210], [358, 412], [198, 412]]);
  fillCorrugated(ctx, '#587045', '#364729', '#1a150e', 6);

  // Crimson-gold tabard stripe & belt
  poly(ctx, [[242, 218], [308, 218], [314, 410], [238, 410]]);
  fillCorrugated(ctx, '#a4332a', '#6b1e18', '#1a150e', 5);
  // Gold crest chevron
  poly(ctx, [[256, 260], [275, 298], [294, 260], [275, 275]]);
  ctx.fillStyle = '#e5b84b'; ctx.fill(); ctx.strokeStyle = '#1a150e'; ctx.lineWidth = 3; ctx.stroke();

  poly(ctx, [[202, 336], [352, 336], [352, 360], [202, 360]]);
  fillCorrugated(ctx, '#5c3c22', '#3a2413', '#1a150e', 5);

  // Broadsword held forward-left
  poly(ctx, [[190, 265], [62, 165], [46, 185], [176, 286]]);
  fillCorrugated(ctx, '#c8c2b4', '#857d70', '#1a150e', 6);
  // Crossguard
  poly(ctx, [[156, 298], [206, 248], [220, 262], [170, 312]]);
  fillCorrugated(ctx, '#c99b42', '#826020', '#1a150e', 5);

  // Kite shield with Godrick gold tree crest
  poly(ctx, [[284, 255], [386, 255], [376, 362], [335, 422], [294, 362]]);
  fillCorrugated(ctx, '#9f7b52', '#664a2d', '#1a150e', 6);
  poly(ctx, [[304, 272], [366, 272], [358, 350], [335, 392], [312, 350]]);
  fillCorrugated(ctx, '#5c7548', '#384a2a', '#1a150e', 4);
  ctx.fillStyle = '#e8bd54';
  ctx.beginPath(); ctx.arc(335, 320, 18, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1a150e'; ctx.lineWidth = 3; ctx.stroke();

  // Iconic open-faced bucket/kettle helm
  poly(ctx, [[220, 128], [326, 128], [344, 212], [206, 212]]);
  fillCorrugated(ctx, '#aba396', '#6e675d', '#1a150e', 6);
  // Helm brim & nasal guard
  poly(ctx, [[192, 155], [354, 155], [344, 174], [202, 174]]);
  fillCorrugated(ctx, '#c2bab0', '#7e776d', '#1a150e', 5);
  // Dark visor slit
  ctx.fillStyle = '#1d140e';
  ctx.fillRect(222, 176, 62, 22);
  ctx.fillStyle = '#e8c47a';
  ctx.fillRect(236, 183, 12, 7);

  return applyDieCutBorderToCanvas(c, { borderRatio: 0.032 });
}

// ============================================================
// LARGE MOB: CARDBOARD TROLL (巨魔山妖) — faces LEFT
// ============================================================
function drawCardboardTroll() {
  const { c, ctx } = createCanvas(640, 660);

  // Massive slab stone-cardboard greatsword resting over shoulder
  poly(ctx, [[175, 195], [568, 76], [596, 134], [552, 178], [202, 278]]);
  fillCorrugated(ctx, '#9f988c', '#635d54', '#1a140e', 7);
  // Chains wrapped around stone blade
  ctx.strokeStyle = '#383028';
  ctx.lineWidth = 7;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(270 + i * 62, 165 - i * 16);
    ctx.lineTo(295 + i * 62, 246 - i * 18);
    ctx.stroke();
  }

  // Heavy lanky troll legs
  poly(ctx, [[340, 420], [412, 420], [446, 595], [362, 602]]);
  fillCorrugated(ctx, '#877f77', '#544e48', '#1a140e', 7);
  poly(ctx, [[222, 420], [298, 420], [268, 602], [186, 595]]);
  fillCorrugated(ctx, '#968e85', '#5d5750', '#1a140e', 7);

  // Tattered kraft loincloth
  poly(ctx, [[218, 392], [418, 392], [398, 488], [322, 456], [238, 492]]);
  fillCorrugated(ctx, '#7e5c3b', '#4d351f', '#1a140e', 6);

  // Hollowed-out colossal torso with iron spike & chains
  poly(ctx, [[192, 195], [444, 195], [422, 402], [216, 402]]);
  fillCorrugated(ctx, '#9e968d', '#666059', '#1a140e', 7);

  // Carved hollow chest cavity (iconic Elden Ring troll!)
  poly(ctx, [[252, 242], [362, 242], [344, 368], [272, 368]]);
  fillCorrugated(ctx, '#382f29', '#1f1916', '#1a140e', 6);
  // Massive jagged iron enslavement spike driven through chest
  poly(ctx, [[296, 175], [322, 175], [314, 398], [302, 398]]);
  fillCorrugated(ctx, '#5b5652', '#2f2b28', '#1a140e', 5);

  // Massive hunched arms
  poly(ctx, [[196, 214], [116, 295], [148, 365], [234, 286]]);
  fillCorrugated(ctx, '#968e85', '#5c564f', '#1a140e', 7);
  poly(ctx, [[432, 212], [502, 326], [462, 386], [396, 292]]);
  fillCorrugated(ctx, '#877f77', '#534d47', '#1a140e', 7);

  // Mournful gaunt giant head with wispy beard
  poly(ctx, [[236, 92], [358, 92], [372, 206], [224, 206]]);
  fillCorrugated(ctx, '#aba39a', '#6d665f', '#1a140e', 7);
  // Wild grey beard cutouts
  poly(ctx, [[234, 182], [356, 182], [336, 242], [294, 218], [254, 245]]);
  fillCorrugated(ctx, '#cfcabf', '#8c867c', '#1a140e', 5);
  // Hollow glowing amber eyes
  ctx.fillStyle = '#f2b84b';
  ctx.beginPath();
  ctx.arc(266, 146, 9, 0, Math.PI * 2);
  ctx.arc(312, 146, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1a140e'; ctx.lineWidth = 3; ctx.stroke();

  return applyDieCutBorderToCanvas(c, { borderRatio: 0.03 });
}

// ============================================================
// STAGE 2 BOSS: MARGIT, THE FELL OMEN (惡兆妖鬼・瑪爾基特) — faces LEFT
// ============================================================
function drawMargitBoss() {
  const { c, ctx } = createCanvas(660, 680);

  // Omen curved scaly cardboard tail
  poly(ctx, [[415, 452], [545, 430], [588, 378], [556, 466], [422, 496]]);
  fillCorrugated(ctx, '#8b7e6d', '#584e42', '#1a130c', 7);

  // Glowing golden spectral hammer raised high on left!
  poly(ctx, [[118, 128], [148, 128], [198, 355], [168, 360]]);
  fillCorrugated(ctx, '#ffd85e', '#d6971e', '#5e3d05', 6);
  poly(ctx, [[34, 68], [224, 48], [238, 152], [48, 172]]);
  fillCorrugated(ctx, '#ffe785', '#e3a52b', '#5e3d05', 7);
  // Spectral golden shine lines
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(64, 92); ctx.lineTo(196, 78);
  ctx.moveTo(72, 126); ctx.lineTo(188, 114);
  ctx.stroke();

  // Legs
  poly(ctx, [[344, 458], [404, 458], [428, 608], [362, 612]]);
  fillCorrugated(ctx, '#6f5c49', '#45372a', '#1a130c', 7);
  poly(ctx, [[238, 458], [302, 458], [278, 612], [214, 608]]);
  fillCorrugated(ctx, '#7d6853', '#4e3f30', '#1a130c', 7);

  // Tattered tattered kraft cloak & embroidered shawl
  poly(ctx, [[215, 206], [442, 212], [492, 515], [412, 476], [344, 532], [268, 482], [198, 522]]);
  fillCorrugated(ctx, '#9b7b56', '#634b30', '#1a130c', 7);
  // Dark shawl wrap over hunched shoulders
  poly(ctx, [[202, 194], [446, 202], [456, 332], [326, 366], [196, 318]]);
  fillCorrugated(ctx, '#614834', '#3b291c', '#1a130c', 7);
  // Gold embroidered shawl trim
  ctx.strokeStyle = '#dfb054';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(208, 304); ctx.lineTo(326, 348); ctx.lineTo(444, 316);
  ctx.stroke();

  // Gnarled walking-cane blade in right hand
  poly(ctx, [[452, 282], [534, 618], [506, 622], [424, 288]]);
  fillCorrugated(ctx, '#68472b', '#3e2715', '#1a130c', 6);

  // Hunched Omen head + stubby pale Omen horns + wild white paper hair
  poly(ctx, [[256, 134], [376, 132], [392, 236], [244, 238]]);
  fillCorrugated(ctx, '#cfc5b4', '#8f8474', '#1a130c', 7);

  // Multiple Omen horns sprouting asymmetrically
  const horns = [
    [[268, 145], [225, 86], [286, 128]],
    [[308, 136], [302, 74], [332, 132]],
    [[352, 142], [408, 92], [374, 162]],
    [[372, 204], [434, 178], [386, 232]],
  ];
  for (const hPts of horns) {
    poly(ctx, hPts);
    fillCorrugated(ctx, '#b8a890', '#7a6c58', '#1a130c', 5);
  }

  // Wild white paper hair & fierce glowing eye
  poly(ctx, [[242, 168], [202, 224], [246, 218], [226, 266], [278, 228]]);
  fillCorrugated(ctx, '#ece6da', '#b4ac9c', '#1a130c', 5);

  ctx.fillStyle = '#ffb838';
  ctx.beginPath(); ctx.arc(282, 186, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1a130c'; ctx.lineWidth = 3; ctx.stroke();

  // Left arm gripping the golden hammer
  poly(ctx, [[234, 242], [154, 286], [176, 336], [262, 294]]);
  fillCorrugated(ctx, '#8b765c', '#544634', '#1a130c', 6);

  return applyDieCutBorderToCanvas(c, { borderRatio: 0.028 });
}

// ============================================================
// STAGE 3 BOSS: STARSCOURGE RADAHN (碎星・拉塔恩) — faces LEFT
// ============================================================
function drawRadahnBoss() {
  const { c, ctx } = createCanvas(680, 680);

  // Left Starscourge Curved Greatsword (gravity purple-gold)
  poly(ctx, [[165, 315], [46, 142], [92, 102], [136, 152], [218, 292]]);
  fillCorrugated(ctx, '#7e7372', '#473e3e', '#1a1210', 7);
  // Purple gravity crest lines
  ctx.strokeStyle = '#c87cff'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(86, 140); ctx.lineTo(175, 272); ctx.stroke();

  // Right Starscourge Curved Greatsword
  poly(ctx, [[492, 310], [628, 128], [582, 92], [534, 152], [452, 292]]);
  fillCorrugated(ctx, '#7e7372', '#473e3e', '#1a1210', 7);
  ctx.strokeStyle = '#c87cff'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(588, 134); ctx.lineTo(486, 272); ctx.stroke();

  // Colossal red tattered war cape
  poly(ctx, [[192, 232], [492, 232], [546, 545], [426, 502], [340, 558], [244, 502], [138, 548]]);
  fillCorrugated(ctx, '#992622', '#5c1411', '#1a100c', 7);

  // Heavy gilded legs
  poly(ctx, [[364, 446], [452, 446], [478, 608], [384, 616]]);
  fillCorrugated(ctx, '#a67b42', '#694921', '#1a100c', 7);
  poly(ctx, [[226, 446], [316, 446], [296, 616], [202, 608]]);
  fillCorrugated(ctx, '#b88a4a', '#735124', '#1a100c', 7);

  // Wide lion-armored gilded chestplate
  poly(ctx, [[184, 212], [496, 212], [472, 456], [208, 456]]);
  fillCorrugated(ctx, '#c99842', '#825c20', '#1a100c', 7);
  // Crimson-gold surcoat centerpiece
  poly(ctx, [[268, 224], [412, 224], [398, 456], [282, 456]]);
  fillCorrugated(ctx, '#b22c24', '#6c1611', '#1a100c', 6);
  // Lion chest emblem
  ctx.fillStyle = '#f2c85b';
  ctx.beginPath(); ctx.arc(340, 312, 42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1a100c'; ctx.lineWidth = 5; ctx.stroke();

  // Enormous lion shoulder pauldrons
  poly(ctx, [[132, 206], [246, 186], [254, 306], [138, 318]]);
  fillCorrugated(ctx, '#e2b24e', '#946b24', '#1a100c', 7);
  poly(ctx, [[434, 186], [548, 206], [542, 318], [426, 306]]);
  fillCorrugated(ctx, '#e2b24e', '#946b24', '#1a100c', 7);

  // Iconic giant flaring scarlet-red paper mane plume!
  poly(ctx, [[246, 152], [202, 64], [278, 86], [336, 38], [396, 86], [476, 66], [434, 158]]);
  fillCorrugated(ctx, '#cf2d24', '#851812', '#1a100c', 7);

  // Golden lion-tusk helmet
  poly(ctx, [[276, 128], [404, 128], [416, 228], [264, 228]]);
  fillCorrugated(ctx, '#e5b852', '#946c22', '#1a100c', 7);
  // Curved ivory tusks on helmet
  poly(ctx, [[274, 178], [218, 124], [262, 206]]);
  fillCorrugated(ctx, '#f2ead8', '#b4aa96', '#1a100c', 5);
  poly(ctx, [[406, 178], [462, 124], [418, 206]]);
  fillCorrugated(ctx, '#f2ead8', '#b4aa96', '#1a100c', 5);

  // Glowing mad amber eyes
  ctx.fillStyle = '#ffda66';
  ctx.fillRect(298, 168, 24, 12);
  ctx.fillRect(354, 168, 24, 12);

  return applyDieCutBorderToCanvas(c, { borderRatio: 0.028 });
}

// ============================================================
// STAGE 4 BOSS: GODFREY, FIRST ELDEN LORD (初始之王・葛孚雷) — faces LEFT
// ============================================================
function drawGodfreyBoss() {
  const { c, ctx } = createCanvas(680, 680);

  // Spectral white paper-cutout lion spirit SEROSH roaring behind Godfrey's shoulders!
  poly(ctx, [[292, 68], [398, 46], [488, 92], [538, 182], [492, 268], [386, 276], [312, 212]]);
  fillCorrugated(ctx, '#e8eef5', '#a6b8cc', '#394c61', 6);
  // Serosh roaring jaw & glowing cyan-white eyes
  poly(ctx, [[304, 118], [238, 134], [254, 184], [322, 186]]);
  fillCorrugated(ctx, '#dce6f2', '#9fb3c9', '#394c61', 5);
  ctx.fillStyle = '#7ce2ff';
  ctx.beginPath(); ctx.arc(312, 128, 10, 0, Math.PI * 2); ctx.fill();

  // Royal tattered blue-gold cloak
  poly(ctx, [[226, 224], [464, 224], [520, 566], [388, 530], [278, 568], [186, 526]]);
  fillCorrugated(ctx, '#38527a', '#21324d', '#18140f', 7);

  // Muscular armored legs
  poly(ctx, [[358, 444], [432, 444], [456, 610], [374, 616]]);
  fillCorrugated(ctx, '#9f7b48', '#634824', '#18140f', 7);
  poly(ctx, [[238, 444], [314, 444], [292, 616], [212, 610]]);
  fillCorrugated(ctx, '#b48d54', '#6e522b', '#18140f', 7);

  // Ornate gilded Elden Lord armor torso
  poly(ctx, [[206, 214], [456, 214], [438, 452], [224, 452]]);
  fillCorrugated(ctx, '#cfa34e', '#856224', '#18140f', 7);
  // Ornate white-gold waist sash
  poly(ctx, [[236, 366], [426, 366], [408, 526], [330, 488], [254, 528]]);
  fillCorrugated(ctx, '#dcd4c4', '#9c9382', '#18140f', 6);

  // Massive Axe of Godfrey (fractured golden double-headed battleaxe!)
  poly(ctx, [[162, 106], [192, 106], [212, 588], [182, 588]]);
  fillCorrugated(ctx, '#8b6334', '#54391a', '#18140f', 6);
  // Left axe head (massive gilded crescent)
  poly(ctx, [[168, 128], [52, 92], [32, 206], [62, 304], [174, 266]]);
  fillCorrugated(ctx, '#ecc15a', '#997426', '#18140f', 7);
  // Right fractured half axe blade (lore-accurate!)
  poly(ctx, [[188, 134], [262, 114], [252, 186], [224, 202], [192, 248]]);
  fillCorrugated(ctx, '#d9ab48', '#8c6822', '#18140f', 7);

  // Godfrey crowned head + majestic braided white-blonde beard
  poly(ctx, [[274, 134], [386, 134], [392, 232], [268, 232]]);
  fillCorrugated(ctx, '#dfc09f', '#9c7d5e', '#18140f', 6);
  // Golden Elden Lord crown
  poly(ctx, [[268, 138], [278, 92], [308, 118], [330, 86], [352, 118], [382, 92], [392, 138]]);
  fillCorrugated(ctx, '#f2ca5c', '#a37c24', '#18140f', 6);
  // Braided beard
  poly(ctx, [[276, 206], [384, 206], [364, 304], [330, 274], [296, 306]]);
  fillCorrugated(ctx, '#ede6d6', '#b5ac98', '#18140f', 6);

  // Strong gauntleted arm gripping axe
  poly(ctx, [[224, 256], [148, 304], [166, 356], [254, 312]]);
  fillCorrugated(ctx, '#d9ad54', '#8c6824', '#18140f', 6);

  return applyDieCutBorderToCanvas(c, { borderRatio: 0.028 });
}

// ============================================================
// STAGE 5 BOSS: MALENIA, BLADE OF MIQUELLA (米凱拉的鋒刃・瑪蓮妮亞) — faces LEFT
// ============================================================
function drawMaleniaBoss() {
  const { c, ctx } = createCanvas(680, 680);

  // Cascading vibrant scarlet-red layered paper hair!
  poly(ctx, [[328, 134], [442, 168], [508, 344], [452, 496], [372, 466], [334, 326]]);
  fillCorrugated(ctx, '#c93228', '#801913', '#1d100e', 7);

  // Flowing dark burgundy-and-gold tattered Valkyrie cloak
  poly(ctx, [[264, 206], [428, 212], [502, 566], [394, 526], [312, 578], [242, 524]]);
  fillCorrugated(ctx, '#6e2226', '#401114', '#1d100e', 7);

  // Gold-and-silver prosthetic Valkyrie legs
  poly(ctx, [[342, 434], [392, 434], [412, 616], [362, 620]]);
  fillCorrugated(ctx, '#dbb058', '#8c6925', '#1d100e', 6);
  poly(ctx, [[264, 434], [316, 434], [294, 620], [244, 616]]);
  fillCorrugated(ctx, '#e6be66', '#94712a', '#1d100e', 6);

  // Slender royal white-gold tunic & corseted Valkyrie armor
  poly(ctx, [[266, 206], [394, 206], [406, 444], [254, 444]]);
  fillCorrugated(ctx, '#e6dcc8', '#a89c86', '#1d100e', 6);
  poly(ctx, [[276, 224], [384, 224], [374, 346], [286, 346]]);
  fillCorrugated(ctx, '#d4a64a', '#876220', '#1d100e', 6);

  // Iconic golden prosthetic right arm + ultra-long Hand of Malenia katana!
  poly(ctx, [[274, 236], [198, 296], [218, 336], [298, 282]]);
  fillCorrugated(ctx, '#ebc05e', '#997324', '#1d100e', 6);

  // Ultra-long curved Hand of Malenia blade slicing across left!
  poly(ctx, [[214, 304], [32, 168], [52, 146], [234, 286]]);
  fillCorrugated(ctx, '#e8e2d8', '#9c9488', '#1d100e', 6);
  ctx.strokeStyle = '#ff725e';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(48, 164); ctx.lineTo(208, 286); ctx.stroke();

  // Winged Golden Valkyrie Helmet (covering eyes!)
  // Left & Right golden feather wings
  poly(ctx, [[292, 144], [202, 62], [244, 126], [214, 134], [284, 178]]);
  fillCorrugated(ctx, '#f2ca60', '#9c7826', '#1d100e', 6);
  poly(ctx, [[368, 144], [462, 62], [422, 126], [452, 134], [378, 178]]);
  fillCorrugated(ctx, '#f2ca60', '#9c7826', '#1d100e', 6);

  // Helm dome & face visor
  poly(ctx, [[284, 118], [376, 118], [382, 206], [278, 206]]);
  fillCorrugated(ctx, '#e8bc54', '#946f22', '#1d100e', 7);
  // Exposed pale chin below golden visor
  poly(ctx, [[292, 186], [364, 186], [348, 218], [308, 218]]);
  fillCorrugated(ctx, '#edd8c8', '#b89f8d', '#1d100e', 5);

  // Scarlet Rot butterfly petals fluttering near cloak edge
  const petals = [[196, 404], [486, 262], [472, 424]];
  for (const [px, py] of petals) {
    ctx.fillStyle = '#ff6d4d';
    ctx.beginPath();
    ctx.ellipse(px - 8, py, 12, 7, -0.4, 0, Math.PI * 2);
    ctx.ellipse(px + 8, py, 12, 7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1d100e'; ctx.lineWidth = 3; ctx.stroke();
  }

  return applyDieCutBorderToCanvas(c, { borderRatio: 0.028 });
}

export function generateProceduralCardboardSprites() {
  return {
    'mob_small_imp.jpg': drawFangedImp(),
    'mob_medium_soldier.jpg': drawGodrickSoldier(),
    'mob_large_troll.jpg': drawCardboardTroll(),
    'boss_margit.jpg': drawMargitBoss(),
    'boss_radahn.jpg': drawRadahnBoss(),
    'boss_godfrey.jpg': drawGodfreyBoss(),
    'boss_malenia.jpg': drawMaleniaBoss(),
  };
}
