import { AUDIO, STORAGE_KEYS } from './constants.js';
import { clamp } from './utils/math.js';

export class AudioManager {
  constructor(storage = null) {
    this.storage = storage;
    this.context = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.musicNodes = [];
    this.lastPlayed = new Map();
    this.enabled = typeof window !== 'undefined' && Boolean(window.AudioContext || window.webkitAudioContext);
    this.musicVolume = this.readVolume(STORAGE_KEYS.musicVolume, AUDIO.defaultMusicVolume);
    this.sfxVolume = this.readVolume(STORAGE_KEYS.sfxVolume, AUDIO.defaultSfxVolume);
    this.muted = this.storage?.getString(STORAGE_KEYS.masterMuted, 'false') === 'true';
    this.resumePromise = null;
  }

  unlock() {
    if (!this.enabled) return Promise.resolve(false);

    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.context = new AudioContext();
      this.masterGain = this.context.createGain();
      this.sfxGain = this.context.createGain();
      this.musicGain = this.context.createGain();
      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.context.destination);
      this.applyGainSettings();
    }

    if (this.context.state === 'suspended') {
      if (this.resumePromise) {
        return this.resumePromise;
      }

      this.resumePromise = this.context.resume()
        .catch(() => false)
        .finally(() => {
          this.resumePromise = null;
        });
      return this.resumePromise;
    }

    return Promise.resolve(true);
  }

  getSettings() {
    return {
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
      muted: this.muted,
    };
  }

  setMusicVolume(value) {
    this.musicVolume = clamp(Number(value), 0, 1);
    this.storage?.setNumber(STORAGE_KEYS.musicVolume, Math.round(this.musicVolume * 100));
    this.applyGainSettings();
  }

  setSfxVolume(value) {
    this.sfxVolume = clamp(Number(value), 0, 1);
    this.storage?.setNumber(STORAGE_KEYS.sfxVolume, Math.round(this.sfxVolume * 100));
    this.applyGainSettings();
  }

  setMuted(isMuted) {
    this.muted = Boolean(isMuted);
    this.storage?.setString(STORAGE_KEYS.masterMuted, String(this.muted));
    this.applyGainSettings();
  }

  startMusic() {
    this.unlock();
    if (!this.context || this.musicNodes.length > 0 || this.muted || this.musicVolume <= 0) return;

    const base = this.createMusicOscillator(110, 'sine', 0.018);
    const shimmer = this.createMusicOscillator(220, 'triangle', 0.009);
    this.musicNodes = [base, shimmer];
  }

  stopMusic() {
    if (!this.context) return;

    this.musicNodes.forEach(({ oscillator, gain }) => {
      const now = this.context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.08);
      oscillator.stop(now + 0.22);
    });
    this.musicNodes = [];
  }

  playUIClick() {
    this.playTone(520, 0.045, 0.018, 'triangle');
    this.playTone(740, 0.055, 0.012, 'triangle', 0.025);
  }

  playUIHover() {
    if (!this.canPlay('ui-hover', AUDIO.uiHoverRateLimit)) return;
    this.playTone(620, 0.035, 0.006, 'sine');
  }

  playStart() {
    this.playTone(330, 0.06, 0.035, 'triangle');
    this.playTone(520, 0.12, 0.03, 'triangle', 0.07);
  }

  playCrystalCollect() {
    if (!this.canPlay('crystal', AUDIO.collectRateLimit)) return;
    this.playTone(720, 0.08, 0.035, 'sine');
    this.playTone(1080, 0.11, 0.025, 'sine', 0.05);
  }

  playCollect() {
    this.playCrystalCollect();
  }

  playPowerupCollect(type = 'powerup') {
    const base = type === 'shield' ? 420 : type === 'magnet' ? 540 : 360;
    this.playTone(base, 0.08, 0.032, 'triangle');
    this.playTone(base * 1.5, 0.14, 0.023, 'sine', 0.055);
  }

  playShieldActivate() {
    this.playTone(300, 0.12, 0.026, 'sine');
    this.playTone(620, 0.18, 0.024, 'triangle', 0.045);
  }

  playShieldAbsorb() {
    this.playTone(170, 0.12, 0.04, 'square');
    this.playTone(420, 0.18, 0.028, 'triangle', 0.05);
  }

  playCrash() {
    this.playTone(140, 0.26, 0.05, 'sawtooth');
    this.playTone(70, 0.32, 0.04, 'square', 0.04);
  }

  playShoot() {
    if (!this.canPlay('shoot', AUDIO.shootRateLimit)) return;
    this.playTone(880, 0.05, 0.018, 'square');
    this.playTone(1320, 0.06, 0.012, 'square', 0.015);
  }

  playBossAppear() {
    this.playTone(90, 0.32, 0.04, 'sawtooth');
    this.playTone(180, 0.4, 0.03, 'triangle', 0.08);
  }

  playBossHit() {
    if (!this.canPlay('boss-hit', 0.07)) return;
    this.playTone(260, 0.07, 0.025, 'square');
    this.playTone(520, 0.06, 0.014, 'triangle', 0.025);
  }

  playBossDefeated() {
    this.playTone(180, 0.16, 0.04, 'sawtooth');
    this.playTone(440, 0.18, 0.034, 'triangle', 0.12);
    this.playTone(660, 0.24, 0.03, 'sine', 0.25);
  }

  playTutorialStep() {
    this.playTone(640, 0.06, 0.02, 'triangle');
    this.playTone(920, 0.09, 0.018, 'sine', 0.045);
  }

  playMissionComplete() {
    this.playTone(520, 0.08, 0.028, 'triangle');
    this.playTone(784, 0.12, 0.025, 'triangle', 0.06);
    this.playTone(1040, 0.16, 0.02, 'sine', 0.14);
  }

  playBiomeTransition() {
    if (!this.canPlay('biome', 2.4)) return;
    this.playTone(240, 0.2, 0.018, 'sine');
    this.playTone(360, 0.28, 0.014, 'triangle', 0.08);
  }

  playVictory() {
    this.playTone(440, 0.1, 0.03, 'triangle');
    this.playTone(660, 0.14, 0.028, 'triangle', 0.08);
    this.playTone(880, 0.22, 0.024, 'sine', 0.18);
  }

  createMusicOscillator(frequency, type, volume) {
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const now = this.context.currentTime;

    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.type = type;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.setTargetAtTime(volume, now, 0.7);
    oscillator.connect(gain);
    gain.connect(this.musicGain);
    oscillator.start(now);
    return { oscillator, gain };
  }

  playTone(frequency, duration, volume, type = 'sine', delay = 0) {
    if (this.muted) return;
    this.unlock();
    if (!this.context || !this.sfxGain || this.sfxVolume <= 0) return;

    if (this.context.state === 'suspended' && this.resumePromise) {
      this.resumePromise.then(() => {
        if (!this.muted && this.context?.state === 'running') {
          this.scheduleTone(frequency, duration, volume, type, delay);
        }
      });
      return;
    }

    this.scheduleTone(frequency, duration, volume, type, delay);
  }

  scheduleTone(frequency, duration, volume, type = 'sine', delay = 0) {
    const startTime = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const scaledVolume = Math.max(0.0001, Math.min(0.18, volume * AUDIO.sfxBoost));

    oscillator.frequency.setValueAtTime(frequency, startTime);
    oscillator.type = type;
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(scaledVolume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    oscillator.connect(gain);
    gain.connect(this.sfxGain);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.03);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  }

  canPlay(id, interval) {
    if (!this.context) return true;

    const now = this.context.currentTime;
    const last = this.lastPlayed.get(id) ?? -Infinity;
    if (now - last < interval) return false;

    this.lastPlayed.set(id, now);
    return true;
  }

  applyGainSettings() {
    if (!this.masterGain) return;

    const now = this.context.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.musicVolume, now, 0.12);
  }

  readVolume(key, fallback) {
    const raw = this.storage?.getNumber(key, Math.round(fallback * 100)) ?? Math.round(fallback * 100);
    return clamp(raw / 100, 0, 1);
  }
}
