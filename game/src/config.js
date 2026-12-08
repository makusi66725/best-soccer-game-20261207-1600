// All tuning, dimensions, team rosters, and colour palette in one place.

export const VIEW = { width: 1280, height: 800 };

export const COURT = {
  left: 110,
  right: 1170,
  top: 150,
  bottom: 710,
  width: 1060,
  height: 560,
  centerX: 640,
  centerY: 430,
  goalWidth: 140,
  goalTop: 430 - 70,
  goalBottom: 430 + 70,
  goalDepth: 42,
  postRadius: 6,
  centerCircleRadius: 84,
  penaltyRadius: 112,
};

export const STEP = 1 / 60;
export const MATCH_SECONDS = 180;
export const GOAL_BANNER_SECONDS = 2.1;

export const PLAYER_RADIUS = 16;
export const BALL_RADIUS = 9;

export const SPEED_OUTFIELD = 230;
export const SPEED_SPRINT = 330;
export const SPEED_GK = 200;
export const SPEED_GK_DIVE = 360;
export const GK_DIVE_TRIGGER_DIST = 260;

export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 34;
export const STAMINA_REGEN = 22;

export const SHOT_SPEED = 620;
export const PASS_SPEED = 520;
export const INTERCEPT_RADIUS = 26;
export const STEAL_COOLDOWN = 0.6;
export const KICK_PICKUP_COOLDOWN = 0.22;

export const BALL_FRICTION = 0.985;
export const WALL_RESTITUTION = 0.78;
export const GRAVITY = 520;
export const SHOT_LIFT_VELOCITY = 175;

export const TEAM_GARUDA = 0;
export const TEAM_BULAN = 1;

export const TEAMS = [
  {
    id: TEAM_GARUDA,
    name: 'GARUDA SENJA',
    short: 'GARUDA',
    color: '#ff7a1a',
    accent: '#ffd3ad',
    gkColor: '#ffb32c',
    attackDir: 1,
    roster: [
      { num: 1, name: 'Hendra', role: 'GK' },
      { num: 4, name: 'Bima', role: 'DEF' },
      { num: 7, name: 'Raka', role: 'MID' },
      { num: 10, name: 'Dimas', role: 'FWD' },
      { num: 9, name: 'Fajar', role: 'FWD' },
    ],
  },
  {
    id: TEAM_BULAN,
    name: 'BULAN BIRU',
    short: 'BULAN',
    color: '#2f7bff',
    accent: '#bfd8ff',
    gkColor: '#1dc9e0',
    attackDir: -1,
    roster: [
      { num: 1, name: 'Rizky', role: 'GK' },
      { num: 5, name: 'Gilang', role: 'DEF' },
      { num: 8, name: 'Arka', role: 'MID' },
      { num: 11, name: 'Yoga', role: 'FWD' },
      { num: 9, name: 'Bagas', role: 'FWD' },
    ],
  },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const PALETTE = {
  letterbox: '#120e24',
  skyTop: '#1a1336',
  skyMid: '#582552',
  skyHorizon: '#e06338',
  skyGlow: '#ff984a',
  skyline: '#130f26',
  windowLit: 'rgba(255, 214, 130, 0.55)',
  courtDark: '#106b60',
  courtLight: '#147a6e',
  courtApron: '#1b2232',
  courtLine: 'rgba(244, 250, 248, 0.88)',
  boards: '#222b3d',
  goalPost: '#f4f7fa',
  goalNet: 'rgba(235, 244, 250, 0.28)',
  crowd: '#121524',
  hudBg: 'rgba(13, 16, 28, 0.86)',
  hudBorder: 'rgba(255, 255, 255, 0.16)',
  textLight: '#f6f8fc',
  textMuted: '#b7c1d6',
  controlRing: '#ffe45e',
  ballWhite: '#f8fafc',
  ballPatch: '#1c2333',
  shadow: 'rgba(6, 10, 18, 0.38)',
};
