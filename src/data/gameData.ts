import {
  BoostColorId,
  CapyRacerProfile,
  CarCustomization,
  CarSkin,
  ChassisId,
  DifficultyConfig,
  DifficultyId,
  SpoilerStyleId,
  TrackConfig,
  WheelStyleId,
} from '../types/game';

export const DIFFICULTIES: DifficultyConfig[] = [
  {
    id: 'very_easy',
    label: 'Very Easy',
    tagline: 'Chill capybara cruise · +30s minute limit',
    aiSpeedMultiplier: 0.64,
    aiRubberBand: 0.04,
    aiBoostChance: 0.05,
    timeBonusSeconds: 30,
    goldMultiplier: 1.0,
    accentHex: '#22c55e',
  },
  {
    id: 'easy',
    label: 'Easy',
    tagline: 'Smooth cornering · +15s minute limit',
    aiSpeedMultiplier: 0.77,
    aiRubberBand: 0.07,
    aiBoostChance: 0.12,
    timeBonusSeconds: 15,
    goldMultiplier: 1.25,
    accentHex: '#84cc16',
  },
  {
    id: 'medium',
    label: 'Medium',
    tagline: 'Balanced Grand Prix · Standard limit',
    aiSpeedMultiplier: 0.90,
    aiRubberBand: 0.10,
    aiBoostChance: 0.22,
    timeBonusSeconds: 0,
    goldMultiplier: 1.5,
    accentHex: '#f59e0b',
  },
  {
    id: 'hard',
    label: 'Hard',
    tagline: 'Competitive pack · -10s minute limit',
    aiSpeedMultiplier: 1.02,
    aiRubberBand: 0.14,
    aiBoostChance: 0.36,
    timeBonusSeconds: -10,
    goldMultiplier: 2.0,
    accentHex: '#f97316',
  },
  {
    id: 'very_hard',
    label: 'Very Hard',
    tagline: 'Pro capybara rivals · -20s minute limit',
    aiSpeedMultiplier: 1.13,
    aiRubberBand: 0.18,
    aiBoostChance: 0.55,
    timeBonusSeconds: -20,
    goldMultiplier: 3.0,
    accentHex: '#ef4444',
  },
  {
    id: 'impossible',
    label: 'Impossible',
    tagline: 'Hyper-speed elite · -30s razor limit · 5x Gold',
    aiSpeedMultiplier: 1.24,
    aiRubberBand: 0.24,
    aiBoostChance: 0.78,
    timeBonusSeconds: -30,
    goldMultiplier: 5.0,
    accentHex: '#dc2626',
  },
];

export const DIFFICULTY_MAP: Record<DifficultyId, DifficultyConfig> =
  DIFFICULTIES.reduce((acc, d) => {
    acc[d.id] = d;
    return acc;
  }, {} as Record<DifficultyId, DifficultyConfig>);

export const FREE_SKINS: CarSkin[] = [
  {
    id: 'superfactirial_gold',
    name: 'Superfactirial Gold',
    subtitle: 'Signature bullion fade · Free',
    primaryHex: '#facc15',
    secondaryHex: '#f97316',
    accentHex: '#fef08a',
    capyFurHex: '#9c7853',
    metalness: 0.85,
    roughness: 0.18,
    clearcoat: 1.0,
    isGradation: true,
    free: true,
  },
  {
    id: 'gradation_rainbow',
    name: '20-Step Capy Spectrum',
    subtitle: 'Full prism gradation · Free',
    primaryHex: '#f43f5e',
    secondaryHex: '#06b6d4',
    accentHex: '#fde047',
    capyFurHex: '#b08968',
    metalness: 0.78,
    roughness: 0.22,
    clearcoat: 1.0,
    isGradation: true,
    free: true,
  },
  {
    id: 'sunset_coral',
    name: 'Sunset Coral Fade',
    subtitle: 'Warm amber to crimson · Free',
    primaryHex: '#fb923c',
    secondaryHex: '#e11d48',
    accentHex: '#fde68a',
    capyFurHex: '#a47148',
    metalness: 0.75,
    roughness: 0.24,
    clearcoat: 0.95,
    isGradation: true,
    free: true,
  },
  {
    id: 'emerald_drift',
    name: 'Emerald Mint Fade',
    subtitle: 'Jade to electric teal · Free',
    primaryHex: '#10b981',
    secondaryHex: '#06b6d4',
    accentHex: '#a7f3d0',
    capyFurHex: '#8d6e4c',
    metalness: 0.78,
    roughness: 0.2,
    clearcoat: 1.0,
    isGradation: true,
    free: true,
  },
  {
    id: 'royal_cobalt',
    name: 'Royal Cobalt Fade',
    subtitle: 'Deep sapphire to sky · Free',
    primaryHex: '#2563eb',
    secondaryHex: '#38bdf8',
    accentHex: '#facc15',
    capyFurHex: '#9c7450',
    metalness: 0.82,
    roughness: 0.2,
    clearcoat: 1.0,
    isGradation: true,
    free: true,
  },
  {
    id: 'obsidian_dollar',
    name: 'Obsidian Money King',
    subtitle: 'Stealth carbon & 24k trim · Free',
    primaryHex: '#1c1917',
    secondaryHex: '#44403c',
    accentHex: '#fbbf24',
    capyFurHex: '#7f5539',
    metalness: 0.65,
    roughness: 0.28,
    clearcoat: 0.9,
    isGradation: true,
    free: true,
  },
  {
    id: 'rose_champagne',
    name: 'Rose Gold Champagne',
    subtitle: 'Blush copper metallic · Free',
    primaryHex: '#fb7185',
    secondaryHex: '#f59e0b',
    accentHex: '#fff1f2',
    capyFurHex: '#b8916b',
    metalness: 0.88,
    roughness: 0.16,
    clearcoat: 1.0,
    isGradation: true,
    free: true,
  },
  {
    id: 'violet_hyper',
    name: 'Amethyst Velocity',
    subtitle: 'Ultraviolet to magenta · Free',
    primaryHex: '#7c3aed',
    secondaryHex: '#ec4899',
    accentHex: '#f5d0fe',
    capyFurHex: '#8a6548',
    metalness: 0.8,
    roughness: 0.2,
    clearcoat: 1.0,
    isGradation: true,
    free: true,
  },
  {
    id: 'citrus_flash',
    name: 'Lime Citrus Surge',
    subtitle: 'Acid lime to solar yellow · Free',
    primaryHex: '#84cc16',
    secondaryHex: '#facc15',
    accentHex: '#ffffff',
    capyFurHex: '#a37b56',
    metalness: 0.7,
    roughness: 0.25,
    clearcoat: 0.95,
    isGradation: true,
    free: true,
  },
  {
    id: 'platinum_ice',
    name: 'Arctic Platinum',
    subtitle: 'Pearl silver to glacier · Free',
    primaryHex: '#e2e8f0',
    secondaryHex: '#64748b',
    accentHex: '#f59e0b',
    capyFurHex: '#c2a488',
    metalness: 0.92,
    roughness: 0.14,
    clearcoat: 1.0,
    isGradation: true,
    free: true,
  },
];

export const CHASSIS_OPTIONS: Array<{
  id: ChassisId;
  name: string;
  desc: string;
  speedBonus: number;
  accelBonus: number;
  gripBonus: number;
}> = [
  {
    id: 'super_gt',
    name: 'Superfactirial GT',
    desc: 'Balanced grand tourer with wide aero fenders',
    speedBonus: 1,
    accelBonus: 1,
    gripBonus: 1,
  },
  {
    id: 'formula_bara',
    name: 'Formula Bara',
    desc: 'Open-cockpit single seater with razor cornering',
    speedBonus: 2,
    accelBonus: 0,
    gripBonus: 2,
  },
  {
    id: 'hyper_wedge',
    name: 'Hyper Wedge V12',
    desc: 'Low-slung prototype built for straightaway speed',
    speedBonus: 3,
    accelBonus: -1,
    gripBonus: 0,
  },
  {
    id: 'baja_bara',
    name: 'Baja Gold Runner',
    desc: 'High-torque rally chassis with quick launch',
    speedBonus: -1,
    accelBonus: 3,
    gripBonus: 2,
  },
  {
    id: 'muscle_gold',
    name: 'Bullion Muscle',
    desc: 'Heavy V8 powerhouse with fierce drift punch',
    speedBonus: 2,
    accelBonus: 2,
    gripBonus: -1,
  },
];

export const WHEEL_OPTIONS: Array<{ id: WheelStyleId; name: string }> = [
  { id: 'gold_spoke', name: '24K Gold Spoke' },
  { id: 'turbo_aero', name: 'Carbon Turbo Fan' },
  { id: 'chrome_dish', name: 'Mirror Chrome Dish' },
  { id: 'rally_gold', name: 'Baja Gold Tread' },
];

export const SPOILER_OPTIONS: Array<{ id: SpoilerStyleId; name: string }> = [
  { id: 'gt_wing', name: 'GT Carbon Wing' },
  { id: 'dollar_crown', name: '$ Dollar Crown Wing' },
  { id: 'twin_fin', name: 'Twin Aero Fins' },
  { id: 'street_lip', name: 'Street Ducktail' },
  { id: 'none', name: 'Clean Aero' },
];

export const BOOST_COLOR_OPTIONS: Array<{
  id: BoostColorId;
  name: string;
  hex: string;
}> = [
  { id: 'gold', name: 'Gold Surge', hex: '#facc15' },
  { id: 'cyan', name: 'Nitro Cyan', hex: '#22d3ee' },
  { id: 'crimson', name: 'Inferno Red', hex: '#ef4444' },
  { id: 'emerald', name: 'Jade Plasma', hex: '#10b981' },
  { id: 'rainbow', name: 'Prism Burn', hex: '#f472b6' },
];

export const DEFAULT_CUSTOMIZATION: CarCustomization = {
  chassis: 'super_gt',
  skinId: 'superfactirial_gold',
  wheelStyle: 'gold_spoke',
  spoilerStyle: 'dollar_crown',
  boostColor: 'gold',
  topSpeedTune: 0,
  gripTune: 0,
  capyHatEnabled: true,
};

export const TRACKS: TrackConfig[] = [
  {
    id: 'gold_rush_circuit',
    name: 'Gold Rush Circuit',
    subtitle: 'Sunlit coastal speedway with sweeping golden corners',
    laps: 3,
    minuteLimitSeconds: 150, // 2:30
    trackWidth: 26,
    skyHex: '#87c5f5',
    fogHex: '#b9ddf7',
    groundHex: '#4f7a3e',
    asphaltHex: '#2b2d33',
    curbColorA: '#f59e0b',
    curbColorB: '#fafaf9',
    accentHex: '#f59e0b',
    sceneryType: 'coastal',
    controlPoints: [
      [0, 0, 0],
      [0, 0, -110],
      [55, 2, -195],
      [155, 5, -210],
      [245, 3, -155],
      [275, 0, -55],
      [230, 0, 35],
      [265, 2, 130],
      [205, 4, 210],
      [95, 1, 200],
      [35, 0, 135],
      [-10, 0, 80],
    ],
  },
  {
    id: 'capybara_canyon',
    name: 'Capybara Canyon Loop',
    subtitle: 'High-speed red sandstone canyon with double hairpins',
    laps: 3,
    minuteLimitSeconds: 180, // 3:00
    trackWidth: 25,
    skyHex: '#f5b076',
    fogHex: '#f5c293',
    groundHex: '#9e5332',
    asphaltHex: '#2f2928',
    curbColorA: '#ef4444',
    curbColorB: '#fde68a',
    accentHex: '#f97316',
    sceneryType: 'canyon',
    controlPoints: [
      [0, 0, 0],
      [0, 0, -125],
      [75, 4, -220],
      [190, 8, -235],
      [285, 5, -165],
      [265, 1, -60],
      [175, 0, -25],
      [185, 0, 65],
      [275, 3, 140],
      [225, 6, 235],
      [105, 3, 240],
      [20, 0, 160],
      [-5, 0, 85],
    ],
  },
  {
    id: 'emerald_skyway',
    name: 'Emerald Skyway',
    subtitle: 'Alpine valley chicanes & elevated sky viaducts',
    laps: 3,
    minuteLimitSeconds: 165, // 2:45
    trackWidth: 25,
    skyHex: '#7dd3fc',
    fogHex: '#bae6fd',
    groundHex: '#2e6f40',
    asphaltHex: '#252a30',
    curbColorA: '#10b981',
    curbColorB: '#f8fafc',
    accentHex: '#10b981',
    sceneryType: 'alpine',
    controlPoints: [
      [0, 0, 0],
      [0, 0, -120],
      [-60, 3, -205],
      [-160, 7, -195],
      [-215, 4, -100],
      [-135, 1, -15],
      [-190, 2, 85],
      [-145, 5, 185],
      [-45, 3, 215],
      [45, 0, 155],
      [25, 0, 75],
    ],
  },
  {
    id: 'superfactirial_gp',
    name: 'Superfactirial Grand Prix',
    subtitle: 'Floodlit golden championship arena · 4 intense laps',
    laps: 4,
    minuteLimitSeconds: 210, // 3:30
    trackWidth: 27,
    skyHex: '#0f172a',
    fogHex: '#172038',
    groundHex: '#18181b',
    asphaltHex: '#1f232b',
    curbColorA: '#facc15',
    curbColorB: '#18181b',
    accentHex: '#facc15',
    sceneryType: 'night_gp',
    controlPoints: [
      [0, 0, 0],
      [0, 0, -140],
      [60, 2, -240],
      [180, 4, -260],
      [295, 2, -195],
      [310, 0, -80],
      [220, 0, -5],
      [285, 3, 95],
      [250, 5, 210],
      [130, 2, 245],
      [35, 0, 175],
      [-15, 0, 95],
    ],
  },
];

// 20 Capybara Gradation Roster (Player #1 + 19 AI Capybaras smoothly color-graded across 20 steps)
const CAPY_NAMES = [
  'Mr. Superfactirialbara',
  'Baron Capy Gold',
  'Turbo Yuzu',
  'Sir Chillbara',
  'Lady Clementine',
  'Crimson Rodent',
  'Velvet Bara',
  'Orchid Capy',
  'Indigo Splash',
  'Cobalt Cruiser',
  'Cyan Whiskers',
  'Lagoon Hopper',
  'Emerald Snout',
  'Lime Zestbara',
  'Honeycomb Capy',
  'Copper Nugget',
  'Bronze Bullion',
  'Rose Quartzbara',
  'Silver Dollar',
  'Obsidian Bara',
];

const AI_CHASSIS_POOL: ChassisId[] = [
  'super_gt',
  'formula_bara',
  'hyper_wedge',
  'baja_bara',
  'muscle_gold',
];

const AI_SPOILER_POOL: SpoilerStyleId[] = [
  'gt_wing',
  'dollar_crown',
  'twin_fin',
  'street_lip',
  'none',
];

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sNorm * Math.min(lNorm, 1 - lNorm);
  const f = (n: number) =>
    lNorm - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) =>
    Math.round(255 * x)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

export const CAPY_GRADATION_ROSTER: CapyRacerProfile[] = CAPY_NAMES.map(
  (name, index) => {
    // Smooth 20-step hue & fur gradation across all 20 players
    const hue = (44 + index * 17.5) % 360;
    const secondaryHue = (hue + 24) % 360;
    const furLightness = 34 + ((index * 7) % 24); // warm brown/tan/caramel gradation for capybara fur
    const furHue = 24 + ((index * 3) % 16);

    return {
      index,
      name,
      number: index + 1,
      isPlayer: index === 0,
      primaryHex: index === 0 ? '#facc15' : hslToHex(hue, 84, 54),
      secondaryHex: index === 0 ? '#f97316' : hslToHex(secondaryHue, 78, 42),
      capyFurHex: hslToHex(furHue, 38, furLightness),
      chassis: AI_CHASSIS_POOL[index % AI_CHASSIS_POOL.length],
      spoilerStyle: AI_SPOILER_POOL[index % AI_SPOILER_POOL.length],
      // Slight natural skill spread across the 19 AI capybaras
      skillOffset: index === 0 ? 0 : (19 - index) * 0.008 - 0.06,
    };
  },
);

export function formatMinutesSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatRaceTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.floor((safe - Math.floor(safe)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
}
