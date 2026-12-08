// Keyboard and pointer input: maps keys and canvas clicks (with letterbox-aware
// coordinates) into a clean polling API for the main loop.
import { VIEW } from './config.js';

export const ACTION_PASS = 1 << 0;
export const ACTION_SHOOT = 1 << 1;
export const ACTION_ENTER = 1 << 2;
export const ACTION_PAUSE = 1 << 3;
export const ACTION_RESTART = 1 << 4;
export const ACTION_CLICK_SHOOT = 1 << 5;

const PREVENT_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'Enter',
]);

export function createInput(canvas, onFirstGesture) {
  const held = new Set();
  let pendingActions = 0;
  let clickTarget = { x: VIEW.width * 0.85, y: VIEW.height * 0.5 };
  let mousePos = { x: VIEW.width * 0.5, y: VIEW.height * 0.5 };
  let gestured = false;

  function notifyGesture() {
    if (!gestured) {
      gestured = true;
      if (onFirstGesture) onFirstGesture();
    }
  }

  function clientToLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height) || 1;
    const offsetX = (rect.width - VIEW.width * scale) / 2;
    const offsetY = (rect.height - VIEW.height * scale) / 2;
    const x = (clientX - rect.left - offsetX) / scale;
    const y = (clientY - rect.top - offsetY) / scale;
    return {
      x: Math.max(0, Math.min(VIEW.width, x)),
      y: Math.max(0, Math.min(VIEW.height, y)),
    };
  }

  function onKeyDown(e) {
    notifyGesture();
    if (PREVENT_CODES.has(e.code)) e.preventDefault();
    if (e.repeat) return;

    held.add(e.code);
    if (e.code === 'Space') pendingActions |= ACTION_PASS;
    else if (e.code === 'KeyK') pendingActions |= ACTION_SHOOT;
    else if (e.code === 'Enter') pendingActions |= ACTION_ENTER | ACTION_SHOOT;
    else if (e.code === 'KeyP') pendingActions |= ACTION_PAUSE;
    else if (e.code === 'KeyR') pendingActions |= ACTION_RESTART;
  }

  function onKeyUp(e) {
    held.delete(e.code);
  }

  function onBlur() {
    held.clear();
  }

  function onPointerMove(e) {
    mousePos = clientToLogical(e.clientX, e.clientY);
  }

  function onPointerDown(e) {
    notifyGesture();
    if (e.button !== 0) return;
    clickTarget = clientToLogical(e.clientX, e.clientY);
    mousePos = clickTarget;
    pendingActions |= ACTION_CLICK_SHOOT;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);

  function moveVector() {
    let dx = 0;
    let dy = 0;
    if (held.has('KeyA') || held.has('ArrowLeft')) dx -= 1;
    if (held.has('KeyD') || held.has('ArrowRight')) dx += 1;
    if (held.has('KeyW') || held.has('ArrowUp')) dy -= 1;
    if (held.has('KeyS') || held.has('ArrowDown')) dy += 1;
    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }
    return { x: dx, y: dy };
  }

  function isSprinting() {
    return held.has('ShiftLeft') || held.has('ShiftRight');
  }

  function takeActions() {
    const out = pendingActions;
    pendingActions = 0;
    return out;
  }

  function getClickTarget() {
    return clickTarget;
  }

  function getMousePos() {
    return mousePos;
  }

  return {
    moveVector,
    isSprinting,
    takeActions,
    getClickTarget,
    getMousePos,
  };
}
