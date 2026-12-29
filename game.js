/* ==========================================================================
   《水豚激流大競速》 Core 2-Player Split-Screen 3D River Racing Engine
   ========================================================================== */

(function () {
  const RIVER_HALF_WIDTH = 7.6; // World meters from center to bank
  const SEG_LEN = 3.0;          // 3m per river segment
  const DRAW_SEGS = 68;         // 204m draw distance

  // Game configuration state
  const state = {
    screen: 'title', // 'title' | 'select' | 'countdown' | 'race' | 'result'
    mode: '2p',      // '2p' (Simultaneous 2-Player) | 'ai' (1P vs Cute Bot) | 'online' (Link Room 2-Player)
    onlineRoom: null,
    onlineRole: 'p1', // 'p1' (Host) | 'p2' (Guest opening shared link)
    shareBaseUrl: window.location.origin && window.location.origin !== 'null'
      ? window.location.origin + window.location.pathname
      : window.location.href.split('?')[0],
    trackLength: 1200,
    paused: false,
    time: 0,
    raceTime: 0,
    countdownVal: 3,
    trackSeed: 12345,
    raceStartedForSeed: 0,
    entities: [],
    bankProps: [],
    confetti: [],
    players: [
      createPlayer(0, 0), // 1P defaults to Capybara!
      createPlayer(1, 1)  // 2P defaults to Shiba (can also choose Capybara!)
    ]
  };

  function createPlayer(id, defaultCharIdx) {
    return {
      id,
      charIdx: defaultCharIdx,
      ready: false,
      x: id === 0 ? -2.2 : 2.2,
      z: 0,
      vx: 0,
      speed: 0,
      jumpY: 0,
      jumpVy: 0,
      leftPressed: false,
      rightPressed: false,
      steerInput: 0,
      steerVisual: 0,
      oranges: 0,
      totalOranges: 0,
      boostsUsed: 0,
      hitsTaken: 0,
      topSpeedKmh: 0,
      hasShield: false,
      boostTimer: 0,
      feverTimer: 0,
      stunTimer: 0,
      invulnTimer: 0,
      padBoostTimer: 0,
      slipstream: false,
      finished: false,
      finishTime: 0,
      rank: id + 1,
      bannerText: '',
      bannerTimer: 0,
      particles: [],
      hitCooldownSet: new Set()
    };
  }

  /* ================= TRACK CURVE & PROCEDURAL RIVER COURSE ================= */
  function trackCurveX(z) {
    const s = (state.trackSeed % 97) * 0.1;
    return Math.sin(z * 0.011 + s) * 16.5 + Math.sin(z * 0.026 + s * 2) * 7.2;
  }

  function trackElevationY(z) {
    // Gentle rolling downhill river rapids feel
    return Math.sin(z * 0.017) * 2.4 + Math.cos(z * 0.035) * 1.1;
  }

  function seededRandom(seed) {
    let x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  }

  function buildRiverCourse(explicitSeed) {
    state.trackSeed = explicitSeed || (Math.floor(Math.random() * 90000) + 10000);
    state.entities = [];
    state.bankProps = [];

    let rngIdx = 1;
    const rand = () => seededRandom(state.trackSeed + (rngIdx++ * 17.31));

    // Populate river entities from z = 38m up to trackLength - 28m
    for (let z = 40; z < state.trackLength - 26; z += 13) {
      const r = rand();
      const progress = z / state.trackLength;

      // Obstacle pattern: always leaves clear dodge lanes left/right!
      if (r < 0.72) {
        const obstacleCount = (rand() < 0.35 + progress * 0.25) ? 2 : 1;
        const usedLanes = [];
        for (let k = 0; k < obstacleCount; k++) {
          let lane = Math.floor(rand() * 5) - 2; // -2, -1, 0, 1, 2
          if (usedLanes.includes(lane)) lane = (lane + 2) > 2 ? lane - 3 : lane + 2;
          usedLanes.push(lane);

          const ox = lane * 2.65 + (rand() - 0.5) * 0.7;
          const kindRoll = rand();
          let type = 'rock';
          let halfW = 0.92;
          let driftSpeed = 0;

          if (kindRoll < 0.42) {
            type = 'rock';
            halfW = 0.92;
          } else if (kindRoll < 0.67) {
            type = 'log';
            halfW = 1.35;
            driftSpeed = (rand() < 0.5 ? -1 : 1) * (0.9 + rand() * 0.8);
          } else if (kindRoll < 0.85) {
            type = 'duck';
            halfW = 0.88;
          } else {
            type = 'whirlpool';
            halfW = 1.25;
          }

          state.entities.push({
            id: state.entities.length + 1,
            z: z + (k * 3.5),
            baseX: Math.max(-5.6, Math.min(5.6, ox)),
            x: Math.max(-5.6, Math.min(5.6, ox)),
            type,
            halfW,
            driftSpeed,
            respawnAt: 0
          });
        }
      }

      // Power-ups, Speed Pads & Yuzu Oranges!
      const itemRoll = rand();
      if (itemRoll < 0.30) {
        // String of 3 Golden Yuzu Oranges in a curve
        const baseLane = (Math.floor(rand() * 5) - 2) * 2.3;
        for (let o = 0; o < 3; o++) {
          state.entities.push({
            id: state.entities.length + 1,
            z: z + 4 + o * 3.2,
            baseX: Math.max(-5.8, Math.min(5.8, baseLane + (o - 1) * 0.5)),
            x: Math.max(-5.8, Math.min(5.8, baseLane + (o - 1) * 0.5)),
            type: 'orange',
            halfW: 1.05,
            driftSpeed: 0,
            respawnAt: 0
          });
        }
      } else if (itemRoll < 0.52) {
        // Glowing Aqua Speed Pad on water!
        const px = (Math.floor(rand() * 3) - 1) * 3.4;
        state.entities.push({
          id: state.entities.length + 1,
          z: z + 6,
          baseX: px,
          x: px,
          type: 'pad',
          halfW: 1.3,
          driftSpeed: 0,
          respawnAt: 0
        });
      } else if (itemRoll < 0.68) {
        // Turbo Rocket Item!
        const tx = (rand() - 0.5) * 10.2;
        state.entities.push({
          id: state.entities.length + 1,
          z: z + 6.5,
          baseX: tx,
          x: tx,
          type: 'turbo',
          halfW: 1.1,
          driftSpeed: 0,
          respawnAt: 0
        });
      } else if (itemRoll < 0.79) {
        // Rainbow Bubble Shield!
        const sx = (rand() - 0.5) * 10.2;
        state.entities.push({
          id: state.entities.length + 1,
          z: z + 6.5,
          baseX: sx,
          x: sx,
          type: 'shield',
          halfW: 1.1,
          driftSpeed: 0,
          respawnAt: 0
        });
      }
    }

    // Populate lush Cartoon Riverbank Trees, Sakura, Cliffs & Flags
    const flagColors = ['#ff6b6b', '#ffd43b', '#339af0', '#51cf66', '#ff922b'];
    for (let z = 6; z < state.trackLength + 60; z += 7.5) {
      [-1, 1].forEach(side => {
        const pr = rand();
        let kind = 'pine';
        if (pr < 0.45) kind = 'pine';
        else if (pr < 0.72) kind = 'sakura';
        else if (pr < 0.88) kind = 'cliff';
        else kind = 'flag';

        const offset = RIVER_HALF_WIDTH + 2.2 + rand() * 4.5;
        state.bankProps.push({
          z,
          side,
          offset: side * offset,
          kind,
          color: flagColors[Math.floor(rand() * flagColors.length)]
        });
      });
    }
  }

  /* ================= PLAYER PHYSICS, BUTTON STEERING & ITEMS ================= */
  function showBanner(p, text) {
    p.bannerText = text;
    p.bannerTimer = 1.35;
    const el = document.getElementById(`banner-p${p.id + 1}`);
    if (el) {
      el.textContent = text;
      el.classList.add('visible');
    }
  }

  function spawnSplashParticles(p, color, count = 10) {
    for (let i = 0; i < count; i++) {
      p.particles.push({
        ox: (Math.random() - 0.5) * 50,
        oy: 10 + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 140,
        vy: -60 - Math.random() * 110,
        r: 4 + Math.random() * 5,
        color,
        life: 0.45 + Math.random() * 0.25
      });
    }
  }

  function updateAIControl(bot, dt) {
    // Smart & fair AI opponent if user chooses 1P vs Bot practice mode
    let targetX = 0;
    let bestScore = -999;
    const candidates = [-5.0, -2.5, 0, 2.5, 5.0];

    for (const cx of candidates) {
      let score = -Math.abs(cx - bot.x) * 0.25;
      for (const ent of state.entities) {
        const dz = ent.z - bot.z;
        if (dz < 1 || dz > 42) continue;
        if (ent.respawnAt > state.time) continue;
        const distLat = Math.abs(ent.x - cx);
        if (ent.type === 'rock' || ent.type === 'log' || ent.type === 'whirlpool' || ent.type === 'duck') {
          if (distLat < ent.halfW + 1.2) {
            score -= (48 - dz) * 1.4;
          }
        } else if (ent.type === 'turbo' || ent.type === 'pad' || ent.type === 'orange' || ent.type === 'shield') {
          if (distLat < 1.5) {
            score += (42 - dz) * 0.55;
          }
        }
      }
      if (score > bestScore) {
        bestScore = score;
        targetX = cx;
      }
    }

    const diff = targetX - bot.x;
    bot.leftPressed = diff < -0.45;
    bot.rightPressed = diff > 0.45;
  }

  function updatePlayer(p, rival, dt) {
    const ch = window.CHARACTERS[p.charIdx];

    if (p.bannerTimer > 0) {
      p.bannerTimer -= dt;
      if (p.bannerTimer <= 0) {
        const el = document.getElementById(`banner-p${p.id + 1}`);
        if (el) el.classList.remove('visible');
      }
    }

    // Update splash particles
    for (let i = p.particles.length - 1; i >= 0; i--) {
      const pt = p.particles[i];
      pt.ox += pt.vx * dt;
      pt.oy += pt.vy * dt;
      pt.vy += 290 * dt;
      pt.life -= dt;
      if (pt.life <= 0) p.particles.splice(i, 1);
    }

    if (p.finished) {
      // Gentle coast after crossing finish line
      p.speed = Math.max(10, p.speed - 22 * dt);
      p.z += p.speed * dt;
      p.steerVisual += (0 - p.steerVisual) * 6 * dt;
      return;
    }

    if (p.id === 1 && state.mode === 'ai') {
      updateAIControl(p, dt);
    }

    // Timers
    if (p.boostTimer > 0) p.boostTimer = Math.max(0, p.boostTimer - dt);
    if (p.feverTimer > 0) p.feverTimer = Math.max(0, p.feverTimer - dt);
    if (p.padBoostTimer > 0) p.padBoostTimer = Math.max(0, p.padBoostTimer - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt * ch.phys.hitRecoverMul);

    // Left / Right Button Steering Input
    const rawSteer = (p.rightPressed ? 1 : 0) - (p.leftPressed ? 1 : 0);
    p.steerInput = rawSteer;
    p.steerVisual += (rawSteer - p.steerVisual) * Math.min(1, 11 * dt);

    const steerMaxSpeed = 11.8 * ch.phys.steerMul;
    if (rawSteer !== 0) {
      p.vx += rawSteer * 46 * ch.phys.steerMul * dt;
      if (Math.abs(p.vx) > steerMaxSpeed) p.vx = Math.sign(p.vx) * steerMaxSpeed;
    } else {
      p.vx *= Math.pow(0.0015, dt); // Crisp responsive stop when button released!
    }

    // Gentle outward centrifugal drift on sharp river bends adds authentic rapid feel!
    const curveSlope = (trackCurveX(p.z + 4) - trackCurveX(p.z)) / 4;
    const riverPush = -curveSlope * 1.15;

    p.x += (p.vx + riverPush) * dt;

    // Keep within foamy riverbanks cleanly
    const maxBankX = RIVER_HALF_WIDTH - 1.15;
    if (p.x < -maxBankX) {
      p.x = -maxBankX;
      p.vx = Math.max(0, p.vx);
    } else if (p.x > maxBankX) {
      p.x = maxBankX;
      p.vx = Math.min(0, p.vx);
    }

    // Jump physics (over splash ramps!)
    if (p.jumpY > 0 || p.jumpVy > 0) {
      p.jumpY += p.jumpVy * dt;
      p.jumpVy -= 9.5 * dt;
      if (p.jumpY <= 0) {
        p.jumpY = 0;
        p.jumpVy = 0;
        spawnSplashParticles(p, '#e3fafc', 8);
      }
    }

    // Slipstream Wake Drafting behind leader!
    const dzBehind = rival.z - p.z;
    p.slipstream = !rival.finished && dzBehind > 3.5 && dzBehind < 21 && Math.abs(rival.x - p.x) < 2.1;

    // Target Speed Calculation (Pure fun competitive pacing!)
    let targetSpeed = 32.5 * ch.phys.maxSpeedMul;
    if (p.slipstream) targetSpeed += 4.2;
    if (p.padBoostTimer > 0) targetSpeed += 12.5;
    if (p.boostTimer > 0) targetSpeed += 17.5;
    if (p.feverTimer > 0) targetSpeed += 19.5;
    if (p.stunTimer > 0) targetSpeed = 13.5;

    const accel = (targetSpeed > p.speed) ? 26 : 19;
    p.speed += (targetSpeed - p.speed) * Math.min(1, accel * dt);

    const kmh = Math.round(p.speed * 2.4);
    if (kmh > p.topSpeedKmh) p.topSpeedKmh = kmh;

    const prevZ = p.z;
    p.z += p.speed * dt;

    // Boat-to-Boat playful side bump when side-by-side!
    if (!rival.finished && Math.abs(p.z - rival.z) < 2.1 && Math.abs(p.x - rival.x) < 1.55) {
      const pushDir = p.x <= rival.x ? -1 : 1;
      p.x += pushDir * 0.35;
      rival.x -= pushDir * 0.35;
      p.vx = pushDir * 5.5;
      rival.vx = -pushDir * 5.5;
      window.soundFX.playBounce();
      spawnSplashParticles(p, '#ffffff', 6);
    }

    // Check Finish Line!
    if (p.z >= state.trackLength && !p.finished) {
      p.finished = true;
      p.finishTime = state.raceTime;
      const otherFinished = rival.finished;
      p.rank = otherFinished ? 2 : 1;
      showBanner(p, p.rank === 1 ? '🏆 第一名衝線！' : '🏁 完成比賽！');
      window.soundFX.playWin();
      if (otherFinished || state.mode === 'ai') {
        // Give brief 1.1s celebration before showing Podium (or finish rival shortly)
        setTimeout(checkFinishTransition, 950);
      } else {
        setTimeout(checkFinishTransition, 2600);
      }
    }

    // Check River Entities (Obstacles & Power-ups!)
    const isUnstoppable = p.boostTimer > 0 || p.feverTimer > 0;
    for (const ent of state.entities) {
      if (ent.respawnAt > state.time) continue;
      if (ent.z < prevZ - 1.4 || ent.z > p.z + 1.4) continue;
      if (p.hitCooldownSet.has(ent.id)) continue;

      const latDist = Math.abs(p.x - ent.x);
      const hitThreshold = ent.halfW + 0.72;
      if (latDist > hitThreshold) continue;

      // Jump clears low logs and rocks!
      if (p.jumpY > 0.45 && (ent.type === 'rock' || ent.type === 'log' || ent.type === 'whirlpool')) {
        continue;
      }

      if (ent.type === 'orange') {
        ent.respawnAt = state.time + 0.9; // Respawns quickly so trailing boat also gets fun!
        p.hitCooldownSet.add(ent.id);
        p.totalOranges++;
        p.oranges++;
        p.speed = Math.min(p.speed + 1.8, 60);
        window.soundFX.playOrange();
        spawnSplashParticles(p, '#ffa94d', 7);

        if (p.oranges >= 5) {
          p.oranges = 0;
          p.feverTimer = 3.2 * ch.phys.boostDurMul;
          p.boostsUsed++;
          window.soundFX.playBoost();
          showBanner(p, '🍊 蜜柑 FEVER 全速衝刺！');
          spawnSplashParticles(p, '#ffd43b', 16);
        }
      } else if (ent.type === 'turbo') {
        ent.respawnAt = state.time + 1.1;
        p.hitCooldownSet.add(ent.id);
        p.boostTimer = 2.8 * ch.phys.boostDurMul;
        p.boostsUsed++;
        window.soundFX.playBoost();
        showBanner(p, '🚀 渦輪火箭加速！無敵衝撞！');
        spawnSplashParticles(p, '#ff6b6b', 16);
      } else if (ent.type === 'pad') {
        p.hitCooldownSet.add(ent.id);
        p.padBoostTimer = 1.45 * ch.phys.boostDurMul;
        p.jumpVy = 3.6; // Cute splash hop!
        p.boostsUsed++;
        window.soundFX.playBoost();
        showBanner(p, '⚡ 順流加速水環！');
        spawnSplashParticles(p, '#74c0fc', 12);
      } else if (ent.type === 'shield') {
        ent.respawnAt = state.time + 1.1;
        p.hitCooldownSet.add(ent.id);
        p.hasShield = true;
        window.soundFX.playShield();
        showBanner(p, '🛡️ 獲得彩虹泡泡護盾！');
        spawnSplashParticles(p, '#f783ac', 12);
      } else if (ent.type === 'duck') {
        // Bouncy Rubber Duck Buoy: bounces sideways playfully!
        p.hitCooldownSet.add(ent.id);
        const bounceDir = p.x >= ent.x ? 1 : -1;
        p.vx = bounceDir * 12.5;
        p.speed = Math.max(20, p.speed * 0.86);
        window.soundFX.playBounce();
        showBanner(p, '🦆 彈跳鴨鴨！噗啾！');
        spawnSplashParticles(p, '#ffd43b', 10);
      } else {
        // Obstacles: rock, log, whirlpool
        p.hitCooldownSet.add(ent.id);
        if (isUnstoppable) {
          // Smash right through while boosting!
          ent.respawnAt = state.time + 1.5;
          window.soundFX.playBounce();
          showBanner(p, '💥 無敵衝破障礙！');
          spawnSplashParticles(p, '#ffd43b', 14);
        } else if (p.hasShield) {
          p.hasShield = false;
          p.invulnTimer = 0.8;
          window.soundFX.playShieldPop();
          showBanner(p, '🫧 泡泡護盾抵擋撞擊！');
          spawnSplashParticles(p, '#74c0fc', 14);
        } else if (p.invulnTimer <= 0) {
          p.hitsTaken++;
          p.stunTimer = ent.type === 'whirlpool' ? 0.85 : 0.95;
          p.invulnTimer = 1.1;
          p.speed = Math.max(11, p.speed * 0.42);
          p.vx = (p.x >= ent.x ? 1 : -1) * 7.5;
          window.soundFX.playHit();
          const msg = ent.type === 'whirlpool'
            ? '🌀 捲入漩渦減速！'
            : (ent.type === 'log' ? '🪵 撞到漂流木！' : '🪨 撞到青苔巨石！');
          showBanner(p, msg);
          spawnSplashParticles(p, '#ffffff', 14);
        }
      }
    }
  }

  function checkFinishTransition() {
    if (state.screen !== 'race') return;
    const [p1, p2] = state.players;
    if (!p1.finished && !p2.finished) return;

    // If one player finished and timer elapsed, conclude race cleanly!
    if (!p1.finished) {
      p1.finished = true;
      p1.rank = 2;
      p1.finishTime = state.raceTime + (state.trackLength - p1.z) / Math.max(20, p1.speed);
    }
    if (!p2.finished) {
      p2.finished = true;
      p2.rank = 2;
      p2.finishTime = state.raceTime + (state.trackLength - p2.z) / Math.max(20, p2.speed);
    }
    openResultScreen();
  }

  /* ================= 3D PERSPECTIVE SPLIT-SCREEN RENDERER ================= */
  const raceCanvas = document.getElementById('race-canvas');
  const raceCtx = raceCanvas.getContext('2d');

  function resizeCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    raceCanvas.width = Math.floor(window.innerWidth * dpr);
    raceCanvas.height = Math.floor(window.innerHeight * dpr);
    raceCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const bgC = document.getElementById('menu-bg-canvas');
    if (bgC) {
      bgC.width = Math.floor(window.innerWidth * dpr);
      bgC.height = Math.floor(window.innerHeight * dpr);
      bgC.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  window.addEventListener('resize', resizeCanvases);

  function projectPoint(wx, wy, wz, camX, camY, camZ, vpCenterX, horizonY, fov) {
    const dz = wz - camZ;
    if (dz <= 0.4) return null;
    const scale = fov / dz;
    return {
      x: vpCenterX + (wx - camX) * scale,
      y: horizonY - (wy - camY) * scale,
      scale
    };
  }

  function renderFinishArch3D(ctx, zArch, camX, camY, camZ, vpCenterX, horizonY, fov, time) {
    const dz = zArch - camZ;
    if (dz <= 1.0 || dz > DRAW_SEGS * SEG_LEN) return;
    const cx = trackCurveX(zArch);
    const cy = trackElevationY(zArch);

    const leftBase = projectPoint(cx - RIVER_HALF_WIDTH - 0.6, cy, zArch, camX, camY, camZ, vpCenterX, horizonY, fov);
    const rightBase = projectPoint(cx + RIVER_HALF_WIDTH + 0.6, cy, zArch, camX, camY, camZ, vpCenterX, horizonY, fov);
    const leftTop = projectPoint(cx - RIVER_HALF_WIDTH - 0.6, cy + 7.2, zArch, camX, camY, camZ, vpCenterX, horizonY, fov);
    const rightTop = projectPoint(cx + RIVER_HALF_WIDTH + 0.6, cy + 7.2, zArch, camX, camY, camZ, vpCenterX, horizonY, fov);
    if (!leftBase || !rightBase || !leftTop || !rightTop) return;

    const poleW = Math.max(3, leftBase.scale * 0.48);
    ctx.save();
    ctx.strokeStyle = '#3b2414';
    ctx.lineWidth = Math.max(2, leftBase.scale * 0.08);

    // Wooden Pillars
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(leftTop.x - poleW / 2, leftTop.y, poleW, leftBase.y - leftTop.y);
    ctx.strokeRect(leftTop.x - poleW / 2, leftTop.y, poleW, leftBase.y - leftTop.y);
    ctx.fillRect(rightTop.x - poleW / 2, rightTop.y, poleW, rightBase.y - rightTop.y);
    ctx.strokeRect(rightTop.x - poleW / 2, rightTop.y, poleW, rightBase.y - rightTop.y);

    // Top Checkered Banner
    const bannerH = Math.max(10, leftTop.scale * 1.65);
    const bannerW = rightTop.x - leftTop.x;
    const cols = 10;
    const cellW = bannerW / cols;
    for (let i = 0; i < cols; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#3b2414';
      ctx.fillRect(leftTop.x + i * cellW, leftTop.y, cellW + 0.5, bannerH * 0.5);
      ctx.fillStyle = i % 2 === 0 ? '#3b2414' : '#ffffff';
      ctx.fillRect(leftTop.x + i * cellW, leftTop.y + bannerH * 0.5, cellW + 0.5, bannerH * 0.5);
    }
    ctx.strokeRect(leftTop.x, leftTop.y, bannerW, bannerH);

    // "GOAL" Badge in center
    if (leftTop.scale > 5) {
      const midX = (leftTop.x + rightTop.x) * 0.5;
      const midY = leftTop.y + bannerH * 0.5;
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.ellipse(midX, midY, bannerH * 1.45, bannerH * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3b2414';
      ctx.font = `900 ${Math.max(10, Math.round(bannerH * 0.62))}px "Microsoft JhengHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏁 終點', midX, midY + 1);
    }
    ctx.restore();
  }

  function renderViewport(ctx, vpX, vpY, vpW, vpH, viewer, rival, time) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(vpX, vpY, vpW, vpH);
    ctx.clip();

    const vpCenterX = vpX + vpW * 0.5;
    const horizonY = vpY + vpH * 0.32;
    const fov = Math.min(vpW * 1.15, vpH * 0.78);

    const camDist = 9.4;
    const camZ = viewer.z - camDist;
    const camX = trackCurveX(viewer.z) + viewer.x * 0.56;
    const camY = trackElevationY(viewer.z) + 5.15 + viewer.jumpY * 0.9;

    // 1. Cartoon Sky & Fluffy Clouds
    const skyGrad = ctx.createLinearGradient(0, vpY, 0, horizonY + 30);
    skyGrad.addColorStop(0, '#4dabf7');
    skyGrad.addColorStop(0.65, '#a5d8ff');
    skyGrad.addColorStop(1, '#e3fafc');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(vpX, vpY, vpW, horizonY - vpY + 30);

    // Parallax Cute Fluffy Clouds
    const cloudShift = (trackCurveX(viewer.z) * 2.2 + time * 12) % 320;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    for (let c = -1; c <= 3; c++) {
      const cx = vpX + c * 220 - cloudShift * 0.5;
      const cy = vpY + 48 + (c % 2) * 24;
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.arc(cx + 22, cy - 8, 30, 0, Math.PI * 2);
      ctx.arc(cx + 48, cy, 23, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant Cartoon Pastel Mountains along Horizon
    ctx.fillStyle = '#74c69d';
    ctx.strokeStyle = '#3b2414';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(vpX - 20, horizonY + 14);
    for (let m = 0; m <= 6; m++) {
      const mx = vpX + (m / 6) * (vpW + 40) - 20;
      const peakH = 38 + Math.sin(m * 2.1 + viewer.id) * 18;
      ctx.quadraticCurveTo(mx - vpW / 12, horizonY - peakH, mx, horizonY + 8);
    }
    ctx.lineTo(vpX + vpW + 20, horizonY + 30);
    ctx.lineTo(vpX - 20, horizonY + 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Base Meadow Ground below horizon
    const grassGrad = ctx.createLinearGradient(0, horizonY, 0, vpY + vpH);
    grassGrad.addColorStop(0, '#69db7c');
    grassGrad.addColorStop(1, '#40c057');
    ctx.fillStyle = grassGrad;
    ctx.fillRect(vpX, horizonY, vpW, vpH - (horizonY - vpY));

    // 2. Render 3D Winding River Segments from Far to Near
    const baseSeg = Math.floor(camZ / SEG_LEN);
    const segProjections = [];

    for (let i = DRAW_SEGS; i >= 1; i--) {
      const zNear = (baseSeg + i) * SEG_LEN;
      const zFar = zNear + SEG_LEN;

      const xNear = trackCurveX(zNear);
      const yNear = trackElevationY(zNear);
      const xFar = trackCurveX(zFar);
      const yFar = trackElevationY(zFar);

      const pNearL = projectPoint(xNear - RIVER_HALF_WIDTH, yNear, zNear, camX, camY, camZ, vpCenterX, horizonY, fov);
      const pNearR = projectPoint(xNear + RIVER_HALF_WIDTH, yNear, zNear, camX, camY, camZ, vpCenterX, horizonY, fov);
      const pFarL = projectPoint(xFar - RIVER_HALF_WIDTH, yFar, zFar, camX, camY, camZ, vpCenterX, horizonY, fov);
      const pFarR = projectPoint(xFar + RIVER_HALF_WIDTH, yFar, zFar, camX, camY, camZ, vpCenterX, horizonY, fov);

      if (!pNearL || !pNearR || !pFarL || !pFarR) continue;

      const segIdx = baseSeg + i;
      const isAlt = segIdx % 2 === 0;

      // Lush grassy/sandy bank shoulder
      const bankNearL = projectPoint(xNear - RIVER_HALF_WIDTH - 1.5, yNear + 0.45, zNear, camX, camY, camZ, vpCenterX, horizonY, fov);
      const bankNearR = projectPoint(xNear + RIVER_HALF_WIDTH + 1.5, yNear + 0.45, zNear, camX, camY, camZ, vpCenterX, horizonY, fov);
      const bankFarL = projectPoint(xFar - RIVER_HALF_WIDTH - 1.5, yFar + 0.45, zFar, camX, camY, camZ, vpCenterX, horizonY, fov);
      const bankFarR = projectPoint(xFar + RIVER_HALF_WIDTH + 1.5, yFar + 0.45, zFar, camX, camY, camZ, vpCenterX, horizonY, fov);

      if (bankNearL && bankFarL && bankNearR && bankFarR) {
        // Left & Right meadow grass polygons outside the riverbanks (never overlaps river water!)
        ctx.fillStyle = isAlt ? '#51cf66' : '#40c057';
        ctx.beginPath();
        ctx.moveTo(vpX, bankFarL.y);
        ctx.lineTo(bankFarL.x, bankFarL.y);
        ctx.lineTo(bankNearL.x, bankNearL.y + 1.5);
        ctx.lineTo(vpX, bankNearL.y + 1.5);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(bankFarR.x, bankFarR.y);
        ctx.lineTo(vpX + vpW, bankFarR.y);
        ctx.lineTo(vpX + vpW, bankNearR.y + 1.5);
        ctx.lineTo(bankNearR.x, bankNearR.y + 1.5);
        ctx.closePath();
        ctx.fill();

        // Rocky bank bevel Left & Right
        ctx.fillStyle = isAlt ? '#d8b48a' : '#c69c6d';
        ctx.beginPath();
        ctx.moveTo(bankFarL.x, bankFarL.y);
        ctx.lineTo(pFarL.x, pFarL.y);
        ctx.lineTo(pNearL.x, pNearL.y + 1.2);
        ctx.lineTo(bankNearL.x, bankNearL.y + 1.2);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(pFarR.x, pFarR.y);
        ctx.lineTo(bankFarR.x, bankFarR.y);
        ctx.lineTo(bankNearR.x, bankNearR.y + 1.2);
        ctx.lineTo(pNearR.x, pNearR.y + 1.2);
        ctx.closePath();
        ctx.fill();
      }

      // Turbulent Aqua River Surface Quad!
      const flowShift = Math.floor(time * 9);
      const waterBand = (segIdx + flowShift) % 2 === 0;
      ctx.fillStyle = waterBand ? '#22b8cf' : '#15aabf';
      ctx.beginPath();
      ctx.moveTo(pFarL.x, pFarL.y);
      ctx.lineTo(pFarR.x, pFarR.y);
      ctx.lineTo(pNearR.x, pNearR.y + 1.2);
      ctx.lineTo(pNearL.x, pNearL.y + 1.2);
      ctx.closePath();
      ctx.fill();

      // White foaming shoreline edges
      const foamW = Math.max(1.5, pNearL.scale * 0.28);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = foamW;
      ctx.beginPath();
      ctx.moveTo(pFarL.x + foamW * 0.4, pFarL.y);
      ctx.lineTo(pNearL.x + foamW * 0.4, pNearL.y);
      ctx.moveTo(pFarR.x - foamW * 0.4, pFarR.y);
      ctx.lineTo(pNearR.x - foamW * 0.4, pNearR.y);
      ctx.stroke();

      // Animated Rapid Current Streaks rushing down the river
      if ((segIdx + flowShift) % 3 === 0) {
        ctx.strokeStyle = 'rgba(227, 250, 252, 0.65)';
        ctx.lineWidth = Math.max(1, pNearL.scale * 0.11);
        [-0.45, 0.05, 0.48].forEach((laneFrac, idx) => {
          const offset = Math.sin(segIdx * 1.7 + idx) * 0.12;
          const lf = laneFrac + offset;
          const sx1 = pFarL.x + (pFarR.x - pFarL.x) * (0.5 + lf * 0.7);
          const sy1 = pFarL.y;
          const sx2 = pNearL.x + (pNearR.x - pNearL.x) * (0.5 + lf * 0.7);
          const sy2 = pNearL.y;
          ctx.beginPath();
          ctx.moveTo(sx1, sy1);
          ctx.lineTo(sx2, sy2);
          ctx.stroke();
        });
      }

      segProjections.push({ zNear, zFar });
    }

    // 3. Collect & Depth-Sort All Visible 3D Objects (Bank Trees, Obstacles, Items, Finish Arch, Rival Boat!)
    const drawables = [];
    const maxVisZ = camZ + DRAW_SEGS * SEG_LEN;

    for (const prop of state.bankProps) {
      if (prop.z <= camZ + 1.2 || prop.z > maxVisZ) continue;
      drawables.push({ z: prop.z, kind: 'prop', obj: prop });
    }

    for (const ent of state.entities) {
      if (ent.respawnAt > time) continue;
      if (ent.z <= camZ + 1.0 || ent.z > maxVisZ) continue;
      drawables.push({ z: ent.z, kind: 'entity', obj: ent });
    }

    // Rival player's 3D boat visible right on the river!
    if (rival.z > camZ + 1.2 && rival.z <= maxVisZ) {
      drawables.push({ z: rival.z, kind: 'rival', obj: rival });
    }

    // Finish line arch
    if (state.trackLength > camZ + 1.2 && state.trackLength <= maxVisZ) {
      drawables.push({ z: state.trackLength, kind: 'finish' });
    }

    // Sort far -> near (Painter's algorithm)
    drawables.sort((a, b) => b.z - a.z);

    for (const item of drawables) {
      if (item.kind === 'finish') {
        renderFinishArch3D(ctx, state.trackLength, camX, camY, camZ, vpCenterX, horizonY, fov, time);
      } else if (item.kind === 'prop') {
        const prop = item.obj;
        const wx = trackCurveX(prop.z) + prop.offset;
        const wy = trackElevationY(prop.z) + 0.45;
        const pt = projectPoint(wx, wy, prop.z, camX, camY, camZ, vpCenterX, horizonY, fov);
        if (pt) {
          window.WorldModels.drawBankProp(ctx, prop, pt.x, pt.y, pt.scale / 44, time);
        }
      } else if (item.kind === 'entity') {
        const ent = item.obj;
        const wx = trackCurveX(ent.z) + ent.x;
        const wy = trackElevationY(ent.z);
        const pt = projectPoint(wx, wy, ent.z, camX, camY, camZ, vpCenterX, horizonY, fov);
        if (pt) {
          window.WorldModels.drawEntity(ctx, ent, pt.x, pt.y, pt.scale / 48, time);
        }
      } else if (item.kind === 'rival') {
        const wx = trackCurveX(rival.z) + rival.x;
        const wy = trackElevationY(rival.z);
        const pt = projectPoint(wx, wy, rival.z, camX, camY, camZ, vpCenterX, horizonY, fov);
        if (pt) {
          window.drawRacerRear3D(ctx, rival, pt.x, pt.y, pt.scale / 48, time, true);
        }
      }
    }

    // 4. Draw Viewer's Own 3D Character & Boat in Foreground!
    const selfWx = trackCurveX(viewer.z) + viewer.x;
    const selfWy = trackElevationY(viewer.z);
    const selfPt = projectPoint(selfWx, selfWy, viewer.z, camX, camY, camZ, vpCenterX, horizonY, fov);
    if (selfPt) {
      // Slipstream draft aura lines if riding rival's wake
      if (viewer.slipstream) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 2.5;
        for (let s = -2; s <= 2; s++) {
          ctx.beginPath();
          ctx.moveTo(selfPt.x + s * 22, selfPt.y - 35);
          ctx.lineTo(selfPt.x + s * 34, selfPt.y + 38);
          ctx.stroke();
        }
      }

      window.drawRacerRear3D(ctx, viewer, selfPt.x, selfPt.y, selfPt.scale / 48, time, false);

      // Splash / Powerup Particles around boat
      for (const ptc of viewer.particles) {
        ctx.fillStyle = ptc.color;
        ctx.globalAlpha = Math.max(0, Math.min(1, ptc.life * 2));
        ctx.beginPath();
        ctx.arc(selfPt.x + ptc.ox, selfPt.y + ptc.oy, ptc.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 5. Anime Cartoon Speed Lines Overlay when Boosting or in Fever!
    if (viewer.boostTimer > 0 || viewer.feverTimer > 0) {
      ctx.strokeStyle = viewer.feverTimer > 0
        ? 'rgba(255, 212, 59, 0.55)'
        : 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 3;
      for (let a = 0; a < 14; a++) {
        const ang = (a / 14) * Math.PI * 2 + time * 3;
        const rInner = Math.min(vpW, vpH) * 0.36;
        const rOuter = Math.max(vpW, vpH) * 0.75;
        ctx.beginPath();
        ctx.moveTo(vpCenterX + Math.cos(ang) * rInner, vpY + vpH * 0.55 + Math.sin(ang) * rInner);
        ctx.lineTo(vpCenterX + Math.cos(ang) * rOuter, vpY + vpH * 0.55 + Math.sin(ang) * rOuter);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  /* ================= HUD & LIVE RACE PROGRESS BAR UPDATES ================= */
  function updateHudDOM() {
    const [p1, p2] = state.players;
    const p1Leading = p1.finished && !p2.finished
      ? true
      : (!p1.finished && p2.finished ? false : (p1.finished && p2.finished ? p1.rank === 1 : p1.z >= p2.z));

    state.players.forEach((p, idx) => {
      const n = idx + 1;
      const isFirst = idx === 0 ? p1Leading : !p1Leading;
      const speedEl = document.getElementById(`speed-p${n}`);
      const rankEl = document.getElementById(`rank-p${n}`);
      const pipsEl = document.getElementById(`pips-p${n}`);
      const markerEl = document.getElementById(`marker-p${n}`);

      if (speedEl) {
        const kmh = Math.round(p.speed * 2.4);
        const remain = Math.max(0, Math.round(state.trackLength - p.z));
        speedEl.textContent = `${kmh} km/h · 剩 ${remain}m`;
      }

      if (rankEl) {
        rankEl.textContent = isFirst ? '👑 1st 領先' : '2nd 追擊中';
        rankEl.classList.toggle('second', !isFirst);
      }

      if (pipsEl) {
        const pips = pipsEl.children;
        const count = p.feverTimer > 0 ? 5 : p.oranges;
        for (let i = 0; i < pips.length; i++) {
          pips[i].classList.toggle('filled', i < count);
        }
      }

      if (markerEl) {
        const pct = Math.max(0, Math.min(100, (p.z / state.trackLength) * 100));
        markerEl.style.bottom = `${pct}%`;
      }
    });
  }

  /* ================= MENU BACKGROUND & CHARACTER PREVIEW LOOP ================= */
  function renderMenuBackground(time) {
    const bgC = document.getElementById('menu-bg-canvas');
    if (!bgC) return;
    const ctx = bgC.getContext('2d');
    const w = window.innerWidth;
    const h = window.innerHeight;

    ctx.clearRect(0, 0, w, h);

    // Sparkling cartoon river waves across bottom half
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#4dabf7');
    sky.addColorStop(0.5, '#99e9f2');
    sky.addColorStop(0.52, '#51cf66');
    sky.addColorStop(0.62, '#22b8cf');
    sky.addColorStop(1, '#1098ad');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Fluffy clouds
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 290 + time * 24) % (w + 260)) - 130;
      const cy = 65 + (i % 2) * 45;
      ctx.beginPath();
      ctx.arc(cx, cy, 28, 0, Math.PI * 2);
      ctx.arc(cx + 26, cy - 10, 36, 0, Math.PI * 2);
      ctx.arc(cx + 56, cy, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated River Waves & Cute Capybara floating past in background!
    for (let row = 0; row < 3; row++) {
      ctx.fillStyle = row % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(153,233,242,0.35)';
      ctx.beginPath();
      const baseY = h * 0.68 + row * 48;
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 40; x += 40) {
        const wy = baseY + Math.sin(x * 0.015 + time * (2.5 + row) + row) * 10;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }
  }

  function renderSelectPreviews(time) {
    [0, 1].forEach(idx => {
      const c = document.getElementById(`preview-p${idx + 1}`);
      if (!c) return;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      const ch = window.CHARACTERS[state.players[idx].charIdx];
      window.drawCharacterFront(ctx, ch.id, c.width * 0.5, c.height * 0.56, 1.18, time, state.players[idx].ready);
    });
  }

  function renderPodiumCanvas(time) {
    const c = document.getElementById('podium-canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    const w = c.width;
    const h = c.height;
    ctx.clearRect(0, 0, w, h);

    // Water surface at bottom
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, h - 46, w, 46);

    const [p1, p2] = state.players;
    const winner = p1.rank === 1 ? p1 : p2;
    const runnerUp = winner === p1 ? p2 : p1;

    // 1st Place Wooden Gold Podium Dock (Center-Left)
    ctx.fillStyle = '#ffd43b';
    ctx.strokeStyle = '#3b2414';
    ctx.lineWidth = 4;
    ctx.fillRect(w * 0.25 - 65, h - 64, 130, 56);
    ctx.strokeRect(w * 0.25 - 65, h - 64, 130, 56);
    ctx.fillStyle = '#3b2414';
    ctx.font = '900 18px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🏆 1st (${winner.id === 0 ? '1P' : '2P'})`, w * 0.25, h - 30);

    // 2nd Place Silver Podium Dock (Center-Right)
    ctx.fillStyle = '#e9ecef';
    ctx.fillRect(w * 0.73 - 60, h - 48, 120, 42);
    ctx.strokeRect(w * 0.73 - 60, h - 48, 120, 42);
    ctx.fillStyle = '#3b2414';
    ctx.font = '900 16px "Microsoft JhengHei", sans-serif';
    ctx.fillText(`🥈 2nd (${runnerUp.id === 0 ? '1P' : '2P'})`, w * 0.73, h - 22);

    // Draw Winner & Runner-up Characters!
    window.drawCharacterFront(ctx, window.CHARACTERS[winner.charIdx].id, w * 0.25, h - 114, 1.05, time, true);
    window.drawCharacterFront(ctx, window.CHARACTERS[runnerUp.charIdx].id, w * 0.73, h - 96, 0.92, time, false);

    // Falling Colorful Confetti!
    for (const cf of state.confetti) {
      cf.y += cf.vy * 0.016;
      cf.x += Math.sin(time * 3 + cf.phase) * 0.7;
      if (cf.y > h) cf.y = -10;
      ctx.save();
      ctx.translate(cf.x, cf.y);
      ctx.rotate(time * cf.spin);
      ctx.fillStyle = cf.color;
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    }
  }

  /* ================= SCREEN FLOW & UI BINDINGS ================= */
  function showScreen(name) {
    state.screen = name;
    document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
    const target = document.getElementById(`${name}-screen`);
    if (target) target.classList.add('active');

    const bgCanvas = document.getElementById('menu-bg-canvas');
    if (bgCanvas) {
      bgCanvas.style.display = (name === 'title' || name === 'select') ? 'block' : 'none';
    }
  }

  function updateSelectCardUI(pIdx) {
    const p = state.players[pIdx];
    const ch = window.CHARACTERS[p.charIdx];
    const n = pIdx + 1;

    document.getElementById(`char-name-p${n}`).textContent = ch.name;
    document.getElementById(`char-boat-p${n}`).textContent = `🚣 座艙：${ch.boatName}`;
    document.getElementById(`char-desc-p${n}`).textContent = ch.desc;

    document.getElementById(`stat-speed-p${n}`).style.width = `${ch.stats.speed * 10}%`;
    document.getElementById(`stat-steer-p${n}`).style.width = `${ch.stats.steer * 10}%`;
    document.getElementById(`stat-tough-p${n}`).style.width = `${ch.stats.tough * 10}%`;
    document.getElementById(`stat-boost-p${n}`).style.width = `${ch.stats.boost * 10}%`;

    const tagEl = document.getElementById(`tag-p${n}`);
    if (tagEl) {
      if (state.mode === 'online') {
        const isMe = (state.onlineRole === 'p1' && pIdx === 0) || (state.onlineRole === 'p2' && pIdx === 1);
        tagEl.textContent = isMe
          ? `✨ ${n}P 你的角色 (A/D · ◀/▶ 或畫面按鈕)`
          : `🌐 ${n}P 遠端連線好友`;
      } else if (pIdx === 1 && state.mode === 'ai') {
        tagEl.textContent = '2P 電腦選手 (AI 自動操控)';
      } else {
        tagEl.textContent = pIdx === 0
          ? '1P 玩家一 (左螢幕 · A/D 或觸控按鈕)'
          : '2P 玩家二 (右螢幕 · ◀/▶ 或觸控按鈕)';
      }
    }

    const dotsWrap = document.getElementById(`dots-p${n}`);
    if (dotsWrap) {
      Array.from(dotsWrap.children).forEach((dot, i) => {
        dot.classList.toggle('active', i === p.charIdx);
      });
    }

    const readyBtn = document.getElementById(`ready-btn-p${n}`);
    if (pIdx === 1 && state.mode === 'ai') {
      readyBtn.textContent = '🤖 電腦選手已就緒';
      readyBtn.classList.add('is-ready');
    } else if (state.mode === 'online' && ((state.onlineRole === 'p1' && pIdx === 1) || (state.onlineRole === 'p2' && pIdx === 0))) {
      if (!window.capyNet.connected) {
        readyBtn.textContent = `⏳ 等待 ${n}P 透過連結連入...`;
        readyBtn.classList.remove('is-ready');
      } else {
        readyBtn.textContent = p.ready ? `✅ 好友 ${n}P 已準備完成！` : `⏳ 等待好友 ${n}P 準備...`;
        readyBtn.classList.toggle('is-ready', p.ready);
      }
    } else {
      readyBtn.textContent = p.ready ? '✅ 已準備完成！(點擊取消)' : `🏁 ${n}P 準備完成！`;
      readyBtn.classList.toggle('is-ready', p.ready);
    }
  }

  function populateRosterDots() {
    [0, 1].forEach(pIdx => {
      const n = pIdx + 1;
      const dotsWrap = document.getElementById(`dots-p${n}`);
      dotsWrap.innerHTML = '';
      window.CHARACTERS.forEach((ch, cIdx) => {
        const btn = document.createElement('button');
        btn.className = 'roster-dot';
        btn.textContent = ch.emoji;
        btn.title = ch.name;
        btn.addEventListener('click', () => {
          if (state.mode === 'online') {
            const myIdx = state.onlineRole === 'p1' ? 0 : 1;
            if (pIdx !== myIdx) return;
          }
          state.players[pIdx].charIdx = cIdx;
          if (!(pIdx === 1 && state.mode === 'ai')) state.players[pIdx].ready = false;
          window.soundFX.playSelect();
          updateSelectCardUI(pIdx);
          sendLobbySync();
        });
        dotsWrap.appendChild(btn);
      });
    });
  }

  function cycleChar(pIdx, dir) {
    if (state.mode === 'online') {
      const myIdx = state.onlineRole === 'p1' ? 0 : 1;
      if (pIdx !== myIdx) return;
    }
    const p = state.players[pIdx];
    const len = window.CHARACTERS.length;
    p.charIdx = (p.charIdx + dir + len) % len;
    if (!(pIdx === 1 && state.mode === 'ai')) {
      p.ready = false;
    }
    window.soundFX.playSelect();
    updateSelectCardUI(pIdx);
    sendLobbySync();
  }

  function toggleReady(pIdx) {
    if (pIdx === 1 && state.mode === 'ai') return;
    if (state.mode === 'online') {
      const myIdx = state.onlineRole === 'p1' ? 0 : 1;
      if (pIdx !== myIdx) return;
    }
    const p = state.players[pIdx];
    p.ready = !p.ready;
    window.soundFX.playReady();
    updateSelectCardUI(pIdx);
    sendLobbySync();

    if (state.mode === 'online') {
      tryHostStartOnlineRace();
    } else if (state.players[0].ready && state.players[1].ready) {
      setTimeout(() => {
        if (state.players[0].ready && state.players[1].ready) {
          startRaceSequence();
        }
      }, 360);
    }
  }

  function startRaceSequence(explicitSeed) {
    buildRiverCourse(explicitSeed);

    state.players.forEach((p, idx) => {
      const savedChar = p.charIdx;
      Object.assign(p, createPlayer(idx, savedChar));
      p.netTargetX = p.x;
      p.netTargetZ = p.z;
      const ch = window.CHARACTERS[savedChar];
      const meTag = (state.mode === 'online' && ((state.onlineRole === 'p1' && idx === 0) || (state.onlineRole === 'p2' && idx === 1)))
        ? ' (你)'
        : '';
      document.getElementById(`hud-emoji-p${idx + 1}`).textContent = ch.emoji;
      document.getElementById(`hud-name-p${idx + 1}`).textContent = `${idx + 1}P · ${ch.name.split('・')[1] || ch.name}${meTag}`;
      document.getElementById(`marker-p${idx + 1}`).textContent = ch.emoji;
      const bannerEl = document.getElementById(`banner-p${idx + 1}`);
      if (bannerEl) bannerEl.classList.remove('visible');
    });

    // Configure bottom controls visibility for Local vs AI vs Online Link Mode
    const p1Controls = document.getElementById('controls-p1');
    const p2Controls = document.getElementById('controls-p2');
    const remBadge1 = document.getElementById('remote-badge-p1');
    const remBadge2 = document.getElementById('remote-badge-p2');
    remBadge1?.classList.remove('visible');
    remBadge2?.classList.remove('visible');
    if (p1Controls) { p1Controls.style.display = 'flex'; p1Controls.style.opacity = '1'; }
    if (p2Controls) { p2Controls.style.display = 'flex'; p2Controls.style.opacity = '1'; }

    if (state.mode === 'ai') {
      if (p2Controls) p2Controls.style.opacity = '0.45';
    } else if (state.mode === 'online') {
      if (state.onlineRole === 'p1') {
        if (p2Controls) p2Controls.style.display = 'none';
        remBadge2?.classList.add('visible');
        document.getElementById('p1-left-hint').textContent = 'A 或 ◀';
        document.getElementById('p1-right-hint').textContent = 'D 或 ▶';
      } else {
        if (p1Controls) p1Controls.style.display = 'none';
        remBadge1?.classList.add('visible');
        document.getElementById('p2-left-hint').textContent = 'A 或 ◀';
        document.getElementById('p2-right-hint').textContent = 'D 或 ▶';
      }
    } else {
      document.getElementById('p1-left-hint').textContent = '按鍵 A';
      document.getElementById('p1-right-hint').textContent = '按鍵 D';
      document.getElementById('p2-left-hint').textContent = '方向鍵 ◀';
      document.getElementById('p2-right-hint').textContent = '方向鍵 ▶';
    }

    state.raceTime = 0;
    showScreen('race');
    updateHudDOM();

    // 3 - 2 - 1 - GO Countdown!
    const overlay = document.getElementById('countdown-overlay');
    const bubble = document.getElementById('countdown-bubble');
    overlay.classList.add('active');
    state.screen = 'countdown';

    const steps = ['3', '2', '1', 'GO! 出發 🚣'];
    let sIdx = 0;

    function nextTick() {
      if (state.screen !== 'countdown') return;
      bubble.textContent = steps[sIdx];
      bubble.style.animation = 'none';
      void bubble.offsetWidth;
      bubble.style.animation = '';

      const isGo = sIdx === steps.length - 1;
      window.soundFX.playCountdown(isGo);

      if (isGo) {
        state.screen = 'race';
        window.soundFX.startBgm();
        setTimeout(() => overlay.classList.remove('active'), 550);
      } else {
        sIdx++;
        setTimeout(nextTick, 780);
      }
    }
    nextTick();
  }

  function openResultScreen() {
    state.screen = 'result';
    const [p1, p2] = state.players;

    // Deterministic tie-safe rank check by finishTime
    if (p1.finished && p2.finished) {
      p1.rank = p1.finishTime <= p2.finishTime ? 1 : 2;
      p2.rank = p1.rank === 1 ? 2 : 1;
    }

    const winner = p1.rank === 1 ? p1 : p2;
    const winCh = window.CHARACTERS[winner.charIdx];

    document.getElementById('winner-headline').textContent =
      `🏆 ${winner.id === 0 ? '1P 玩家一' : (state.mode === 'ai' ? '2P 電腦選手' : '2P 玩家二')} 奪得冠軍！`;
    document.getElementById('winner-sub').textContent =
      `${winCh.emoji} ${winCh.name} 駕駛「${winCh.boatName}」率先衝破激流終點線！`;

    [p1, p2].forEach((p, idx) => {
      const n = idx + 1;
      const ch = window.CHARACTERS[p.charIdx];
      document.getElementById(`res-title-p${n}`).innerHTML =
        `<span>${ch.emoji} ${n}P ${ch.name.split('・')[1]}</span><span>${p.rank === 1 ? '🥇 第一名' : '🥈 第二名'}</span>`;
      document.getElementById(`res-time-p${n}`).textContent = `${p.finishTime.toFixed(2)} 秒`;
      document.getElementById(`res-speed-p${n}`).textContent = `${p.topSpeedKmh} km/h`;
      document.getElementById(`res-orange-p${n}`).textContent = `${p.totalOranges} 顆 🍊`;
      document.getElementById(`res-boost-p${n}`).textContent = `${p.boostsUsed} 次 🚀`;
    });

    // Spawn celebration confetti
    const colors = ['#ff6b6b', '#ffd43b', '#51cf66', '#339af0', '#f783ac', '#ff922b'];
    state.confetti = Array.from({ length: 48 }, () => ({
      x: Math.random() * 520,
      y: Math.random() * 210,
      vy: 45 + Math.random() * 65,
      spin: (Math.random() - 0.5) * 6,
      phase: Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));

    showScreen('result');
  }

  /* ================= SIMULTANEOUS MULTI-TOUCH / MOUSE / KEYBOARD STEERING ================= */
  function bindSteerButton(btnId, playerIdx, dir) {
    const btn = document.getElementById(btnId);
    if (!btn) return;

    const setHeld = (val) => {
      if (playerIdx === 1 && state.mode === 'ai') return;
      const targetIdx = state.mode === 'online'
        ? (state.onlineRole === 'p1' ? 0 : 1)
        : playerIdx;
      const p = state.players[targetIdx];
      if (dir === 'left') p.leftPressed = val;
      else p.rightPressed = val;
      btn.classList.toggle('pressed', val);
      if (val && state.screen === 'race') {
        window.soundFX.playPaddle();
      }
    };

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (btn.setPointerCapture) {
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      }
      setHeld(true);
    });

    const release = (e) => {
      e.preventDefault();
      setHeld(false);
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', () => setHeld(false));
  }

  function setupInputs() {
    // 1P & 2P On-Screen Left / Right Buttons
    bindSteerButton('p1-left-btn', 0, 'left');
    bindSteerButton('p1-right-btn', 0, 'right');
    bindSteerButton('p2-left-btn', 1, 'left');
    bindSteerButton('p2-right-btn', 1, 'right');

    const syncBtnClass = (id, pressed) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('pressed', pressed);
    };

    window.addEventListener('keydown', (e) => {
      // Do not hijack keystrokes while user is typing/pasting a link in an <input>!
      const activeTag = document.activeElement && document.activeElement.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

      if (e.repeat) return;
      const code = e.code;

      if (state.screen === 'select') {
        if (state.mode === 'online') {
          const myIdx = state.onlineRole === 'p1' ? 0 : 1;
          if (code === 'KeyA' || code === 'ArrowLeft') cycleChar(myIdx, -1);
          else if (code === 'KeyD' || code === 'ArrowRight') cycleChar(myIdx, 1);
          else if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space' || code === 'Enter') toggleReady(myIdx);
          return;
        }
        if (code === 'KeyA') cycleChar(0, -1);
        else if (code === 'KeyD') cycleChar(0, 1);
        else if (code === 'KeyW' || code === 'Space') toggleReady(0);
        else if (code === 'ArrowLeft') cycleChar(1, -1);
        else if (code === 'ArrowRight') cycleChar(1, 1);
        else if (code === 'ArrowUp' || code === 'Enter') toggleReady(1);
        return;
      }

      if (code === 'KeyA') {
        const idx = (state.mode === 'online' && state.onlineRole === 'p2') ? 1 : 0;
        state.players[idx].leftPressed = true;
        syncBtnClass(idx === 0 ? 'p1-left-btn' : 'p2-left-btn', true);
        if (state.screen === 'race') window.soundFX.playPaddle();
      } else if (code === 'KeyD') {
        const idx = (state.mode === 'online' && state.onlineRole === 'p2') ? 1 : 0;
        state.players[idx].rightPressed = true;
        syncBtnClass(idx === 0 ? 'p1-right-btn' : 'p2-right-btn', true);
        if (state.screen === 'race') window.soundFX.playPaddle();
      } else if ((code === 'ArrowLeft' || code === 'KeyJ') && (state.mode === '2p' || state.mode === 'online')) {
        e.preventDefault();
        const idx = state.mode === 'online' ? (state.onlineRole === 'p1' ? 0 : 1) : 1;
        state.players[idx].leftPressed = true;
        syncBtnClass(idx === 0 ? 'p1-left-btn' : 'p2-left-btn', true);
        if (state.screen === 'race') window.soundFX.playPaddle();
      } else if ((code === 'ArrowRight' || code === 'KeyL') && (state.mode === '2p' || state.mode === 'online')) {
        e.preventDefault();
        const idx = state.mode === 'online' ? (state.onlineRole === 'p1' ? 0 : 1) : 1;
        state.players[idx].rightPressed = true;
        syncBtnClass(idx === 0 ? 'p1-right-btn' : 'p2-right-btn', true);
        if (state.screen === 'race') window.soundFX.playPaddle();
      }
    });

    window.addEventListener('keyup', (e) => {
      const activeTag = document.activeElement && document.activeElement.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

      const code = e.code;
      if (code === 'KeyA') {
        const idx = (state.mode === 'online' && state.onlineRole === 'p2') ? 1 : 0;
        state.players[idx].leftPressed = false;
        syncBtnClass(idx === 0 ? 'p1-left-btn' : 'p2-left-btn', false);
      } else if (code === 'KeyD') {
        const idx = (state.mode === 'online' && state.onlineRole === 'p2') ? 1 : 0;
        state.players[idx].rightPressed = false;
        syncBtnClass(idx === 0 ? 'p1-right-btn' : 'p2-right-btn', false);
      } else if (code === 'ArrowLeft' || code === 'KeyJ') {
        const idx = state.mode === 'online' ? (state.onlineRole === 'p1' ? 0 : 1) : 1;
        state.players[idx].leftPressed = false;
        syncBtnClass(idx === 0 ? 'p1-left-btn' : 'p2-left-btn', false);
      } else if (code === 'ArrowRight' || code === 'KeyL') {
        const idx = state.mode === 'online' ? (state.onlineRole === 'p1' ? 0 : 1) : 1;
        state.players[idx].rightPressed = false;
        syncBtnClass(idx === 0 ? 'p1-right-btn' : 'p2-right-btn', false);
      }
    });

    // Title Screen Options
    document.querySelectorAll('[data-length]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-length]').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        state.trackLength = parseInt(btn.dataset.length, 10);
        window.soundFX.playClick();
      });
    });

    document.querySelectorAll('[data-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-mode]').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        state.mode = btn.dataset.mode;
        window.soundFX.playClick();
      });
    });

    // Local Game Start Button
    document.getElementById('go-select-btn').addEventListener('click', () => {
      window.soundFX.init();
      window.soundFX.playReady();
      window.capyNet.disconnect();
      const selectedModeBtn = document.querySelector('[data-mode].selected');
      state.mode = selectedModeBtn ? selectedModeBtn.dataset.mode : '2p';
      document.getElementById('online-lobby-bar')?.classList.remove('visible');
      state.players[0].ready = false;
      state.players[1].ready = (state.mode === 'ai');
      updateSelectCardUI(0);
      updateSelectCardUI(1);
      showScreen('select');
    });

    document.getElementById('back-title-btn').addEventListener('click', () => {
      window.soundFX.playClick();
      window.soundFX.stopBgm();
      window.capyNet.disconnect();
      if (state.mode === 'online') {
        const selectedModeBtn = document.querySelector('[data-mode].selected');
        state.mode = selectedModeBtn ? selectedModeBtn.dataset.mode : '2p';
      }
      document.getElementById('online-lobby-bar')?.classList.remove('visible');
      showScreen('title');
    });

    // Character Selection Buttons
    document.getElementById('prev-p1').addEventListener('click', () => cycleChar(0, -1));
    document.getElementById('next-p1').addEventListener('click', () => cycleChar(0, 1));
    document.getElementById('ready-btn-p1').addEventListener('click', () => toggleReady(0));

    document.getElementById('prev-p2').addEventListener('click', () => cycleChar(1, -1));
    document.getElementById('next-p2').addEventListener('click', () => cycleChar(1, 1));
    document.getElementById('ready-btn-p2').addEventListener('click', () => toggleReady(1));

    // Result Screen Actions (Synced across WebRTC when in Online Mode!)
    document.getElementById('rematch-btn').addEventListener('click', () => {
      window.soundFX.playReady();
      if (state.mode === 'online') {
        const newSeed = Math.floor(Math.random() * 90000) + 10000;
        window.capyNet.send({ type: 'post_race', action: 'rematch', seed: newSeed });
        startRaceSequence(newSeed);
      } else {
        startRaceSequence();
      }
    });

    document.getElementById('change-char-btn').addEventListener('click', () => {
      window.soundFX.playClick();
      if (state.mode === 'online') {
        window.capyNet.send({ type: 'post_race', action: 'select' });
        returnToOnlineSelect();
      } else {
        state.players[0].ready = false;
        state.players[1].ready = (state.mode === 'ai');
        updateSelectCardUI(0);
        updateSelectCardUI(1);
        showScreen('select');
      }
    });

    // Top-center Sound & Home Utility Buttons
    const soundBtn = document.getElementById('mute-btn');
    soundBtn.addEventListener('click', () => {
      const muted = window.soundFX.toggleMute();
      soundBtn.textContent = muted ? '🔇 靜音' : '🔊 音效';
    });

    document.getElementById('home-btn').addEventListener('click', () => {
      window.soundFX.playClick();
      window.soundFX.stopBgm();
      window.capyNet.disconnect();
      if (state.mode === 'online') {
        const selectedModeBtn = document.querySelector('[data-mode].selected');
        state.mode = selectedModeBtn ? selectedModeBtn.dataset.mode : '2p';
      }
      document.getElementById('online-lobby-bar')?.classList.remove('visible');
      document.getElementById('countdown-overlay').classList.remove('active');
      showScreen('title');
    });

    // Online Link Creation & Paste-Link Join Controls
    const copyTextHelper = (url, btn, doneLabel) => {
      const orig = btn.textContent;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).catch(() => {});
      }
      btn.textContent = doneLabel;
      window.soundFX.playReady();
      setTimeout(() => { btn.textContent = orig; }, 1800);
    };

    const createRoomBtn = document.getElementById('create-room-btn');
    if (createRoomBtn) {
      createRoomBtn.addEventListener('click', () => {
        window.soundFX.init();
        const inviteUrl = window.capyNet.hostRoom();
        openOnlineLobby('p1', inviteUrl);
        copyTextHelper(inviteUrl, document.getElementById('copy-room-again-btn'), '✅ 已自動複製連結！');
      });
    }

    const joinLinkInput = document.getElementById('join-link-input');
    const joinLinkBtn = document.getElementById('join-link-btn');
    const joinErrorMsg = document.getElementById('join-error-msg');

    const handleJoinByLink = () => {
      window.soundFX.init();
      const val = joinLinkInput ? joinLinkInput.value : '';
      const code = window.CapyLinkNetwork.extractRoomCode(val);
      if (!code) {
        if (joinErrorMsg) {
          joinErrorMsg.textContent = '⚠️ 請貼上好友傳來的完整對戰連結（需包含 ?room=...）！';
          joinErrorMsg.classList.add('error');
        }
        window.soundFX.playHit();
        joinLinkInput?.focus();
        return;
      }
      if (joinErrorMsg) {
        joinErrorMsg.textContent = '支援直接貼上完整網址（含 ?room=...）或直接點開好友連結自動連入';
        joinErrorMsg.classList.remove('error');
      }
      window.capyNet.joinByLinkOrCode(val);
      const cleanInviteUrl = window.capyNet.getInviteUrl(code);
      openOnlineLobby('p2', cleanInviteUrl);
    };

    if (joinLinkBtn) {
      joinLinkBtn.addEventListener('click', handleJoinByLink);
    }
    if (joinLinkInput) {
      joinLinkInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleJoinByLink();
        }
      });
    }

    const copyRoomAgainBtn = document.getElementById('copy-room-again-btn');
    if (copyRoomAgainBtn) {
      copyRoomAgainBtn.addEventListener('click', () => {
        const urlBox = document.getElementById('lobby-invite-url');
        if (urlBox && urlBox.value) {
          urlBox.select();
          copyTextHelper(urlBox.value, copyRoomAgainBtn, '✅ 已複製對戰連結！');
        }
      });
    }
  }

  /* ================= SERVERLESS WEBRTC LINK CONNECTION & SYNC ================= */
  function openOnlineLobby(role, inviteUrl) {
    state.mode = 'online';
    state.onlineRole = role;
    state.players[0].ready = false;
    state.players[1].ready = false;

    const lobbyBar = document.getElementById('online-lobby-bar');
    const urlInput = document.getElementById('lobby-invite-url');
    if (lobbyBar) lobbyBar.classList.add('visible');
    if (urlInput) urlInput.value = inviteUrl;

    updateSelectCardUI(0);
    updateSelectCardUI(1);
    showScreen('select');
  }

  function returnToOnlineSelect() {
    state.players[0].ready = false;
    state.players[1].ready = false;
    document.getElementById('online-lobby-bar')?.classList.add('visible');
    updateSelectCardUI(0);
    updateSelectCardUI(1);
    showScreen('select');
    sendLobbySync();
  }

  function sendLobbySync() {
    if (state.mode !== 'online' || !window.capyNet.connected) return;
    const myIdx = state.onlineRole === 'p1' ? 0 : 1;
    const me = state.players[myIdx];
    window.capyNet.send({
      type: 'lobby',
      charIdx: me.charIdx,
      ready: me.ready,
      trackLength: state.onlineRole === 'p1' ? state.trackLength : undefined
    });
  }

  function tryHostStartOnlineRace() {
    if (state.mode !== 'online' || state.onlineRole !== 'p1') return;
    if (!window.capyNet.connected) return;
    if (state.screen !== 'select') return;
    if (state.players[0].ready && state.players[1].ready) {
      const sharedSeed = Math.floor(Math.random() * 90000) + 10000;
      window.capyNet.send({
        type: 'start_race',
        seed: sharedSeed,
        trackLength: state.trackLength,
        p1Char: state.players[0].charIdx,
        p2Char: state.players[1].charIdx
      });
      setTimeout(() => startRaceSequence(sharedSeed), 180);
    }
  }

  function initNetworking() {
    const statusTextEl = document.getElementById('online-status-text');

    window.capyNet.onStatusChange = (statusKind, text) => {
      if (statusTextEl) statusTextEl.textContent = text;
      updateSelectCardUI(0);
      updateSelectCardUI(1);
      if (statusKind === 'connected') {
        window.soundFX.playSelect();
        sendLobbySync();
        tryHostStartOnlineRace();
      }
    };

    window.capyNet.onMessage = (data) => {
      if (!data || state.mode !== 'online') return;
      const myIdx = state.onlineRole === 'p1' ? 0 : 1;
      const remIdx = myIdx === 0 ? 1 : 0;
      const me = state.players[myIdx];
      const rem = state.players[remIdx];

      if (data.type === 'lobby') {
        if (typeof data.charIdx === 'number') rem.charIdx = data.charIdx;
        if (typeof data.ready === 'boolean') rem.ready = data.ready;
        if (data.trackLength && state.onlineRole === 'p2') {
          state.trackLength = data.trackLength;
        }
        updateSelectCardUI(remIdx);
        tryHostStartOnlineRace();
      } else if (data.type === 'start_race') {
        if (data.trackLength) state.trackLength = data.trackLength;
        if (typeof data.p1Char === 'number') state.players[0].charIdx = data.p1Char;
        if (typeof data.p2Char === 'number') state.players[1].charIdx = data.p2Char;
        startRaceSequence(data.seed);
      } else if (data.type === 'race_state') {
        if (state.screen !== 'race' && state.screen !== 'countdown') return;
        rem.netTargetX = data.x;
        rem.netTargetZ = data.z;
        rem.speed = data.speed;
        rem.steerInput = data.steerInput;
        rem.steerVisual = data.steerVisual;
        rem.jumpY = data.jumpY;
        rem.boostTimer = data.boostTimer;
        rem.feverTimer = data.feverTimer;
        rem.stunTimer = data.stunTimer;
        rem.hasShield = data.hasShield;
        rem.oranges = data.oranges;
        rem.totalOranges = data.totalOranges;
        rem.boostsUsed = data.boostsUsed;
        rem.topSpeedKmh = data.topSpeedKmh;

        if (data.finished && !rem.finished) {
          rem.finished = true;
          rem.finishTime = data.finishTime;
          rem.rank = me.finished && me.finishTime <= rem.finishTime ? 2 : 1;
          showBanner(rem, rem.rank === 1 ? '🏆 對手率先衝線！' : '🏁 對手完成比賽！');
          setTimeout(checkFinishTransition, me.finished ? 700 : 2400);
        }
      } else if (data.type === 'post_race') {
        if (data.action === 'rematch' && data.seed) {
          window.soundFX.playReady();
          startRaceSequence(data.seed);
        } else if (data.action === 'select') {
          window.soundFX.playClick();
          returnToOnlineSelect();
        }
      }
    };

    // If visitor opened a shared URL (?room=XXXX) directly in their browser, pre-fill & auto-connect!
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      const joinInput = document.getElementById('join-link-input');
      if (joinInput) joinInput.value = window.location.href;
      const code = window.capyNet.joinByLinkOrCode(window.location.href);
      if (code) {
        openOnlineLobby('p2', window.capyNet.getInviteUrl(code));
      }
    }

    // High-frequency 30Hz P2P DataChannel race state broadcast
    setInterval(() => {
      if (state.mode !== 'online' || !window.capyNet.connected) return;
      if (state.screen !== 'race') return;
      const myIdx = state.onlineRole === 'p1' ? 0 : 1;
      const me = state.players[myIdx];

      window.capyNet.send({
        type: 'race_state',
        x: Number(me.x.toFixed(2)),
        z: Number(me.z.toFixed(2)),
        speed: Number(me.speed.toFixed(2)),
        steerInput: me.steerInput,
        steerVisual: Number(me.steerVisual.toFixed(2)),
        jumpY: Number(me.jumpY.toFixed(2)),
        boostTimer: Number(me.boostTimer.toFixed(2)),
        feverTimer: Number(me.feverTimer.toFixed(2)),
        stunTimer: Number(me.stunTimer.toFixed(2)),
        hasShield: me.hasShield,
        oranges: me.oranges,
        totalOranges: me.totalOranges,
        boostsUsed: me.boostsUsed,
        topSpeedKmh: me.topSpeedKmh,
        finished: me.finished,
        finishTime: Number(me.finishTime.toFixed(2))
      });
    }, 34);
  }

  /* ================= MAIN 60FPS ANIMATION LOOP ================= */
  let lastTs = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    state.time += dt;

    if (state.screen === 'title' || state.screen === 'select') {
      renderMenuBackground(state.time);
      if (state.screen === 'select') {
        renderSelectPreviews(state.time);
      }
    } else if (state.screen === 'countdown' || state.screen === 'race') {
      // Drift floating logs gently back and forth across river
      for (const ent of state.entities) {
        if (ent.driftSpeed !== 0) {
          ent.x = ent.baseX + Math.sin(state.time * ent.driftSpeed + ent.z) * 2.2;
          ent.x = Math.max(-5.8, Math.min(5.8, ent.x));
        }
      }

      if (state.screen === 'race') {
        state.raceTime += dt;
        if (state.mode === 'online') {
          const myIdx = state.onlineRole === 'p1' ? 0 : 1;
          const remIdx = myIdx === 0 ? 1 : 0;
          const rem = state.players[remIdx];
          updatePlayer(state.players[myIdx], rem, dt);

          // Smooth 60FPS remote player extrapolation + target blending
          if (!rem.finished) {
            rem.z += rem.speed * dt;
          }
          if (typeof rem.netTargetX === 'number') {
            rem.x += (rem.netTargetX - rem.x) * Math.min(1, 16 * dt);
          }
          if (typeof rem.netTargetZ === 'number') {
            const errZ = rem.netTargetZ - rem.z;
            if (Math.abs(errZ) > 25) rem.z = rem.netTargetZ;
            else rem.z += errZ * Math.min(1, 10 * dt);
          }
        } else {
          updatePlayer(state.players[0], state.players[1], dt);
          updatePlayer(state.players[1], state.players[0], dt);
        }
        updateHudDOM();
      }

      const w = window.innerWidth;
      const h = window.innerHeight;
      const halfW = w * 0.5;
      raceCtx.clearRect(0, 0, w, h);

      // Left Viewport: 1P | Right Viewport: 2P
      renderViewport(raceCtx, 0, 0, halfW, h, state.players[0], state.players[1], state.time);
      renderViewport(raceCtx, halfW, 0, halfW, h, state.players[1], state.players[0], state.time);
    } else if (state.screen === 'result') {
      renderPodiumCanvas(state.time);
    }

    requestAnimationFrame(frame);
  }

  // Boot Game!
  resizeCanvases();
  populateRosterDots();
  setupInputs();
  initNetworking();
  updateSelectCardUI(0);
  updateSelectCardUI(1);
  requestAnimationFrame(frame);

  // Expose debug/inspection hook for automated verification
  window.__capyGame = state;
})();
