import { STORAGE_KEYS } from './constants.js';

export class StorageManager {
  constructor(storage = window.localStorage) {
    this.storage = storage;
  }

  getNumber(key, fallback = 0) {
    const raw = this.safeGet(key);
    const value = Number(raw);

    return Number.isFinite(value) ? value : fallback;
  }

  setNumber(key, value) {
    this.safeSet(key, String(Math.max(0, Math.floor(value))));
  }

  getString(key, fallback = '') {
    const raw = this.safeGet(key);

    return typeof raw === 'string' && raw.length > 0 ? raw : fallback;
  }

  setString(key, value) {
    this.safeSet(key, String(value));
  }

  getArray(key, fallback = []) {
    const raw = this.safeGet(key);
    if (!raw) return [...fallback];

    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [...fallback];
    } catch {
      return [...fallback];
    }
  }

  setArray(key, value) {
    this.safeSet(key, JSON.stringify(Array.isArray(value) ? value : []));
  }

  resetProgress() {
    const preservedSettings = new Set([
      STORAGE_KEYS.musicVolume,
      STORAGE_KEYS.sfxVolume,
      STORAGE_KEYS.masterMuted,
      STORAGE_KEYS.showGameplayMissions,
      STORAGE_KEYS.reducedVisualEffects,
      STORAGE_KEYS.cameraShake,
    ]);

    Object.values(STORAGE_KEYS).forEach((key) => {
      if (!preservedSettings.has(key)) {
        this.safeRemove(key);
      }
    });
  }

  safeGet(key) {
    try {
      return this.storage.getItem(key);
    } catch {
      return null;
    }
  }

  safeSet(key, value) {
    try {
      this.storage.setItem(key, value);
    } catch {
      // localStorage can be unavailable in private modes; the game should still run.
    }
  }

  safeRemove(key) {
    try {
      this.storage.removeItem(key);
    } catch {
      // Ignore storage failures and keep the in-memory session alive.
    }
  }
}
