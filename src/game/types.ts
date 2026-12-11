export enum EntityType {
  Rumput = 'Rumput',
  Kacangan = 'Kacangan',
  SawitTenera = 'SawitTenera',
  SawitUnggul = 'SawitUnggul',
  Biogas = 'Biogas',
}

export enum GroundType {
  Semak = 'Semak',
  TanahGembur = 'TanahGembur',
}

export enum ItemType {
  Biomassa = 'Biomassa',
  Pupuk = 'Pupuk',
  TBS = 'TBS',
  CPO = 'CPO',
  Energi = 'Energi',
}

export enum Direction {
  North = 'North',
  South = 'South',
  East = 'East',
  West = 'West',
}

export interface TileState {
  x: number;
  y: number;
  ground: GroundType;
  entity: EntityType | null;
  growth: number; // 0..1 (1 = matang & siap panen)
  water: number; // 0..1 kelembaban
  plantedAt: number;
}

export interface Inventory {
  [ItemType.Biomassa]: number;
  [ItemType.Pupuk]: number;
  [ItemType.TBS]: number;
  [ItemType.CPO]: number;
  [ItemType.Energi]: number;
}

export interface UpgradeLevels {
  gridLevel: number; // 0 => 3x3, 1 => 4x4, 2 => 5x5, 3 => 6x6, 4 => 8x8
  speedLevel: number; // 0..4
  waterLevel: number; // 0..3
  unlockedCrops: {
    [EntityType.Rumput]: boolean;
    [EntityType.Kacangan]: boolean;
    [EntityType.SawitTenera]: boolean;
    [EntityType.SawitUnggul]: boolean;
    [EntityType.Biogas]: boolean;
  };
}

export interface FloatingEffect {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  age: number; // 0..1
  kind: 'harvest' | 'water' | 'till' | 'plant';
  entity?: EntityType;
}

export interface FarmSnapshot {
  level: number; // Current staged level (1..8+)
  worldSize: number;
  droneX: number;
  droneY: number;
  visualX: number;
  visualY: number;
  flipProgress: number; // 0 = normal, >0 = doing barrel flip
  harvestDipProgress: number; // 0 = normal hover, >0 = dipping down to harvest
  turboActive: boolean;
  inventory: Inventory;
  waterTank: number;
  maxWaterTank: number;
  upgrades: UpgradeLevels;
  totalHarvested: number;
  tiles: TileState[][];
  effects: FloatingEffect[];
}

export interface ConsoleEntry {
  id: number;
  type: 'info' | 'warn' | 'error' | 'print';
  text: string;
  line?: number;
}

export type CameraPreset = 'isometric' | 'top' | 'follow';
export type RunStatus = 'idle' | 'running' | 'paused' | 'error';

export interface CropSpec {
  id: EntityType;
  name: string;
  shortName: string;
  yieldItem: ItemType;
  yieldAmount: number;
  growSeconds: number;
  requiresSoil: boolean;
  plantCost: Partial<Inventory>;
  color: string;
  image?: string;
  description: string;
}

export const GAME_IMAGES = {
  drone: '/src/assets/images/sawit_drone_1796996996105.jpg',
  tenera: '/src/assets/images/sawit_tenera_1796996996406.jpg',
  unggul: '/src/assets/images/sawit_unggul_1796996997901.jpg',
  biogas: '/src/assets/images/sawit_biogas_1796996996709.jpg',
} as const;

export const CROP_SPECS: Record<EntityType, CropSpec> = {
  [EntityType.Rumput]: {
    id: EntityType.Rumput,
    name: 'Alang-Alang (Biomassa)',
    shortName: 'Rumput',
    yieldItem: ItemType.Biomassa,
    yieldAmount: 1,
    growSeconds: 2.0,
    requiresSoil: false,
    plantCost: {},
    color: '#65a30d',
    description:
      'Tumbuh alami di lahan semak tanpa perlu ditanam. Dipanen menjadi Biomassa untuk kompos awal.',
  },
  [EntityType.Kacangan]: {
    id: EntityType.Kacangan,
    name: 'Kacangan Mucuna (Pupuk)',
    shortName: 'Kacangan',
    yieldItem: ItemType.Pupuk,
    yieldAmount: 2,
    growSeconds: 3.2,
    requiresSoil: false,
    plantCost: {},
    color: '#16a34a',
    description:
      'Tanaman penutup tanah (LCC). Tanam dengan plant(Entities.Kacangan) untuk menghasilkan Pupuk hijau.',
  },
  [EntityType.SawitTenera]: {
    id: EntityType.SawitTenera,
    name: 'Sawit Tenera (TBS)',
    shortName: 'Sawit Tenera',
    yieldItem: ItemType.TBS,
    yieldAmount: 2,
    growSeconds: 5.0,
    requiresSoil: true,
    plantCost: { [ItemType.Biomassa]: 1, [ItemType.Pupuk]: 1 },
    color: '#ea580c',
    image: GAME_IMAGES.tenera,
    description:
      'Butuh tanah gembur (till()). Biaya tanam: 1 Biomassa + 1 Pupuk. Menghasilkan Tandan Buah Segar (TBS).',
  },
  [EntityType.SawitUnggul]: {
    id: EntityType.SawitUnggul,
    name: 'Sawit Unggul DxP (CPO)',
    shortName: 'Sawit Unggul',
    yieldItem: ItemType.CPO,
    yieldAmount: 3,
    growSeconds: 7.2,
    requiresSoil: true,
    plantCost: { [ItemType.TBS]: 2 },
    color: '#d97706',
    image: GAME_IMAGES.unggul,
    description:
      'Varietas sawit prima di tanah gembur (till()). Biaya tanam: 2 TBS. Menghasilkan brondolan emas (CPO).',
  },
  [EntityType.Biogas]: {
    id: EntityType.Biogas,
    name: 'Turnera & Biogas (Energi)',
    shortName: 'Biogas',
    yieldItem: ItemType.Energi,
    yieldAmount: 6,
    growSeconds: 4.2,
    requiresSoil: true,
    plantCost: { [ItemType.TBS]: 1 },
    color: '#ca8a04',
    image: GAME_IMAGES.biogas,
    description:
      'Bunga Turnera & unit biogas di tanah gembur. Menghasilkan Energi yang memberi dorongan turbo pada drone.',
  },
};

export const ITEM_LABELS: Record<ItemType, { name: string; unit: string; color: string }> = {
  [ItemType.Biomassa]: { name: 'Biomassa', unit: 'kg', color: '#4d7c0f' },
  [ItemType.Pupuk]: { name: 'Pupuk Hijau', unit: 'kg', color: '#15803d' },
  [ItemType.TBS]: { name: 'Buah TBS', unit: 'tandan', color: '#c2410c' },
  [ItemType.CPO]: { name: 'Minyak CPO', unit: 'liter', color: '#b45309' },
  [ItemType.Energi]: { name: 'Energi', unit: 'kWh', color: '#a16207' },
};

export const GRID_SIZES = [1, 2, 3, 4, 5, 6, 8, 10] as const;
export const DRONE_SPEEDS = [1.4, 2.3, 3.6, 5.2, 7.5] as const;
export const WATER_CAPACITIES = [10, 20, 35, 55] as const;

export const GRID_UPGRADE_COSTS: Partial<Inventory>[] = [
  { [ItemType.Biomassa]: 4 }, // 1 -> 2
  { [ItemType.Pupuk]: 8, [ItemType.Biomassa]: 6 }, // 2 -> 3
  { [ItemType.Biomassa]: 14, [ItemType.Pupuk]: 10 }, // 3 -> 4
  { [ItemType.Pupuk]: 24, [ItemType.TBS]: 10 }, // 4 -> 5
  { [ItemType.TBS]: 24, [ItemType.CPO]: 10 }, // 5 -> 6
  { [ItemType.TBS]: 40, [ItemType.CPO]: 22 }, // 6 -> 8
  { [ItemType.TBS]: 65, [ItemType.CPO]: 45 }, // 8 -> 10 (max)
];

export const SPEED_UPGRADE_COSTS: Partial<Inventory>[] = [
  { [ItemType.Biomassa]: 10 }, // 0 -> 1
  { [ItemType.Pupuk]: 18, [ItemType.TBS]: 6 }, // 1 -> 2
  { [ItemType.TBS]: 22, [ItemType.Energi]: 12 }, // 2 -> 3
  { [ItemType.CPO]: 25, [ItemType.Energi]: 30 }, // 3 -> 4
];

export const WATER_UPGRADE_COSTS: Partial<Inventory>[] = [
  { [ItemType.Biomassa]: 8, [ItemType.Pupuk]: 6 }, // 0 -> 1
  { [ItemType.Pupuk]: 20, [ItemType.TBS]: 8 }, // 1 -> 2
  { [ItemType.TBS]: 24, [ItemType.CPO]: 10 }, // 2 -> 3
];

export const CROP_UNLOCK_COSTS: Record<EntityType, Partial<Inventory>> = {
  [EntityType.Rumput]: {},
  [EntityType.Kacangan]: { [ItemType.Biomassa]: 6 },
  [EntityType.SawitTenera]: { [ItemType.Biomassa]: 10, [ItemType.Pupuk]: 10 },
  [EntityType.SawitUnggul]: { [ItemType.TBS]: 14, [ItemType.Pupuk]: 16 },
  [EntityType.Biogas]: { [ItemType.TBS]: 10, [ItemType.Biomassa]: 15 },
};

export interface GameLevelSpec {
  level: number;
  title: string;
  goalLabel: string;
  hint: string;
  rewardSummary: string;
  suggestedTemplateId?: string;
  getProgress: (inv: Inventory, worldSize: number, totalHarvested: number) => {
    current: number;
    target: number;
    completed: boolean;
  };
}

export const GAME_LEVELS: GameLevelSpec[] = [
  {
    level: 1,
    title: 'Satu Petak Pertama',
    goalLabel: 'Panen 4 Biomassa dari petak 1x1 pertamamu',
    hint: 'Klik "Jalankan" di pojok kanan atas! Drone akan memanen alang-alang setiap kali tumbuh.',
    rewardSummary: 'Kebun melebar jadi 2x2 (4 petak) + Buka Kacangan Mucuna',
    suggestedTemplateId: 'pemula_biomassa',
    getProgress: (inv) => ({
      current: Math.min(4, inv[ItemType.Biomassa]),
      target: 4,
      completed: inv[ItemType.Biomassa] >= 4,
    }),
  },
  {
    level: 2,
    title: 'Tutup Tanah 2x2',
    goalLabel: 'Kumpulkan 8 Pupuk Hijau (Kacangan) di lahan 2x2',
    hint: 'Pakai loop for x in range(get_world_size()) dan tanam plant(Entities.Kacangan).',
    rewardSummary: 'Kebun melebar jadi 3x3 (9 petak) + Buka bibit Sawit Tenera',
    suggestedTemplateId: 'pupuk_kacangan',
    getProgress: (inv) => ({
      current: Math.min(8, inv[ItemType.Pupuk]),
      target: 8,
      completed: inv[ItemType.Pupuk] >= 8,
    }),
  },
  {
    level: 3,
    title: 'Sawit Tenera 3x3',
    goalLabel: 'Panen 8 Buah TBS dari pohon Sawit Tenera',
    hint: 'Bajak tanah dulu dengan till(), lalu plant(Entities.SawitTenera) dan tunggu berbuah!',
    rewardSummary: 'Kebun melebar jadi 4x4 (16 petak) + Motor Lv.2',
    suggestedTemplateId: 'kebun_tenera',
    getProgress: (inv) => ({
      current: Math.min(8, inv[ItemType.TBS]),
      target: 8,
      completed: inv[ItemType.TBS] >= 8,
    }),
  },
  {
    level: 4,
    title: 'Irigasi Kebun 4x4',
    goalLabel: 'Kumpulkan 20 Buah TBS dengan irigasi air',
    hint: 'Pakai use_water() saat get_water() < 0.45 agar sawit tumbuh 2.5x lebih cepat.',
    rewardSummary: 'Kebun melebar jadi 5x5 (25 petak) + Buka Sawit Unggul DxP',
    suggestedTemplateId: 'kebun_tenera',
    getProgress: (inv) => ({
      current: Math.min(20, inv[ItemType.TBS]),
      target: 20,
      completed: inv[ItemType.TBS] >= 20,
    }),
  },
  {
    level: 5,
    title: 'Brondolan Emas 5x5',
    goalLabel: 'Hasilkan 15 liter Minyak CPO (Sawit Unggul)',
    hint: 'Sawit Unggul DxP butuh 2 TBS di TanahGembur dan menghasilkan +3 CPO sekali panen.',
    rewardSummary: 'Kebun melebar jadi 6x6 (36 petak) + Buka Turnera & Biogas',
    suggestedTemplateId: 'otomasi_penuh',
    getProgress: (inv) => ({
      current: Math.min(15, inv[ItemType.CPO]),
      target: 15,
      completed: inv[ItemType.CPO] >= 15,
    }),
  },
  {
    level: 6,
    title: 'Tenaga Biogas 6x6',
    goalLabel: 'Hasilkan 18 Energi dari bunga Turnera & Biogas',
    hint: 'Tanam Entities.Biogas di tanah gembur untuk mendapat Energi mode Turbo drone.',
    rewardSummary: 'Kebun melebar jadi 8x8 (64 petak) + Motor Lv.3',
    suggestedTemplateId: 'otomasi_penuh',
    getProgress: (inv) => ({
      current: Math.min(18, inv[ItemType.Energi]),
      target: 18,
      completed: inv[ItemType.Energi] >= 18,
    }),
  },
  {
    level: 7,
    title: 'Perkebunan Besar 8x8',
    goalLabel: 'Kumpulkan 45 liter CPO untuk kontrak ekspor',
    hint: 'Bagi kolom kebun 8x8 untuk Biomassa, Kacangan, Sawit Tenera, Sawit Unggul, dan Biogas.',
    rewardSummary: 'Kebun melebar ke ukuran maksimal 10x10 (100 petak!)',
    suggestedTemplateId: 'otomasi_penuh',
    getProgress: (inv) => ({
      current: Math.min(45, inv[ItemType.CPO]),
      target: 45,
      completed: inv[ItemType.CPO] >= 45,
    }),
  },
  {
    level: 8,
    title: 'Kebun Maksimal 10x10',
    goalLabel: 'Capai 300 total panen di lahan maksimal 10x10 (100 petak)',
    hint: 'Kebun sudah mencapai batas maksimal 10x10! Optimalkan skripmu hingga 300 kali panen.',
    rewardSummary: 'Motor Maksimal Lv.5 + Gelar Mandor Sawit Otomatis',
    getProgress: (_inv, _worldSize, totalHarvested) => ({
      current: Math.min(300, totalHarvested),
      target: 300,
      completed: totalHarvested >= 300,
    }),
  },
];

export interface CodeTemplate {
  id: string;
  label: string;
  description: string;
  code: string;
}

export const CODE_TEMPLATES: CodeTemplate[] = [
  {
    id: 'pemula_biomassa',
    label: 'Lv.1 · 1 Petak Pertama',
    description: 'Memanen alang-alang di 1 petak awal.',
    code: `# Level 1: Mulai dari 1 petak dulu!
while True:
    if can_harvest():
        harvest()
`,
  },
  {
    id: 'pupuk_kacangan',
    label: 'Lv.2 · Kacangan & Biomassa',
    description: 'Menanam Kacangan Mucuna di petak genap dan menyisakan petak ganjil untuk Biomassa.',
    code: `# Level 2: Pola papan catur Biomassa & Pupuk seimbang
while True:
    n = get_world_size()
    for i in range(n):
        for j in range(n):
            if can_harvest():
                harvest()
            if (get_pos_x() + get_pos_y()) % 2 == 0:
                if get_entity_type() != Entities.Kacangan:
                    plant(Entities.Kacangan)
            move(North)
        move(East)
`,
  },
  {
    id: 'kebun_tenera',
    label: 'Lv.3 · Kebun Sawit Tenera',
    description: 'Membajak tanah gembur (till), menanam Sawit Tenera, dan menyiram otomatis.',
    code: `# Level 3-4: Budidaya Sawit Tenera + Irigasi otomatis
def urus_blok():
    if can_harvest():
        harvest()
    if get_ground_type() != Grounds.TanahGembur:
        till()
    if get_entity_type() == None:
        if num_items(Items.Biomassa) >= 1 and num_items(Items.Pupuk) >= 1:
            plant(Entities.SawitTenera)
        else:
            plant(Entities.Kacangan)
    if get_water() < 0.45:
        use_water()

while True:
    n = get_world_size()
    for x in range(n):
        for y in range(n):
            urus_blok()
            move(North)
        move(East)
`,
  },
  {
    id: 'otomasi_penuh',
    label: 'Lv.5+ · Kebun Terpadu DxP',
    description: 'Membagi kolom kebun untuk Biomassa, Kacangan, Sawit Tenera, Sawit Unggul, dan Biogas.',
    code: `# Level 5+: Strategi pembagian kolom kebun sawit terpadu
def kelola_baris():
    x = get_pos_x()
    if can_harvest():
        harvest()

    if x == 0:
        if get_ground_type() == Grounds.TanahGembur:
            till()
    elif x == 1:
        if get_entity_type() != Entities.Kacangan:
            plant(Entities.Kacangan)
    elif x == 2:
        if get_ground_type() != Grounds.TanahGembur:
            till()
        if num_items(Items.Biomassa) >= 1 and num_items(Items.Pupuk) >= 1:
            plant(Entities.SawitTenera)
        else:
            plant(Entities.Kacangan)
    else:
        if get_ground_type() != Grounds.TanahGembur:
            till()
        if get_pos_y() == 0 and num_items(Items.TBS) >= 1:
            plant(Entities.Biogas)
        elif num_items(Items.TBS) >= 2:
            plant(Entities.SawitUnggul)
        elif num_items(Items.Biomassa) >= 1 and num_items(Items.Pupuk) >= 1:
            plant(Entities.SawitTenera)

    if get_water() < 0.5:
        use_water()

while True:
    n = get_world_size()
    for i in range(n):
        for j in range(n):
            kelola_baris()
            move(North)
        move(East)
`,
  },
];
