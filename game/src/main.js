// Boot and fixed-timestep main loop for Senja Futsal — Dusk Court Derby.
// Supports ?shot=start|play|goal|end&seed=N for deterministic screenshot capture.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  ACTION_CLICK_SHOOT,
  ACTION_ENTER,
  ACTION_PASS,
  ACTION_PAUSE,
  ACTION_RESTART,
  ACTION_SHOOT,
  createInput,
} from './input.js';
import {
  createWorld,
  EVENT_FULL_TIME,
  EVENT_GOAL,
  EVENT_KICK,
  EVENT_KICKOFF,
  EVENT_PASS,
  EVENT_WALL,
} from './world.js';
import {
  createRenderer,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const audio = createAudio();
  const input = createInput(canvas, () => audio.unlock());
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(msg) {
    statusEl.textContent = msg;
  }

  function startMatch() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.playWhistle();
    announce('Kick off! Garuda Senja versus Bulan Biru.');
  }

  function handleActions() {
    const raw = input.takeActions();

    if (screen === SCREEN_TITLE) {
      if (raw & ACTION_ENTER) {
        startMatch();
      }
      return { pass: false, shoot: false, clickShoot: false };
    }

    if (screen === SCREEN_OVER) {
      if (raw & (ACTION_RESTART | ACTION_ENTER)) {
        startMatch();
      }
      return { pass: false, shoot: false, clickShoot: false };
    }

    if (raw & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Resumed.');
      }
    }

    return {
      pass: Boolean(raw & ACTION_PASS),
      shoot: Boolean(raw & ACTION_SHOOT),
      clickShoot: Boolean(raw & ACTION_CLICK_SHOOT),
    };
  }

  function playEvents(events) {
    if (events & EVENT_GOAL) {
      audio.playGoalCheer();
      const s = world.state;
      announce(`Goal! Garuda Senja ${s.score[0]}, Bulan Biru ${s.score[1]}.`);
    } else if (events & EVENT_FULL_TIME) {
      screen = SCREEN_OVER;
      audio.playFullTimeWhistle();
      const s = world.state;
      announce(`Full time. Garuda Senja ${s.score[0]}, Bulan Biru ${s.score[1]}. Press R to play again.`);
    } else if (events & EVENT_KICKOFF) {
      audio.playWhistle();
    } else if (events & EVENT_KICK) {
      audio.playKick();
    } else if (events & EVENT_PASS) {
      audio.playPass();
    } else if (events & EVENT_WALL) {
      audio.playWallBounce();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = handleActions();

    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let pendingActions = actions;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        const events = world.step(
          STEP,
          input.moveVector(),
          input.isSprinting(),
          pendingActions,
          input.getClickTarget(),
          screen === SCREEN_TITLE,
        );
        pendingActions = { pass: false, shoot: false, clickShoot: false };
        playEvents(events);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }

    renderer.draw(world.state, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Senja Futsal — Dusk Court Derby. Press Enter to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
