import { MISSIONS, STORAGE_KEYS } from './constants.js';

export class MissionManager {
  constructor(storage) {
    this.storage = storage;
    this.completed = new Set(this.storage.getArray(STORAGE_KEYS.completedMissions, []));
    this.resetRun();
  }

  resetRun() {
    this.runProgress = {
      time: 0,
      crystals: 0,
      distance: 0,
      powerups: 0,
      boss: 0,
    };
  }

  update(stats) {
    this.runProgress.time = stats.elapsedTime ?? this.runProgress.time;
    this.runProgress.crystals = stats.runCrystals ?? this.runProgress.crystals;
    this.runProgress.distance = stats.distance ?? this.runProgress.distance;
    this.runProgress.powerups = stats.powerupsUsed ?? this.runProgress.powerups;
    this.runProgress.boss = stats.bossSurvived ? 1 : this.runProgress.boss;

    const completedNow = [];

    MISSIONS.forEach((mission) => {
      if (this.completed.has(mission.id)) return;

      if (this.getProgress(mission) >= mission.goal) {
        this.completed.add(mission.id);
        completedNow.push(mission);
      }
    });

    if (completedNow.length > 0) {
      this.persist();
    }

    return completedNow;
  }

  getMissions() {
    return MISSIONS.map((mission) => ({
      ...mission,
      progress: Math.min(this.getProgress(mission), mission.goal),
      completed: this.completed.has(mission.id),
    }));
  }

  getProgress(mission) {
    return this.completed.has(mission.id)
      ? mission.goal
      : Math.floor(this.runProgress[mission.type] || 0);
  }

  resetAll() {
    this.completed.clear();
    this.resetRun();
    this.persist();
  }

  persist() {
    this.storage.setArray(STORAGE_KEYS.completedMissions, [...this.completed]);
  }
}
