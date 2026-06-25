import { INPUT } from './constants.js';
import { clamp, normalize2D } from './utils/math.js';

const KEY_BINDINGS = new Map([
  ['KeyW', { axis: 'y', value: 1 }],
  ['ArrowUp', { axis: 'y', value: 1 }],
  ['KeyS', { axis: 'y', value: -1 }],
  ['ArrowDown', { axis: 'y', value: -1 }],
  ['KeyA', { axis: 'x', value: -1 }],
  ['ArrowLeft', { axis: 'x', value: -1 }],
  ['KeyD', { axis: 'x', value: 1 }],
  ['ArrowRight', { axis: 'x', value: 1 }],
]);

// Left/Right Shift fire the player's weapon (held = continuous fire, gated by the cooldown).
const FIRE_KEYS = new Set(['ShiftLeft', 'ShiftRight']);
const CONTROL_KEYS = new Set([...KEY_BINDINGS.keys(), 'Space', ...FIRE_KEYS]);
// A touch is treated as "tap to shoot" when it barely moves and is released quickly.
const TAP_MOVE_THRESHOLD = 12;
const TAP_MAX_DURATION = 260;

export class InputManager {
  constructor(rootElement) {
    this.rootElement = rootElement;
    this.keys = new Set();
    this.fireKeys = new Set();
    this.mouseFiring = false;
    this.listeners = new Map();
    this.pointer = {
      active: false,
      id: null,
      type: 'mouse',
      startX: 0,
      startY: 0,
      currentX: 0,
      currentY: 0,
      startTime: 0,
      moved: false,
    };

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handleContextMenu = this.handleContextMenu.bind(this);
    this.handleBlur = this.handleBlur.bind(this);
  }

  init() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.rootElement.addEventListener('pointerdown', this.handlePointerDown);
    this.rootElement.addEventListener('pointermove', this.handlePointerMove);
    this.rootElement.addEventListener('pointerup', this.handlePointerUp);
    this.rootElement.addEventListener('pointercancel', this.handlePointerUp);
    // Right mouse is a fire button during play; never pop the browser context menu over the game.
    this.rootElement.addEventListener('contextmenu', this.handleContextMenu);
  }

  // True while any held fire source (mouse button or Shift) is active. Polled each frame by Game.
  isFiring() {
    return this.mouseFiring || this.fireKeys.size > 0;
  }

  on(eventName, callback) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, new Set());
    }

    this.listeners.get(eventName).add(callback);
  }

  emit(eventName, payload) {
    this.listeners.get(eventName)?.forEach((callback) => callback(payload));
  }

  getMovement() {
    const keyboardMovement = this.getKeyboardMovement();
    const pointerMovement = this.getPointerMovement();

    return normalize2D(
      clamp(keyboardMovement.x + pointerMovement.x, -1, 1),
      clamp(keyboardMovement.y + pointerMovement.y, -1, 1),
    );
  }

  destroy() {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.rootElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.rootElement.removeEventListener('pointermove', this.handlePointerMove);
    this.rootElement.removeEventListener('pointerup', this.handlePointerUp);
    this.rootElement.removeEventListener('pointercancel', this.handlePointerUp);
    this.rootElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.listeners.clear();
  }

  handleContextMenu(event) {
    event.preventDefault();
  }

  handleBlur() {
    // Releasing focus should never leave the weapon stuck firing.
    this.keys.clear();
    this.fireKeys.clear();
    this.mouseFiring = false;
  }

  handleKeyDown(event) {
    if (CONTROL_KEYS.has(event.code)) {
      event.preventDefault();
    }

    if (KEY_BINDINGS.has(event.code)) {
      this.keys.add(event.code);
      return;
    }

    if (FIRE_KEYS.has(event.code)) {
      this.fireKeys.add(event.code);
      return;
    }

    if (event.code === 'Space' && !event.repeat) {
      this.emit('start');
    }

    if (event.code === 'KeyP' && !event.repeat) {
      this.emit('pause');
    }

    if (event.code === 'KeyH' && !event.repeat) {
      this.emit('togglemissions');
    }

    if (event.code === 'KeyR' && !event.repeat) {
      this.emit('restart');
    }

    if (event.code === 'KeyM' && !event.repeat) {
      this.emit('mainmenu');
    }
  }

  handleKeyUp(event) {
    if (CONTROL_KEYS.has(event.code)) {
      event.preventDefault();
    }

    this.keys.delete(event.code);
    this.fireKeys.delete(event.code);
  }

  handlePointerDown(event) {
    // Ignore presses on UI surfaces (menus, shop, tutorial, the mobile shoot button, etc.).
    if (event.target.closest('[data-ui-action], [data-shop-action], [data-shop-tab], .shop-panel, .settings-panel, .tutorial-banner, .shoot-button')) {
      return;
    }

    const isMouse = event.pointerType === 'mouse';
    const isRightMouse = isMouse && event.button === 2;

    // Left or right mouse button held = continuous fire.
    if (isMouse && (event.button === 0 || event.button === 2)) {
      this.mouseFiring = true;
    }

    // Right mouse only shoots; it must not hijack the movement drag.
    if (isRightMouse) {
      return;
    }

    this.pointer.active = true;
    this.pointer.id = event.pointerId;
    this.pointer.type = event.pointerType;
    this.pointer.startX = event.clientX;
    this.pointer.startY = event.clientY;
    this.pointer.currentX = event.clientX;
    this.pointer.currentY = event.clientY;
    this.pointer.startTime = performance.now();
    this.pointer.moved = false;
    this.rootElement.setPointerCapture?.(event.pointerId);
    this.emitPointerChange();
  }

  handlePointerMove(event) {
    if (!this.pointer.active || event.pointerId !== this.pointer.id) {
      return;
    }

    this.pointer.currentX = event.clientX;
    this.pointer.currentY = event.clientY;
    if (Math.hypot(event.clientX - this.pointer.startX, event.clientY - this.pointer.startY) > TAP_MOVE_THRESHOLD) {
      this.pointer.moved = true;
    }
    this.emitPointerChange();
  }

  handlePointerUp(event) {
    // Any mouse release ends held-fire, even if movement capture was on the other button.
    if (event.pointerType === 'mouse') {
      this.mouseFiring = false;
    }

    if (!this.pointer.active || event.pointerId !== this.pointer.id) {
      return;
    }

    // Touch/pen: a quick, near-stationary press is a tap-to-shoot (drag-to-move still works).
    if (this.pointer.type !== 'mouse') {
      const duration = performance.now() - this.pointer.startTime;
      if (!this.pointer.moved && duration < TAP_MAX_DURATION) {
        this.emit('shoot');
      }
    }

    this.rootElement.releasePointerCapture?.(event.pointerId);
    this.pointer.active = false;
    this.pointer.id = null;
    this.emitPointerChange();
  }

  getKeyboardMovement() {
    let x = 0;
    let y = 0;

    this.keys.forEach((code) => {
      const binding = KEY_BINDINGS.get(code);
      if (!binding) return;

      if (binding.axis === 'x') {
        x += binding.value;
      } else {
        y += binding.value;
      }
    });

    return normalize2D(clamp(x, -1, 1), clamp(y, -1, 1));
  }

  getPointerMovement() {
    if (!this.pointer.active) {
      return { x: 0, y: 0 };
    }

    const x = (this.pointer.currentX - this.pointer.startX) / INPUT.pointerSensitivity;
    const y = (this.pointer.startY - this.pointer.currentY) / INPUT.pointerSensitivity;
    const movement = normalize2D(clamp(x, -1, 1), clamp(y, -1, 1));

    if (Math.hypot(movement.x, movement.y) < INPUT.deadZone) {
      return { x: 0, y: 0 };
    }

    return movement;
  }

  emitPointerChange() {
    this.emit('pointerchange', {
      active: this.pointer.active,
      startX: this.pointer.startX,
      startY: this.pointer.startY,
      currentX: this.pointer.currentX,
      currentY: this.pointer.currentY,
    });
  }
}
