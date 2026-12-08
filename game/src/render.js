// Canvas 2D renderer: dusk Jakarta skyline, floodlights, crowd, striped futsal court,
// players, ball with trail/elevation, HUD (scoreboard, stamina, hints), and overlays.
import {
  BALL_RADIUS,
  COURT,
  FONT,
  GOAL_BANNER_SECONDS,
  PALETTE,
  PLAYER_RADIUS,
  STAMINA_MAX,
  TEAM_BULAN,
  TEAM_GARUDA,
  TEAMS,
  VIEW,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

// Deterministic Jakarta-inspired skyline blocks (x, width, height, hasSpire)
const SKYLINE = [
  { x: 0, w: 58, h: 66 },
  { x: 54, w: 46, h: 94 },
  { x: 96, w: 72, h: 52 },
  { x: 164, w: 52, h: 112 },
  { x: 212, w: 66, h: 74 },
  { x: 274, w: 44, h: 124 },
  { x: 314, w: 80, h: 62 },
  { x: 390, w: 54, h: 98 },
  { x: 440, w: 68, h: 68 },
  { x: 504, w: 42, h: 118 },
  { x: 542, w: 76, h: 58 },
  { x: 616, w: 48, h: 132, spire: true },
  { x: 660, w: 74, h: 72 },
  { x: 730, w: 56, h: 108 },
  { x: 782, w: 68, h: 64 },
  { x: 846, w: 50, h: 120 },
  { x: 892, w: 78, h: 76 },
  { x: 966, w: 54, h: 102 },
  { x: 1016, w: 68, h: 60 },
  { x: 1080, w: 56, h: 114 },
  { x: 1132, w: 70, h: 82 },
  { x: 1198, w: 84, h: 96 },
];

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(window.innerWidth * ratio));
    const height = Math.max(1, Math.round(window.innerHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawSkyAndCity() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    skyGrad.addColorStop(0, PALETTE.skyTop);
    skyGrad.addColorStop(0.24, PALETTE.skyMid);
    skyGrad.addColorStop(0.48, PALETTE.skyHorizon);
    skyGrad.addColorStop(0.65, '#3b2442');
    skyGrad.addColorStop(1, '#141726');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // Subtle stars & crescent moon
    ctx.fillStyle = 'rgba(255, 245, 225, 0.55)';
    const stars = [
      [140, 32], [290, 24], [430, 44], [835, 28], [975, 42], [1120, 26], [1210, 48],
    ];
    for (const [sx, sy] of stars) {
      ctx.beginPath();
      ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe7b3';
    ctx.beginPath();
    ctx.arc(1055, 48, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.skyTop;
    ctx.beginPath();
    ctx.arc(1061, 44, 11, 0, Math.PI * 2);
    ctx.fill();

    // Horizon glow
    const glow = ctx.createRadialGradient(VIEW.width * 0.5, 138, 20, VIEW.width * 0.5, 138, 460);
    glow.addColorStop(0, 'rgba(255, 160, 82, 0.35)');
    glow.addColorStop(1, 'rgba(255, 160, 82, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 40, VIEW.width, 160);

    // Skyline silhouettes
    const baseY = COURT.top - 12;
    ctx.fillStyle = PALETTE.skyline;
    for (const b of SKYLINE) {
      ctx.fillRect(b.x, baseY - b.h, b.w, b.h + 18);
      if (b.spire) {
        ctx.beginPath();
        ctx.moveTo(b.x + b.w * 0.5 - 6, baseY - b.h);
        ctx.lineTo(b.x + b.w * 0.5, baseY - b.h - 26);
        ctx.lineTo(b.x + b.w * 0.5 + 6, baseY - b.h);
        ctx.closePath();
        ctx.fill();
      }
      // Lit windows
      ctx.fillStyle = PALETTE.windowLit;
      for (let wy = baseY - b.h + 10; wy < baseY - 18; wy += 14) {
        for (let wx = b.x + 8; wx < b.x + b.w - 10; wx += 12) {
          if ((wx + wy) % 3 !== 0) {
            ctx.fillRect(wx, wy, 4, 6);
          }
        }
      }
      ctx.fillStyle = PALETTE.skyline;
    }
  }

  function drawFloodlights() {
    const towers = [
      { x: COURT.left - 36, y: COURT.top - 34, tx: COURT.left + 160, ty: COURT.top + 140 },
      { x: COURT.right + 36, y: COURT.top - 34, tx: COURT.right - 160, ty: COURT.top + 140 },
      { x: COURT.left - 36, y: COURT.bottom + 30, tx: COURT.left + 160, ty: COURT.bottom - 140 },
      { x: COURT.right + 36, y: COURT.bottom + 30, tx: COURT.right - 160, ty: COURT.bottom - 140 },
    ];

    for (const t of towers) {
      // Soft light cone onto the court
      const cone = ctx.createRadialGradient(t.x, t.y, 6, t.tx, t.ty, 360);
      cone.addColorStop(0, 'rgba(255, 244, 214, 0.24)');
      cone.addColorStop(0.5, 'rgba(255, 240, 200, 0.08)');
      cone.addColorStop(1, 'rgba(255, 240, 200, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.arc(t.tx, t.ty, 270, 0, Math.PI * 2);
      ctx.fill();

      // Tower lamp head
      ctx.fillStyle = '#2d3548';
      ctx.fillRect(t.x - 10, t.y - 6, 20, 12);
      ctx.fillStyle = '#fff5d6';
      ctx.fillRect(t.x - 7, t.y - 3, 14, 6);
    }
  }

  function drawCrowd(state) {
    const bob = state.goalBanner.active ? Math.abs(Math.sin(state.timeElapsed * 14)) * 5 : Math.sin(state.timeElapsed * 2.5) * 1.2;

    // Top spectator row behind boards
    for (let x = COURT.left + 14; x <= COURT.right - 14; x += 22) {
      const idx = Math.floor(x / 22);
      const offset = (idx % 3) * 1.5 + (state.goalBanner.active ? (idx % 2) * 3 : 0);
      const y = COURT.top - 16 - bob - offset;
      ctx.fillStyle = PALETTE.crowd;
      ctx.beginPath();
      ctx.arc(x, y - 6, 6.5, 0, Math.PI * 2);
      ctx.fill();
      roundedRect(x - 8, y, 16, 14, 5);
      if (idx % 7 === 0) ctx.fillStyle = TEAMS[TEAM_GARUDA].color;
      else if (idx % 9 === 0) ctx.fillStyle = TEAMS[TEAM_BULAN].color;
      else ctx.fillStyle = '#1b2033';
      ctx.fill();
    }

    // Bottom spectator row
    for (let x = COURT.left + 20; x <= COURT.right - 20; x += 24) {
      const idx = Math.floor(x / 24);
      const offset = (idx % 3) * 1.4;
      const y = COURT.bottom + 24 - bob * 0.6 + offset;
      ctx.fillStyle = PALETTE.crowd;
      ctx.beginPath();
      ctx.arc(x, y - 6, 6.5, 0, Math.PI * 2);
      ctx.fill();
      roundedRect(x - 8, y, 16, 13, 5);
      if (idx % 6 === 0) ctx.fillStyle = TEAMS[TEAM_GARUDA].color;
      else if (idx % 8 === 0) ctx.fillStyle = TEAMS[TEAM_BULAN].color;
      else ctx.fillStyle = '#191e30';
      ctx.fill();
    }
  }

  function drawCourt() {
    // Rooftop court apron & perimeter boards
    ctx.fillStyle = PALETTE.courtApron;
    roundedRect(COURT.left - 56, COURT.top - 10, COURT.width + 112, COURT.height + 20, 12);
    ctx.fill();

    // Striped futsal surface
    ctx.save();
    roundedRect(COURT.left, COURT.top, COURT.width, COURT.height, 4);
    ctx.clip();

    const stripeCount = 12;
    const stripeW = COURT.width / stripeCount;
    for (let i = 0; i < stripeCount; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.courtDark : PALETTE.courtLight;
      ctx.fillRect(COURT.left + i * stripeW, COURT.top, stripeW + 1, COURT.height);
    }
    ctx.restore();

    // Perimeter boards (outer border)
    ctx.strokeStyle = PALETTE.boards;
    ctx.lineWidth = 8;
    ctx.strokeRect(COURT.left - 4, COURT.top - 4, COURT.width + 8, COURT.height + 8);

    // Team-coloured board trim
    ctx.fillStyle = TEAMS[TEAM_GARUDA].color;
    ctx.fillRect(COURT.left, COURT.top - 5, COURT.width * 0.5, 3);
    ctx.fillRect(COURT.left, COURT.bottom + 2, COURT.width * 0.5, 3);
    ctx.fillStyle = TEAMS[TEAM_BULAN].color;
    ctx.fillRect(COURT.centerX, COURT.top - 5, COURT.width * 0.5, 3);
    ctx.fillRect(COURT.centerX, COURT.bottom + 2, COURT.width * 0.5, 3);

    // Court markings
    ctx.strokeStyle = PALETTE.courtLine;
    ctx.lineWidth = 3;

    // Touchlines & goal lines
    ctx.strokeRect(COURT.left, COURT.top, COURT.width, COURT.height);

    // Halfway line
    ctx.beginPath();
    ctx.moveTo(COURT.centerX, COURT.top);
    ctx.lineTo(COURT.centerX, COURT.bottom);
    ctx.stroke();

    // Centre circle & spot
    ctx.beginPath();
    ctx.arc(COURT.centerX, COURT.centerY, COURT.centerCircleRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = PALETTE.courtLine;
    ctx.beginPath();
    ctx.arc(COURT.centerX, COURT.centerY, 5, 0, Math.PI * 2);
    ctx.fill();

    // Penalty D-arcs
    ctx.beginPath();
    ctx.arc(COURT.left, COURT.centerY, COURT.penaltyRadius, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(COURT.right, COURT.centerY, COURT.penaltyRadius, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.stroke();

    // Penalty spots
    ctx.beginPath();
    ctx.arc(COURT.left + 88, COURT.centerY, 4, 0, Math.PI * 2);
    ctx.arc(COURT.right - 88, COURT.centerY, 4, 0, Math.PI * 2);
    ctx.fill();

    // Corner arcs
    const cornerR = 18;
    ctx.beginPath();
    ctx.arc(COURT.left, COURT.top, cornerR, 0, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(COURT.right, COURT.top, cornerR, Math.PI / 2, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(COURT.right, COURT.bottom, cornerR, Math.PI, (Math.PI * 3) / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(COURT.left, COURT.bottom, cornerR, (Math.PI * 3) / 2, Math.PI * 2);
    ctx.stroke();
  }

  function drawGoal(isLeft) {
    const x = isLeft ? COURT.left - COURT.goalDepth : COURT.right;
    const y = COURT.goalTop;
    const w = COURT.goalDepth;
    const h = COURT.goalWidth;

    // Net backdrop
    ctx.fillStyle = 'rgba(10, 14, 24, 0.45)';
    ctx.fillRect(x, y, w, h);

    // Net mesh
    ctx.strokeStyle = PALETTE.goalNet;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let nx = x + 8; nx < x + w; nx += 10) {
      ctx.moveTo(nx, y);
      ctx.lineTo(nx, y + h);
    }
    for (let ny = y + 10; ny < y + h; ny += 12) {
      ctx.moveTo(x, ny);
      ctx.lineTo(x + w, ny);
    }
    ctx.stroke();

    // Frame & posts
    ctx.strokeStyle = PALETTE.goalPost;
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(COURT.left, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + h);
      ctx.lineTo(COURT.left, y + h);
    } else {
      ctx.moveTo(COURT.right, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(COURT.right, y + h);
    }
    ctx.stroke();

    // Goalposts
    const postX = isLeft ? COURT.left : COURT.right;
    ctx.fillStyle = PALETTE.goalPost;
    ctx.beginPath();
    ctx.arc(postX, y, COURT.postRadius, 0, Math.PI * 2);
    ctx.arc(postX, y + h, COURT.postRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.6 + alpha * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayers(state) {
    for (const p of state.players) {
      const team = TEAMS[p.team];
      const isControlled = p.id === state.controlledId;
      const bodyColor = p.role === 'GK' ? team.gkColor : team.color;

      // Ground shadow
      ctx.fillStyle = PALETTE.shadow;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 7, PLAYER_RADIUS * 0.95, PLAYER_RADIUS * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Controlled player ring
      if (isControlled) {
        const pulse = 1 + Math.sin(state.timeElapsed * 7) * 0.06;
        ctx.strokeStyle = PALETTE.controlRing;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (PLAYER_RADIUS + 6) * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Direction tick / nose
      const noseX = p.x + p.dirX * (PLAYER_RADIUS + 4);
      const noseY = p.y + p.dirY * (PLAYER_RADIUS + 4);
      ctx.fillStyle = team.accent;
      ctx.beginPath();
      ctx.arc(noseX, noseY, 4.2, 0, Math.PI * 2);
      ctx.fill();

      // Player body circle
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isControlled ? '#ffffff' : team.accent;
      ctx.lineWidth = isControlled ? 2.5 : 1.8;
      ctx.stroke();

      // Shirt number
      ctx.font = `800 13px ${FONT}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.num), p.x, p.y + 0.5);

      // Overhead arrow marker for controlled player
      if (isControlled) {
        const ay = p.y - PLAYER_RADIUS - 14;
        ctx.fillStyle = PALETTE.controlRing;
        ctx.beginPath();
        ctx.moveTo(p.x, ay + 7);
        ctx.lineTo(p.x - 6, ay - 2);
        ctx.lineTo(p.x + 6, ay - 2);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.textBaseline = 'alphabetic';
  }

  function drawBall(state) {
    const ball = state.ball;

    // Motion trail
    for (let i = 0; i < ball.trail.length; i += 1) {
      const t = ball.trail[i];
      const frac = (i + 1) / (ball.trail.length + 1);
      ctx.fillStyle = `rgba(255, 240, 195, ${frac * 0.34})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, BALL_RADIUS * (0.45 + frac * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }

    // Ground shadow (shrinks when airborne)
    const liftScale = Math.max(0.55, 1 - ball.z / 75);
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 4, BALL_RADIUS * liftScale, BALL_RADIUS * 0.65 * liftScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ball body (grows slightly when airborne)
    const drawY = ball.y - ball.z * 0.65;
    const drawR = BALL_RADIUS * (1 + Math.min(0.32, ball.z / 90));

    ctx.fillStyle = PALETTE.ballWhite;
    ctx.beginPath();
    ctx.arc(ball.x, drawY, drawR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#141926';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Classic dark pentagon patches
    ctx.fillStyle = PALETTE.ballPatch;
    ctx.beginPath();
    ctx.arc(ball.x, drawY, drawR * 0.36, 0, Math.PI * 2);
    ctx.fill();

    const patchOffset = drawR * 0.62;
    for (let i = 0; i < 3; i += 1) {
      const ang = (i * Math.PI * 2) / 3 + (ball.x + ball.y) * 0.04;
      ctx.beginPath();
      ctx.arc(
        ball.x + Math.cos(ang) * patchOffset,
        drawY + Math.sin(ang) * patchOffset,
        drawR * 0.2,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  function drawHud(state) {
    // Scoreboard top-centre
    const boardW = 640;
    const boardH = 56;
    const bx = (VIEW.width - boardW) / 2;
    const by = 14;

    ctx.fillStyle = PALETTE.hudBg;
    roundedRect(bx, by, boardW, boardH, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Team color bars
    ctx.fillStyle = TEAMS[TEAM_GARUDA].color;
    roundedRect(bx + 10, by + 10, 8, boardH - 20, 4);
    ctx.fill();

    ctx.fillStyle = TEAMS[TEAM_BULAN].color;
    roundedRect(bx + boardW - 18, by + 10, 8, boardH - 20, 4);
    ctx.fill();

    // Team names & score
    ctx.textBaseline = 'middle';
    const midY = by + boardH / 2;

    ctx.font = `800 21px ${FONT}`;
    ctx.fillStyle = PALETTE.textLight;
    ctx.textAlign = 'right';
    ctx.fillText('GARUDA SENJA', VIEW.width / 2 - 78, midY);

    ctx.textAlign = 'left';
    ctx.fillText('BULAN BIRU', VIEW.width / 2 + 78, midY);

    // Score digits
    ctx.font = `900 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe45e';
    ctx.fillText(`${state.score[0]} - ${state.score[1]}`, VIEW.width / 2, midY + 1);

    // Clock pill right below scoreboard
    const clockW = 104;
    const clockH = 28;
    const cx = (VIEW.width - clockW) / 2;
    const cy = by + boardH + 6;
    ctx.fillStyle = PALETTE.hudBg;
    roundedRect(cx, cy, clockW, clockH, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = `800 18px ${FONT}`;
    ctx.fillStyle = state.clock <= 15 ? '#ff7676' : PALETTE.textLight;
    ctx.textAlign = 'center';
    ctx.fillText(formatClock(state.clock), VIEW.width / 2, cy + clockH / 2 + 1);

    // Stamina bar under clock
    const stamW = 200;
    const stamH = 12;
    const sx = (VIEW.width - stamW) / 2;
    const sy = cy + clockH + 8;
    const ratio = Math.max(0, Math.min(1, state.stamina / STAMINA_MAX));

    ctx.fillStyle = 'rgba(13, 16, 28, 0.82)';
    roundedRect(sx - 2, sy - 2, stamW + 4, stamH + 4, 6);
    ctx.fill();

    ctx.fillStyle = ratio > 0.45 ? '#35e0a1' : ratio > 0.2 ? '#ffba3b' : '#ff5959';
    if (ratio > 0.01) {
      roundedRect(sx, sy, stamW * ratio, stamH, 4);
      ctx.fill();
    }

    ctx.font = `700 11px ${FONT}`;
    ctx.fillStyle = PALETTE.textMuted;
    ctx.textAlign = 'right';
    ctx.fillText('STAMINA', sx - 8, sy + stamH / 2 + 0.5);

    // Bottom controls hint
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(13, 16, 28, 0.78)';
    roundedRect(190, VIEW.height - 44, VIEW.width - 380, 30, 8);
    ctx.fill();

    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = PALETTE.textLight;
    ctx.textAlign = 'center';
    ctx.fillText(
      'WASD / Arrows: Move   •   Shift: Sprint   •   Space: Pass   •   K / Enter / Click: Shoot   •   P: Pause',
      VIEW.width / 2,
      VIEW.height - 23,
    );
  }

  function drawGoalBanner(state) {
    if (!state.goalBanner.active) return;
    const team = TEAMS[state.goalBanner.scoringTeam];

    ctx.fillStyle = 'rgba(10, 12, 22, 0.58)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    const w = 540;
    const h = 156;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2 - 12;

    ctx.fillStyle = 'rgba(18, 22, 38, 0.94)';
    roundedRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = team.color;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `900 72px ${FONT}`;
    ctx.fillStyle = '#ffe45e';
    ctx.fillText('GOAL!', VIEW.width / 2, y + 84);

    ctx.font = `800 24px ${FONT}`;
    ctx.fillStyle = team.accent;
    ctx.fillText(`${state.goalBanner.scorerName.toUpperCase()}  •  ${team.name}  —  ${state.score[0]} : ${state.score[1]}`, VIEW.width / 2, y + 126);
  }

  function drawOverlay(screen, state) {
    if (screen === SCREEN_PLAY) return;

    ctx.fillStyle = 'rgba(10, 12, 22, 0.68)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    const w = 640;
    const h = screen === SCREEN_PAUSED ? 200 : 350;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2;

    ctx.fillStyle = 'rgba(17, 21, 36, 0.94)';
    roundedRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';

    if (screen === SCREEN_TITLE) {
      ctx.font = `900 50px ${FONT}`;
      ctx.fillStyle = '#ff984a';
      ctx.fillText('SENJA FUTSAL', VIEW.width / 2, y + 72);

      ctx.font = `700 20px ${FONT}`;
      ctx.fillStyle = PALETTE.textMuted;
      ctx.fillText('Dusk Court Derby — Jakarta Rooftop 5v5', VIEW.width / 2, y + 106);

      ctx.font = `800 24px ${FONT}`;
      ctx.fillStyle = TEAMS[TEAM_GARUDA].color;
      ctx.textAlign = 'right';
      ctx.fillText('GARUDA SENJA (You)', VIEW.width / 2 - 36, y + 158);
      ctx.fillStyle = PALETTE.textLight;
      ctx.textAlign = 'center';
      ctx.fillText('vs', VIEW.width / 2, y + 158);
      ctx.fillStyle = TEAMS[TEAM_BULAN].color;
      ctx.textAlign = 'left';
      ctx.fillText('BULAN BIRU', VIEW.width / 2 + 36, y + 158);
      ctx.textAlign = 'center';

      ctx.font = `500 17px ${FONT}`;
      ctx.fillStyle = PALETTE.textLight;
      ctx.fillText('Move: WASD / Arrows   •   Sprint: Shift   •   Pass: Space', VIEW.width / 2, y + 214);
      ctx.fillText('Shoot: K / Enter / Mouse Click   •   Pause: P', VIEW.width / 2, y + 244);

      ctx.font = `800 24px ${FONT}`;
      ctx.fillStyle = '#ffe45e';
      ctx.fillText('Press Enter to kick off', VIEW.width / 2, y + 306);
      return;
    }

    if (screen === SCREEN_PAUSED) {
      ctx.font = `900 48px ${FONT}`;
      ctx.fillStyle = PALETTE.textLight;
      ctx.fillText('Paused', VIEW.width / 2, y + 92);

      ctx.font = `700 22px ${FONT}`;
      ctx.fillStyle = '#ffe45e';
      ctx.fillText('Press P to resume', VIEW.width / 2, y + 148);
      return;
    }

    if (screen === SCREEN_OVER) {
      ctx.font = `900 46px ${FONT}`;
      ctx.fillStyle = PALETTE.textLight;
      ctx.fillText('FULL TIME', VIEW.width / 2, y + 72);

      ctx.font = `800 30px ${FONT}`;
      ctx.fillStyle = '#ffe45e';
      ctx.fillText(
        `GARUDA SENJA  ${state.score[0]} - ${state.score[1]}  BULAN BIRU`,
        VIEW.width / 2,
        y + 142,
      );

      let result = 'DRAW!';
      let resultColor = PALETTE.textLight;
      if (state.score[0] > state.score[1]) {
        result = 'GARUDA SENJA WINS!';
        resultColor = TEAMS[TEAM_GARUDA].color;
      } else if (state.score[1] > state.score[0]) {
        result = 'BULAN BIRU WINS!';
        resultColor = TEAMS[TEAM_BULAN].color;
      }

      ctx.font = `900 34px ${FONT}`;
      ctx.fillStyle = resultColor;
      ctx.fillText(result, VIEW.width / 2, y + 214);

      ctx.font = `800 24px ${FONT}`;
      ctx.fillStyle = '#ffe45e';
      ctx.fillText('Press R to play again', VIEW.width / 2, y + 292);
    }
  }

  function draw(state, screen) {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.letterbox;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Deterministic goal-celebration screen shake: decays with the goal banner
    // timer, driven by timeElapsed (no Math.random) so ?shot=goal stays
    // reproducible. World layers shake; HUD, banner and overlays do not.
    const shakeMag = state.goalBanner.active
      ? 7 * Math.max(0, state.goalBanner.timer / GOAL_BANNER_SECONDS)
      : 0;
    const shakeX = Math.sin(state.timeElapsed * 47) * shakeMag;
    const shakeY = Math.cos(state.timeElapsed * 39) * shakeMag;

    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawSkyAndCity();
    drawFloodlights();
    drawCrowd(state);
    drawCourt();
    drawGoal(true);
    drawGoal(false);
    drawParticles(state);
    drawPlayers(state);
    drawBall(state);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawHud(state);
    drawGoalBanner(state);
    drawOverlay(screen, state);
  }

  return { draw };
}
