import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bookmark,
  CheckCircle2, Download, Flame, Grid, Plus, Printer, RotateCcw, Save,
  Sliders, Target, Trash2, Upload, X,
} from 'lucide-react';
import { PrintSettings } from '../types';
import {
  CornerOffsets,
  LaserJetCalibrationProfile,
  LaserJetRegistrationSolution,
  applyLaserJetProfile,
  buildLaserJetCalibrationContext,
  calculateDuplexRulerCorrection,
  createLaserJetProfile,
  findMatchingLaserJetProfile,
  getLaserJetCalibrationContextKey,
  getLaserJetTargetSpanMm,
  LASERJET_TARGET_RULER_MINOR_STEP_MM,
  LASERJET_TARGET_RULER_RANGE_MM,
  loadLaserJetProfiles,
  lockLaserJetCalibration,
  persistActiveDuplexCalibration,
  persistLaserJetProfiles,
  resetLaserJetCalibration,
  solveLaserJetRegistration,
} from '../duplexCalibration';

interface DuplexCalibrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: PrintSettings;
  setSettings: React.Dispatch<React.SetStateAction<PrintSettings>>;
  handleGenerateCalibrationSheet: () => void;
}

type CalibrationTab = 'setup' | 'measure' | 'fine' | 'scale' | 'profiles';
type CornerName = 'tl' | 'tr' | 'bl' | 'br';

const EMPTY_MEASUREMENT: CornerOffsets = {
  tlX: 0, tlY: 0,
  trX: 0, trY: 0,
  blX: 0, blY: 0,
  brX: 0, brY: 0,
};

const MEDIA_OPTIONS: Array<{ value: NonNullable<PrintSettings['duplexSubstrateStock']>; label: string }> = [
  { value: 'plain-20lb', label: 'Plain paper — 20 lb / 75 gsm' },
  { value: 'plain-24lb', label: 'Plain paper — 24 lb / 90 gsm' },
  { value: 'laser-32lb', label: 'Laser paper — 32 lb / 120 gsm' },
  { value: 'laser-cover-65lb', label: 'Laser cover — 65 lb / 176 gsm' },
  { value: 'laser-cover-80lb', label: 'Laser cover — 80 lb / 216 gsm' },
];

const TRAY_OPTIONS: Array<{ value: NonNullable<PrintSettings['duplexPaperTray']>; label: string }> = [
  { value: 'auto', label: 'Auto select' },
  { value: 'tray-1', label: 'Tray 1' },
  { value: 'tray-2', label: 'Tray 2' },
  { value: 'tray-3', label: 'Tray 3' },
  { value: 'manual-feed', label: 'Manual feed' },
];

const formatSigned = (value: number, suffix = '', digits = 2): string => {
  const normalized = Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value;
  return `${normalized > 0 ? '+' : ''}${normalized.toFixed(digits)}${suffix}`;
};

const describeRulerOperation = (axis: 'X' | 'Y', reading: number): string => {
  if (reading === 0) return `BACK is centered on ${axis} — no ${axis} change`;
  const direction = axis === 'X'
    ? reading > 0 ? 'RIGHT' : 'LEFT'
    : reading > 0 ? 'DOWN' : 'UP';
  const operation = reading > 0 ? 'SUBTRACT' : 'ADD';
  return `BACK is ${direction} ${Math.abs(reading)} mm → ${operation} ${Math.abs(reading)} mm`;
};

const parseRulerInput = (value: string): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(LASERJET_TARGET_RULER_RANGE_MM, Math.max(-LASERJET_TARGET_RULER_RANGE_MM, parsed));
};

export const DuplexCalibrationModal: React.FC<DuplexCalibrationModalProps> = ({
  isOpen,
  onClose,
  settings,
  setSettings,
  handleGenerateCalibrationSheet,
}) => {
  const [activeTab, setActiveTab] = useState<CalibrationTab>('setup');
  const [stepSize, setStepSize] = useState<0.01 | 0.05 | 0.1 | 0.5>(0.05);
  const [measurement, setMeasurement] = useState<CornerOffsets>({ ...EMPTY_MEASUREMENT });
  const [samples, setSamples] = useState<CornerOffsets[]>([]);
  const [solution, setSolution] = useState<LaserJetRegistrationSolution | null>(null);
  const [profiles, setProfiles] = useState<LaserJetCalibrationProfile[]>(loadLaserJetProfiles);
  const [profileName, setProfileName] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [rulerReading, setRulerReading] = useState({ x: '0', y: '0' });
  const profileInputRef = useRef<HTMLInputElement>(null);

  const context = useMemo(() => buildLaserJetCalibrationContext(settings), [
    settings.duplexPrinterName,
    settings.duplexPaperTray,
    settings.duplexSubstrateStock,
    settings.pageSize,
    settings.sheetOrientation,
    settings.duplexBinding,
  ]);
  const contextKey = useMemo(() => getLaserJetCalibrationContextKey(settings), [context]);
  const targetSpan = useMemo(() => getLaserJetTargetSpanMm(settings), [
    settings.pageSize,
    settings.sheetOrientation,
  ]);
  const matchingProfile = useMemo(
    () => findMatchingLaserJetProfile(settings, profiles),
    [contextKey, profiles],
  );

  useEffect(() => {
    if (!isOpen) return;
    setProfiles(loadLaserJetProfiles());
    setStatusMessage('');
    setRulerReading({ x: '0', y: '0' });
  }, [isOpen]);

  if (!isOpen) return null;

  const currentX = settings.duplexOffsetX ?? 0;
  const currentY = settings.duplexOffsetY ?? 0;
  const currentSkew = settings.duplexSkewAngle ?? 0;
  const currentScaleX = settings.duplexScaleX ?? 100;
  const currentScaleY = settings.duplexScaleY ?? 100;
  const rulerReadingX = parseRulerInput(rulerReading.x);
  const rulerReadingY = parseRulerInput(rulerReading.y);
  const rulerCorrection = calculateDuplexRulerCorrection(
    currentX,
    currentY,
    rulerReadingX,
    rulerReadingY,
  );

  const updateGeometry = (updates: Partial<PrintSettings>) => {
    setSettings(current => ({
      ...current,
      ...updates,
      duplexCalibrationSource: 'measured',
      duplexCalibrationSavedAt: current.duplexCalibrationLocked
        ? new Date().toISOString()
        : current.duplexCalibrationSavedAt,
    }));
    setSolution(null);
  };

  const updateRulerReading = (axis: 'x' | 'y', value: string) => {
    if (value === '' || value === '-') {
      setRulerReading(current => ({ ...current, [axis]: value }));
      return;
    }
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return;
    const nextValue = Math.abs(parsed) > LASERJET_TARGET_RULER_RANGE_MM
      ? String(parseRulerInput(value))
      : value;
    setRulerReading(current => ({ ...current, [axis]: nextValue }));
  };

  const normalizeRulerReading = (axis: 'x' | 'y') => {
    setRulerReading(current => ({ ...current, [axis]: String(parseRulerInput(current[axis])) }));
  };

  const handleApplyRulerCorrection = () => {
    updateGeometry({
      duplexOffsetX: rulerCorrection.nextOffsetX,
      duplexOffsetY: rulerCorrection.nextOffsetY,
    });
    setStatusMessage(
      `Applied inverse ruler correction: Shift X ${formatSigned(rulerCorrection.correctionX, ' mm')}, Shift Y ${formatSigned(rulerCorrection.correctionY, ' mm')}. Print a fresh target to verify.`,
    );
    setRulerReading({ x: '0', y: '0' });
  };

  const handleCommitCalibration = () => {
    const committed = lockLaserJetCalibration(settings, {
      sampleCount: solution?.sampleCount,
      residualErrorMm: solution?.residualRmsMm,
    });
    persistActiveDuplexCalibration(committed);
    setSettings(committed);
    onClose();
  };

  const handleRestoreForContext = () => {
    const match = findMatchingLaserJetProfile(settings, loadLaserJetProfiles());
    if (match) {
      const applied = applyLaserJetProfile(settings, match);
      persistActiveDuplexCalibration(applied);
      setSettings(applied);
      setStatusMessage(`Restored “${match.name}” for this exact LaserJet feed context.`);
    } else {
      const neutral = resetLaserJetCalibration(settings);
      persistActiveDuplexCalibration(neutral);
      setSettings(neutral);
      setStatusMessage('No measured match exists for this context. Neutral 100% geometry has been applied safely.');
    }
  };

  const updateMeasurement = (corner: CornerName, axis: 'X' | 'Y', value: number) => {
    const key = `${corner}${axis}` as keyof CornerOffsets;
    const safeValue = Number.isFinite(value) ? Math.min(15, Math.max(-15, value)) : 0;
    setMeasurement(current => ({ ...current, [key]: safeValue }));
    setSolution(null);
  };

  const handleAddSample = () => {
    setSamples(current => [...current, { ...measurement }]);
    setMeasurement({ ...EMPTY_MEASUREMENT });
    setSolution(null);
  };

  const handleSolveMeasurements = () => {
    const solverSamples = samples.length > 0 ? samples : [{ ...measurement }];
    const solved = solveLaserJetRegistration(
      solverSamples,
      targetSpan.width,
      targetSpan.height,
      settings,
    );
    setSolution(solved);
  };

  const handleApplySolution = () => {
    if (!solution) return;
    const calibrated = lockLaserJetCalibration({
      ...settings,
      duplexOffsetX: solution.offsetX,
      duplexOffsetY: solution.offsetY,
      duplexSkewAngle: solution.skewAngle,
      duplexScaleX: solution.scaleX,
      duplexScaleY: solution.scaleY,
      duplexReferenceOrigin: 'center',
      duplexCornerOffsets: solution.measuredMedian,
      duplexPressModel: 'laserjet-measured',
    }, {
      sampleCount: solution.sampleCount,
      residualErrorMm: solution.residualRmsMm,
    });
    persistActiveDuplexCalibration(calibrated);
    setSettings(calibrated);
    setStatusMessage('Measured inverse correction applied and locked. Print a verification sheet before production.');
  };

  const suggestedProfileName = `${context.printerName} — ${context.paperTray} — ${context.substrate}`;

  const handleSaveProfile = () => {
    const name = profileName.trim() || suggestedProfileName;
    const existing = profiles.find(profile => (
      profile.name.toLowerCase() === name.toLowerCase()
      && findMatchingLaserJetProfile(settings, [profile]) !== null
    ));
    const locked = lockLaserJetCalibration(settings);
    const profile = createLaserJetProfile(name, locked, existing);
    profile.settings.duplexPressModel = profile.id;
    const updated = [profile, ...profiles.filter(item => item.id !== profile.id)];
    persistLaserJetProfiles(updated);
    setProfiles(loadLaserJetProfiles());
    const applied = { ...locked, duplexPressModel: profile.id };
    persistActiveDuplexCalibration(applied);
    setSettings(applied);
    setProfileName('');
    setStatusMessage(`Saved LaserJet profile “${profile.name}”.`);
  };

  const handleApplyProfile = (profile: LaserJetCalibrationProfile) => {
    const applied = applyLaserJetProfile(settings, profile);
    persistActiveDuplexCalibration(applied);
    setSettings(applied);
    setStatusMessage(`Applied “${profile.name}” with its exact page and feed context.`);
  };

  const handleDeleteProfile = (id: string) => {
    const updated = profiles.filter(profile => profile.id !== id);
    persistLaserJetProfiles(updated);
    setProfiles(updated);
  };

  const handleExportProfiles = () => {
    const blob = new Blob([JSON.stringify({ version: 1, profiles }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `laserjet-duplex-profiles-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleImportProfiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        const imported = Array.isArray(parsed)
          ? parsed
          : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { profiles?: unknown }).profiles)
            ? (parsed as { profiles: LaserJetCalibrationProfile[] }).profiles
            : [];
        persistLaserJetProfiles(imported as LaserJetCalibrationProfile[]);
        const validated = loadLaserJetProfiles();
        setProfiles(validated);
        setStatusMessage(`Imported ${validated.length} valid LaserJet profile${validated.length === 1 ? '' : 's'}.`);
      } catch {
        setStatusMessage('The selected file is not a valid LaserJet profile export.');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const tabs: Array<{ id: CalibrationTab; label: string; icon: React.ReactNode }> = [
    { id: 'setup', label: 'LaserJet Setup', icon: <Printer size={14} /> },
    { id: 'measure', label: '4-Corner Measure', icon: <Grid size={14} /> },
    { id: 'fine', label: '1:1 Ruler / Fine', icon: <Sliders size={14} /> },
    { id: 'scale', label: 'Scale & Skew', icon: <Flame size={14} /> },
    { id: 'profiles', label: 'LaserJet Profiles', icon: <Bookmark size={14} /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/90 p-3 no-print backdrop-blur-md font-sans">
      <div className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-stone-800 bg-[#101319] text-stone-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-800 bg-[#090b0e] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-400">
              <Target size={22} />
            </div>
            <div>
              <h2 className="font-mono text-sm font-black uppercase tracking-wide">LaserJet Duplex Registration</h2>
              <p className="mt-0.5 font-mono text-[11px] text-stone-400">Measured front-to-back correction · tray and paper specific · 0.01 mm storage</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white" title="Close">
            <X size={20} />
          </button>
        </div>

        <div className="overflow-y-auto p-5">
          <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-stone-800 bg-stone-950 p-3 font-mono text-[11px] sm:grid-cols-5">
            <div><span className="block text-stone-500">X shift</span><strong className="text-amber-400">{formatSigned(currentX, ' mm')}</strong></div>
            <div><span className="block text-stone-500">Y shift</span><strong className="text-amber-400">{formatSigned(currentY, ' mm')}</strong></div>
            <div><span className="block text-stone-500">Skew</span><strong className="text-amber-400">{formatSigned(currentSkew, '°', 3)}</strong></div>
            <div><span className="block text-stone-500">Scale</span><strong className="text-amber-400">{currentScaleX}% × {currentScaleY}%</strong></div>
            <div><span className="block text-stone-500">Profile state</span><strong className={settings.duplexCalibrationLocked ? 'text-emerald-400' : 'text-amber-400'}>{settings.duplexCalibrationLocked ? 'MEASURED + LOCKED' : 'NEUTRAL / UNSAVED'}</strong></div>
          </div>

          {statusMessage && (
            <div className="mb-4 rounded-lg border border-emerald-700/50 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200">{statusMessage}</div>
          )}

          <div className="mb-4 flex flex-wrap gap-1 border-b border-stone-800">
            {tabs.map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 rounded-t-lg border-b-2 px-3 py-2 font-mono text-xs font-bold ${activeTab === tab.id ? 'border-amber-400 bg-stone-800 text-amber-300' : 'border-transparent text-stone-400 hover:text-white'}`}
              >
                {tab.icon}{tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'setup' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <label className="space-y-1 text-xs text-stone-300">
                  <span className="font-bold">Exact LaserJet model</span>
                  <input value={settings.duplexPrinterName || ''} onChange={event => setSettings(current => ({ ...current, duplexPrinterName: event.target.value }))} placeholder="HP LaserJet Pro M404dn" className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 font-mono text-xs text-amber-300" />
                </label>
                <label className="space-y-1 text-xs text-stone-300">
                  <span className="font-bold">Paper tray / feed path</span>
                  <select value={settings.duplexPaperTray || 'auto'} onChange={event => setSettings(current => ({ ...current, duplexPaperTray: event.target.value as PrintSettings['duplexPaperTray'] }))} className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-amber-300">
                    {TRAY_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
                <label className="space-y-1 text-xs text-stone-300">
                  <span className="font-bold">Laser-compatible paper</span>
                  <select value={settings.duplexSubstrateStock || 'plain-20lb'} onChange={event => setSettings(current => ({ ...current, duplexSubstrateStock: event.target.value as PrintSettings['duplexSubstrateStock'] }))} className="w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-amber-300">
                    {MEDIA_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-stone-800 bg-stone-900 p-3 text-xs">
                  <div className="mb-2 font-mono font-bold text-amber-300">Current physical context</div>
                  <div className="space-y-1 text-stone-300">
                    <div>Sheet: <strong>{context.pageSize} · {context.sheetOrientation}</strong></div>
                    <div>Duplex driver: <strong>{context.duplexBinding === 'long-edge' ? 'Flip on long edge' : 'Flip on short edge'}</strong></div>
                    <div>Target span: <strong>{targetSpan.width.toFixed(1)} × {targetSpan.height.toFixed(1)} mm</strong></div>
                    <div>Matching saved profile: <strong className={matchingProfile ? 'text-emerald-400' : 'text-amber-400'}>{matchingProfile?.name || 'None'}</strong></div>
                  </div>
                </div>
                <div className="rounded-xl border border-stone-800 bg-stone-900 p-3 text-xs">
                  <div className="mb-2 font-mono font-bold text-amber-300">Required driver settings</div>
                  <ol className="list-decimal space-y-1 pl-4 text-stone-300">
                    <li><strong>Actual size / 100%</strong>; disable Fit, Shrink, Borderless, and booklet scaling.</li>
                    <li>Measure the front X/Y reference rulers; both must be exactly 100.00 mm before calibration.</li>
                    <li>Use automatic duplex and the same flip edge shown here.</li>
                    <li>Select this exact tray and media type in the printer driver.</li>
                    <li>Warm the printer, tighten tray guides, then print three target sheets. Every imposed card slot receives its own A/B target.</li>
                  </ol>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button type="button" onClick={handleGenerateCalibrationSheet} className="flex items-center justify-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/20 px-3 py-3 font-mono text-xs font-bold text-amber-300 hover:bg-amber-500/30"><Printer size={15} />Generate 2-Sided Target</button>
                <button type="button" onClick={handleRestoreForContext} className="flex items-center justify-center gap-2 rounded-xl border border-emerald-600/50 bg-emerald-600/20 px-3 py-3 font-mono text-xs font-bold text-emerald-300 hover:bg-emerald-600/30"><CheckCircle2 size={15} />Restore Exact Match</button>
                <button type="button" onClick={() => setSettings(current => resetLaserJetCalibration(current))} className="flex items-center justify-center gap-2 rounded-xl border border-stone-700 bg-stone-900 px-3 py-3 font-mono text-xs font-bold text-stone-300 hover:bg-stone-800"><RotateCcw size={15} />Neutral 100% Baseline</button>
              </div>
            </div>
          )}

          {activeTab === 'measure' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-blue-800/50 bg-blue-950/25 p-3 text-xs text-blue-100">
                <strong>Measurement convention:</strong> hold each duplex sheet to a light and use each solid FRONT 1:1 grid as the ruler. Enter where the dashed BACK center lands: right/down are positive; left/up are negative. Each small tick is <strong>{LASERJET_TARGET_RULER_MINOR_STEP_MM} mm</strong> and each grid square is <strong>1.00 mm</strong>. The solver applies the inverse correction automatically.
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {([
                  ['tl', 'Top-left'], ['tr', 'Top-right'], ['bl', 'Bottom-left'], ['br', 'Bottom-right'],
                ] as Array<[CornerName, string]>).map(([corner, label]) => (
                  <div key={corner} className="rounded-xl border border-stone-800 bg-stone-900 p-3">
                    <div className="mb-2 font-mono text-xs font-bold text-amber-300">{label} target</div>
                    <div className="grid grid-cols-2 gap-2">
                      {(['X', 'Y'] as const).map(axis => {
                        const key = `${corner}${axis}` as keyof CornerOffsets;
                        return (
                          <label key={axis} className="text-[11px] text-stone-400">Signed ruler READ {axis} (mm)
                            <input type="number" min="-15" max="15" step="0.01" value={measurement[key]} onChange={event => updateMeasurement(corner, axis, Number(event.target.value))} className="mt-1 w-full rounded-lg border border-stone-700 bg-stone-950 px-2 py-1.5 text-center font-mono text-sm font-bold text-amber-300" />
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={handleAddSample} className="flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-900 px-3 py-2 font-mono text-xs font-bold text-stone-200 hover:bg-stone-800"><Plus size={14} />Add sheet #{samples.length + 1}</button>
                <button type="button" onClick={() => { setSamples([]); setMeasurement({ ...EMPTY_MEASUREMENT }); setSolution(null); }} className="rounded-lg px-3 py-2 font-mono text-xs text-red-300 hover:bg-red-950/30">Clear samples</button>
                <span className="text-xs text-stone-400">{samples.length} sheet{samples.length === 1 ? '' : 's'} recorded; three are recommended for median rejection.</span>
              </div>

              {samples.length > 0 && (
                <div className="flex flex-wrap gap-1.5 font-mono text-[10px] text-stone-300">
                  {samples.map((sample, index) => (
                    <span key={index} className="rounded border border-stone-700 bg-stone-900 px-2 py-1">Sheet {index + 1}: avg X {formatSigned((sample.tlX + sample.trX + sample.blX + sample.brX) / 4)} / Y {formatSigned((sample.tlY + sample.trY + sample.blY + sample.brY) / 4)}</span>
                  ))}
                </div>
              )}

              <button type="button" onClick={handleSolveMeasurements} className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 py-3 font-mono text-xs font-black uppercase tracking-wide text-stone-950 hover:from-amber-400 hover:to-emerald-400">Calculate inverse front-to-back correction</button>

              {solution && (
                <div className="space-y-3 rounded-xl border border-emerald-700/50 bg-emerald-950/20 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="font-mono text-sm text-emerald-300">Measured solution</strong>
                    <span className="rounded border border-emerald-700 bg-emerald-950 px-2 py-1 font-mono text-[11px] text-emerald-300">Confidence {solution.confidenceScore}% · {solution.sampleCount} sample{solution.sampleCount === 1 ? '' : 's'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-5">
                    <div>X <strong className="block text-amber-300">{formatSigned(solution.offsetX, ' mm')}</strong></div>
                    <div>Y <strong className="block text-amber-300">{formatSigned(solution.offsetY, ' mm')}</strong></div>
                    <div>Skew <strong className="block text-amber-300">{formatSigned(solution.skewAngle, '°', 3)}</strong></div>
                    <div>Scale X <strong className="block text-amber-300">{solution.scaleX}%</strong></div>
                    <div>Scale Y <strong className="block text-amber-300">{solution.scaleY}%</strong></div>
                  </div>
                  <div className="text-[11px] text-stone-300">Fit residual: <strong>{solution.residualRmsMm} mm RMS</strong> · maximum {solution.maxResidualMm} mm · sheet repeatability {solution.repeatabilityMm} mm.</div>
                  {solution.warning && <div className="flex gap-2 rounded-lg border border-amber-700/50 bg-amber-950/30 p-2 text-[11px] text-amber-200"><AlertTriangle size={15} className="shrink-0" />{solution.warning}</div>}
                  <button type="button" onClick={handleApplySolution} className="w-full rounded-lg bg-emerald-500 py-2.5 font-mono text-xs font-black text-stone-950 hover:bg-emerald-400">Apply, lock, and verify on another sheet</button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'fine' && (
            <div className="space-y-4">
              <div className="space-y-3 rounded-xl border border-amber-500/50 bg-amber-950/20 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-sm font-black text-amber-300">Direct 1:1 target-ruler correction</div>
                    <div className="mt-1 text-[11px] text-stone-300">The dashed BACK center is the pointer. The solid FRONT grid is the ruler.</div>
                  </div>
                  <span className="rounded border border-amber-700 bg-stone-950 px-2 py-1 font-mono text-[10px] text-amber-300">small tick = {LASERJET_TARGET_RULER_MINOR_STEP_MM} mm</span>
                </div>

                <ol className="list-decimal space-y-1 pl-4 text-[11px] text-stone-300">
                  <li>If the sheet includes the 0–100 print-scale rulers, confirm both measure exactly 100.00 mm with a physical ruler.</li>
                  <li>Hold the duplex sheet to a light. Read RIGHT/DOWN as positive and LEFT/UP as negative.</li>
                  <li>If all four targets agree within one small tick, enter their average below. If they differ, use <strong>4-Corner Measure</strong> instead.</li>
                </ol>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="rounded-lg border border-stone-700 bg-stone-950 p-2 text-[10px] text-stone-400">
                    Average signed READ X (mm)
                    <input
                      type="number"
                      min={-LASERJET_TARGET_RULER_RANGE_MM}
                      max={LASERJET_TARGET_RULER_RANGE_MM}
                      step={LASERJET_TARGET_RULER_MINOR_STEP_MM}
                      value={rulerReading.x}
                      onChange={event => updateRulerReading('x', event.target.value)}
                      onBlur={() => normalizeRulerReading('x')}
                      className="mt-1 w-full rounded border border-stone-700 bg-stone-900 px-2 py-1.5 text-center font-mono text-sm font-black text-amber-300"
                    />
                    <span className="mt-1 block">+ right · − left</span>
                  </label>
                  <label className="rounded-lg border border-stone-700 bg-stone-950 p-2 text-[10px] text-stone-400">
                    Average signed READ Y (mm)
                    <input
                      type="number"
                      min={-LASERJET_TARGET_RULER_RANGE_MM}
                      max={LASERJET_TARGET_RULER_RANGE_MM}
                      step={LASERJET_TARGET_RULER_MINOR_STEP_MM}
                      value={rulerReading.y}
                      onChange={event => updateRulerReading('y', event.target.value)}
                      onBlur={() => normalizeRulerReading('y')}
                      className="mt-1 w-full rounded border border-stone-700 bg-stone-900 px-2 py-1.5 text-center font-mono text-sm font-black text-amber-300"
                    />
                    <span className="mt-1 block">+ down · − up</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-stone-700 bg-stone-900 p-2 font-mono text-[11px]">
                    <div className="text-stone-300">{describeRulerOperation('X', rulerReadingX)}</div>
                    <div className="mt-1 font-black text-emerald-300">X: {formatSigned(currentX)} − ({formatSigned(rulerReadingX)}) = {formatSigned(rulerCorrection.nextOffsetX)} mm</div>
                  </div>
                  <div className="rounded-lg border border-stone-700 bg-stone-900 p-2 font-mono text-[11px]">
                    <div className="text-stone-300">{describeRulerOperation('Y', rulerReadingY)}</div>
                    <div className="mt-1 font-black text-emerald-300">Y: {formatSigned(currentY)} − ({formatSigned(rulerReadingY)}) = {formatSigned(rulerCorrection.nextOffsetY)} mm</div>
                  </div>
                </div>

                {(rulerCorrection.clampedX || rulerCorrection.clampedY) && (
                  <div className="flex gap-2 rounded-lg border border-red-700/60 bg-red-950/30 p-2 text-[11px] text-red-200"><AlertTriangle size={14} className="shrink-0" />The result exceeds the ±15 mm safety limit and would be clamped. Recheck Actual size / 100% and the duplex flip edge before applying.</div>
                )}

                <button
                  type="button"
                  onClick={handleApplyRulerCorrection}
                  disabled={rulerReadingX === 0 && rulerReadingY === 0}
                  className="w-full rounded-lg bg-amber-400 py-2.5 font-mono text-xs font-black text-stone-950 enabled:hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Apply exact inverse to Shift X / Shift Y
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-1 rounded-xl border border-stone-800 bg-stone-900 p-2 font-mono text-[11px]">
                <span className="mr-2 text-stone-400">Optional verification nudge</span>
                {([0.01, 0.05, 0.1, 0.5] as const).map(value => <button key={value} type="button" onClick={() => setStepSize(value)} className={`rounded px-2 py-1 ${stepSize === value ? 'bg-amber-400 font-bold text-stone-950' : 'text-stone-300 hover:bg-stone-800'}`}>{value} mm</button>)}
              </div>
              <div className="flex flex-col items-center gap-2 py-3">
                <button type="button" onClick={() => updateGeometry({ duplexOffsetY: Math.round((currentY - stepSize) * 100) / 100 })} className="flex h-10 w-14 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 hover:bg-amber-400 hover:text-stone-950"><ArrowUp size={18} /></button>
                <div className="flex gap-2">
                  <button type="button" onClick={() => updateGeometry({ duplexOffsetX: Math.round((currentX - stepSize) * 100) / 100 })} className="flex h-10 w-14 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 hover:bg-amber-400 hover:text-stone-950"><ArrowLeft size={18} /></button>
                  <div className="flex min-w-40 items-center justify-center rounded-lg border border-stone-700 bg-stone-950 px-3 font-mono text-xs text-amber-300">X {formatSigned(currentX)} · Y {formatSigned(currentY)}</div>
                  <button type="button" onClick={() => updateGeometry({ duplexOffsetX: Math.round((currentX + stepSize) * 100) / 100 })} className="flex h-10 w-14 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 hover:bg-amber-400 hover:text-stone-950"><ArrowRight size={18} /></button>
                </div>
                <button type="button" onClick={() => updateGeometry({ duplexOffsetY: Math.round((currentY + stepSize) * 100) / 100 })} className="flex h-10 w-14 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 hover:bg-amber-400 hover:text-stone-950"><ArrowDown size={18} /></button>
              </div>
              <p className="text-center text-xs text-stone-400">Positive X moves the back right; positive Y moves it down. Always confirm a fine nudge with a fresh automatic-duplex target sheet.</p>
            </div>
          )}

          {activeTab === 'scale' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-800/50 bg-amber-950/20 p-3 text-xs text-amber-100">Use scale only when opposite corners show a growing error. Uniform error belongs in X/Y shift. Diagonal error belongs in skew. Keep the transform origin centered.</div>
              {([
                ['Scale X', 'duplexScaleX', currentScaleX, 98, 102, 0.01, '%'],
                ['Scale Y (fuser/feed)', 'duplexScaleY', currentScaleY, 98, 102, 0.01, '%'],
                ['Rotation skew', 'duplexSkewAngle', currentSkew, -3, 3, 0.01, '°'],
              ] as const).map(([label, key, value, min, max, step, suffix]) => (
                <label key={key} className="block rounded-xl border border-stone-800 bg-stone-900 p-3 text-xs text-stone-300">
                  <span className="flex justify-between"><strong>{label}</strong><strong className="font-mono text-amber-300">{value}{suffix}</strong></span>
                  <input type="range" min={min} max={max} step={step} value={value} onChange={event => updateGeometry({ [key]: Number(event.target.value) })} className="mt-3 w-full accent-amber-400" />
                </label>
              ))}
            </div>
          )}

          {activeTab === 'profiles' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-stone-800 bg-stone-900 p-3">
                <div className="mb-2 font-mono text-xs font-bold text-amber-300">Save this measured LaserJet context</div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input value={profileName} onChange={event => setProfileName(event.target.value)} placeholder={suggestedProfileName} className="flex-1 rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 font-mono text-xs text-stone-200" />
                  <button type="button" onClick={handleSaveProfile} className="flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 font-mono text-xs font-bold text-stone-950"><Save size={14} />Save profile</button>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="font-mono text-xs uppercase text-amber-300">Measured LaserJet profiles ({profiles.length})</strong>
                <div className="flex gap-2">
                  <button type="button" onClick={handleExportProfiles} className="flex items-center gap-1 rounded border border-stone-700 bg-stone-900 px-3 py-1.5 text-[11px] text-stone-300"><Download size={12} />Export</button>
                  <button type="button" onClick={() => profileInputRef.current?.click()} className="flex items-center gap-1 rounded border border-stone-700 bg-stone-900 px-3 py-1.5 text-[11px] text-stone-300"><Upload size={12} />Import</button>
                  <input ref={profileInputRef} type="file" accept=".json" onChange={handleImportProfiles} className="hidden" />
                </div>
              </div>
              {profiles.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-700 p-8 text-center text-xs text-stone-400">Your measured LaserJet contexts will appear here after you save the first profile.</div>
              ) : (
                <div className="grid max-h-80 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                  {profiles.map(profile => {
                    const compatible = findMatchingLaserJetProfile(settings, [profile]) !== null;
                    return (
                      <div key={profile.id} className={`rounded-xl border p-3 ${settings.duplexPressModel === profile.id ? 'border-amber-400 bg-amber-500/10' : 'border-stone-800 bg-stone-900'}`}>
                        <div className="flex items-start justify-between gap-2">
                          <button type="button" onClick={() => handleApplyProfile(profile)} className="min-w-0 flex-1 text-left">
                            <strong className="block truncate text-xs text-amber-300">{profile.name}</strong>
                            <span className="mt-1 block text-[10px] text-stone-400">{profile.context.printerName} · {profile.context.paperTray} · {profile.context.substrate}</span>
                            <span className="block text-[10px] text-stone-400">{profile.context.pageSize} {profile.context.sheetOrientation} · {profile.context.duplexBinding}</span>
                          </button>
                          <button type="button" onClick={() => handleDeleteProfile(profile.id)} className="rounded p-1 text-stone-500 hover:text-red-400"><Trash2 size={14} /></button>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2 border-t border-stone-800 pt-2 font-mono text-[10px] text-stone-300">
                          <span>X {formatSigned(profile.settings.duplexOffsetX ?? 0)}</span><span>Y {formatSigned(profile.settings.duplexOffsetY ?? 0)}</span><span>{profile.settings.duplexScaleX ?? 100}% × {profile.settings.duplexScaleY ?? 100}%</span>
                          <span className={compatible ? 'text-emerald-400' : 'text-stone-500'}>{compatible ? 'exact context match' : 'click to switch context'}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-stone-800 bg-[#090b0e] p-4">
          <button type="button" onClick={() => setSettings(current => resetLaserJetCalibration(current))} className="flex items-center gap-1 font-mono text-xs text-red-400 hover:text-red-300"><RotateCcw size={13} />Reset correction</button>
          <button type="button" onClick={handleCommitCalibration} className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-6 py-2 font-mono text-xs font-bold text-stone-950"><CheckCircle2 size={16} />Save &amp; Lock LaserJet Calibration</button>
        </div>
      </div>
    </div>
  );
};
