import { soundEngine } from './sound';
import {
  CROP_SPECS,
  CROP_UNLOCK_COSTS,
  DRONE_SPEEDS,
  Direction,
  EntityType,
  FarmSnapshot,
  FloatingEffect,
  GAME_LEVELS,
  GRID_SIZES,
  GRID_UPGRADE_COSTS,
  GroundType,
  Inventory,
  ITEM_LABELS,
  ItemType,
  SPEED_UPGRADE_COSTS,
  TileState,
  UpgradeLevels,
  WATER_CAPACITIES,
  WATER_UPGRADE_COSTS,
} from './types';

const STORAGE_KEY = 'kebun_sawit_save_v2';

export interface SavedState {
  level?: number;
  inventory: Inventory;
  waterTank: number;
  upgrades: UpgradeLevels;
  totalHarvested: number;
  tiles?: TileState[][];
  code?: string;
}

function createInitialInventory(): Inventory {
  return {
    [ItemType.Biomassa]: 0,
    [ItemType.Pupuk]: 0,
    [ItemType.TBS]: 0,
    [ItemType.CPO]: 0,
    [ItemType.Energi]: 0,
  };
}

function createInitialUpgrades(): UpgradeLevels {
  return {
    gridLevel: 0,
    speedLevel: 0,
    waterLevel: 0,
    unlockedCrops: {
      [EntityType.Rumput]: true,
      [EntityType.Kacangan]: false,
      [EntityType.SawitTenera]: false,
      [EntityType.SawitUnggul]: false,
      [EntityType.Biogas]: false,
    },
  };
}

function makeTile(x: number, y: number, starterGrowth = 0.4): TileState {
  return {
    x,
    y,
    ground: GroundType.Semak,
    entity: EntityType.Rumput,
    growth: Math.min(1, starterGrowth + Math.random() * 0.55),
    water: 0.25,
    plantedAt: 0,
  };
}

export class SawitSimulation {
  public level = 1;
  public upgrades: UpgradeLevels;
  public inventory: Inventory;
  public waterTank: number;
  public totalHarvested = 0;
  public droneX = 0;
  public droneY = 0;
  public visualX = 0;
  public visualY = 0;
  public flipProgress = 0;
  public harvestDipProgress = 0;
  public tiles: TileState[][] = [];
  public effects: FloatingEffect[] = [];

  private nextEffectId = 1;
  private turboActionsCounter = 0;
  private simTime = 0;
  private onWarn?: (msg: string) => void;
  private lastWarnTime = 0;

  constructor(onWarn?: (msg: string) => void) {
    this.onWarn = onWarn;
    this.upgrades = createInitialUpgrades();
    this.inventory = createInitialInventory();
    this.waterTank = this.getMaxWaterTank();
    this.initGrid(this.getWorldSize());
  }

  public getWorldSize(): number {
    return GRID_SIZES[this.upgrades.gridLevel] ?? 1;
  }

  public getMaxWaterTank(): number {
    return WATER_CAPACITIES[this.upgrades.waterLevel] ?? 10;
  }

  public getBaseDroneSpeed(): number {
    return DRONE_SPEEDS[this.upgrades.speedLevel] ?? 1.3;
  }

  public isTurboActive(): boolean {
    return this.inventory[ItemType.Energi] > 0;
  }

  public getEffectiveDroneSpeed(): number {
    const base = this.getBaseDroneSpeed();
    return this.isTurboActive() ? base * 1.65 : base;
  }

  private initGrid(size: number) {
    this.tiles = [];
    for (let x = 0; x < size; x++) {
      const col: TileState[] = [];
      for (let y = 0; y < size; y++) {
        col.push(makeTile(x, y, 0.45));
      }
      this.tiles.push(col);
    }
    this.droneX = 0;
    this.droneY = 0;
    this.visualX = 0;
    this.visualY = 0;
  }

  private warnThrottled(msg: string) {
    const now = performance.now();
    if (now - this.lastWarnTime > 2500) {
      this.lastWarnTime = now;
      this.onWarn?.(msg);
    }
  }

  private pushEffect(
    x: number,
    y: number,
    text: string,
    color: string,
    kind: FloatingEffect['kind'],
    entity?: EntityType
  ) {
    if (this.effects.length > 28) {
      this.effects.shift();
    }
    this.effects.push({
      id: this.nextEffectId++,
      x,
      y,
      text,
      color,
      age: 0,
      kind,
      entity,
    });
  }

  public tick(dt: number) {
    const clampedDt = Math.min(dt, 0.1);
    this.simTime += clampedDt;

    // Passive irrigation refill
    const refillRate = 0.75 + this.upgrades.waterLevel * 0.55;
    this.waterTank = Math.min(this.getMaxWaterTank(), this.waterTank + clampedDt * refillRate);

    // Smooth visual drone interpolation
    const followSpeed = Math.max(10, this.getEffectiveDroneSpeed() * 5.2);
    const dx = this.droneX - this.visualX;
    const dy = this.droneY - this.visualY;
    if (Math.abs(dx) > 1.5) {
      this.visualX = this.droneX;
    } else {
      this.visualX += dx * Math.min(1, clampedDt * followSpeed);
    }
    if (Math.abs(dy) > 1.5) {
      this.visualY = this.droneY;
    } else {
      this.visualY += dy * Math.min(1, clampedDt * followSpeed);
    }

    if (this.flipProgress > 0) {
      this.flipProgress = Math.max(0, this.flipProgress - clampedDt * 2.2);
    }
    if (this.harvestDipProgress > 0) {
      this.harvestDipProgress = Math.max(0, this.harvestDipProgress - clampedDt * 3.2);
    }

    // Update crop growth and soil moisture
    const n = this.getWorldSize();
    for (let x = 0; x < n; x++) {
      for (let y = 0; y < n; y++) {
        const tile = this.tiles[x][y];
        if (tile.water > 0) {
          tile.water = Math.max(0, tile.water - clampedDt * 0.022);
        }
        if (tile.entity === null && tile.ground === GroundType.Semak) {
          tile.entity = EntityType.Rumput;
          tile.growth = 0;
        }
        if (tile.entity && tile.growth < 1) {
          const spec = CROP_SPECS[tile.entity];
          const moistureBoost = 1 + tile.water * 1.5;
          tile.growth = Math.min(1, tile.growth + (clampedDt * moistureBoost) / spec.growSeconds);
        }
      }
    }

    // Update floating particles/text
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].age += clampedDt * 1.15;
      if (this.effects[i].age >= 1) {
        this.effects.splice(i, 1);
      }
    }
  }

  private consumeTurboTick() {
    if (this.inventory[ItemType.Energi] > 0) {
      this.turboActionsCounter++;
      if (this.turboActionsCounter >= 6) {
        this.turboActionsCounter = 0;
        this.inventory[ItemType.Energi] = Math.max(0, this.inventory[ItemType.Energi] - 1);
      }
    }
  }

  // --- Drone & Plantation API ---

  public move(dir: Direction): boolean {
    const n = this.getWorldSize();
    switch (dir) {
      case Direction.North:
        this.droneY = (this.droneY + 1) % n;
        break;
      case Direction.South:
        this.droneY = (this.droneY - 1 + n) % n;
        break;
      case Direction.East:
        this.droneX = (this.droneX + 1) % n;
        break;
      case Direction.West:
        this.droneX = (this.droneX - 1 + n) % n;
        break;
      default:
        return false;
    }
    this.consumeTurboTick();
    return true;
  }

  public getCurrentTile(): TileState {
    return this.tiles[this.droneX][this.droneY];
  }

  public canHarvest(): boolean {
    const tile = this.getCurrentTile();
    return tile.entity !== null && tile.growth >= 1;
  }

  public harvest(): boolean {
    const tile = this.getCurrentTile();
    if (!tile.entity || tile.growth < 1) {
      return false;
    }
    const harvestedEntity = tile.entity;
    const spec = CROP_SPECS[harvestedEntity];
    const yieldItem = spec.yieldItem;
    const amount = spec.yieldAmount;
    this.inventory[yieldItem] = (this.inventory[yieldItem] ?? 0) + amount;
    this.totalHarvested += 1;
    this.harvestDipProgress = 1;

    const label = ITEM_LABELS[yieldItem].name;
    this.pushEffect(
      this.droneX,
      this.droneY,
      `+${amount} ${label}`,
      ITEM_LABELS[yieldItem].color,
      'harvest',
      harvestedEntity
    );
    soundEngine.playHarvest(harvestedEntity);

    if (tile.ground === GroundType.Semak) {
      tile.entity = EntityType.Rumput;
      tile.growth = 0;
    } else {
      tile.entity = null;
      tile.growth = 0;
    }
    this.consumeTurboTick();
    return true;
  }

  public till(): boolean {
    const tile = this.getCurrentTile();
    if (tile.ground === GroundType.Semak) {
      tile.ground = GroundType.TanahGembur;
      if (tile.entity === EntityType.Rumput) {
        tile.entity = null;
        tile.growth = 0;
      }
      this.pushEffect(this.droneX, this.droneY, 'Gembur', '#b45309', 'till');
    } else {
      tile.ground = GroundType.Semak;
      if (tile.entity === null) {
        tile.entity = EntityType.Rumput;
        tile.growth = 0;
      } else if (CROP_SPECS[tile.entity].requiresSoil) {
        tile.entity = EntityType.Rumput;
        tile.growth = 0;
      }
      this.pushEffect(this.droneX, this.droneY, 'Semak', '#65a30d', 'till');
    }
    soundEngine.playTill();
    this.consumeTurboTick();
    return true;
  }

  public plant(entity: EntityType): boolean {
    if (!CROP_SPECS[entity]) {
      this.warnThrottled(`Jenis tanaman tidak dikenal: ${String(entity)}`);
      return false;
    }
    if (!this.upgrades.unlockedCrops[entity]) {
      this.warnThrottled(
        `${CROP_SPECS[entity].shortName} belum dibuka. Buka dulu di tab Riset & Upgrade.`
      );
      return false;
    }

    const spec = CROP_SPECS[entity];
    const tile = this.getCurrentTile();

    if (spec.requiresSoil && tile.ground !== GroundType.TanahGembur) {
      this.warnThrottled(
        `${spec.shortName} butuh TanahGembur. Panggil till() terlebih dahulu sebelum plant().`
      );
      return false;
    }

    if (tile.entity === entity && tile.growth < 1) {
      return false;
    }

    if (tile.entity !== null && tile.entity !== EntityType.Rumput) {
      return false;
    }

    // Check planting cost
    for (const [itemKey, req] of Object.entries(spec.plantCost) as [ItemType, number][]) {
      if ((this.inventory[itemKey] ?? 0) < req) {
        return false;
      }
    }

    // Deduct cost
    for (const [itemKey, req] of Object.entries(spec.plantCost) as [ItemType, number][]) {
      this.inventory[itemKey] -= req;
    }

    tile.entity = entity;
    tile.growth = 0;
    tile.plantedAt = this.simTime;
    this.pushEffect(this.droneX, this.droneY, `Tanam ${spec.shortName}`, spec.color, 'plant');
    soundEngine.playPlant();
    this.consumeTurboTick();
    return true;
  }

  public useWater(): boolean {
    if (this.waterTank < 1) {
      return false;
    }
    const tile = this.getCurrentTile();
    this.waterTank -= 1;
    tile.water = Math.min(1, tile.water + 0.55);
    this.pushEffect(this.droneX, this.droneY, 'Siram', '#38bdf8', 'water');
    soundEngine.playWater();
    this.consumeTurboTick();
    return true;
  }

  public getWater(): number {
    return Number(this.getCurrentTile().water.toFixed(3));
  }

  public getPosX(): number {
    return this.droneX;
  }

  public getPosY(): number {
    return this.droneY;
  }

  public getEntityType(): EntityType | null {
    return this.getCurrentTile().entity;
  }

  public getGroundType(): GroundType {
    return this.getCurrentTile().ground;
  }

  public numItems(item: ItemType): number {
    return this.inventory[item] ?? 0;
  }

  public clear(): void {
    this.initGrid(this.getWorldSize());
    this.pushEffect(0, 0, 'Reset Lahan', '#94a3b8', 'till');
  }

  public doAFlip(): void {
    this.flipProgress = 1;
  }

  public getTime(): number {
    return Number(this.simTime.toFixed(2));
  }

  // --- Upgrades ---

  public canAfford(cost: Partial<Inventory>): boolean {
    for (const [item, amount] of Object.entries(cost) as [ItemType, number][]) {
      if ((this.inventory[item] ?? 0) < amount) return false;
    }
    return true;
  }

  private spend(cost: Partial<Inventory>): boolean {
    if (!this.canAfford(cost)) return false;
    for (const [item, amount] of Object.entries(cost) as [ItemType, number][]) {
      this.inventory[item] -= amount;
    }
    return true;
  }

  public upgradeGrid(): boolean {
    const lvl = this.upgrades.gridLevel;
    if (lvl >= GRID_SIZES.length - 1) return false;
    const cost = GRID_UPGRADE_COSTS[lvl];
    if (!cost || !this.spend(cost)) return false;

    const oldSize = this.getWorldSize();
    this.upgrades.gridLevel = lvl + 1;
    const newSize = this.getWorldSize();

    for (let x = 0; x < newSize; x++) {
      if (!this.tiles[x]) this.tiles[x] = [];
      for (let y = 0; y < newSize; y++) {
        if (x >= oldSize || y >= oldSize || !this.tiles[x][y]) {
          this.tiles[x][y] = makeTile(x, y, 0.35);
        }
      }
    }
    soundEngine.playUpgrade();
    return true;
  }

  public upgradeSpeed(): boolean {
    const lvl = this.upgrades.speedLevel;
    if (lvl >= DRONE_SPEEDS.length - 1) return false;
    const cost = SPEED_UPGRADE_COSTS[lvl];
    if (!cost || !this.spend(cost)) return false;
    this.upgrades.speedLevel = lvl + 1;
    soundEngine.playUpgrade();
    return true;
  }

  public upgradeWater(): boolean {
    const lvl = this.upgrades.waterLevel;
    if (lvl >= WATER_CAPACITIES.length - 1) return false;
    const cost = WATER_UPGRADE_COSTS[lvl];
    if (!cost || !this.spend(cost)) return false;
    this.upgrades.waterLevel = lvl + 1;
    this.waterTank = this.getMaxWaterTank();
    soundEngine.playUpgrade();
    return true;
  }

  public unlockCrop(entity: EntityType): boolean {
    if (this.upgrades.unlockedCrops[entity]) return false;
    const cost = CROP_UNLOCK_COSTS[entity];
    if (!this.spend(cost)) return false;
    this.upgrades.unlockedCrops[entity] = true;
    soundEngine.playUpgrade();
    return true;
  }

  private ensureGridLevel(targetLevel: number) {
    if (this.upgrades.gridLevel >= targetLevel) return;
    const oldSize = this.getWorldSize();
    this.upgrades.gridLevel = Math.min(GRID_SIZES.length - 1, targetLevel);
    const newSize = this.getWorldSize();

    for (let x = 0; x < newSize; x++) {
      if (!this.tiles[x]) this.tiles[x] = [];
      for (let y = 0; y < newSize; y++) {
        if (x >= oldSize || y >= oldSize || !this.tiles[x][y]) {
          this.tiles[x][y] = makeTile(x, y, 0.35);
        }
      }
    }
  }

  public claimLevelUp(): { newLevel: number; rewardMessage: string } | null {
    const spec = GAME_LEVELS.find((l) => l.level === this.level);
    if (!spec) return null;
    const prog = spec.getProgress(this.inventory, this.getWorldSize(), this.totalHarvested);
    if (!prog.completed) return null;

    const currentLvl = this.level;
    this.level = currentLvl + 1;

    switch (currentLvl) {
      case 1:
        this.ensureGridLevel(1); // 1x1 -> 2x2
        this.upgrades.unlockedCrops[EntityType.Kacangan] = true;
        break;
      case 2:
        this.ensureGridLevel(2); // 2x2 -> 3x3
        this.upgrades.unlockedCrops[EntityType.SawitTenera] = true;
        this.inventory[ItemType.Biomassa] += 4;
        break;
      case 3:
        this.ensureGridLevel(3); // 3x3 -> 4x4
        this.upgrades.speedLevel = Math.max(this.upgrades.speedLevel, 1);
        break;
      case 4:
        this.ensureGridLevel(4); // 4x4 -> 5x5
        this.upgrades.unlockedCrops[EntityType.SawitUnggul] = true;
        break;
      case 5:
        this.ensureGridLevel(5); // 5x5 -> 6x6
        this.upgrades.unlockedCrops[EntityType.Biogas] = true;
        break;
      case 6:
        this.ensureGridLevel(6); // 6x6 -> 8x8
        this.upgrades.speedLevel = Math.max(this.upgrades.speedLevel, 2);
        break;
      case 7:
        this.ensureGridLevel(7); // 8x8 -> 10x10 (max)
        this.upgrades.speedLevel = Math.max(this.upgrades.speedLevel, 3);
        break;
      case 8:
        this.upgrades.speedLevel = Math.max(this.upgrades.speedLevel, 4);
        break;
    }

    soundEngine.playUpgrade();
    this.pushEffect(this.droneX, this.droneY, `Level ${this.level}!`, '#f59e0b', 'harvest');
    return { newLevel: this.level, rewardMessage: spec.rewardSummary };
  }

  public resetProgress() {
    this.level = 1;
    this.upgrades = createInitialUpgrades();
    this.inventory = createInitialInventory();
    this.totalHarvested = 0;
    this.harvestDipProgress = 0;
    this.waterTank = this.getMaxWaterTank();
    this.effects = [];
    this.initGrid(this.getWorldSize());
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }

  public resetDronePositionOnly() {
    this.droneX = 0;
    this.droneY = 0;
    this.visualX = 0;
    this.visualY = 0;
  }

  public saveToStorage(code: string) {
    if (typeof window === 'undefined') return;
    try {
      const data: SavedState = {
        level: this.level,
        inventory: this.inventory,
        waterTank: this.waterTank,
        upgrades: this.upgrades,
        totalHarvested: this.totalHarvested,
        tiles: this.tiles,
        code,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }

  public loadFromStorage(): string | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SavedState;
      if (typeof parsed.level === 'number' && parsed.level >= 1) {
        this.level = parsed.level;
      }
      if (parsed.upgrades) {
        this.upgrades = {
          ...createInitialUpgrades(),
          ...parsed.upgrades,
          unlockedCrops: {
            ...createInitialUpgrades().unlockedCrops,
            ...(parsed.upgrades.unlockedCrops ?? {}),
          },
        };
      }
      if (parsed.inventory) {
        this.inventory = { ...createInitialInventory(), ...parsed.inventory };
      }
      if (typeof parsed.totalHarvested === 'number') {
        this.totalHarvested = parsed.totalHarvested;
      }
      if (typeof parsed.waterTank === 'number') {
        this.waterTank = Math.min(this.getMaxWaterTank(), parsed.waterTank);
      }
      const expectedSize = this.getWorldSize();
      if (
        Array.isArray(parsed.tiles) &&
        parsed.tiles.length === expectedSize &&
        parsed.tiles[0]?.length === expectedSize
      ) {
        this.tiles = parsed.tiles;
      } else {
        this.initGrid(expectedSize);
      }
      return typeof parsed.code === 'string' ? parsed.code : null;
    } catch {
      return null;
    }
  }

  public getSnapshot(): FarmSnapshot {
    return {
      level: this.level,
      worldSize: this.getWorldSize(),
      droneX: this.droneX,
      droneY: this.droneY,
      visualX: this.visualX,
      visualY: this.visualY,
      flipProgress: this.flipProgress,
      harvestDipProgress: this.harvestDipProgress,
      turboActive: this.isTurboActive(),
      inventory: { ...this.inventory },
      waterTank: this.waterTank,
      maxWaterTank: this.getMaxWaterTank(),
      upgrades: {
        ...this.upgrades,
        unlockedCrops: { ...this.upgrades.unlockedCrops },
      },
      totalHarvested: this.totalHarvested,
      tiles: this.tiles.map((col) => col.map((t) => ({ ...t }))),
      effects: this.effects.map((e) => ({ ...e })),
    };
  }
}
