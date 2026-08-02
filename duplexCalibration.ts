import type { PrintSettings } from './types';

export const ACTIVE_DUPLEX_CALIBRATION_STORAGE_KEY = 'printmaster_active_duplex_calibration_v1';
export const LASERJET_PROFILES_STORAGE_KEY = 'printmaster_laserjet_profiles_v1';
// Keep the complete 22 mm corner target inside the common 5 mm non-printable
// perimeter of desktop LaserJets. The old 12 mm center inset left only 1 mm of
// clearance and routinely clipped the ruler frame before it could be measured.
export const LASERJET_TARGET_INSET_MM = 16;
export const LASERJET_TARGET_RULER_RANGE_MM = 6;
export const LASERJET_TARGET_RULER_MINOR_STEP_MM = 0.25;

export interface LaserJetCalibrationCardLayout {
  /** Finished card artwork width (the area inside bleed), in millimeters. */
  widthMm: number;
  /** Finished card artwork height (the area inside bleed), in millimeters. */
  heightMm: number;
  /** Imposition column count, used only to print an unambiguous row/column ID. */
  columns?: number;
}

export interface PersistedDuplexCalibration {
  version: 1;
  storedAt: string;
  settings: Partial<PrintSettings>;
  context?: LaserJetCalibrationContext;
}

export interface LaserJetCalibrationContext {
  printerName: string;
  paperTray: NonNullable<PrintSettings['duplexPaperTray']>;
  substrate: NonNullable<PrintSettings['duplexSubstrateStock']>;
  pageSize: string;
  sheetOrientation: 'portrait' | 'landscape';
  duplexBinding: 'long-edge' | 'short-edge';
}

export interface LaserJetCalibrationProfile {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  context: LaserJetCalibrationContext;
  settings: Partial<PrintSettings>;
}

export interface CornerOffsets {
  tlX: number; tlY: number;
  trX: number; trY: number;
  blX: number; blY: number;
  brX: number; brY: number;
}

export interface LaserJetRegistrationSolution {
  offsetX: number;
  offsetY: number;
  skewAngle: number;
  scaleX: number;
  scaleY: number;
  measuredMedian: CornerOffsets;
  correctionX: number;
  correctionY: number;
  correctionSkew: number;
  scaleCorrectionX: number;
  scaleCorrectionY: number;
  residualRmsMm: number;
  maxResidualMm: number;
  repeatabilityMm: number;
  confidenceScore: number;
  sampleCount: number;
  warning?: string;
}

export interface DuplexRulerCorrection {
  currentX: number;
  currentY: number;
  measuredErrorX: number;
  measuredErrorY: number;
  correctionX: number;
  correctionY: number;
  nextOffsetX: number;
  nextOffsetY: number;
  clampedX: boolean;
  clampedY: boolean;
}

export interface SheetDeltaMm {
  x: number;
  y: number;
}

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'setItem'>;

const BINDINGS = new Set(['long-edge', 'short-edge']);
const PAGE_SIZES = new Set(['Letter', 'A4', 'Photo4x6', 'Legal', 'Tabloid', 'SuperB', 'CR80']);
const PAPER_TRAYS = new Set(['auto', 'tray-1', 'tray-2', 'tray-3', 'manual-feed']);
const REFERENCE_ORIGINS = new Set([
  'center', 'gripper-lead', 'side-lay', 'top-left', 'top-right',
  'bottom-left', 'bottom-right',
]);
const LASER_SUBSTRATES = new Set([
  'plain-20lb', 'plain-24lb', 'laser-32lb', 'laser-cover-65lb', 'laser-cover-80lb',
]);
const LEGACY_SUBSTRATE_MAP: Record<string, NonNullable<PrintSettings['duplexSubstrateStock']>> = {
  'paper-80lb': 'plain-20lb',
  'cover-100lb': 'laser-cover-80lb',
  'c2s-12pt': 'laser-cover-80lb',
  'linen-300gsm': 'laser-cover-80lb',
  'artboard-350gsm': 'laser-cover-80lb',
  'pvc-12pt': 'laser-cover-80lb',
};
const SUBSTRATES = new Set([
  ...LASER_SUBSTRATES,
  // Legacy values remain readable so an existing measured profile is not discarded.
  ...Object.keys(LEGACY_SUBSTRATE_MAP),
]);
const CALIBRATION_SOURCES = new Set(['nominal', 'profile', 'measured']);
const STEP_SIZES = new Set([0.01, 0.05, 0.1, 0.5, 1]);
const CORNER_KEYS = ['tlX', 'tlY', 'trX', 'trY', 'blX', 'blY', 'brX', 'brY'] as const;

const isRecord = (value: unknown): value is Record<string, unknown> => (
  typeof value === 'object' && value !== null && !Array.isArray(value)
);

const finiteInRange = (value: unknown, min: number, max: number): value is number => (
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
);

const round = (value: number, digits = 2): number => {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
};

const browserStorage = (): Storage | null => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

const cleanContextText = (value: unknown, fallback: string): string => {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().replace(/\s+/g, ' ').slice(0, 100);
  return cleaned || fallback;
};

export function getPageDimensionsMm(
  pageSize: string,
  orientation: 'portrait' | 'landscape' = 'portrait',
): { width: number; height: number } {
  const dimensions: Record<string, { width: number; height: number }> = {
    Letter: { width: 215.9, height: 279.4 },
    A4: { width: 210, height: 297 },
    Photo4x6: { width: 101.6, height: 152.4 },
    Legal: { width: 215.9, height: 355.6 },
    Tabloid: { width: 279.4, height: 431.8 },
    SuperB: { width: 330.2, height: 482.6 },
    CR80: { width: 85.725, height: 53.975 },
  };
  const base = dimensions[pageSize] || dimensions.Letter;
  return orientation === 'landscape'
    ? { width: base.height, height: base.width }
    : { ...base };
}

export function getLaserJetTargetSpanMm(settings: Partial<PrintSettings>): { width: number; height: number } {
  const page = getPageDimensionsMm(
    String(settings.pageSize || 'Letter'),
    settings.sheetOrientation || 'portrait',
  );
  return {
    width: round(Math.max(20, page.width - LASERJET_TARGET_INSET_MM * 2), 3),
    height: round(Math.max(20, page.height - LASERJET_TARGET_INSET_MM * 2), 3),
  };
}

/**
 * Converts a signed reading from the printed 1:1 target ruler into the next
 * backside shift. The ruler reports BACK minus FRONT, so the manual correction
 * is always the inverse: next shift = current shift - signed ruler reading.
 */
export function calculateDuplexRulerCorrection(
  currentX: number,
  currentY: number,
  measuredErrorX: number,
  measuredErrorY: number,
): DuplexRulerCorrection {
  if (!Number.isFinite(currentX) || !Number.isFinite(currentY)) {
    throw new Error('Current duplex shift must be a finite number.');
  }
  if (!finiteInRange(measuredErrorX, -15, 15) || !finiteInRange(measuredErrorY, -15, 15)) {
    throw new Error('Target ruler readings must be between -15 mm and +15 mm.');
  }

  const rawNextX = currentX - measuredErrorX;
  const rawNextY = currentY - measuredErrorY;
  return {
    currentX: round(currentX),
    currentY: round(currentY),
    measuredErrorX: round(measuredErrorX),
    measuredErrorY: round(measuredErrorY),
    correctionX: round(-measuredErrorX),
    correctionY: round(-measuredErrorY),
    nextOffsetX: round(clamp(rawNextX, -15, 15)),
    nextOffsetY: round(clamp(rawNextY, -15, 15)),
    clampedX: rawNextX < -15 || rawNextX > 15,
    clampedY: rawNextY < -15 || rawNextY > 15,
  };
}

/**
 * Converts a pointer drag on a rendered sheet into physical sheet millimeters.
 * This deliberately uses the live DOM size instead of assuming 96 CSS px/in;
 * browser zoom, responsive scaling, and display density otherwise bias nudges.
 */
export function convertRenderedSheetDeltaToMm(
  deltaXpx: number,
  deltaYpx: number,
  renderedWidthPx: number,
  renderedHeightPx: number,
  sheetWidthMm: number,
  sheetHeightMm: number,
): SheetDeltaMm {
  const values = [deltaXpx, deltaYpx, renderedWidthPx, renderedHeightPx, sheetWidthMm, sheetHeightMm];
  if (!values.every(Number.isFinite)) throw new Error('Rendered sheet measurements must be finite numbers.');
  if (renderedWidthPx <= 0 || renderedHeightPx <= 0 || sheetWidthMm <= 0 || sheetHeightMm <= 0) {
    throw new Error('Rendered sheet and physical sheet dimensions must be greater than zero.');
  }
  return {
    x: round(deltaXpx * sheetWidthMm / renderedWidthPx, 3),
    y: round(deltaYpx * sheetHeightMm / renderedHeightPx, 3),
  };
}

export function buildLaserJetCalibrationContext(settings: Partial<PrintSettings>): LaserJetCalibrationContext {
  const requestedSubstrate = String(settings.duplexSubstrateStock || '');
  const substrate = LASER_SUBSTRATES.has(requestedSubstrate)
    ? requestedSubstrate as NonNullable<PrintSettings['duplexSubstrateStock']>
    : LEGACY_SUBSTRATE_MAP[requestedSubstrate] || 'plain-20lb';
  return {
    printerName: cleanContextText(settings.duplexPrinterName, 'Standard LaserJet'),
    paperTray: PAPER_TRAYS.has(settings.duplexPaperTray as string)
      ? settings.duplexPaperTray as NonNullable<PrintSettings['duplexPaperTray']>
      : 'auto',
    substrate,
    pageSize: PAGE_SIZES.has(String(settings.pageSize)) ? String(settings.pageSize) : 'Letter',
    sheetOrientation: settings.sheetOrientation === 'landscape' ? 'landscape' : 'portrait',
    duplexBinding: settings.duplexBinding === 'short-edge' ? 'short-edge' : 'long-edge',
  };
}

export function getLaserJetCalibrationContextKey(settings: Partial<PrintSettings>): string {
  const context = buildLaserJetCalibrationContext(settings);
  return [
    context.printerName.toLowerCase(),
    context.paperTray,
    context.substrate,
    context.pageSize.toLowerCase(),
    context.sheetOrientation,
    context.duplexBinding,
  ].join('|');
}

export function calibrationMatchesCurrentContext(
  calibration: Partial<PrintSettings>,
  current: Partial<PrintSettings>,
): boolean {
  if (!calibration.duplexCalibrationContextKey) return true; // Legacy measured calibration.
  return calibration.duplexCalibrationContextKey === getLaserJetCalibrationContextKey(current);
}

/** Extract and validate only device-level LaserJet calibration fields. */
export function sanitizeDuplexCalibration(value: unknown): Partial<PrintSettings> {
  if (!isRecord(value)) return {};
  const result: Partial<PrintSettings> = {};

  if (typeof value.duplexMirror === 'boolean') result.duplexMirror = value.duplexMirror;
  if (BINDINGS.has(value.duplexBinding as string)) {
    result.duplexBinding = value.duplexBinding as PrintSettings['duplexBinding'];
  }
  if (finiteInRange(value.duplexOffsetX, -15, 15)) result.duplexOffsetX = value.duplexOffsetX;
  if (finiteInRange(value.duplexOffsetY, -15, 15)) result.duplexOffsetY = value.duplexOffsetY;
  if (finiteInRange(value.duplexSkewAngle, -3, 3)) result.duplexSkewAngle = value.duplexSkewAngle;
  if (finiteInRange(value.duplexScaleX, 95, 105)) result.duplexScaleX = value.duplexScaleX;
  if (finiteInRange(value.duplexScaleY, 95, 105)) result.duplexScaleY = value.duplexScaleY;

  if (isRecord(value.duplexCornerOffsets) && CORNER_KEYS.every(key => finiteInRange(value.duplexCornerOffsets![key], -15, 15))) {
    const corners = value.duplexCornerOffsets;
    result.duplexCornerOffsets = Object.fromEntries(
      CORNER_KEYS.map(key => [key, corners[key] as number]),
    ) as unknown as NonNullable<PrintSettings['duplexCornerOffsets']>;
  }

  if (typeof value.duplexPressModel === 'string' && value.duplexPressModel.length <= 160) {
    result.duplexPressModel = value.duplexPressModel;
  }
  if (typeof value.duplexStepSize === 'number' && STEP_SIZES.has(value.duplexStepSize)) {
    result.duplexStepSize = value.duplexStepSize;
  }
  if (finiteInRange(value.duplexTrapezoidSkew, -3, 3)) result.duplexTrapezoidSkew = value.duplexTrapezoidSkew;
  if (REFERENCE_ORIGINS.has(value.duplexReferenceOrigin as string)) {
    result.duplexReferenceOrigin = value.duplexReferenceOrigin as PrintSettings['duplexReferenceOrigin'];
  }
  if (SUBSTRATES.has(value.duplexSubstrateStock as string)) {
    result.duplexSubstrateStock = value.duplexSubstrateStock as PrintSettings['duplexSubstrateStock'];
  }
  if (typeof value.duplexCoupledShift === 'boolean') result.duplexCoupledShift = value.duplexCoupledShift;
  if (typeof value.duplexCalibrationLocked === 'boolean') result.duplexCalibrationLocked = value.duplexCalibrationLocked;
  if (CALIBRATION_SOURCES.has(value.duplexCalibrationSource as string)) {
    result.duplexCalibrationSource = value.duplexCalibrationSource as PrintSettings['duplexCalibrationSource'];
  }
  if (typeof value.duplexCalibrationSavedAt === 'string' && !Number.isNaN(Date.parse(value.duplexCalibrationSavedAt))) {
    result.duplexCalibrationSavedAt = value.duplexCalibrationSavedAt;
  }
  if (typeof value.duplexPrinterName === 'string' && value.duplexPrinterName.trim().length <= 100) {
    result.duplexPrinterName = value.duplexPrinterName.trim();
  }
  if (PAPER_TRAYS.has(value.duplexPaperTray as string)) {
    result.duplexPaperTray = value.duplexPaperTray as PrintSettings['duplexPaperTray'];
  }
  if (typeof value.duplexCalibrationContextKey === 'string' && value.duplexCalibrationContextKey.length <= 500) {
    result.duplexCalibrationContextKey = value.duplexCalibrationContextKey;
  }
  if (finiteInRange(value.duplexMeasurementSampleCount, 1, 100)) {
    result.duplexMeasurementSampleCount = Math.floor(value.duplexMeasurementSampleCount);
  }
  if (finiteInRange(value.duplexResidualErrorMm, 0, 15)) {
    result.duplexResidualErrorMm = value.duplexResidualErrorMm;
  }
  return result;
}

export function createDuplexCalibrationSnapshot(settings: PrintSettings): PersistedDuplexCalibration {
  return {
    version: 1,
    storedAt: new Date().toISOString(),
    settings: sanitizeDuplexCalibration(settings),
    context: buildLaserJetCalibrationContext(settings),
  };
}

export function persistActiveDuplexCalibration(
  settings: PrintSettings,
  storage: WritableStorage | null = browserStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(ACTIVE_DUPLEX_CALIBRATION_STORAGE_KEY, JSON.stringify(createDuplexCalibrationSnapshot(settings)));
    return true;
  } catch (error) {
    console.warn('Duplex calibration save failed:', error);
    return false;
  }
}

export function loadActiveDuplexCalibration(
  storage: ReadableStorage | null = browserStorage(),
): PersistedDuplexCalibration | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(ACTIVE_DUPLEX_CALIBRATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !isRecord(parsed.settings)) return null;
    const settings = sanitizeDuplexCalibration(parsed.settings);
    if (Object.keys(settings).length === 0) return null;
    return {
      version: 1,
      storedAt: typeof parsed.storedAt === 'string' ? parsed.storedAt : '',
      settings,
      context: isRecord(parsed.context)
        ? buildLaserJetCalibrationContext({
            duplexPrinterName: parsed.context.printerName as string,
            duplexPaperTray: parsed.context.paperTray as PrintSettings['duplexPaperTray'],
            duplexSubstrateStock: parsed.context.substrate as PrintSettings['duplexSubstrateStock'],
            pageSize: parsed.context.pageSize as PrintSettings['pageSize'],
            sheetOrientation: parsed.context.sheetOrientation as PrintSettings['sheetOrientation'],
            duplexBinding: parsed.context.duplexBinding as PrintSettings['duplexBinding'],
          })
        : undefined,
    };
  } catch {
    return null;
  }
}

export function preserveActiveDuplexCalibration(replacement: PrintSettings, current: PrintSettings): PrintSettings {
  return { ...replacement, ...sanitizeDuplexCalibration(current) };
}

export function resetLaserJetCalibration(settings: PrintSettings): PrintSettings {
  return {
    ...settings,
    duplexOffsetX: 0,
    duplexOffsetY: 0,
    duplexSkewAngle: 0,
    duplexScaleX: 100,
    duplexScaleY: 100,
    duplexReferenceOrigin: 'center',
    duplexPressModel: 'laserjet-neutral',
    duplexCalibrationLocked: false,
    duplexCalibrationSource: 'nominal',
    duplexCalibrationSavedAt: undefined,
    duplexCalibrationContextKey: undefined,
    duplexMeasurementSampleCount: undefined,
    duplexResidualErrorMm: undefined,
    duplexCornerOffsets: undefined,
  };
}

export function lockLaserJetCalibration(
  settings: PrintSettings,
  metadata?: { sampleCount?: number; residualErrorMm?: number },
): PrintSettings {
  return {
    ...settings,
    duplexCalibrationLocked: true,
    duplexCalibrationSource: 'measured',
    duplexCalibrationSavedAt: new Date().toISOString(),
    duplexCalibrationContextKey: getLaserJetCalibrationContextKey(settings),
    duplexMeasurementSampleCount: metadata?.sampleCount ?? settings.duplexMeasurementSampleCount,
    duplexResidualErrorMm: metadata?.residualErrorMm ?? settings.duplexResidualErrorMm,
  };
}

export function getDuplexTransformOrigin(origin: PrintSettings['duplexReferenceOrigin'] = 'center'): string {
  switch (origin) {
    case 'gripper-lead': return '50% 0%';
    case 'side-lay': return '0% 50%';
    case 'top-left': return '0% 0%';
    case 'top-right': return '100% 0%';
    case 'bottom-left': return '0% 100%';
    case 'bottom-right': return '100% 100%';
    default: return '50% 50%';
  }
}

export function hasUsableLockedDuplexCalibration(settings: Partial<PrintSettings>): boolean {
  return settings.duplexCalibrationLocked === true
    && calibrationMatchesCurrentContext(settings, settings)
    && finiteInRange(settings.duplexOffsetX, -15, 15)
    && finiteInRange(settings.duplexOffsetY, -15, 15)
    && finiteInRange(settings.duplexSkewAngle, -3, 3)
    && finiteInRange(settings.duplexScaleX, 95, 105)
    && finiteInRange(settings.duplexScaleY, 95, 105);
}

export function createLaserJetProfile(
  name: string,
  settings: PrintSettings,
  existing?: LaserJetCalibrationProfile,
): LaserJetCalibrationProfile {
  const now = new Date().toISOString();
  const locked = lockLaserJetCalibration(settings);
  return {
    id: existing?.id || `laserjet-${Date.now()}`,
    name: cleanContextText(name, buildLaserJetCalibrationContext(settings).printerName),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    context: buildLaserJetCalibrationContext(settings),
    settings: sanitizeDuplexCalibration(locked),
  };
}

const sanitizeLaserJetProfile = (value: unknown): LaserJetCalibrationProfile | null => {
  if (!isRecord(value) || !isRecord(value.context) || !isRecord(value.settings)) return null;
  if (typeof value.id !== 'string' || typeof value.name !== 'string') return null;
  if (!value.id.startsWith('laserjet-')) return null;
  const contextSource = value.context;
  const context = buildLaserJetCalibrationContext({
    duplexPrinterName: contextSource.printerName as string,
    duplexPaperTray: contextSource.paperTray as PrintSettings['duplexPaperTray'],
    duplexSubstrateStock: contextSource.substrate as PrintSettings['duplexSubstrateStock'],
    pageSize: contextSource.pageSize as PrintSettings['pageSize'],
    sheetOrientation: contextSource.sheetOrientation as PrintSettings['sheetOrientation'],
    duplexBinding: contextSource.duplexBinding as PrintSettings['duplexBinding'],
  });
  const settings = sanitizeDuplexCalibration(value.settings);
  if (!finiteInRange(settings.duplexOffsetX, -15, 15)
    || !finiteInRange(settings.duplexOffsetY, -15, 15)
    || !finiteInRange(settings.duplexSkewAngle, -3, 3)
    || !finiteInRange(settings.duplexScaleX, 95, 105)
    || !finiteInRange(settings.duplexScaleY, 95, 105)) return null;
  return {
    id: value.id.slice(0, 160),
    name: value.name.slice(0, 160),
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : '',
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : '',
    context,
    settings: {
      ...settings,
      duplexPrinterName: context.printerName,
      duplexPaperTray: context.paperTray,
      duplexSubstrateStock: context.substrate,
      duplexBinding: context.duplexBinding,
      duplexReferenceOrigin: settings.duplexReferenceOrigin || 'center',
      duplexCalibrationLocked: true,
      duplexCalibrationContextKey: getLaserJetCalibrationContextKey({
        ...settings,
        duplexPrinterName: context.printerName,
        duplexPaperTray: context.paperTray,
        duplexSubstrateStock: context.substrate,
        pageSize: context.pageSize as PrintSettings['pageSize'],
        sheetOrientation: context.sheetOrientation,
        duplexBinding: context.duplexBinding,
      }),
    },
  };
};

export function loadLaserJetProfiles(
  storage: ReadableStorage | null = browserStorage(),
): LaserJetCalibrationProfile[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(LASERJET_PROFILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    const values = Array.isArray(parsed)
      ? parsed
      : isRecord(parsed) && Array.isArray(parsed.profiles) ? parsed.profiles : [];
    return values
      .map(sanitizeLaserJetProfile)
      .filter((profile): profile is LaserJetCalibrationProfile => profile !== null)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export function persistLaserJetProfiles(
  profiles: LaserJetCalibrationProfile[],
  storage: WritableStorage | null = browserStorage(),
): boolean {
  if (!storage) return false;
  try {
    const validatedProfiles = profiles
      .map(sanitizeLaserJetProfile)
      .filter((profile): profile is LaserJetCalibrationProfile => profile !== null);
    storage.setItem(LASERJET_PROFILES_STORAGE_KEY, JSON.stringify({ version: 1, profiles: validatedProfiles }));
    return true;
  } catch (error) {
    console.warn('LaserJet profile save failed:', error);
    return false;
  }
}

export function findMatchingLaserJetProfile(
  settings: Partial<PrintSettings>,
  profiles: LaserJetCalibrationProfile[],
): LaserJetCalibrationProfile | null {
  const key = getLaserJetCalibrationContextKey(settings);
  return profiles.find(profile => getLaserJetCalibrationContextKey({
    duplexPrinterName: profile.context.printerName,
    duplexPaperTray: profile.context.paperTray,
    duplexSubstrateStock: profile.context.substrate,
    pageSize: profile.context.pageSize as PrintSettings['pageSize'],
    sheetOrientation: profile.context.sheetOrientation,
    duplexBinding: profile.context.duplexBinding,
  }) === key) || null;
}

export function applyLaserJetProfile(
  settings: PrintSettings,
  profile: LaserJetCalibrationProfile,
): PrintSettings {
  const applied: PrintSettings = {
    ...settings,
    ...profile.settings,
    pageSize: profile.context.pageSize as PrintSettings['pageSize'],
    sheetOrientation: profile.context.sheetOrientation,
    duplexBinding: profile.context.duplexBinding,
    duplexPrinterName: profile.context.printerName,
    duplexPaperTray: profile.context.paperTray,
    duplexSubstrateStock: profile.context.substrate,
    duplexPressModel: profile.id,
    duplexCalibrationLocked: true,
    duplexCalibrationSource: 'profile',
  };
  return {
    ...applied,
    duplexCalibrationContextKey: getLaserJetCalibrationContextKey(applied),
  };
}

/**
 * Keeps a valid in-context measured correction, otherwise selects the newest exact
 * LaserJet profile. A context with no measured match always returns to neutral.
 */
export function resolveLaserJetCalibrationForContext(
  settings: PrintSettings,
  profiles: LaserJetCalibrationProfile[],
): PrintSettings {
  if (settings.duplexCalibrationLocked && calibrationMatchesCurrentContext(settings, settings)) {
    return settings;
  }
  const matchingProfile = findMatchingLaserJetProfile(settings, profiles);
  return matchingProfile
    ? applyLaserJetProfile(settings, matchingProfile)
    : resetLaserJetCalibration(settings);
}

export function generateLaserJetCalibrationCards(
  slotsPerPage: number,
  layout: Partial<LaserJetCalibrationCardLayout> = {},
): Array<{ id: string; imageUrl: string; title: string }> {
  if (!Number.isInteger(slotsPerPage) || slotsPerPage < 1 || slotsPerPage > 100) {
    throw new Error('Calibration sheets require between 1 and 100 whole card slots per page.');
  }

  const widthMm = finiteInRange(layout.widthMm, 20, 500) ? round(layout.widthMm, 3) : 71.12;
  const heightMm = finiteInRange(layout.heightMm, 20, 700) ? round(layout.heightMm, 3) : 96.52;
  const columns = finiteInRange(layout.columns, 1, slotsPerPage)
    ? Math.max(1, Math.floor(layout.columns))
    : Math.max(1, Math.ceil(Math.sqrt(slotsPerPage * widthMm / heightMm)));

  const number = (value: number): string => round(value, 3).toString();
  const makeTicks = (start: number, end: number, step: number): number[] => Array.from(
    { length: Math.round((end - start) / step) + 1 },
    (_, index) => round(start + index * step, 3),
  );
  const cornerCross = (x: number, y: number, dashed: boolean): string => `
    <g stroke="black" stroke-width="0.16"${dashed ? ' stroke-dasharray="0.85 0.55"' : ''}>
      <line x1="${number(x - 2.2)}" y1="${number(y)}" x2="${number(x + 2.2)}" y2="${number(y)}"/>
      <line x1="${number(x)}" y1="${number(y - 2.2)}" x2="${number(x)}" y2="${number(y + 2.2)}"/>
      <circle cx="${number(x)}" cy="${number(y)}" r="0.65" fill="white"/>
    </g>`;

  const createCard = (slotNumber: number, isBack: boolean): string => {
    const row = Math.floor((slotNumber - 1) / columns) + 1;
    const column = ((slotNumber - 1) % columns) + 1;
    const side = isBack ? 'B' : 'A';
    const edge = Math.max(2.5, Math.min(4, widthMm / 12, heightMm / 12));
    const cx = widthMm / 2;
    const cy = heightMm / 2;
    const rulerRange = Math.max(3, Math.min(
      LASERJET_TARGET_RULER_RANGE_MM,
      widthMm / 2 - 7,
      heightMm / 2 - 15,
    ));
    const rulerTicks = makeTicks(-rulerRange, rulerRange, LASERJET_TARGET_RULER_MINOR_STEP_MM);
    const gridTicks = makeTicks(Math.ceil(-rulerRange), Math.floor(rulerRange), 1).filter(value => value !== 0);
    const horizontalCheckMm = Math.max(10, Math.min(40, Math.floor((widthMm - 16) / 10) * 10));
    const verticalCheckMm = Math.max(10, Math.min(40, Math.floor((heightMm - 30) / 10) * 10));
    const hCheckX = (widthMm - horizontalCheckMm) / 2;
    const hCheckY = heightMm - 9;
    const vCheckX = edge + 1.4;
    const vCheckY = (heightMm - verticalCheckMm) / 2;
    const checkTicks = (length: number, axis: 'x' | 'y'): string => {
      let path = '';
      makeTicks(0, length, 1).forEach(value => {
        const major = value % 10 === 0;
        const medium = value % 5 === 0;
        const tick = major ? 2 : medium ? 1.35 : 0.75;
        if (axis === 'x') {
          path += `M ${number(hCheckX + value)} ${number(hCheckY)} L ${number(hCheckX + value)} ${number(hCheckY - tick)} `;
        } else {
          path += `M ${number(vCheckX)} ${number(vCheckY + value)} L ${number(vCheckX + tick)} ${number(vCheckY + value)} `;
        }
      });
      return `<path d="${path}" stroke="black" stroke-width="0.12"/>`;
    };
    const targetId = `${side}${String(slotNumber).padStart(2, '0')}`;

    let gridPath = '';
    gridTicks.forEach(tick => {
      gridPath += `M ${number(cx + tick)} ${number(cy - rulerRange)} L ${number(cx + tick)} ${number(cy + rulerRange)} M ${number(cx - rulerRange)} ${number(cy + tick)} L ${number(cx + rulerRange)} ${number(cy + tick)} `;
    });

    let rulerPath = '';
    rulerTicks.forEach(tick => {
      const major = Number.isInteger(tick);
      const half = Number.isInteger(tick * 2);
      const length = major ? 0.95 : half ? 0.62 : 0.38;
      rulerPath += `M ${number(cx + tick)} ${number(cy - length)} L ${number(cx + tick)} ${number(cy + length)} M ${number(cx - length)} ${number(cy + tick)} L ${number(cx + length)} ${number(cy + tick)} `;
    });

    const frontTarget = `
      <g aria-label="Front one-to-one local registration ruler">
        <rect x="${number(cx - rulerRange - 1.45)}" y="${number(cy - rulerRange - 1.45)}" width="${number((rulerRange + 1.45) * 2)}" height="${number((rulerRange + 1.45) * 2)}" fill="white" stroke="black" stroke-width="0.18"/>
        <path d="${gridPath}" stroke="#888" stroke-width="0.055"/>
        <line x1="${number(cx - rulerRange - 0.8)}" y1="${number(cy)}" x2="${number(cx + rulerRange + 0.8)}" y2="${number(cy)}" stroke="black" stroke-width="0.18"/>
        <line x1="${number(cx)}" y1="${number(cy - rulerRange - 0.8)}" x2="${number(cx)}" y2="${number(cy + rulerRange + 0.8)}" stroke="black" stroke-width="0.18"/>
        <path d="${rulerPath}" stroke="black" stroke-width="0.11"/>
        <circle cx="${number(cx)}" cy="${number(cy)}" r="0.5" fill="white" stroke="black" stroke-width="0.18"/>
        <text x="${number(cx + rulerRange + 1.15)}" y="${number(cy - 0.65)}" text-anchor="end" font-size="1.25" font-weight="700">+X</text>
        <text x="${number(cx + 0.7)}" y="${number(cy + rulerRange + 1.15)}" font-size="1.25" font-weight="700">+Y</text>
        <text x="${number(cx)}" y="${number(cy + rulerRange + 3)}" text-anchor="middle" font-size="1.15" font-weight="700">${LASERJET_TARGET_RULER_MINOR_STEP_MM} mm ticks / 1 mm grid</text>
      </g>`;

    const backTarget = `
      <g aria-label="Back local registration pointer" stroke="black" stroke-dasharray="1.1 0.7">
        <rect x="${number(cx - rulerRange - 1.45)}" y="${number(cy - rulerRange - 1.45)}" width="${number((rulerRange + 1.45) * 2)}" height="${number((rulerRange + 1.45) * 2)}" fill="white" stroke-width="0.18"/>
        <line x1="${number(cx - rulerRange - 0.8)}" y1="${number(cy)}" x2="${number(cx + rulerRange + 0.8)}" y2="${number(cy)}" stroke-width="0.22"/>
        <line x1="${number(cx)}" y1="${number(cy - rulerRange - 0.8)}" x2="${number(cx)}" y2="${number(cy + rulerRange + 0.8)}" stroke-width="0.22"/>
        <path d="M ${number(cx)} ${number(cy - 3.2)} L ${number(cx + 3.2)} ${number(cy)} L ${number(cx)} ${number(cy + 3.2)} L ${number(cx - 3.2)} ${number(cy)} Z" fill="none" stroke-width="0.24"/>
        <path d="M ${number(cx)} ${number(cy - 0.85)} L ${number(cx + 0.85)} ${number(cy)} L ${number(cx)} ${number(cy + 0.85)} L ${number(cx - 0.85)} ${number(cy)} Z" fill="black" stroke="none" stroke-dasharray="none"/>
        <circle cx="${number(cx)}" cy="${number(cy)}" r="0.2" fill="white" stroke="none" stroke-dasharray="none"/>
      </g>
      <text x="${number(cx)}" y="${number(cy + rulerRange + 3)}" text-anchor="middle" font-size="1.15" font-weight="700">READ THIS CENTER ON SIDE A GRID</text>`;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${number(widthMm)}mm" height="${number(heightMm)}mm" viewBox="0 0 ${number(widthMm)} ${number(heightMm)}" preserveAspectRatio="xMidYMid meet" shape-rendering="geometricPrecision" data-calibration-side="${isBack ? 'back' : 'front'}" data-calibration-slot="${slotNumber}">
      <rect width="${number(widthMm)}" height="${number(heightMm)}" fill="white"/>
      <rect x="0.35" y="0.35" width="${number(widthMm - 0.7)}" height="${number(heightMm - 0.7)}" rx="0.15" fill="none" stroke="black" stroke-width="0.18"${isBack ? ' stroke-dasharray="1.2 0.8"' : ''}/>
      ${cornerCross(edge, edge, isBack)}
      ${cornerCross(widthMm - edge, edge, isBack)}
      ${cornerCross(edge, heightMm - edge, isBack)}
      ${cornerCross(widthMm - edge, heightMm - edge, isBack)}
      <text x="${number(cx)}" y="4.2" text-anchor="middle" font-family="monospace" font-size="2.2" font-weight="700">LASERJET DUPLEX SIDE ${side} / ${isBack ? 'BACK POINTER' : 'FRONT RULER'}</text>
      <text x="${number(cx)}" y="7.1" text-anchor="middle" font-family="monospace" font-size="1.65" font-weight="700">TARGET ${targetId} - SLOT ${slotNumber} - ROW ${row} / COL ${column}</text>
      ${isBack ? backTarget : frontTarget}
      ${!isBack ? `
        <g aria-label="Local horizontal print scale check">
          <line x1="${number(hCheckX)}" y1="${number(hCheckY)}" x2="${number(hCheckX + horizontalCheckMm)}" y2="${number(hCheckY)}" stroke="black" stroke-width="0.16"/>
          ${checkTicks(horizontalCheckMm, 'x')}
          <text x="${number(cx)}" y="${number(hCheckY + 2.3)}" text-anchor="middle" font-size="1.15" font-weight="700">X CHECK: ${horizontalCheckMm}.00 mm</text>
        </g>
        <g aria-label="Local vertical print scale check">
          <line x1="${number(vCheckX)}" y1="${number(vCheckY)}" x2="${number(vCheckX)}" y2="${number(vCheckY + verticalCheckMm)}" stroke="black" stroke-width="0.16"/>
          ${checkTicks(verticalCheckMm, 'y')}
          <text x="${number(vCheckX - 1.25)}" y="${number(cy)}" text-anchor="middle" font-size="1.05" font-weight="700" transform="rotate(-90 ${number(vCheckX - 1.25)} ${number(cy)})">Y CHECK: ${verticalCheckMm}.00 mm</text>
        </g>` : ''}
      <text x="${number(cx)}" y="${number(heightMm - 3.4)}" text-anchor="middle" font-family="monospace" font-size="1.3" font-weight="700">${isBack ? 'DASHED BACK CENTER -> SOLID FRONT GRID' : 'RIGHT/DOWN = POSITIVE; LEFT/UP = NEGATIVE'}</text>
      <text x="${number(cx)}" y="${number(heightMm - 1.45)}" text-anchor="middle" font-family="monospace" font-size="1.1">ACTUAL SIZE 100% - AUTOMATIC DUPLEX - HOLD TO LIGHT</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  return Array.from({ length: slotsPerPage * 2 }, (_, index) => {
    const isBack = index >= slotsPerPage;
    const slotNumber = (index % slotsPerPage) + 1;
    return {
      id: `calib-${index + 1}`,
      imageUrl: createCard(slotNumber, isBack),
      title: `LaserJet Side ${isBack ? 'B' : 'A'} Target ${slotNumber}`,
    };
  });
}

/**
 * Fits the inverse correction for residual back-to-front errors measured at four
 * fixed sheet targets. Positive X means the back is right of the front; positive Y
 * means the back is below the front. Multiple sheets are combined by component-wise
 * median so a single bad feed does not distort the saved calibration.
 */
export function solveLaserJetRegistration(
  samples: CornerOffsets[],
  targetSpanWidthMm: number,
  targetSpanHeightMm: number,
  current: Pick<PrintSettings, 'duplexOffsetX' | 'duplexOffsetY' | 'duplexSkewAngle' | 'duplexScaleX' | 'duplexScaleY'> = {},
): LaserJetRegistrationSolution {
  const validSamples = samples.filter(sample => (
    isRecord(sample) && CORNER_KEYS.every(key => finiteInRange(sample[key], -15, 15))
  ));
  if (validSamples.length === 0) throw new Error('At least one complete four-corner measurement is required.');
  if (!finiteInRange(targetSpanWidthMm, 20, 1000) || !finiteInRange(targetSpanHeightMm, 20, 1000)) {
    throw new Error('Calibration target span is invalid.');
  }

  const measuredMedian = Object.fromEntries(CORNER_KEYS.map(key => [
    key,
    median(validSamples.map(sample => sample[key])),
  ])) as unknown as CornerOffsets;

  const avgX = (measuredMedian.tlX + measuredMedian.trX + measuredMedian.blX + measuredMedian.brX) / 4;
  const avgY = (measuredMedian.tlY + measuredMedian.trY + measuredMedian.blY + measuredMedian.brY) / 4;
  const leftX = (measuredMedian.tlX + measuredMedian.blX) / 2;
  const rightX = (measuredMedian.trX + measuredMedian.brX) / 2;
  const leftY = (measuredMedian.tlY + measuredMedian.blY) / 2;
  const rightY = (measuredMedian.trY + measuredMedian.brY) / 2;
  const topX = (measuredMedian.tlX + measuredMedian.trX) / 2;
  const bottomX = (measuredMedian.blX + measuredMedian.brX) / 2;
  const topY = (measuredMedian.tlY + measuredMedian.trY) / 2;
  const bottomY = (measuredMedian.blY + measuredMedian.brY) / 2;

  const dExDx = (rightX - leftX) / targetSpanWidthMm;
  const dEyDx = (rightY - leftY) / targetSpanWidthMm;
  const dExDy = (bottomX - topX) / targetSpanHeightMm;
  const dEyDy = (bottomY - topY) / targetSpanHeightMm;
  const rotationErrorRad = (dEyDx - dExDy) / 2;
  const uncorrectableShear = (dEyDx + dExDy) / 2;

  const currentOffsetX = current.duplexOffsetX ?? 0;
  const currentOffsetY = current.duplexOffsetY ?? 0;
  const currentSkew = current.duplexSkewAngle ?? 0;
  const currentScaleX = current.duplexScaleX ?? 100;
  const currentScaleY = current.duplexScaleY ?? 100;
  const correctionSkew = -(Math.atan(rotationErrorRad) * 180 / Math.PI);
  const rawScaleX = currentScaleX / (1 + dExDx);
  const rawScaleY = currentScaleY / (1 + dEyDy);

  const positions = [
    { x: -targetSpanWidthMm / 2, y: -targetSpanHeightMm / 2, ex: measuredMedian.tlX, ey: measuredMedian.tlY },
    { x: targetSpanWidthMm / 2, y: -targetSpanHeightMm / 2, ex: measuredMedian.trX, ey: measuredMedian.trY },
    { x: -targetSpanWidthMm / 2, y: targetSpanHeightMm / 2, ex: measuredMedian.blX, ey: measuredMedian.blY },
    { x: targetSpanWidthMm / 2, y: targetSpanHeightMm / 2, ex: measuredMedian.brX, ey: measuredMedian.brY },
  ];
  const residuals = positions.flatMap(point => {
    const predictedX = avgX + dExDx * point.x - rotationErrorRad * point.y;
    const predictedY = avgY + rotationErrorRad * point.x + dEyDy * point.y;
    return [point.ex - predictedX, point.ey - predictedY];
  });
  const residualRms = Math.sqrt(residuals.reduce((sum, value) => sum + value ** 2, 0) / residuals.length);
  const maxResidual = Math.max(...residuals.map(Math.abs));

  const repeatabilityValues: number[] = [];
  if (validSamples.length > 1) {
    for (const sample of validSamples) {
      for (const key of CORNER_KEYS) repeatabilityValues.push(sample[key] - measuredMedian[key]);
    }
  }
  const repeatability = repeatabilityValues.length
    ? Math.sqrt(repeatabilityValues.reduce((sum, value) => sum + value ** 2, 0) / repeatabilityValues.length)
    : 0;

  const baseConfidence = validSamples.length >= 3 ? 96 : validSamples.length === 2 ? 88 : 76;
  const confidenceScore = Math.round(clamp(baseConfidence - residualRms * 25 - repeatability * 20, 35, 99));
  const warnings: string[] = [];
  if (Math.abs(uncorrectableShear) * Math.max(targetSpanWidthMm, targetSpanHeightMm) > 0.25) {
    warnings.push('Corner readings contain shear/trapezoid error that a LaserJet feed path may not correct consistently. Reseat the paper guides and retest.');
  }
  if (rawScaleX < 98 || rawScaleX > 102 || rawScaleY < 98 || rawScaleY > 102) {
    warnings.push('Calculated scale exceeded the safe 98–102% range and was clamped. Confirm the print dialog is set to Actual size / 100%.');
  }
  if (repeatability > 0.25) {
    warnings.push('Sheet-to-sheet variation is high. Fan the paper, tighten tray guides, and collect three new samples.');
  }

  return {
    offsetX: round(clamp(currentOffsetX - avgX, -15, 15)),
    offsetY: round(clamp(currentOffsetY - avgY, -15, 15)),
    skewAngle: round(clamp(currentSkew + correctionSkew, -3, 3), 3),
    scaleX: round(clamp(rawScaleX, 98, 102), 3),
    scaleY: round(clamp(rawScaleY, 98, 102), 3),
    measuredMedian: Object.fromEntries(CORNER_KEYS.map(key => [key, round(measuredMedian[key], 3)])) as unknown as CornerOffsets,
    correctionX: round(-avgX),
    correctionY: round(-avgY),
    correctionSkew: round(correctionSkew, 3),
    scaleCorrectionX: round(clamp(rawScaleX, 98, 102) - currentScaleX, 3),
    scaleCorrectionY: round(clamp(rawScaleY, 98, 102) - currentScaleY, 3),
    residualRmsMm: round(residualRms, 3),
    maxResidualMm: round(maxResidual, 3),
    repeatabilityMm: round(repeatability, 3),
    confidenceScore,
    sampleCount: validSamples.length,
    warning: warnings.join(' ') || undefined,
  };
}
