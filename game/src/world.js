// Simulation, physics, AI, possession, passing, shooting, and match rules.
// Uses only the injected seeded RNG (never Math.random).
import {
  BALL_FRICTION,
  BALL_RADIUS,
  COURT,
  GK_DIVE_TRIGGER_DIST,
  GOAL_BANNER_SECONDS,
  GRAVITY,
  INTERCEPT_RADIUS,
  KICK_PICKUP_COOLDOWN,
  MATCH_SECONDS,
  PASS_SPEED,
  PLAYER_RADIUS,
  SHOT_LIFT_VELOCITY,
  SHOT_SPEED,
  SPEED_GK,
  SPEED_GK_DIVE,
  SPEED_OUTFIELD,
  SPEED_SPRINT,
  STAMINA_DRAIN,
  STAMINA_MAX,
  STAMINA_REGEN,
  STEAL_COOLDOWN,
  TEAM_BULAN,
  TEAM_GARUDA,
  TEAMS,
  WALL_RESTITUTION,
} from './config.js';

export const EVENT_KICK = 1 << 0;
export const EVENT_PASS = 1 << 1;
export const EVENT_WALL = 1 << 2;
export const EVENT_GOAL = 1 << 3;
export const EVENT_FULL_TIME = 1 << 4;
export const EVENT_KICKOFF = 1 << 5;

function clamp(val, min, max) {
  return val < min ? min : val > max ? max : val;
}

function distSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function normalize(dx, dy) {
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return { x: 1, y: 0, len: 0 };
  return { x: dx / len, y: dy / len, len };
}

export function createWorld(random) {
  const state = {
    score: [0, 0],
    clock: MATCH_SECONDS,
    stamina: STAMINA_MAX,
    players: [],
    controlledId: 3,
    ball: {
      x: COURT.centerX,
      y: COURT.centerY,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      ownerId: null,
      lastTouchId: null,
      lastTouchTeam: TEAM_GARUDA,
      isPass: false,
      trail: [],
    },
    particles: [],
    goalBanner: {
      active: false,
      timer: 0,
      scoringTeam: TEAM_GARUDA,
      scorerName: '',
    },
    kickoffTeam: TEAM_GARUDA,
    timeElapsed: 0,
  };

  function buildPlayers() {
    const list = [];
    for (let t = 0; t < 2; t += 1) {
      const team = TEAMS[t];
      for (let i = 0; i < team.roster.length; i += 1) {
        const info = team.roster[i];
        list.push({
          id: t * 5 + i,
          team: t,
          index: i,
          num: info.num,
          name: info.name,
          role: info.role,
          x: COURT.centerX,
          y: COURT.centerY,
          vx: 0,
          vy: 0,
          dirX: team.attackDir,
          dirY: 0,
          homeX: COURT.centerX,
          homeY: COURT.centerY,
          stealCooldown: 0,
          pickupCooldown: 0,
          isDiving: false,
          gkHoldTimer: 0,
        });
      }
    }
    state.players = list;
  }

  function formationHome(player, ballX) {
    const dir = TEAMS[player.team].attackDir; // +1 for Garuda, -1 for Bulan
    const ownGoalX = player.team === TEAM_GARUDA ? COURT.left : COURT.right;
    const shift = clamp((ballX - COURT.centerX) * 0.34, -180, 180);

    if (player.role === 'GK') {
      return { x: ownGoalX + dir * 28, y: COURT.centerY };
    }
    if (player.role === 'DEF') {
      return {
        x: clamp(COURT.centerX - dir * 230 + shift * 0.65, COURT.left + 95, COURT.right - 95),
        y: COURT.centerY,
      };
    }
    if (player.role === 'MID') {
      return {
        x: clamp(COURT.centerX - dir * 70 + shift * 0.9, COURT.left + 120, COURT.right - 120),
        y: COURT.centerY - 145,
      };
    }
    // Two forwards: index 3 (upper/center) and index 4 (lower)
    if (player.index === 3) {
      return {
        x: clamp(COURT.centerX + dir * 95 + shift, COURT.left + 130, COURT.right - 130),
        y: COURT.centerY + 135,
      };
    }
    return {
      x: clamp(COURT.centerX + dir * 185 + shift, COURT.left + 130, COURT.right - 130),
      y: COURT.centerY - 40,
    };
  }

  function setupKickoff(kickingTeam) {
    state.kickoffTeam = kickingTeam;
    state.ball.x = COURT.centerX;
    state.ball.y = COURT.centerY;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.ball.ownerId = null;
    state.ball.isPass = false;
    state.ball.trail = [];

    for (const p of state.players) {
      const dir = TEAMS[p.team].attackDir;
      const ownGoalX = p.team === TEAM_GARUDA ? COURT.left : COURT.right;
      const isKicking = p.team === kickingTeam;
      const jitterY = (random() - 0.5) * 14;

      if (p.role === 'GK') {
        p.x = ownGoalX + dir * 28;
        p.y = COURT.centerY;
      } else if (p.role === 'DEF') {
        p.x = COURT.centerX - dir * 250;
        p.y = COURT.centerY + jitterY;
      } else if (p.role === 'MID') {
        p.x = COURT.centerX - dir * 125;
        p.y = COURT.centerY - 135 + jitterY;
      } else if (p.index === 3) {
        p.x = COURT.centerX - dir * 125;
        p.y = COURT.centerY + 135 + jitterY;
      } else {
        // Primary striker
        p.x = isKicking ? COURT.centerX - dir * 26 : COURT.centerX - dir * 108;
        p.y = COURT.centerY + (isKicking ? 0 : jitterY);
      }

      p.vx = 0;
      p.vy = 0;
      p.dirX = dir;
      p.dirY = 0;
      p.stealCooldown = 0;
      p.pickupCooldown = 0;
      p.isDiving = false;
      p.gkHoldTimer = 0;
    }

    state.controlledId = 4; // Fajar near center
  }

  function reset() {
    state.score[0] = 0;
    state.score[1] = 0;
    state.clock = MATCH_SECONDS;
    state.stamina = STAMINA_MAX;
    state.particles = [];
    state.goalBanner.active = false;
    state.goalBanner.timer = 0;
    state.goalBanner.scorerName = '';
    buildPlayers();
    setupKickoff(TEAM_GARUDA);
  }

  function spawnSprintPuff(player) {
    if (state.particles.length > 90) return;
    const ratio = state.stamina / STAMINA_MAX;
    const color = ratio > 0.45 ? '#8cf5ff' : ratio > 0.2 ? '#ffbe4d' : '#ff5959';
    state.particles.push({
      x: player.x - player.dirX * 14 + (random() - 0.5) * 8,
      y: player.y - player.dirY * 14 + (random() - 0.5) * 8,
      vx: -player.dirX * 35 + (random() - 0.5) * 20,
      vy: -player.dirY * 35 + (random() - 0.5) * 20,
      life: 0.28,
      maxLife: 0.28,
      color,
      size: 4 + random() * 3,
    });
  }

  function spawnGoalBurst(x, y, teamId) {
    const color = TEAMS[teamId].color;
    for (let i = 0; i < 60; i += 1) {
      const ang = random() * Math.PI * 2;
      const spd = 70 + random() * 210;
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.9 + random() * 0.5,
        maxLife: 1.4,
        color: i % 3 === 0 ? '#ffe45e' : color,
        size: 3.5 + random() * 3.5,
      });
    }
  }

  function findBestPassTarget(passer, aimX, aimY) {
    let best = null;
    let bestScore = -Infinity;
    const aim = normalize(aimX, aimY);

    for (const mate of state.players) {
      if (mate.team !== passer.team || mate.id === passer.id) continue;
      const toMate = normalize(mate.x - passer.x, mate.y - passer.y);
      if (toMate.len < 10) continue;
      const dot = toMate.x * aim.x + toMate.y * aim.y;
      const forwardBonus = ((mate.x - passer.x) * TEAMS[passer.team].attackDir) * 0.0022;
      const distPenalty = toMate.len * 0.0012;
      const roleBonus = mate.role === 'GK' ? -0.45 : 0.1;
      const score = dot * 1.45 + forwardBonus - distPenalty + roleBonus;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function kickPass(passer, aimX, aimY) {
    const target = findBestPassTarget(passer, aimX, aimY);
    let tx = passer.x + passer.dirX * 180;
    let ty = passer.y + passer.dirY * 180;
    if (target) {
      const dist = Math.hypot(target.x - passer.x, target.y - passer.y);
      const travelTime = dist / PASS_SPEED;
      tx = clamp(target.x + target.vx * travelTime * 0.45, COURT.left + 20, COURT.right - 20);
      ty = clamp(target.y + target.vy * travelTime * 0.45, COURT.top + 20, COURT.bottom - 20);
    }

    const dir = normalize(tx - state.ball.x, ty - state.ball.y);
    passer.dirX = dir.x;
    passer.dirY = dir.y;
    passer.pickupCooldown = KICK_PICKUP_COOLDOWN;

    state.ball.ownerId = null;
    state.ball.lastTouchId = passer.id;
    state.ball.lastTouchTeam = passer.team;
    state.ball.isPass = true;
    state.ball.vx = dir.x * PASS_SPEED;
    state.ball.vy = dir.y * PASS_SPEED;
    state.ball.vz = 32;
  }

  function kickShot(shooter, targetX, targetY) {
    const dir = normalize(targetX - state.ball.x, targetY - state.ball.y);
    shooter.dirX = dir.x;
    shooter.dirY = dir.y;
    shooter.pickupCooldown = KICK_PICKUP_COOLDOWN;

    state.ball.ownerId = null;
    state.ball.lastTouchId = shooter.id;
    state.ball.lastTouchTeam = shooter.team;
    state.ball.isPass = false;
    state.ball.vx = dir.x * SHOT_SPEED;
    state.ball.vy = dir.y * SHOT_SPEED;
    state.ball.vz = SHOT_LIFT_VELOCITY;
  }

  function autoShotTarget(teamId) {
    const oppTeam = teamId === TEAM_GARUDA ? TEAM_BULAN : TEAM_GARUDA;
    const oppGk = state.players[oppTeam * 5];
    const goalX = teamId === TEAM_GARUDA ? COURT.right + 12 : COURT.left - 12;
    const farCornerY = oppGk.y < COURT.centerY ? COURT.centerY + 56 : COURT.centerY - 56;
    const jitter = (random() - 0.5) * 12;
    return { x: goalX, y: clamp(farCornerY + jitter, COURT.goalTop + 14, COURT.goalBottom - 14) };
  }

  function updateControlledPlayer() {
    if (state.ball.ownerId !== null) {
      const owner = state.players[state.ball.ownerId];
      if (owner && owner.team === TEAM_GARUDA) {
        state.controlledId = owner.id;
        return;
      }
    }

    const current = state.players[state.controlledId];
    let bestId = state.controlledId;
    let bestDist = Infinity;

    for (let i = 1; i < 5; i += 1) {
      const p = state.players[i];
      const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
      const bias = p.id === state.controlledId ? -20 : 0;
      if (d + bias < bestDist) {
        bestDist = d + bias;
        bestId = p.id;
      }
    }

    if (current && current.role === 'GK' && state.ball.ownerId !== current.id) {
      state.controlledId = bestId;
    } else if (bestId !== state.controlledId) {
      state.controlledId = bestId;
    }
  }

  function movePlayerToward(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      player.vx = 0;
      player.vy = 0;
      return;
    }
    const nx = dx / dist;
    const ny = dy / dist;
    const stepSpeed = Math.min(speed, dist / dt);
    player.vx = nx * stepSpeed;
    player.vy = ny * stepSpeed;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.dirX = nx;
    player.dirY = ny;
  }

  function updateGoalkeeper(gk, dt) {
    const isGaruda = gk.team === TEAM_GARUDA;
    const lineX = isGaruda ? COURT.left + 26 : COURT.right - 26;
    const ball = state.ball;

    if (ball.ownerId === gk.id) {
      gk.gkHoldTimer += dt;
      gk.vx = 0;
      gk.vy = 0;
      gk.dirX = TEAMS[gk.team].attackDir;
      gk.dirY = 0;
      if (gk.gkHoldTimer > (isGaruda ? 0.95 : 0.55)) {
        gk.gkHoldTimer = 0;
        kickPass(gk, TEAMS[gk.team].attackDir, (random() - 0.5) * 0.5);
        return EVENT_PASS;
      }
      return 0;
    }
    gk.gkHoldTimer = 0;

    // Detect fast incoming shot within GK_DIVE_TRIGGER_DIST
    const speed = Math.hypot(ball.vx, ball.vy);
    const headingTowardGoal = isGaruda ? ball.vx < -220 : ball.vx > 220;
    const distToGoal = Math.abs(ball.x - lineX);
    let targetY = clamp(ball.y, COURT.goalTop + 14, COURT.goalBottom - 14);
    let moveSpeed = SPEED_GK;
    gk.isDiving = false;

    if (ball.ownerId === null && headingTowardGoal && speed > 320 && distToGoal < GK_DIVE_TRIGGER_DIST) {
      const timeToLine = distToGoal / Math.max(120, Math.abs(ball.vx));
      const projY = ball.y + ball.vy * timeToLine;
      if (projY > COURT.goalTop - 25 && projY < COURT.goalBottom + 25) {
        targetY = clamp(projY, COURT.goalTop + 12, COURT.goalBottom - 12);
        moveSpeed = SPEED_GK_DIVE;
        gk.isDiving = true;
      }
    }

    movePlayerToward(gk, lineX, targetY, moveSpeed, dt);
    gk.dirX = TEAMS[gk.team].attackDir;
    gk.dirY = 0;
    return 0;
  }

  function findNearestOutfield(teamId) {
    let best = null;
    let bestD = Infinity;
    for (let i = 1; i < 5; i += 1) {
      const p = state.players[teamId * 5 + i];
      const d = distSq(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function updateOutfieldAI(player, dt) {
    const ball = state.ball;
    const isGaruda = player.team === TEAM_GARUDA;
    const owner = ball.ownerId !== null ? state.players[ball.ownerId] : null;

    // Opponent with the ball: dribble, pass, or shoot
    if (owner && owner.id === player.id) {
      const goalX = COURT.left;
      const distToGoal = Math.hypot(player.x - goalX, player.y - COURT.centerY);

      // Shoot if in good range
      if (distToGoal < 330 && player.x < COURT.centerX - 110) {
        const garudaGk = state.players[0];
        const aimY = garudaGk.y < COURT.centerY ? COURT.centerY + 56 : COURT.centerY - 56;
        kickShot(player, goalX - 10, aimY + (random() - 0.5) * 20);
        return EVENT_KICK;
      }

      // Check if a Garuda defender is pressing closely ahead
      let closestPress = Infinity;
      for (let i = 1; i < 5; i += 1) {
        const opp = state.players[i];
        const d = Math.hypot(opp.x - player.x, opp.y - player.y);
        if (opp.x < player.x + 24 && d < closestPress) closestPress = d;
      }
      if (closestPress < 64 && random() < 0.08) {
        kickPass(player, -1, (random() - 0.5) * 0.7);
        return EVENT_PASS;
      }

      // Dribble toward Garuda goal with slight weave
      const weaveY = clamp(COURT.centerY + Math.sin(state.timeElapsed * 2.1 + player.id) * 90, COURT.top + 60, COURT.bottom - 60);
      movePlayerToward(player, goalX + 75, weaveY, SPEED_OUTFIELD * 0.94, dt);
      return 0;
    }

    const nearestOfTeam = findNearestOutfield(player.team);
    const home = formationHome(player, ball.x);

    if (isGaruda) {
      // Teammate AI: support carrier with a forward run or hold shape
      if (owner && owner.team === TEAM_GARUDA) {
        if (player.index === 4 || (owner.index === 4 && player.index === 3)) {
          // Make a forward attacking run into open channel
          const runX = clamp(owner.x + 170, COURT.centerX - 40, COURT.right - 95);
          const runY = owner.y < COURT.centerY ? COURT.centerY + 125 : COURT.centerY - 125;
          movePlayerToward(player, runX, runY, SPEED_OUTFIELD * 0.96, dt);
          return 0;
        }
      } else if (nearestOfTeam && nearestOfTeam.id === player.id && state.controlledId !== player.id) {
        movePlayerToward(player, ball.x, ball.y, SPEED_OUTFIELD * 0.92, dt);
        return 0;
      }
      movePlayerToward(player, home.x, home.y, SPEED_OUTFIELD * 0.85, dt);
      return 0;
    }

    // Bulan Biru AI without ball: nearest presses, others mark/goalside
    if (nearestOfTeam && nearestOfTeam.id === player.id) {
      const pressSpeed = SPEED_OUTFIELD * (owner ? 0.98 : 0.95);
      movePlayerToward(player, ball.x, ball.y, pressSpeed, dt);
    } else {
      // Goalside positioning between ball/opponent and Bulan goal
      const goalSideX = clamp((home.x * 0.65 + (ball.x + 150) * 0.35), COURT.left + 110, COURT.right - 85);
      const goalSideY = clamp(home.y * 0.7 + ball.y * 0.3, COURT.top + 45, COURT.bottom - 45);
      movePlayerToward(player, goalSideX, goalSideY, SPEED_OUTFIELD * 0.85, dt);
    }
    return 0;
  }

  function separatePlayers() {
    const minDist = PLAYER_RADIUS * 2.05;
    const minSq = minDist * minDist;
    for (let i = 0; i < state.players.length; i += 1) {
      for (let j = i + 1; j < state.players.length; j += 1) {
        const a = state.players[i];
        const b = state.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dSq = dx * dx + dy * dy;
        if (dSq > 0.001 && dSq < minSq) {
          const d = Math.sqrt(dSq);
          const push = (minDist - d) * 0.5;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
    for (const p of state.players) {
      p.x = clamp(p.x, COURT.left + PLAYER_RADIUS, COURT.right - PLAYER_RADIUS);
      p.y = clamp(p.y, COURT.top + PLAYER_RADIUS, COURT.bottom - PLAYER_RADIUS);
    }
  }

  function updateBallAndPossession(dt) {
    let events = 0;
    const ball = state.ball;

    if (ball.ownerId !== null) {
      const owner = state.players[ball.ownerId];
      const dribbleDist = PLAYER_RADIUS + BALL_RADIUS + 3;
      ball.x = clamp(owner.x + owner.dirX * dribbleDist, COURT.left + BALL_RADIUS, COURT.right - BALL_RADIUS);
      ball.y = clamp(owner.y + owner.dirY * dribbleDist, COURT.top + BALL_RADIUS, COURT.bottom - BALL_RADIUS);
      ball.z = 0;
      ball.vz = 0;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      ball.isPass = false;
      ball.trail.length = 0;

      // Check opposing tackle/steal
      for (const opp of state.players) {
        if (opp.team === owner.team || opp.stealCooldown > 0) continue;
        const d = Math.hypot(opp.x - owner.x, opp.y - owner.y);
        if (d < PLAYER_RADIUS * 2 + 2) {
          owner.stealCooldown = STEAL_COOLDOWN;
          opp.stealCooldown = STEAL_COOLDOWN * 0.55;
          if (random() < 0.25) {
            // Loose ball pop
            ball.ownerId = null;
            ball.vx = opp.dirX * 190 + (random() - 0.5) * 80;
            ball.vy = opp.dirY * 190 + (random() - 0.5) * 80;
          } else {
            // Clean steal
            ball.ownerId = opp.id;
            ball.lastTouchId = opp.id;
            ball.lastTouchTeam = opp.team;
          }
          events |= EVENT_PASS;
          break;
        }
      }
      return events;
    }

    // Loose ball physics
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    if (ball.z > 0 || ball.vz !== 0) {
      ball.z += ball.vz * dt;
      ball.vz -= GRAVITY * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = Math.abs(ball.vz) > 45 ? -ball.vz * 0.42 : 0;
      }
    }

    const drag = Math.pow(BALL_FRICTION, dt * 60);
    ball.vx *= drag;
    ball.vy *= drag;
    if (Math.hypot(ball.vx, ball.vy) < 8) {
      ball.vx = 0;
      ball.vy = 0;
      ball.isPass = false;
    }

    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 130) {
      ball.trail.push({ x: ball.x, y: ball.y - ball.z * 0.5 });
      if (ball.trail.length > 10) ball.trail.shift();
    } else if (ball.trail.length > 0) {
      ball.trail.shift();
    }

    // Goalpost circle collisions
    const posts = [
      { x: COURT.left, y: COURT.goalTop },
      { x: COURT.left, y: COURT.goalBottom },
      { x: COURT.right, y: COURT.goalTop },
      { x: COURT.right, y: COURT.goalBottom },
    ];
    const postHitDist = BALL_RADIUS + COURT.postRadius;
    for (const post of posts) {
      const dx = ball.x - post.x;
      const dy = ball.y - post.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.001 && d < postHitDist) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = post.x + nx * postHitDist;
        ball.y = post.y + ny * postHitDist;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx = (ball.vx - 2 * dot * nx) * WALL_RESTITUTION;
          ball.vy = (ball.vy - 2 * dot * ny) * WALL_RESTITUTION;
          events |= EVENT_WALL;
        }
      }
    }

    // Top & bottom board rebounds
    if (ball.y < COURT.top + BALL_RADIUS) {
      ball.y = COURT.top + BALL_RADIUS;
      ball.vy = Math.abs(ball.vy) * WALL_RESTITUTION;
      ball.isPass = false;
      events |= EVENT_WALL;
    } else if (ball.y > COURT.bottom - BALL_RADIUS) {
      ball.y = COURT.bottom - BALL_RADIUS;
      ball.vy = -Math.abs(ball.vy) * WALL_RESTITUTION;
      ball.isPass = false;
      events |= EVENT_WALL;
    }

    const inGoalMouthY = ball.y > COURT.goalTop + BALL_RADIUS * 0.4 && ball.y < COURT.goalBottom - BALL_RADIUS * 0.4;

    // Left / right boards & Goal detection
    if (!inGoalMouthY) {
      if (ball.x < COURT.left + BALL_RADIUS) {
        ball.x = COURT.left + BALL_RADIUS;
        ball.vx = Math.abs(ball.vx) * WALL_RESTITUTION;
        ball.isPass = false;
        events |= EVENT_WALL;
      } else if (ball.x > COURT.right - BALL_RADIUS) {
        ball.x = COURT.right - BALL_RADIUS;
        ball.vx = -Math.abs(ball.vx) * WALL_RESTITUTION;
        ball.isPass = false;
        events |= EVENT_WALL;
      }
    } else {
      // Check full goal line crossing
      if (ball.x < COURT.left - BALL_RADIUS) {
        triggerGoal(TEAM_BULAN);
        return events | EVENT_GOAL;
      }
      if (ball.x > COURT.right + BALL_RADIUS) {
        triggerGoal(TEAM_GARUDA);
        return events | EVENT_GOAL;
      }
    }

    // Pass interception & loose ball pickup
    let catcher = null;
    let bestCatchDist = Infinity;

    for (const p of state.players) {
      if (p.stealCooldown > 0 || p.pickupCooldown > 0) continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);

      if (ball.isPass && p.team !== ball.lastTouchTeam && d <= INTERCEPT_RADIUS && ball.z < 28) {
        catcher = p;
        break;
      }

      const touchRadius = p.role === 'GK' ? PLAYER_RADIUS + BALL_RADIUS + 8 : PLAYER_RADIUS + BALL_RADIUS + 6;
      if (d <= touchRadius && ball.z < 26 && d < bestCatchDist) {
        // Very fast shots can slip past outfielders unless it's a GK
        if (speed > 490 && p.role !== 'GK' && !ball.isPass) continue;
        bestCatchDist = d;
        catcher = p;
      }
    }

    if (catcher) {
      // GK parry chance on rocket corner shots
      if (catcher.role === 'GK' && speed > 550 && catcher.team !== ball.lastTouchTeam && random() < 0.12) {
        ball.vx = TEAMS[catcher.team].attackDir * 240;
        ball.vy = (random() - 0.5) * 260;
        ball.isPass = false;
        catcher.pickupCooldown = 0.25;
        events |= EVENT_WALL;
      } else {
        ball.ownerId = catcher.id;
        ball.lastTouchId = catcher.id;
        ball.lastTouchTeam = catcher.team;
        ball.isPass = false;
        ball.z = 0;
        ball.vz = 0;
      }
    }

    return events;
  }

  function triggerGoal(scoringTeam) {
    state.score[scoringTeam] += 1;
    state.goalBanner.active = true;
    state.goalBanner.timer = GOAL_BANNER_SECONDS;
    state.goalBanner.scoringTeam = scoringTeam;

    const scorer = state.players[state.ball.lastTouchId];
    const validScorer = scorer && scorer.team === scoringTeam ? scorer.name : TEAMS[scoringTeam].roster[4].name;
    state.goalBanner.scorerName = validScorer;

    // Rest ball cleanly inside the net
    state.ball.ownerId = null;
    state.ball.vx *= 0.15;
    state.ball.vy *= 0.15;
    state.ball.x = scoringTeam === TEAM_GARUDA ? COURT.right + 22 : COURT.left - 22;
    state.ball.y = clamp(state.ball.y, COURT.goalTop + 16, COURT.goalBottom - 16);

    spawnGoalBurst(state.ball.x, state.ball.y, scoringTeam);
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
  }

  function step(dt, inputMove, sprinting, actions, clickTarget, isTitle) {
    state.timeElapsed += dt;
    updateParticles(dt);

    if (isTitle) return 0;

    let events = 0;

    // Goal celebration state
    if (state.goalBanner.active) {
      state.goalBanner.timer -= dt;
      state.ball.x = clamp(state.ball.x + state.ball.vx * dt, COURT.left - COURT.goalDepth + 10, COURT.right + COURT.goalDepth - 10);
      state.ball.y = clamp(state.ball.y + state.ball.vy * dt, COURT.goalTop + 12, COURT.goalBottom - 12);
      state.ball.vx *= 0.9;
      state.ball.vy *= 0.9;
      if (state.goalBanner.timer <= 0) {
        state.goalBanner.active = false;
        const nextKickoff = state.goalBanner.scoringTeam === TEAM_GARUDA ? TEAM_BULAN : TEAM_GARUDA;
        setupKickoff(nextKickoff);
        events |= EVENT_KICKOFF;
      }
      return events;
    }

    // Match clock
    state.clock = Math.max(0, state.clock - dt);
    if (state.clock <= 0) {
      return EVENT_FULL_TIME;
    }

    // Cooldowns
    for (const p of state.players) {
      if (p.stealCooldown > 0) p.stealCooldown = Math.max(0, p.stealCooldown - dt);
      if (p.pickupCooldown > 0) p.pickupCooldown = Math.max(0, p.pickupCooldown - dt);
    }

    updateControlledPlayer();
    const controlled = state.players[state.controlledId];

    // Controlled player movement & stamina
    const moving = Math.hypot(inputMove.x, inputMove.y) > 0.05;
    const canSprint = sprinting && moving && state.stamina > 1;
    if (canSprint) {
      state.stamina = Math.max(0, state.stamina - STAMINA_DRAIN * dt);
      if (random() < 0.45) spawnSprintPuff(controlled);
    } else {
      state.stamina = Math.min(STAMINA_MAX, state.stamina + STAMINA_REGEN * dt);
    }

    const ctrlSpeed = canSprint ? SPEED_SPRINT : controlled.role === 'GK' ? SPEED_GK : SPEED_OUTFIELD;
    if (moving) {
      controlled.vx = inputMove.x * ctrlSpeed;
      controlled.vy = inputMove.y * ctrlSpeed;
      controlled.x += controlled.vx * dt;
      controlled.y += controlled.vy * dt;
      controlled.dirX = inputMove.x;
      controlled.dirY = inputMove.y;
    } else {
      controlled.vx = 0;
      controlled.vy = 0;
    }

    // Controlled player pass / shoot actions
    const canActOnBall =
      state.ball.ownerId === controlled.id ||
      (state.ball.ownerId === null && Math.hypot(controlled.x - state.ball.x, controlled.y - state.ball.y) < 42);

    if (canActOnBall) {
      if (actions.pass) {
        const aimX = moving ? inputMove.x : controlled.dirX;
        const aimY = moving ? inputMove.y : controlled.dirY;
        kickPass(controlled, aimX, aimY);
        events |= EVENT_PASS;
      } else if (actions.clickShoot && clickTarget) {
        kickShot(controlled, clickTarget.x, clickTarget.y);
        events |= EVENT_KICK;
      } else if (actions.shoot) {
        const tgt = autoShotTarget(TEAM_GARUDA);
        kickShot(controlled, tgt.x, tgt.y);
        events |= EVENT_KICK;
      }
    }

    // AI players
    for (const p of state.players) {
      if (p.id === controlled.id) continue;
      if (p.role === 'GK') events |= updateGoalkeeper(p, dt);
      else events |= updateOutfieldAI(p, dt);
    }

    separatePlayers();
    events |= updateBallAndPossession(dt);

    return events;
  }

  reset();

  return {
    state,
    reset,
    setupKickoff,
    step,
  };
}
