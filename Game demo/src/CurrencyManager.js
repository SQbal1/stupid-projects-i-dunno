import { CURRENCY, STORAGE_KEYS } from './constants.js';

export class CurrencyManager {
  constructor(storage) {
    this.storage = storage;
    this.totalCrystals = this.storage.getNumber(STORAGE_KEYS.totalCrystals, 0);
    this.resetRun();
  }

  resetRun() {
    this.runCrystals = 0;
    this.bonusCrystals = 0;
  }

  collectCrystals(amount = CURRENCY.ringValue) {
    const crystals = Math.max(0, Math.floor(amount));
    if (crystals === 0) return 0;

    this.runCrystals += crystals;
    this.addTotal(crystals);
    return crystals;
  }

  awardBonus(amount) {
    const crystals = Math.max(0, Math.floor(amount));
    if (crystals === 0) return 0;

    this.bonusCrystals += crystals;
    this.addTotal(crystals);
    return crystals;
  }

  awardEndBonus(score, distance) {
    const distanceBonus = Math.floor(distance / CURRENCY.endDistanceDivisor);
    const scoreBonus = Math.floor(score / CURRENCY.endScoreDivisor);

    return this.awardBonus(distanceBonus + scoreBonus);
  }

  spend(amount) {
    const cost = Math.max(0, Math.floor(amount));

    if (this.totalCrystals < cost) {
      return false;
    }

    this.totalCrystals -= cost;
    this.persist();
    return true;
  }

  addTotal(amount) {
    this.totalCrystals += Math.max(0, Math.floor(amount));
    this.persist();
  }

  getRunEarned() {
    return this.runCrystals + this.bonusCrystals;
  }

  resetAll() {
    this.totalCrystals = 0;
    this.resetRun();
    this.persist();
  }

  persist() {
    this.storage.setNumber(STORAGE_KEYS.totalCrystals, this.totalCrystals);
  }
}
