import { COSMETICS, STORAGE_KEYS } from './constants.js';

const DEFAULT_SKIN = 'scout';
const DEFAULT_TRAIL = 'sky-trail';

export class CustomizationManager {
  constructor(storage) {
    this.storage = storage;
    this.load();
  }

  load() {
    this.purchasedSkins = new Set(this.storage.getArray(STORAGE_KEYS.purchasedSkins, [DEFAULT_SKIN]));
    this.purchasedTrails = new Set(this.storage.getArray(STORAGE_KEYS.purchasedTrails, [DEFAULT_TRAIL]));
    this.purchasedSkins.add(DEFAULT_SKIN);
    this.purchasedTrails.add(DEFAULT_TRAIL);

    this.equippedSkinId = this.storage.getString(STORAGE_KEYS.equippedSkin, DEFAULT_SKIN);
    this.equippedTrailId = this.storage.getString(STORAGE_KEYS.equippedTrail, DEFAULT_TRAIL);

    if (!this.purchasedSkins.has(this.equippedSkinId)) {
      this.equippedSkinId = DEFAULT_SKIN;
    }

    if (!this.purchasedTrails.has(this.equippedTrailId)) {
      this.equippedTrailId = DEFAULT_TRAIL;
    }

    this.persist();
  }

  getSkins() {
    return COSMETICS.skins.map((skin) => ({
      ...skin,
      unlocked: this.purchasedSkins.has(skin.id),
      equipped: this.equippedSkinId === skin.id,
    }));
  }

  getTrails() {
    return COSMETICS.trails.map((trail) => ({
      ...trail,
      unlocked: this.purchasedTrails.has(trail.id),
      equipped: this.equippedTrailId === trail.id,
    }));
  }

  getEquippedSkin() {
    return COSMETICS.skins.find((skin) => skin.id === this.equippedSkinId) || COSMETICS.skins[0];
  }

  getEquippedTrail() {
    return COSMETICS.trails.find((trail) => trail.id === this.equippedTrailId) || COSMETICS.trails[0];
  }

  purchase(type, id, currencyManager) {
    const item = this.findItem(type, id);
    if (!item) return { ok: false, message: 'Item unavailable.' };

    if (this.isUnlocked(type, id)) {
      this.equip(type, id);
      return { ok: true, message: `${item.name} equipped.` };
    }

    if (!currencyManager.spend(item.cost)) {
      return { ok: false, message: 'Not enough crystals.' };
    }

    this.getPurchasedSet(type).add(id);
    this.equip(type, id);
    this.persist();
    return { ok: true, message: `${item.name} unlocked.` };
  }

  equip(type, id) {
    const item = this.findItem(type, id);

    if (!item || !this.isUnlocked(type, id)) {
      return { ok: false, message: 'Unlock it first.' };
    }

    if (type === 'skin') {
      this.equippedSkinId = id;
    } else {
      this.equippedTrailId = id;
    }

    this.persist();
    return { ok: true, message: `${item.name} equipped.` };
  }

  resetAll() {
    this.purchasedSkins = new Set([DEFAULT_SKIN]);
    this.purchasedTrails = new Set([DEFAULT_TRAIL]);
    this.equippedSkinId = DEFAULT_SKIN;
    this.equippedTrailId = DEFAULT_TRAIL;
    this.persist();
  }

  isUnlocked(type, id) {
    return this.getPurchasedSet(type).has(id);
  }

  getPurchasedSet(type) {
    return type === 'skin' ? this.purchasedSkins : this.purchasedTrails;
  }

  findItem(type, id) {
    const collection = type === 'skin' ? COSMETICS.skins : COSMETICS.trails;
    return collection.find((item) => item.id === id);
  }

  persist() {
    this.storage.setArray(STORAGE_KEYS.purchasedSkins, [...this.purchasedSkins]);
    this.storage.setArray(STORAGE_KEYS.purchasedTrails, [...this.purchasedTrails]);
    this.storage.setString(STORAGE_KEYS.equippedSkin, this.equippedSkinId);
    this.storage.setString(STORAGE_KEYS.equippedTrail, this.equippedTrailId);
  }
}
