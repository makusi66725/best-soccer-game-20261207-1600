// Deterministic screenshot staging for ?shot=start|play|goal|end&seed=N.
import { COURT, TEAM_GARUDA } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

export function stageShot(name, world) {
  world.reset();
  const s = world.state;

  if (name === 'start') {
    return { screen: SCREEN_TITLE };
  }

  if (name === 'play') {
    s.score = [1, 0];
    s.clock = 107; // 1:47
    s.stamina = 74;
    s.timeElapsed = 12.4;

    // Spread players in a lively midfield attack
    const garudaPos = [
      [COURT.left + 30, COURT.centerY, 1, 0],
      [COURT.centerX - 180, COURT.centerY + 45, 0.95, -0.3],
      [COURT.centerX - 25, COURT.centerY - 130, 0.9, 0.4],
      [COURT.centerX + 55, COURT.centerY + 95, 0.98, -0.2],
      [COURT.centerX + 185, COURT.centerY - 55, 0.9, 0.3],
    ];
    const bulanPos = [
      [COURT.right - 30, COURT.centerY + 12, -1, 0],
      [COURT.right - 175, COURT.centerY - 30, -0.9, 0.2],
      [COURT.centerX + 120, COURT.centerY + 110, -0.95, -0.3],
      [COURT.centerX + 95, COURT.centerY - 95, -0.85, 0.5],
      [COURT.centerX - 65, COURT.centerY + 15, -0.9, 0.2],
    ];

    for (let i = 0; i < 5; i += 1) {
      const gp = s.players[i];
      gp.x = garudaPos[i][0];
      gp.y = garudaPos[i][1];
      gp.dirX = garudaPos[i][2];
      gp.dirY = garudaPos[i][3];

      const bp = s.players[5 + i];
      bp.x = bulanPos[i][0];
      bp.y = bulanPos[i][1];
      bp.dirX = bulanPos[i][2];
      bp.dirY = bulanPos[i][3];
    }

    s.controlledId = 3; // Dimas
    s.ball.ownerId = null;
    s.ball.x = COURT.centerX + 108;
    s.ball.y = COURT.centerY + 28;
    s.ball.z = 6;
    s.ball.vx = 420;
    s.ball.vy = -120;
    s.ball.trail = [
      { x: s.ball.x - 44, y: s.ball.y + 13 },
      { x: s.ball.x - 32, y: s.ball.y + 9 },
      { x: s.ball.x - 20, y: s.ball.y + 6 },
      { x: s.ball.x - 10, y: s.ball.y + 3 },
    ];
    return { screen: SCREEN_PLAY };
  }

  if (name === 'goal') {
    s.score = [2, 0];
    s.clock = 58; // 0:58
    s.stamina = 62;
    s.timeElapsed = 24.0;
    s.controlledId = 4;

    s.players[4].x = COURT.right - 115;
    s.players[4].y = COURT.centerY - 35;
    s.players[3].x = COURT.right - 190;
    s.players[3].y = COURT.centerY + 85;
    s.players[5].x = COURT.right - 26;
    s.players[5].y = COURT.centerY + 46; // Keeper beaten at far post

    s.ball.ownerId = null;
    s.ball.x = COURT.right + 22;
    s.ball.y = COURT.centerY - 32;
    s.goalBanner.active = true;
    s.goalBanner.timer = 1.6;
    s.goalBanner.scoringTeam = TEAM_GARUDA;
    s.goalBanner.scorerName = 'Fajar';

    s.particles = [
      { x: COURT.right + 16, y: COURT.centerY - 36, vx: 60, vy: -80, life: 0.7, maxLife: 1.0, color: '#ffe45e', size: 6 },
      { x: COURT.right + 24, y: COURT.centerY - 12, vx: 90, vy: 50, life: 0.8, maxLife: 1.0, color: '#ff7a1a', size: 5 },
      { x: COURT.right + 12, y: COURT.centerY - 50, vx: -40, vy: -60, life: 0.6, maxLife: 1.0, color: '#ffe45e', size: 5 },
      { x: COURT.right + 28, y: COURT.centerY - 40, vx: 50, vy: 90, life: 0.75, maxLife: 1.0, color: '#ff7a1a', size: 6 },
    ];
    return { screen: SCREEN_PLAY };
  }

  if (name === 'end') {
    s.score = [2, 1];
    s.clock = 0;
    s.stamina = 88;
    s.timeElapsed = 180;
    return { screen: SCREEN_OVER };
  }

  return { screen: SCREEN_TITLE };
}
