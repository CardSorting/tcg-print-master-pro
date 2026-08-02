import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTIVE_DUPLEX_CALIBRATION_STORAGE_KEY,
  calibrationMatchesCurrentContext,
  calculateDuplexRulerCorrection,
  convertRenderedSheetDeltaToMm,
  createLaserJetProfile,
  generateLaserJetCalibrationCards,
  getDuplexTransformOrigin,
  getLaserJetCalibrationContextKey,
  getLaserJetTargetSpanMm,
  hasUsableLockedDuplexCalibration,
  loadActiveDuplexCalibration,
  loadLaserJetProfiles,
  lockLaserJetCalibration,
  persistActiveDuplexCalibration,
  persistLaserJetProfiles,
  preserveActiveDuplexCalibration,
  resetLaserJetCalibration,
  resolveLaserJetCalibrationForContext,
  sanitizeDuplexCalibration,
  solveLaserJetRegistration,
} from '../duplexCalibration.ts';
import type { PrintSettings } from '../types.ts';

class MemoryStorage {
  private values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

const baseSettings: PrintSettings = {
  pageSize: 'Letter' as PrintSettings['pageSize'],
  showCutLines: true,
  showCropMarks: true,
  gap: 0,
  orientation: 'portrait',
  sheetOrientation: 'portrait',
  marginProfile: 'standard',
};

test('stores and restores a measured LaserJet calibration independently', () => {
  const storage = new MemoryStorage();
  const calibrated: PrintSettings = {
    ...baseSettings,
    duplexPressModel: 'desktop-laser',
    duplexBinding: 'long-edge',
    duplexOffsetX: -0.65,
    duplexOffsetY: 0.35,
    duplexSkewAngle: 0.1,
    duplexScaleX: 100,
    duplexScaleY: 99.75,
    duplexReferenceOrigin: 'top-left',
    duplexSubstrateStock: 'plain-20lb',
    duplexCalibrationLocked: true,
    duplexCalibrationSource: 'measured',
    duplexCalibrationSavedAt: '2026-08-01T12:00:00.000Z',
  };

  assert.equal(persistActiveDuplexCalibration(calibrated, storage), true);
  assert.ok(storage.getItem(ACTIVE_DUPLEX_CALIBRATION_STORAGE_KEY));

  const restored = loadActiveDuplexCalibration(storage);
  assert.equal(restored?.settings.duplexOffsetX, -0.65);
  assert.equal(restored?.settings.duplexOffsetY, 0.35);
  assert.equal(restored?.settings.duplexScaleY, 99.75);
  assert.equal(restored?.settings.duplexCalibrationLocked, true);
  assert.equal(restored?.settings.duplexPressModel, 'desktop-laser');
});

test('rejects corrupt or unsafe calibration values without losing valid zeroes', () => {
  const sanitized = sanitizeDuplexCalibration({
    duplexOffsetX: 0,
    duplexOffsetY: 99,
    duplexSkewAngle: Number.NaN,
    duplexScaleX: 100,
    duplexScaleY: 20,
    duplexBinding: 'inside-out',
  });

  assert.equal(sanitized.duplexOffsetX, 0);
  assert.equal(sanitized.duplexOffsetY, undefined);
  assert.equal(sanitized.duplexSkewAngle, undefined);
  assert.equal(sanitized.duplexScaleX, 100);
  assert.equal(sanitized.duplexScaleY, undefined);
  assert.equal(sanitized.duplexBinding, undefined);
});

test('project resets preserve device-level duplex calibration only', () => {
  const current: PrintSettings = {
    ...baseSettings,
    pageSize: 'A4' as PrintSettings['pageSize'],
    bleed: 0.35,
    duplexOffsetX: 1.2,
    duplexOffsetY: -0.4,
    duplexSkewAngle: 0.05,
    duplexScaleX: 100,
    duplexScaleY: 99.8,
    duplexCalibrationLocked: true,
  };
  const replacement: PrintSettings = { ...baseSettings, bleed: 0.2 };
  const result = preserveActiveDuplexCalibration(replacement, current);

  assert.equal(result.pageSize, replacement.pageSize);
  assert.equal(result.bleed, 0.2);
  assert.equal(result.duplexOffsetX, 1.2);
  assert.equal(result.duplexCalibrationLocked, true);
});

test('maps mechanical reference origins to matching CSS transform origins', () => {
  assert.equal(getDuplexTransformOrigin('top-left'), '0% 0%');
  assert.equal(getDuplexTransformOrigin('gripper-lead'), '50% 0%');
  assert.equal(getDuplexTransformOrigin('side-lay'), '0% 50%');
  assert.equal(getDuplexTransformOrigin('center'), '50% 50%');
});

test('only complete measured geometry is eligible for protected auto-restore', () => {
  assert.equal(hasUsableLockedDuplexCalibration({
    duplexCalibrationLocked: true,
    duplexOffsetX: -0.5,
    duplexOffsetY: 0.5,
    duplexSkewAngle: 0.2,
    duplexScaleX: 100,
    duplexScaleY: 99.7,
  }), true);
  assert.equal(hasUsableLockedDuplexCalibration({
    duplexCalibrationLocked: true,
    duplexOffsetX: -0.5,
  }), false);
});

test('four-corner solver applies the inverse of a uniform measured displacement', () => {
  const solution = solveLaserJetRegistration([{
    tlX: 1.2, tlY: -0.7,
    trX: 1.2, trY: -0.7,
    blX: 1.2, blY: -0.7,
    brX: 1.2, brY: -0.7,
  }], 190, 255);

  assert.equal(solution.offsetX, -1.2);
  assert.equal(solution.offsetY, 0.7);
  assert.equal(solution.skewAngle, 0);
  assert.equal(solution.scaleX, 100);
  assert.equal(solution.scaleY, 100);
  assert.equal(solution.residualRmsMm, 0);
});

test('direct target ruler readings show the exact add/subtract shift operation', () => {
  const correction = calculateDuplexRulerCorrection(0.35, -0.2, 0.75, -0.5);

  assert.equal(correction.correctionX, -0.75); // BACK right: subtract from Shift X.
  assert.equal(correction.correctionY, 0.5); // BACK up: add to Shift Y.
  assert.equal(correction.nextOffsetX, -0.4);
  assert.equal(correction.nextOffsetY, 0.3);
  assert.equal(correction.clampedX, false);
  assert.equal(correction.clampedY, false);
});

test('direct target ruler correction reports the duplex shift safety clamp', () => {
  const correction = calculateDuplexRulerCorrection(14.5, -14.5, -2, 2);

  assert.equal(correction.nextOffsetX, 15);
  assert.equal(correction.nextOffsetY, -15);
  assert.equal(correction.clampedX, true);
  assert.equal(correction.clampedY, true);
});

test('four-corner solver separates translation, rotation, and independent scale error', () => {
  const width = 200;
  const height = 250;
  const translationX = 0.4;
  const translationY = -0.3;
  const scaleErrorX = 0.002;
  const scaleErrorY = -0.003;
  const rotationError = 0.001;
  const errorAt = (x: number, y: number) => ({
    x: translationX + scaleErrorX * x - rotationError * y,
    y: translationY + rotationError * x + scaleErrorY * y,
  });
  const tl = errorAt(-width / 2, -height / 2);
  const tr = errorAt(width / 2, -height / 2);
  const bl = errorAt(-width / 2, height / 2);
  const br = errorAt(width / 2, height / 2);
  const solution = solveLaserJetRegistration([{
    tlX: tl.x, tlY: tl.y,
    trX: tr.x, trY: tr.y,
    blX: bl.x, blY: bl.y,
    brX: br.x, brY: br.y,
  }], width, height);

  assert.equal(solution.offsetX, -0.4);
  assert.equal(solution.offsetY, 0.3);
  assert.ok(Math.abs(solution.skewAngle - -0.057) < 0.001);
  assert.ok(Math.abs(solution.scaleX - 99.8) < 0.01);
  assert.ok(Math.abs(solution.scaleY - 100.301) < 0.01);
  assert.equal(solution.residualRmsMm, 0);
});

test('three-sheet median rejects a single LaserJet misfeed outlier', () => {
  const makeSample = (x: number): import('../duplexCalibration.ts').CornerOffsets => ({
    tlX: x, tlY: 0, trX: x, trY: 0, blX: x, blY: 0, brX: x, brY: 0,
  });
  const solution = solveLaserJetRegistration([
    makeSample(0.5),
    makeSample(7.5),
    makeSample(0.5),
  ], 190, 255);

  assert.equal(solution.offsetX, -0.5);
  assert.equal(solution.measuredMedian.tlX, 0.5);
  assert.equal(solution.sampleCount, 3);
});

test('LaserJet profiles are isolated by printer, tray, media, page, orientation, and binding', () => {
  const storage = new MemoryStorage();
  const calibrated = lockLaserJetCalibration({
    ...baseSettings,
    duplexPrinterName: 'HP LaserJet Pro M404dn',
    duplexPaperTray: 'tray-2',
    duplexSubstrateStock: 'laser-32lb',
    duplexBinding: 'long-edge',
    duplexOffsetX: -0.4,
    duplexOffsetY: 0.2,
    duplexSkewAngle: -0.03,
    duplexScaleX: 99.98,
    duplexScaleY: 100.12,
  });
  const profile = createLaserJetProfile('M404 Tray 2 32lb', calibrated);
  assert.equal(persistLaserJetProfiles([profile], storage), true);
  const restored = loadLaserJetProfiles(storage);

  assert.equal(restored.length, 1);
  assert.equal(restored[0].context.paperTray, 'tray-2');
  assert.equal(calibrationMatchesCurrentContext(restored[0].settings, calibrated), true);
  assert.equal(calibrationMatchesCurrentContext(restored[0].settings, {
    ...calibrated,
    duplexPaperTray: 'tray-1',
  }), false);
  assert.equal(calibrated.duplexCalibrationContextKey, getLaserJetCalibrationContextKey(calibrated));
  assert.deepEqual(getLaserJetTargetSpanMm(calibrated), { width: 183.9, height: 247.4 });
});

test('calibration card generator fills every front and back slot with physical-size targets', () => {
  const cards = generateLaserJetCalibrationCards(4, {
    widthMm: 63.5,
    heightMm: 88.9,
    columns: 2,
  });
  const decodeSvg = (url: string): string => decodeURIComponent(url.slice(url.indexOf(',') + 1));

  assert.equal(cards.length, 8);
  assert.equal(new Set(cards.map(card => card.id)).size, 8);
  assert.equal(new Set(cards.map(card => card.imageUrl)).size, 8);

  const firstFront = decodeSvg(cards[0].imageUrl);
  assert.match(firstFront, /width="63\.5mm" height="88\.9mm"/);
  assert.match(firstFront, /data-calibration-side="front"/);
  assert.match(firstFront, /TARGET A01 - SLOT 1 - ROW 1 \/ COL 1/);
  assert.match(firstFront, /0\.25 mm ticks \/ 1 mm grid/);
  assert.match(firstFront, /X CHECK: 40\.00 mm/);

  const lastBack = decodeSvg(cards[7].imageUrl);
  assert.match(lastBack, /data-calibration-side="back"/);
  assert.match(lastBack, /TARGET B04 - SLOT 4 - ROW 2 \/ COL 2/);
  assert.match(lastBack, /READ THIS CENTER ON SIDE A GRID/);
  assert.match(lastBack, /stroke-dasharray/);
});

test('rendered sheet drag conversion remains physically accurate at any browser zoom', () => {
  assert.deepEqual(
    convertRenderedSheetDeltaToMm(96, 96, 816, 1056, 215.9, 279.4),
    { x: 25.4, y: 25.4 },
  );
  assert.deepEqual(
    convertRenderedSheetDeltaToMm(48, 48, 408, 528, 215.9, 279.4),
    { x: 25.4, y: 25.4 },
  );
  assert.throws(
    () => convertRenderedSheetDeltaToMm(10, 10, 0, 100, 215.9, 279.4),
    /greater than zero/,
  );
});

test('an exact saved profile automatically returns after switching through an unmatched context', () => {
  const calibrated = lockLaserJetCalibration({
    ...baseSettings,
    duplexPrinterName: 'HP LaserJet Pro M404dn',
    duplexPaperTray: 'tray-2',
    duplexSubstrateStock: 'laser-32lb',
    duplexBinding: 'long-edge',
    duplexOffsetX: -0.42,
    duplexOffsetY: 0.18,
    duplexSkewAngle: -0.025,
    duplexScaleX: 99.98,
    duplexScaleY: 100.08,
  });
  const profile = createLaserJetProfile('M404 exact feed', calibrated);
  const unmatched = resolveLaserJetCalibrationForContext({
    ...calibrated,
    duplexPrinterName: 'Other LaserJet',
  }, [profile]);
  assert.equal(unmatched.duplexCalibrationLocked, false);
  assert.equal(unmatched.duplexOffsetX, 0);

  const returned = resolveLaserJetCalibrationForContext({
    ...resetLaserJetCalibration(unmatched),
    duplexPrinterName: 'HP LaserJet Pro M404dn',
    duplexPaperTray: 'tray-2',
    duplexSubstrateStock: 'laser-32lb',
  }, [profile]);
  assert.equal(returned.duplexCalibrationLocked, true);
  assert.equal(returned.duplexCalibrationSource, 'profile');
  assert.equal(returned.duplexOffsetX, -0.42);
  assert.equal(returned.duplexPressModel, profile.id);
  assert.equal(returned.duplexCalibrationContextKey, getLaserJetCalibrationContextKey(returned));
});

test('profile persistence canonicalizes legacy stock and rejects a conflicting imported context', () => {
  const storage = new MemoryStorage();
  const profile = createLaserJetProfile('Imported legacy profile', lockLaserJetCalibration({
    ...baseSettings,
    duplexPrinterName: 'LaserJet 500',
    duplexPaperTray: 'manual-feed',
    duplexSubstrateStock: 'pvc-12pt' as PrintSettings['duplexSubstrateStock'],
    duplexOffsetX: 0.3,
    duplexOffsetY: -0.2,
    duplexSkewAngle: 0,
    duplexScaleX: 100,
    duplexScaleY: 100,
  }));
  profile.settings.duplexPrinterName = 'Conflicting printer';
  profile.settings.duplexPaperTray = 'tray-3';
  const obsoleteManufacturerProfile = { ...profile, id: 'industrial-obsolete-profile' };
  assert.equal(persistLaserJetProfiles([profile, obsoleteManufacturerProfile], storage), true);

  const restoredProfiles = loadLaserJetProfiles(storage);
  assert.equal(restoredProfiles.length, 1);
  const [restored] = restoredProfiles;
  assert.equal(restored.context.substrate, 'laser-cover-80lb');
  assert.equal(restored.settings.duplexPrinterName, 'LaserJet 500');
  assert.equal(restored.settings.duplexPaperTray, 'manual-feed');
  assert.equal(restored.settings.duplexSubstrateStock, 'laser-cover-80lb');
});
