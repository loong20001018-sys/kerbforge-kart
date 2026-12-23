// Keyboard + Mouse input handler mapped to the 1280x800 logical canvas.

import { CANVAS_H, CANVAS_W } from './config.js';

export function createInputController(canvas, callbacks) {
  const held = new Set();
  const hover = { x: -1, y: -1 };
  let useItemQueued = false;

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: -1, y: -1 };
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * CANVAS_H,
    };
  }

  function onKeyDown(e) {
    if (callbacks.onFirstGesture) callbacks.onFirstGesture();
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (!held.has(code)) {
      if (code === 'Space') useItemQueued = true;
      if (code === 'KeyM' && callbacks.onMuteToggle) callbacks.onMuteToggle();
      if (code === 'Enter' && callbacks.onConfirm) callbacks.onConfirm();
      if (code === 'Escape' && callbacks.onBack) callbacks.onBack();
      if (code === 'KeyR' && callbacks.onToggleReverse) callbacks.onToggleReverse();
    }
    held.add(code);
  }

  function onKeyUp(e) {
    held.delete(e.code);
  }

  function onMouseMove(e) {
    const pt = toLogical(e.clientX, e.clientY);
    hover.x = pt.x;
    hover.y = pt.y;
  }

  function onMouseDown(e) {
    if (callbacks.onFirstGesture) callbacks.onFirstGesture();
    const pt = toLogical(e.clientX, e.clientY);
    hover.x = pt.x;
    hover.y = pt.y;
    if (callbacks.onClick) callbacks.onClick(pt.x, pt.y);
  }

  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    hover,
    sampleControl() {
      const throttle = held.has('KeyW') || held.has('ArrowUp');
      const brake = held.has('KeyS') || held.has('ArrowDown');
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      const drift = held.has('ShiftLeft') || held.has('ShiftRight');
      const steer = (right ? 1 : 0) - (left ? 1 : 0);
      const useItemPressed = useItemQueued;
      useItemQueued = false;
      return { throttle, brake, drift, steer, useItemPressed };
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
    },
  };
}
