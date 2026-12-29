/* ==========================================================================
   《水豚激流大競速》 Cartoon 3D-Layered Character, Boat, Obstacle & Item Models
   ========================================================================== */

const CHARACTERS = [
  {
    id: 'capybara',
    name: '呆萌水豚・卡皮',
    emoji: '🦫',
    boatName: '檜木溫泉桶船',
    desc: '頭頂蜜柑的佛系水豚！船身超穩，撞到障礙物恢復最快！',
    colors: {
      body: '#a86f45',
      bodyDark: '#7f502d',
      snout: '#754827',
      belly: '#c58f63',
      cheek: '#ff8fa3',
      boatMain: '#d99b52',
      boatTrim: '#8c5319',
      boatInner: '#f3c687'
    },
    // Gameplay stats (scale 1..10 for UI, mapped cleanly to physics)
    stats: { speed: 8, steer: 8, tough: 9, boost: 8 },
    phys: { maxSpeedMul: 1.0, steerMul: 1.02, hitRecoverMul: 1.25, boostDurMul: 1.05 }
  },
  {
    id: 'shiba',
    name: '元氣柴犬・豆柴',
    emoji: '🐕',
    boatName: '赤紅衝鋒輕艇',
    desc: '活力滿滿的紅領巾柴柴！直線划船最高速度最快！',
    colors: {
      body: '#e89843',
      bodyDark: '#c27121',
      snout: '#fff4e0',
      belly: '#fff4e0',
      cheek: '#ff758f',
      boatMain: '#ff595e',
      boatTrim: '#b5172c',
      boatInner: '#ffd6d6'
    },
    stats: { speed: 10, steer: 7, tough: 7, boost: 8 },
    phys: { maxSpeedMul: 1.06, steerMul: 0.96, hitRecoverMul: 0.95, boostDurMul: 1.0 }
  },
  {
    id: 'penguin',
    name: '圓滾企鵝・噗噗',
    emoji: '🐧',
    boatName: '冰晶雪橇快艇',
    desc: '戴著護目鏡的極地小企鵝！左右轉向最靈敏好操控！',
    colors: {
      body: '#3b6ea5',
      bodyDark: '#234770',
      snout: '#ffa94d',
      belly: '#f8f9fa',
      cheek: '#ff8787',
      boatMain: '#74c0fc',
      boatTrim: '#1c7ed6',
      boatInner: '#e7f5ff'
    },
    stats: { speed: 8, steer: 10, tough: 7, boost: 8 },
    phys: { maxSpeedMul: 1.0, steerMul: 1.18, hitRecoverMul: 1.0, boostDurMul: 1.0 }
  },
  {
    id: 'hippo',
    name: '粉紅河馬・桃桃',
    emoji: '🦛',
    boatName: '翡翠荷葉花瓣船',
    desc: '戴著小雛菊花環的河馬！抗撞力最強，不怕激流巨石！',
    colors: {
      body: '#f783ac',
      bodyDark: '#d6336c',
      snout: '#faa2c1',
      belly: '#ffdeeb',
      cheek: '#ff4d6d',
      boatMain: '#51cf66',
      boatTrim: '#2b8a3e',
      boatInner: '#b2f2bb'
    },
    stats: { speed: 7, steer: 8, tough: 10, boost: 8 },
    phys: { maxSpeedMul: 0.98, steerMul: 1.0, hitRecoverMul: 1.38, boostDurMul: 1.02 }
  },
  {
    id: 'frog',
    name: '功夫小蛙・呱呱',
    emoji: '🐸',
    boatName: '翠竹雙浮筒輕舟',
    desc: '戴草帽的熱血青蛙船長！撿到加速道具時衝刺時間最長！',
    colors: {
      body: '#69db7c',
      bodyDark: '#2f9e44',
      snout: '#8ce99a',
      belly: '#ebfbee',
      cheek: '#ff8787',
      boatMain: '#94d82d',
      boatTrim: '#5c940d',
      boatInner: '#d8f5a2'
    },
    stats: { speed: 8, steer: 9, tough: 6, boost: 10 },
    phys: { maxSpeedMul: 1.01, steerMul: 1.08, hitRecoverMul: 0.92, boostDurMul: 1.24 }
  }
];

/* Helper drawing primitives with cartoon dark ink outlines */
const INK = '#3b2414';

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawTangerine(ctx, x, y, r, wobble = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(wobble);
  // Plump orange body
  ctx.fillStyle = '#ff922b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.8, r * 0.22);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.12, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glossy highlight
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.35, -r * 0.28, r * 0.32, r * 0.18, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Cute green leaf on top
  ctx.fillStyle = '#51cf66';
  ctx.beginPath();
  ctx.ellipse(r * 0.25, -r * 0.95, r * 0.52, r * 0.24, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/* ==========================================================================
   1. FRONT / 3-QUARTER VIEW (Character Selection & Victory Podium)
   ========================================================================== */
function drawCharacterFront(ctx, charId, cx, cy, scale = 1, time = 0, celebrate = false) {
  const ch = CHARACTERS.find(c => c.id === charId) || CHARACTERS[0];
  const bob = Math.sin(time * 4.2) * 4 * scale;
  const rowAngle = celebrate
    ? Math.sin(time * 8) * 0.45 - 0.5
    : Math.sin(time * 4.2) * 0.22;

  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Water ripple ring under boat
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 44, 58 + Math.sin(time * 4) * 4, 14, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Back of boat hull
  ctx.fillStyle = ch.colors.boatInner;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, 26, 48, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Torso / Chubby Body sitting in boat
  ctx.fillStyle = ch.colors.body;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, 14, 28, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Belly patch
  ctx.fillStyle = ch.colors.belly;
  ctx.beginPath();
  ctx.ellipse(0, 17, 17, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head & Character-specific adorable features
  ctx.save();
  const headTilt = Math.sin(time * 3.1) * 0.05;
  ctx.rotate(headTilt);

  if (ch.id === 'capybara') {
    // Little round brown ears at top corners
    ctx.fillStyle = ch.colors.bodyDark;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    [-21, 21].forEach(ex => {
      ctx.beginPath();
      ctx.ellipse(ex, -30, 7, 8, ex < 0 ? -0.35 : 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Chubby Capybara Head (rounded square-ish pear shape)
    ctx.fillStyle = ch.colors.body;
    roundRectPath(ctx, -28, -33, 56, 44, 21);
    ctx.fill();
    ctx.stroke();

    // Big iconic Capybara dark brown muzzle/snout block
    ctx.fillStyle = ch.colors.snout;
    roundRectPath(ctx, -15, -18, 30, 24, 12);
    ctx.fill();
    ctx.stroke();

    // Cute nostrils & Y-shaped mouth line
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(-6, -10, 2.3, 3.1, 0.2, 0, Math.PI * 2);
    ctx.ellipse(6, -10, 2.3, 3.1, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 0);
    ctx.moveTo(-6, 1);
    ctx.quadraticCurveTo(0, 4, 6, 1);
    ctx.stroke();

    // Chill sleepy-happy capybara eyes (^ ^)
    ctx.lineWidth = 3;
    [-18, 18].forEach(ex => {
      ctx.beginPath();
      ctx.arc(ex, -16, 4.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    });

    // Rosy blush cheeks
    ctx.fillStyle = ch.colors.cheek;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.ellipse(-21, -7, 5, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(21, -7, 5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Iconic little Tangerine balanced on Capybara's head!
    drawTangerine(ctx, 0, -40, 8.5, Math.sin(time * 5) * 0.08);

  } else if (ch.id === 'shiba') {
    // Pointy Shiba triangle ears
    [-19, 19].forEach(ex => {
      ctx.fillStyle = ch.colors.body;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex - 10, -22);
      ctx.lineTo(ex + (ex < 0 ? -4 : 4), -44);
      ctx.lineTo(ex + 10, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff4e0';
      ctx.beginPath();
      ctx.moveTo(ex - 5, -24);
      ctx.lineTo(ex + (ex < 0 ? -3 : 3), -38);
      ctx.lineTo(ex + 5, -25);
      ctx.closePath();
      ctx.fill();
    });

    // Head
    ctx.fillStyle = ch.colors.body;
    ctx.beginPath();
    ctx.ellipse(0, -13, 27, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream white lower face & Shiba eyebrow dots
    ctx.fillStyle = '#fff4e0';
    ctx.beginPath();
    ctx.ellipse(0, -6, 21, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-10, -22, 4, 2.5, 0, 0, Math.PI * 2);
    ctx.ellipse(10, -22, 4, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shiny eyes & nose
    ctx.fillStyle = INK;
    [-11, 11].forEach(ex => {
      ctx.beginPath();
      ctx.arc(ex, -15, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(ex - 1.2, -16.2, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
    });

    ctx.beginPath();
    ctx.ellipse(0, -9, 4.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Happy puppy smile
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.quadraticCurveTo(-3, 0, 0, -5);
    ctx.quadraticCurveTo(3, 0, 6, -4);
    ctx.stroke();

    // Red neckerchief bandana
    ctx.fillStyle = '#fa5252';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-18, 6);
    ctx.lineTo(18, 6);
    ctx.lineTo(0, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

  } else if (ch.id === 'penguin') {
    // Round penguin head
    ctx.fillStyle = ch.colors.body;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, -14, 25, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // White face mask
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-8, -11, 11, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(8, -11, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = INK;
    [-10, 10].forEach(ex => {
      ctx.beginPath();
      ctx.arc(ex, -14, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(ex - 1, -15.3, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
    });

    // Plump orange beak
    ctx.fillStyle = '#ff922b';
    ctx.beginPath();
    ctx.ellipse(0, -8, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cool Yellow Swim Goggles on forehead!
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.fillStyle = '#ffd43b';
    roundRectPath(ctx, -21, -31, 42, 11, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#74c0fc';
    [-10, 10].forEach(gx => {
      ctx.beginPath();
      ctx.ellipse(gx, -25.5, 7.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

  } else if (ch.id === 'hippo') {
    // Round Hippo ears
    ctx.fillStyle = ch.colors.bodyDark;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    [-19, 19].forEach(ex => {
      ctx.beginPath();
      ctx.arc(ex, -31, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Upper head
    ctx.fillStyle = ch.colors.body;
    ctx.beginPath();
    ctx.ellipse(0, -18, 23, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Big chubby pink hippo snout
    ctx.fillStyle = ch.colors.snout;
    ctx.beginPath();
    ctx.ellipse(0, -6, 26, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Nostrils & Eyes
    ctx.fillStyle = ch.colors.bodyDark;
    ctx.beginPath();
    ctx.ellipse(-9, -8, 3.2, 4.2, -0.2, 0, Math.PI * 2);
    ctx.ellipse(9, -8, 3.2, 4.2, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = INK;
    [-11, 11].forEach(ex => {
      ctx.beginPath();
      ctx.arc(ex, -21, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Daisy flower crown
    [-10, 0, 10].forEach((fx, idx) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fx, -35 + (idx === 1 ? -2 : 0), 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.arc(fx, -35 + (idx === 1 ? -2 : 0), 2.4, 0, Math.PI * 2);
      ctx.fill();
    });

  } else if (ch.id === 'frog') {
    // Wide frog head
    ctx.fillStyle = ch.colors.body;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, -12, 27, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Big protruding frog eye bumps
    [-15, 15].forEach(ex => {
      ctx.fillStyle = ch.colors.body;
      ctx.beginPath();
      ctx.arc(ex, -28, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex, -28, 6.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex, -28, 3.6, 0, Math.PI * 2);
      ctx.fill();
    });

    // Big happy frog smile
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, -11, 14, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // Cute mini straw hat
    ctx.fillStyle = '#ffd43b';
    ctx.beginPath();
    ctx.ellipse(0, -37, 17, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -38, 10, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Front Boat Hull Rim (overlapping lower torso so character sits inside!)
  ctx.fillStyle = ch.colors.boatMain;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-48, 25);
  ctx.quadraticCurveTo(-44, 48, 0, 48);
  ctx.quadraticCurveTo(44, 48, 48, 25);
  ctx.quadraticCurveTo(0, 36, -48, 25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Boat decorative stripe / Hinoki barrel band / leaf vein
  ctx.strokeStyle = ch.colors.boatTrim;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-42, 36);
  ctx.quadraticCurveTo(0, 45, 42, 36);
  ctx.stroke();

  // Cute Wooden Paddle held in front / waving
  ctx.save();
  ctx.translate(12, 16);
  ctx.rotate(rowAngle);
  ctx.strokeStyle = '#8c5319';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-26, -8);
  ctx.lineTo(28, 18);
  ctx.stroke();

  // Paddle blade
  ctx.fillStyle = '#ffa94d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(34, 21, 13, 7, 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/* ==========================================================================
   2. REAR 3D RACING VIEW (Third-Person Temple-Run Perspective on River)
   ========================================================================== */
function drawRacerRear3D(ctx, p, sx, sy, scale, time, isOpponent = false) {
  const ch = CHARACTERS[p.charIdx] || CHARACTERS[0];
  const steerRoll = p.steerVisual * 0.24;
  const hitWobble = p.stunTimer > 0 ? Math.sin(time * 32) * 0.28 : 0;
  const jumpOffset = -p.jumpY * 55 * scale;
  const bob = p.jumpY > 0.02 ? 0 : Math.sin(time * 12 + p.id) * 3 * scale;

  ctx.save();
  ctx.translate(sx, sy + jumpOffset + bob);
  ctx.scale(scale, scale);

  // Shadow on water when airborne
  if (p.jumpY > 0.02) {
    ctx.fillStyle = 'rgba(7, 59, 76, 0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 26 + p.jumpY * 45, 42, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Churning white water wake foam at stern
  const isBoosting = p.boostTimer > 0 || p.feverTimer > 0;
  const wakeScale = isBoosting ? 1.45 : 1.0;
  ctx.fillStyle = isBoosting ? 'rgba(255, 243, 191, 0.92)' : 'rgba(255, 255, 255, 0.85)';
  for (let i = -2; i <= 2; i++) {
    const wx = i * 14 - p.steerVisual * 10;
    const wy = 28 + Math.abs(i) * 3 + Math.sin(time * 18 + i * 2) * 3;
    const wr = (11 - Math.abs(i) * 1.6) * wakeScale;
    ctx.beginPath();
    ctx.arc(wx, wy, Math.max(4, wr), 0, Math.PI * 2);
    ctx.fill();
  }

  // Turbo / Fever Hydro Flame Jets!
  if (isBoosting) {
    [-16, 16].forEach(jx => {
      const flameLen = 26 + Math.sin(time * 40 + jx) * 8;
      const grad = ctx.createLinearGradient(jx, 22, jx, 22 + flameLen);
      grad.addColorStop(0, '#fff');
      grad.addColorStop(0.35, '#ffd43b');
      grad.addColorStop(0.75, '#ff6b6b');
      grad.addColorStop(1, 'rgba(255,107,107,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(jx - 9, 22);
      ctx.lineTo(jx + 9, 22);
      ctx.lineTo(jx, 24 + flameLen);
      ctx.closePath();
      ctx.fill();
    });
  }

  ctx.rotate(steerRoll + hitWobble);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Animated Wooden Paddle rowing on left or right side!
  // If steering left, row hard on left/right; otherwise alternate rhythmically!
  const rowCycle = time * (9 + p.speed * 0.16);
  const paddleSide = p.steerInput !== 0 ? p.steerInput : (Math.sin(rowCycle * 0.5) >= 0 ? 1 : -1);
  const stroke = Math.sin(rowCycle);

  ctx.save();
  ctx.translate(paddleSide * 26, 2);
  ctx.rotate(paddleSide * (0.45 + stroke * 0.32));
  // Shaft
  ctx.strokeStyle = '#8c5319';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(-paddleSide * 14, -10);
  ctx.lineTo(paddleSide * 26, 18);
  ctx.stroke();
  // Blade
  ctx.fillStyle = '#ffa94d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(paddleSide * 30, 21, 13, 7, paddleSide * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Water splash droplets around paddle blade
  if (stroke > 0) {
    ctx.fillStyle = '#e3fafc';
    ctx.beginPath();
    ctx.arc(paddleSide * 37, 15 - stroke * 8, 4, 0, Math.PI * 2);
    ctx.arc(paddleSide * 27, 10 - stroke * 10, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3D Boat Hull (Perspective tapered stern-to-bow)
  // Bow (front pointing into screen)
  ctx.fillStyle = ch.colors.boatMain;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(-36, 8);
  ctx.quadraticCurveTo(0, -18, 36, 8);
  ctx.lineTo(44, 22);
  ctx.quadraticCurveTo(0, 35, -44, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Boat Cockpit Interior
  ctx.fillStyle = ch.colors.boatInner;
  ctx.beginPath();
  ctx.ellipse(0, 10, 31, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Boat Rear Stern Transom (3D thickness!)
  ctx.fillStyle = ch.colors.boatMain;
  ctx.beginPath();
  ctx.moveTo(-43, 14);
  ctx.quadraticCurveTo(0, 25, 43, 14);
  ctx.lineTo(39, 27);
  ctx.quadraticCurveTo(0, 37, -39, 27);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Trim band (e.g. Golden barrel hoop for Capybara's hot-spring tub!)
  ctx.strokeStyle = ch.colors.boatTrim;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-40, 21);
  ctx.quadraticCurveTo(0, 31, 40, 21);
  ctx.stroke();

  if (ch.id === 'capybara') {
    // Little folded white hot-spring towel hanging on the rim of Capybara's wooden tub!
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    roundRectPath(ctx, 18, 12, 13, 11, 3);
    ctx.fill();
    ctx.stroke();
  }

  // Character Chubby Back & Shoulders leaning into turn
  ctx.save();
  ctx.translate(p.steerVisual * 4, 0);
  ctx.rotate(p.steerVisual * 0.1);

  ctx.fillStyle = ch.colors.body;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(0, 2, 24, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute Tail / Back Accent
  if (ch.id === 'shiba') {
    // Fluffy curled Shiba tail!
    ctx.fillStyle = '#fff4e0';
    ctx.beginPath();
    ctx.arc(4, 15, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Red bandana knot & fluttering tails on back of neck
    ctx.fillStyle = '#fa5252';
    ctx.beginPath();
    ctx.moveTo(-16, -9);
    ctx.quadraticCurveTo(0, -5, 16, -9);
    ctx.lineTo(12, -3);
    ctx.quadraticCurveTo(0, 0, -12, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (ch.id === 'penguin') {
    // Cute little penguin tail wiggle
    ctx.fillStyle = ch.colors.bodyDark;
    ctx.beginPath();
    ctx.moveTo(-7, 17);
    ctx.lineTo(7, 17);
    ctx.lineTo(0, 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Character Head from behind
  if (ch.id === 'capybara') {
    // Capybara Ears
    ctx.fillStyle = ch.colors.bodyDark;
    [-19, 19].forEach(ex => {
      ctx.beginPath();
      ctx.ellipse(ex, -31, 6.5, 7.5, ex < 0 ? -0.35 : 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    // Rounded plump Capybara head
    ctx.fillStyle = ch.colors.body;
    roundRectPath(ctx, -24, -34, 48, 36, 18);
    ctx.fill();
    ctx.stroke();

    // Side cheek fluff hints
    ctx.fillStyle = ch.colors.cheek;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(-21, -15, 4, 0, Math.PI * 2);
    ctx.arc(21, -15, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Iconic Tangerine wobbling right on top of Capybara's head!
    drawTangerine(ctx, 0, -40, 8.5, -p.steerVisual * 0.2 + Math.sin(time * 9) * 0.08);

  } else if (ch.id === 'shiba') {
    // Pointy Shiba ears
    [-17, 17].forEach(ex => {
      ctx.fillStyle = ch.colors.body;
      ctx.beginPath();
      ctx.moveTo(ex - 9, -22);
      ctx.lineTo(ex + (ex < 0 ? -3 : 3), -44);
      ctx.lineTo(ex + 9, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
    ctx.fillStyle = ch.colors.body;
    ctx.beginPath();
    ctx.ellipse(0, -18, 23, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

  } else if (ch.id === 'penguin') {
    ctx.fillStyle = ch.colors.body;
    ctx.beginPath();
    ctx.ellipse(0, -18, 22, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Yellow goggle strap around back of head!
    ctx.fillStyle = '#ffd43b';
    roundRectPath(ctx, -22, -24, 44, 7, 3.5);
    ctx.fill();
    ctx.stroke();

  } else if (ch.id === 'hippo') {
    ctx.fillStyle = ch.colors.bodyDark;
    [-17, 17].forEach(ex => {
      ctx.beginPath();
      ctx.arc(ex, -33, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.fillStyle = ch.colors.body;
    ctx.beginPath();
    ctx.ellipse(0, -18, 23, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Daisy flower crown visible from behind!
    [-10, 0, 10].forEach((fx, idx) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fx, -35 + (idx === 1 ? -2 : 0), 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.arc(fx, -35 + (idx === 1 ? -2 : 0), 2.2, 0, Math.PI * 2);
      ctx.fill();
    });

  } else if (ch.id === 'frog') {
    ctx.fillStyle = ch.colors.body;
    ctx.beginPath();
    ctx.ellipse(0, -16, 23, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    [-13, 13].forEach(ex => {
      ctx.beginPath();
      ctx.arc(ex, -30, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    // Straw Captain Hat
    ctx.fillStyle = '#ffd43b';
    ctx.beginPath();
    ctx.ellipse(0, -35, 19, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -36, 11, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    // Red hat ribbon
    ctx.strokeStyle = '#fa5252';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, -36);
    ctx.lineTo(10, -36);
    ctx.stroke();
  }

  // Dizzy spinning stars if stunned!
  if (p.stunTimer > 0) {
    for (let s = 0; s < 3; s++) {
      const ang = time * 8 + (s * Math.PI * 2) / 3;
      const sx2 = Math.cos(ang) * 22;
      const sy2 = -46 + Math.sin(ang) * 6;
      ctx.fillStyle = '#ffd43b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx2, sy2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore(); // end upper torso

  // Active Rainbow Bubble Shield Sphere!
  if (p.hasShield) {
    ctx.save();
    const pulse = 1 + Math.sin(time * 6) * 0.03;
    ctx.scale(pulse, pulse);
    const bGrad = ctx.createRadialGradient(-14, -18, 8, 0, -4, 54);
    bGrad.addColorStop(0, 'rgba(255,255,255,0.45)');
    bGrad.addColorStop(0.65, 'rgba(116, 192, 252, 0.22)');
    bGrad.addColorStop(0.9, 'rgba(247, 131, 172, 0.42)');
    bGrad.addColorStop(1, 'rgba(255, 255, 255, 0.75)');
    ctx.fillStyle = bGrad;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, -4, 53, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Floating P1 / P2 Badge when viewing rival boat in 3D space!
  if (isOpponent) {
    ctx.save();
    ctx.rotate(-(steerRoll + hitWobble)); // Keep tag upright
    const tagBg = p.id === 0 ? '#ff6b6b' : '#339af0';
    const label = p.id === 0 ? '1P' : '2P';
    ctx.fillStyle = tagBg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRectPath(ctx, -20, -76, 40, 22, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '900 13px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, -65);
    ctx.restore();
  }

  ctx.restore();
}

/* ==========================================================================
   3. 3D RIVER OBSTACLES, BOOST PADS, ITEMS & SCENERY PROPS
   ========================================================================== */
const WorldModels = {
  drawEntity(ctx, ent, sx, sy, scale, time) {
    if (scale <= 0.03) return;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    switch (ent.type) {
      case 'rock': {
        // White foam ring crashing at base
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.beginPath();
        ctx.ellipse(0, 12, 46 + Math.sin(time * 7 + ent.z) * 3, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        // Chunky 3D Cel-Shaded Boulder
        ctx.fillStyle = '#868e96';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(-38, 12);
        ctx.lineTo(-32, -18);
        ctx.lineTo(-10, -34);
        ctx.lineTo(18, -30);
        ctx.lineTo(36, -10);
        ctx.lineTo(40, 12);
        ctx.quadraticCurveTo(0, 20, -38, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Shadow facet
        ctx.fillStyle = '#495057';
        ctx.beginPath();
        ctx.moveTo(8, -31);
        ctx.lineTo(18, -30);
        ctx.lineTo(36, -10);
        ctx.lineTo(38, 11);
        ctx.lineTo(6, 15);
        ctx.closePath();
        ctx.fill();

        // Lush Moss Cap on top
        ctx.fillStyle = '#69db7c';
        ctx.beginPath();
        ctx.moveTo(-26, -16);
        ctx.quadraticCurveTo(-10, -38, 18, -28);
        ctx.quadraticCurveTo(22, -14, 6, -14);
        ctx.quadraticCurveTo(-10, -8, -26, -16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'log': {
        const bob = Math.sin(time * 4 + ent.z) * 3;
        ctx.translate(0, bob);
        // Water ripple
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath();
        ctx.ellipse(0, 11, 66, 11, 0, 0, Math.PI * 2);
        ctx.fill();

        // Wide Floating Driftwood Trunk
        ctx.fillStyle = '#9c6644';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.6;
        roundRectPath(ctx, -60, -14, 120, 25, 12);
        ctx.fill();
        ctx.stroke();

        // Wood grain lines
        ctx.strokeStyle = '#6f4518';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-40, -4);
        ctx.lineTo(30, -4);
        ctx.moveTo(-25, 4);
        ctx.lineTo(42, 4);
        ctx.stroke();

        // Cut wood ring end
        ctx.fillStyle = '#ddb892';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(56, -1.5, 8, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Little green leaf sprout on log
        ctx.fillStyle = '#51cf66';
        ctx.beginPath();
        ctx.ellipse(-12, -21, 9, 5, -0.5, 0, Math.PI * 2);
        ctx.ellipse(-2, -22, 8, 4.5, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'duck': {
        // Bouncy Giant Rubber Duck Buoy!
        const bounce = Math.abs(Math.sin(time * 5 + ent.z)) * -5;
        ctx.translate(0, bounce);

        // Red-white life-ring float base
        ctx.fillStyle = '#ff6b6b';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(0, 8, 36, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Yellow Duck Body & Head
        ctx.fillStyle = '#ffd43b';
        ctx.beginPath();
        ctx.ellipse(0, -4, 25, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, -24, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Orange duck bill & cute eyes
        ctx.fillStyle = '#ff922b';
        ctx.beginPath();
        ctx.ellipse(0, -21, 9, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(-6, -27, 2.5, 0, Math.PI * 2);
        ctx.arc(6, -27, 2.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'whirlpool': {
        // Flat 3D perspective spinning vortex on the water!
        ctx.save();
        ctx.scale(1, 0.34);
        ctx.rotate(time * 5.5);
        const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, 64);
        grad.addColorStop(0, '#0b3954');
        grad.addColorStop(0.45, '#15aabf');
        grad.addColorStop(0.85, '#99e9f2');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, 64, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 5;
        for (let a = 0; a < 3; a++) {
          ctx.save();
          ctx.rotate((a * Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.arc(12, 0, 34, 0, Math.PI * 1.15);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
        break;
      }

      case 'pad': {
        // Glowing Aqua Speed Boost Pad / Splash Ramp on water!
        ctx.save();
        ctx.fillStyle = 'rgba(255, 212, 59, 0.92)';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-46, 12);
        ctx.lineTo(-34, -10);
        ctx.lineTo(34, -10);
        ctx.lineTo(46, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Animated glowing cyan/white chevrons >>> pointing forward
        const pulse = Math.floor(time * 10) % 3;
        for (let c = 0; c < 3; c++) {
          ctx.strokeStyle = c === pulse ? '#ffffff' : '#ff6b6b';
          ctx.lineWidth = 4.5;
          const cy = 6 - c * 6;
          const cw = 26 - c * 4;
          ctx.beginPath();
          ctx.moveTo(-cw, cy + 3);
          ctx.lineTo(0, cy - 3);
          ctx.lineTo(cw, cy + 3);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }

      case 'turbo': {
        // Floating Turbo Rocket Power-up!
        const hover = Math.sin(time * 6 + ent.z) * 7 - 16;
        ctx.translate(0, hover);

        // Glowing golden halo
        ctx.fillStyle = 'rgba(255, 212, 59, 0.36)';
        ctx.beginPath();
        ctx.arc(0, 0, 34 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(Math.sin(time * 4) * 0.15);
        // Rocket fins
        ctx.fillStyle = '#fa5252';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-20, 14);
        ctx.lineTo(0, -4);
        ctx.lineTo(20, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Rocket body
        ctx.fillStyle = '#ffd43b';
        ctx.beginPath();
        ctx.ellipse(0, -2, 13, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Red nose cone
        ctx.fillStyle = '#ff6b6b';
        ctx.beginPath();
        ctx.arc(0, -14, 11, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Window
        ctx.fillStyle = '#74c0fc';
        ctx.beginPath();
        ctx.arc(0, -3, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'shield': {
        // Floating Rainbow Bubble Shield Orb
        const hover = Math.sin(time * 5.5 + ent.z) * 6 - 16;
        ctx.translate(0, hover);

        const grad = ctx.createRadialGradient(-8, -8, 3, 0, 0, 26);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.5, '#74c0fc');
        grad.addColorStop(1, '#f783ac');
        ctx.fillStyle = grad;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Cute heart/shield icon inside
        ctx.fillStyle = '#fff';
        ctx.font = '900 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🛡️', 0, 1);
        break;
      }

      case 'orange': {
        // Collectible Golden Yuzu Tangerine!
        const hover = Math.sin(time * 6.5 + ent.z) * 5 - 12;
        ctx.translate(0, hover);
        drawTangerine(ctx, 0, 0, 15, Math.sin(time * 4 + ent.z) * 0.15);
        break;
      }
    }

    ctx.restore();
  },

  drawBankProp(ctx, prop, sx, sy, scale, time) {
    if (scale <= 0.03) return;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;

    if (prop.kind === 'pine') {
      // Cute Cartoon Layered Pine Tree
      ctx.fillStyle = '#8c5319';
      ctx.lineWidth = 3.5;
      roundRectPath(ctx, -10, -22, 20, 26, 4);
      ctx.fill();
      ctx.stroke();

      const greens = ['#2f9e44', '#40c057', '#69db7c'];
      [0, 1, 2].forEach(layer => {
        ctx.fillStyle = greens[layer];
        const y0 = -18 - layer * 24;
        const w = 44 - layer * 9;
        ctx.beginPath();
        ctx.moveTo(-w, y0);
        ctx.lineTo(0, y0 - 38);
        ctx.lineTo(w, y0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
    } else if (prop.kind === 'sakura') {
      // Cute Pink Cherry Blossom Tree
      ctx.fillStyle = '#8c5319';
      ctx.lineWidth = 3.5;
      roundRectPath(ctx, -9, -32, 18, 36, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#faa2c1';
      [[-20, -48, 24], [20, -46, 23], [0, -64, 28]].forEach(([bx, by, br]) => {
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    } else if (prop.kind === 'flag') {
      // Cheering Capybara Spectator Flag Banner!
      ctx.strokeStyle = '#8c5319';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.lineTo(0, -62);
      ctx.stroke();

      const wave = Math.sin(time * 7 + prop.z) * 4;
      ctx.fillStyle = prop.color || '#ff922b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -60);
      ctx.lineTo(38, -50 + wave);
      ctx.lineTo(0, -38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (prop.kind === 'cliff') {
      ctx.fillStyle = '#adb5bd';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-45, 4);
      ctx.lineTo(-28, -68);
      ctx.lineTo(15, -78);
      ctx.lineTo(46, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#74c69d';
      ctx.beginPath();
      ctx.ellipse(-6, -73, 24, 9, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }
};

window.CHARACTERS = CHARACTERS;
window.drawCharacterFront = drawCharacterFront;
window.drawRacerRear3D = drawRacerRear3D;
window.WorldModels = WorldModels;
