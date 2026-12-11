export type HeartsSpeed = 'slow' | 'normal' | 'fast';

export const HEARTS_BACK_IDS = [
  54, 55, 60, 61, 58, 59,
  56, 57, 62, 63, 64, 65,
] as const;

export type HeartsBackId = (typeof HEARTS_BACK_IDS)[number];

export const DEFAULT_HEARTS_BACK_ID: HeartsBackId = 54;

export const DEFAULT_AI_NAMES: readonly [string, string, string] = [
  'Elena',
  'Marco',
  'Sofia',
];

export const DEFAULT_TARGET_SCORE = 100;

export interface HeartsSettings {
  readonly version: 1;
  readonly speed: HeartsSpeed;
  readonly sound: boolean;
  readonly targetScore: number;
  /** Empty string uses the active localized default ("Giocatore" / "Player"). */
  readonly playerName: string;
  readonly aiNames: readonly [string, string, string];
  readonly backId: HeartsBackId;
}

export const DEFAULT_HEARTS_SETTINGS: HeartsSettings = {
  version: 1,
  speed: 'normal',
  sound: true,
  targetScore: DEFAULT_TARGET_SCORE,
  playerName: '',
  aiNames: DEFAULT_AI_NAMES,
  backId: DEFAULT_HEARTS_BACK_ID,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeName(value: unknown, fallback: string, allowEmpty: boolean): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim().slice(0, 16);
  if (trimmed.length === 0) {
    return allowEmpty ? '' : fallback;
  }
  return trimmed;
}

export function sanitizeHeartsSettings(raw: unknown): HeartsSettings {
  const obj = isPlainObject(raw) ? raw : {};

  const speed: HeartsSpeed =
    obj.speed === 'slow' || obj.speed === 'normal' || obj.speed === 'fast'
      ? obj.speed
      : DEFAULT_HEARTS_SETTINGS.speed;

  const sound =
    typeof obj.sound === 'boolean' ? obj.sound : DEFAULT_HEARTS_SETTINGS.sound;

  const targetScore =
    typeof obj.targetScore === 'number' &&
    Number.isInteger(obj.targetScore) &&
    obj.targetScore >= 25 &&
    obj.targetScore <= 500
      ? obj.targetScore
      : DEFAULT_TARGET_SCORE;

  const playerName = sanitizeName(
    obj.playerName,
    DEFAULT_HEARTS_SETTINGS.playerName,
    true,
  );

  const rawAi = Array.isArray(obj.aiNames) ? obj.aiNames : [];
  const aiNames: [string, string, string] = [
    sanitizeName(rawAi[0], DEFAULT_AI_NAMES[0], false),
    sanitizeName(rawAi[1], DEFAULT_AI_NAMES[1], false),
    sanitizeName(rawAi[2], DEFAULT_AI_NAMES[2], false),
  ];

  const backId: HeartsBackId =
    typeof obj.backId === 'number' &&
    (HEARTS_BACK_IDS as readonly number[]).includes(obj.backId)
      ? (obj.backId as HeartsBackId)
      : DEFAULT_HEARTS_BACK_ID;

  return {
    version: 1,
    speed,
    sound,
    targetScore,
    playerName,
    aiNames,
    backId,
  };
}
