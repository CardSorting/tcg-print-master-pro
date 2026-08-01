import React, { useState, useEffect, useRef } from 'react';
import { 
  Target, X, Eye, RotateCcw, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, 
  RotateCw, CheckCircle2, Sparkles, HelpCircle, Ruler, Save, Bookmark, 
  Flame, ZoomIn, Compass, Check, AlertCircle, Printer, Download, Upload, 
  Trash2, Grid, Sliders, Maximize2, Layers, Activity, Split, RefreshCw, BookOpen
} from 'lucide-react';
import { PrintSettings } from '../types';
import { calculateAffineDuplexMatrix, calculateSignatureCreep, calculateCaliperOffset, autoCalculateDuplexCalibration, CornerOffsets } from '../utils';

interface DuplexCalibrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: PrintSettings;
  setSettings: React.Dispatch<React.SetStateAction<PrintSettings>>;
  handleGenerateCalibrationSheet: () => void;
}

export interface PressProfile {
  id: string;
  name: string;
  category: 'commercial' | 'digital-pod' | 'finishing' | 'proofing' | 'desktop' | 'custom';
  x: number;
  y: number;
  skew: number;
  scaleX: number;
  scaleY: number;
  referenceOrigin?: 'center' | 'gripper-lead' | 'side-lay' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  substrateStock?: 'paper-80lb' | 'cover-100lb' | 'c2s-12pt' | 'linen-300gsm' | 'artboard-350gsm' | 'pvc-12pt';
  description?: string;
}

const EXPANDED_PRESS_PROFILES: PressProfile[] = [
  {
    id: 'heidelberg-primefire',
    name: 'Heidelberg Speedmaster CX 104 / Primefire 106',
    category: 'commercial',
    x: 0.0,
    y: 0.0,
    skew: 0.0,
    scaleX: 100.0,
    scaleY: 100.0,
    referenceOrigin: 'gripper-lead',
    substrateStock: 'cover-100lb',
    description: 'Precision B1 offset/inkjet platform with optical front register & mechanical side lay.'
  },
  {
    id: 'hp-indigo-12000',
    name: 'HP Indigo 12000 / 100K / 7K Digital Press',
    category: 'commercial',
    x: 0.0,
    y: -0.1,
    skew: 0.0,
    scaleX: 100.0,
    scaleY: 99.95,
    referenceOrigin: 'center',
    substrateStock: 'c2s-12pt',
    description: 'Liquid ElectroPhotography (LEP) 1:1 thermal distortion offset profile.'
  },
  {
    id: 'fuji-jetpress',
    name: 'Fuji JetPress 750S / 720S High-Speed Digital',
    category: 'commercial',
    x: 0.1,
    y: 0.0,
    skew: 0.0,
    scaleX: 100.0,
    scaleY: 100.0,
    referenceOrigin: 'gripper-lead',
    substrateStock: 'artboard-350gsm',
    description: 'Water-based pigment ink with automated inline CCD duplex registration.'
  },
  {
    id: 'xerox-iridesse',
    name: 'Xerox Iridesse / Versant 4100 / 280',
    category: 'digital-pod',
    x: 0.0,
    y: -0.3,
    skew: 0.0,
    scaleX: 100.0,
    scaleY: 99.85,
    referenceOrigin: 'side-lay',
    substrateStock: 'cover-100lb',
    description: 'Ultra-low heat EA toner, slight vertical fuser contraction on 100lb Cover.'
  },
  {
    id: 'canon-imagepress-v1350',
    name: 'Canon imagePRESS V1350 / varioPRINT iX3200',
    category: 'digital-pod',
    x: 0.15,
    y: 0.1,
    skew: -0.05,
    scaleX: 100.0,
    scaleY: 99.9,
    referenceOrigin: 'gripper-lead',
    substrateStock: 'c2s-12pt',
    description: 'POD deck registration with active air-assisted suction feed.'
  },
  {
    id: 'konica-accuriojet',
    name: 'Konica Minolta AccurioPress C14000 / KM-1e',
    category: 'digital-pod',
    x: -0.1,
    y: 0.3,
    skew: 0.05,
    scaleX: 100.0,
    scaleY: 99.8,
    referenceOrigin: 'side-lay',
    substrateStock: 'artboard-350gsm',
    description: 'UV inkjet sheetfed press profile with mechanical gate skew alignment.'
  },
  {
    id: 'ricoh-proc9500',
    name: 'Ricoh Pro C9500 / C7500 Graphic Arts Press',
    category: 'digital-pod',
    x: 0.25,
    y: -0.15,
    skew: 0.0,
    scaleX: 100.0,
    scaleY: 99.9,
    referenceOrigin: 'gripper-lead',
    substrateStock: 'linen-300gsm',
    description: 'Extended banner feed & elastic fuser belt expansion compensation.'
  },
  {
    id: 'landa-s10',
    name: 'Landa S10 Nanographic Printing Press',
    category: 'commercial',
    x: 0.0,
    y: 0.0,
    skew: 0.0,
    scaleX: 100.0,
    scaleY: 100.0,
    referenceOrigin: 'gripper-lead',
    substrateStock: 'cover-100lb',
    description: 'Nanographic image transfer belt with zero-distortion substrate registration.'
  },
  {
    id: 'komori-impremia',
    name: 'Komori Impremia IS29 / NS40 UV Inkjet',
    category: 'commercial',
    x: 0.05,
    y: 0.05,
    skew: 0.0,
    scaleX: 100.0,
    scaleY: 99.95,
    referenceOrigin: 'gripper-lead',
    substrateStock: 'c2s-12pt',
    description: 'Sheetfed UV inkjet offset hybrid with automated cylinder gripper alignment.'
  },
  {
    id: 'epson-p20000',
    name: 'Epson SureColor P20000 Commercial Proofing',
    category: 'proofing',
    x: 0.0,
    y: 0.1,
    skew: 0.0,
    scaleX: 100.0,
    scaleY: 100.0,
    referenceOrigin: 'top-left',
    substrateStock: 'paper-80lb',
    description: 'MicroPiezo inkjet wide-format contract proofing printer alignment.'
  },
  {
    id: 'duplo-dc648',
    name: 'Duplo DC-648 / DC-618 Cutter-Creaser Target',
    category: 'finishing',
    x: 0.0,
    y: 0.0,
    skew: 0.0,
    scaleX: 100.0,
    scaleY: 100.0,
    referenceOrigin: 'gripper-lead',
    substrateStock: 'c2s-12pt',
    description: 'Calibrated CCD camera barcode target alignment profile.'
  },
  {
    id: 'esko-kongsberg',
    name: 'Esko Kongsberg / Graphtec Optical Target',
    category: 'finishing',
    x: 0.0,
    y: 0.0,
    skew: 0.0,
    scaleX: 100.0,
    scaleY: 100.0,
    referenceOrigin: 'top-left',
    substrateStock: 'artboard-350gsm',
    description: 'Automated digital flatbed cutter & optical registration mark alignment.'
  },
  {
    id: 'synthetic-pvc',
    name: 'Synthetic Poly / PVC Card Stock Profile',
    category: 'commercial',
    x: 0.1,
    y: -0.2,
    skew: 0.0,
    scaleX: 99.9,
    scaleY: 99.9,
    referenceOrigin: 'center',
    substrateStock: 'pvc-12pt',
    description: 'Zero moisture absorption, anti-static roller feed compensation profile.'
  },
  {
    id: 'desktop-laser',
    name: 'Standard Office Laser (HP / Brother)',
    category: 'desktop',
    x: -0.5,
    y: 0.5,
    skew: 0.2,
    scaleX: 100.0,
    scaleY: 99.7,
    referenceOrigin: 'top-left',
    substrateStock: 'paper-80lb',
    description: 'High thermal fuser shrink & roller feed registration variance.'
  }
];

export const DuplexCalibrationModal: React.FC<DuplexCalibrationModalProps> = ({
  isOpen,
  onClose,
  settings,
  setSettings,
  handleGenerateCalibrationSheet
}) => {
  const [stepSize, setStepSize] = useState<number>(settings.duplexStepSize || 0.1);
  const [activeTab, setActiveTab] = useState<'auto' | 'wizard' | 'matrix' | 'vernier' | 'ruler' | 'dpad' | 'fuser' | 'creep' | 'presets'>('auto');

  // Auto Calibration State
  const [autoRationale, setAutoRationale] = useState<string>('');
  const [autoConfidence, setAutoConfidence] = useState<number>(96);

  const handleRunAutoCalibration = () => {
    const res = autoCalculateDuplexCalibration(settings);
    setSettings(s => ({
      ...s,
      duplexOffsetX: res.offsetX,
      duplexOffsetY: res.offsetY,
      duplexSkewAngle: res.skewAngle,
      duplexScaleX: res.scaleX,
      duplexScaleY: res.scaleY,
      duplexReferenceOrigin: res.referenceOrigin,
      duplexSubstrateStock: res.substrateStock,
    }));
    setAutoRationale(res.rationale);
    setAutoConfidence(res.confidenceScore);
  };

  // Loupe & Prepress Inspection State
  const [showLoupe, setShowLoupe] = useState<boolean>(true);
  const [loupeZoom, setLoupeZoom] = useState<number>(400); // 200%, 400%, 800%
  const [showGridLines, setShowGridLines] = useState<boolean>(true);
  const [inspectionMode, setInspectionMode] = useState<'standard' | 'anaglyph' | 'difference' | 'blink' | 'wipe'>('standard');

  // Blink Comparator Strobe State
  const [blinkState, setBlinkState] = useState<boolean>(false);
  const [blinkHz, setBlinkHz] = useState<1 | 2 | 4>(2);

  // Split-Screen Wipe Inspector Slider Position (0 to 100%)
  const [wipePos, setWipePos] = useState<number>(50);

  // 3D Card Flip Animation State
  const [is3dFlipped, setIs3dFlipped] = useState<boolean>(false);

  // Booklet Signature Creep Calculator State
  const [bookletCaliper, setBookletCaliper] = useState<string>('0.25'); // 0.25mm (~10pt cardstock)
  const [bookletPages, setBookletPages] = useState<number>(16);

  // 4-Corner Vernier Matrix State
  const [cornerTL, setCornerTL] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [cornerTR, setCornerTR] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [cornerBL, setCornerBL] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [cornerBR, setCornerBR] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Caliper Measurement State
  const [frontMeasX, setFrontMeasX] = useState<string>('10.0');
  const [backMeasX, setBackMeasX] = useState<string>('10.0');
  const [frontMeasY, setFrontMeasY] = useState<string>('10.0');
  const [backMeasY, setBackMeasY] = useState<string>('10.0');

  // Saved Press Profiles & Category Filters
  const [profileSearchQuery, setProfileSearchQuery] = useState<string>('');
  const [profileCategoryFilter, setProfileCategoryFilter] = useState<'all' | 'commercial' | 'digital-pod' | 'finishing' | 'proofing' | 'desktop' | 'custom'>('all');
  const [profileNameInput, setProfileNameInput] = useState<string>('');
  const [savedProfiles, setSavedProfiles] = useState<PressProfile[]>(() => {
    try {
      const stored = localStorage.getItem('printmaster_duplex_profiles_v3');
      return stored ? JSON.parse(stored) : EXPANDED_PRESS_PROFILES;
    } catch {
      return EXPANDED_PRESS_PROFILES;
    }
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const isDraggingCanvasRef = useRef<boolean>(false);
  const dragStartRef = useRef<{ startX: number; startY: number; initX: number; initY: number } | null>(null);

  // Strobe Blink Comparator Timer
  useEffect(() => {
    if (inspectionMode !== 'blink') return;
    const intervalMs = 1000 / blinkHz;
    const timer = setInterval(() => {
      setBlinkState(prev => !prev);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [inspectionMode, blinkHz]);

  // Keyboard Shortcuts Listener
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;

      let nStep = stepSize;
      if (e.shiftKey) nStep = 0.5;
      if (e.ctrlKey || e.metaKey) nStep = 0.05;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleNudge(-nStep, 0);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNudge(nStep, 0);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleNudge(0, -nStep);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleNudge(0, nStep);
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        toggleLightTable();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setIs3dFlipped(prev => !prev);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, stepSize]);

  if (!isOpen) return null;

  const currentX = settings.duplexOffsetX || 0;
  const currentY = settings.duplexOffsetY || 0;
  const currentSkew = settings.duplexSkewAngle || 0;
  const currentScaleX = settings.duplexScaleX || 100;
  const currentScaleY = settings.duplexScaleY || 100;

  const handleNudge = (dx: number, dy: number) => {
    setSettings(s => ({
      ...s,
      duplexOffsetX: Math.round(((s.duplexOffsetX || 0) + dx) * 100) / 100,
      duplexOffsetY: Math.round(((s.duplexOffsetY || 0) + dy) * 100) / 100
    }));
  };

  const handleNudgeSkew = (dSkew: number) => {
    setSettings(s => ({
      ...s,
      duplexSkewAngle: Math.round(((s.duplexSkewAngle || 0) + dSkew) * 100) / 100
    }));
  };

  const handleReset = () => {
    setSettings(s => ({
      ...s,
      duplexOffsetX: 0,
      duplexOffsetY: 0,
      duplexSkewAngle: 0,
      duplexScaleX: 100,
      duplexScaleY: 100
    }));
  };

  const toggleLightTable = () => {
    setSettings(s => ({ ...s, showLightTable: !s.showLightTable }));
  };

  const handleSolveMatrix = () => {
    const corners: CornerOffsets = {
      tlX: cornerTL.x, tlY: cornerTL.y,
      trX: cornerTR.x, trY: cornerTR.y,
      blX: cornerBL.x, blY: cornerBL.y,
      brX: cornerBR.x, brY: cornerBR.y,
    };
    const solved = calculateAffineDuplexMatrix(corners, settings.duplexReferenceOrigin || 'center');
    setSettings(s => ({
      ...s,
      duplexOffsetX: solved.offsetX,
      duplexOffsetY: solved.offsetY,
      duplexSkewAngle: solved.skewAngle,
      duplexScaleX: solved.scaleX,
      duplexScaleY: solved.scaleY,
      duplexCornerOffsets: corners,
    }));
  };

  const handleApplyRulerCalculation = () => {
    const fx = parseFloat(frontMeasX) || 0;
    const bx = parseFloat(backMeasX) || 0;
    const fy = parseFloat(frontMeasY) || 0;
    const by = parseFloat(backMeasY) || 0;

    const solved = calculateCaliperOffset(fx, bx, fy, by, settings.units || 'mm');

    setSettings(s => ({
      ...s,
      duplexOffsetX: solved.offsetX,
      duplexOffsetY: solved.offsetY
    }));
  };

  const handleApplyBookletCreep = () => {
    const caliperVal = parseFloat(bookletCaliper) || 0.25;
    const sheets = Math.ceil(bookletPages / 4);
    const creepRes = calculateSignatureCreep(sheets - 1, sheets, caliperVal);
    setSettings(s => ({
      ...s,
      creepCompensation: creepRes.creepShiftIn,
      duplexCreepCaliper: caliperVal
    }));
    alert(`Applied signature creep shift of ${creepRes.creepShiftMm}mm (${creepRes.creepShiftIn}") to inner leaves!`);
  };

  const handleSaveProfile = () => {
    if (!profileNameInput.trim()) return;
    const newProf: PressProfile = {
      id: `prof-${Date.now()}`,
      name: profileNameInput.trim(),
      category: 'custom',
      x: currentX,
      y: currentY,
      skew: currentSkew,
      scaleX: currentScaleX,
      scaleY: currentScaleY,
      referenceOrigin: settings.duplexReferenceOrigin || 'center',
      substrateStock: settings.duplexSubstrateStock || 'c2s-12pt',
      description: `Saved alignment: X: ${currentX}mm, Y: ${currentY}mm, Skew: ${currentSkew}°`
    };
    const updated = [newProf, ...savedProfiles.filter(p => p.name !== newProf.name)];
    setSavedProfiles(updated);
    try {
      localStorage.setItem('printmaster_duplex_profiles_v3', JSON.stringify(updated));
    } catch {}
    setProfileNameInput('');
  };

  const handleApplyProfile = (prof: PressProfile) => {
    setSettings(s => ({
      ...s,
      duplexOffsetX: prof.x,
      duplexOffsetY: prof.y,
      duplexSkewAngle: prof.skew,
      duplexScaleX: prof.scaleX,
      duplexScaleY: prof.scaleY,
      duplexReferenceOrigin: prof.referenceOrigin || 'center',
      duplexSubstrateStock: prof.substrateStock || 'c2s-12pt',
      duplexPressModel: prof.id
    }));
  };;

  const handleDeleteProfile = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = savedProfiles.filter(p => p.id !== id);
    setSavedProfiles(updated);
    try {
      localStorage.setItem('printmaster_duplex_profiles_v3', JSON.stringify(updated));
    } catch {}
  };

  const handleExportProfilesJson = () => {
    const blob = new Blob([JSON.stringify(savedProfiles, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `duplex-press-profiles-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportProfilesJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (Array.isArray(parsed)) {
          setSavedProfiles(parsed);
          localStorage.setItem('printmaster_duplex_profiles_v3', JSON.stringify(parsed));
          alert(`Successfully imported ${parsed.length} printer calibration profiles!`);
        }
      } catch (err) {
        alert('Invalid profile JSON file.');
      }
    };
    reader.readAsText(file);
  };

  // Canvas Mouse Drag Handler for Direct Visual Alignment
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    isDraggingCanvasRef.current = true;
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initX: currentX,
      initY: currentY
    };
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingCanvasRef.current || !dragStartRef.current) return;
    const dxPx = e.clientX - dragStartRef.current.startX;
    const dyPx = e.clientY - dragStartRef.current.startY;
    const scaleFactor = 0.05;
    const nX = Math.round((dragStartRef.current.initX + dxPx * scaleFactor) * 20) / 20;
    const nY = Math.round((dragStartRef.current.initY + dyPx * scaleFactor) * 20) / 20;

    setSettings(s => ({
      ...s,
      duplexOffsetX: Math.min(15, Math.max(-15, nX)),
      duplexOffsetY: Math.min(15, Math.max(-15, nY))
    }));
  };

  const handleCanvasMouseUp = () => {
    isDraggingCanvasRef.current = false;
    dragStartRef.current = null;
  };

  // Accuracy Score calculation
  const offsetDist = Math.sqrt(currentX * currentX + currentY * currentY);
  const accuracyScore = Math.max(0, Math.min(100, Math.round((1 - offsetDist / 10) * 1000) / 10));

  const vernierOptions = [-5, -4, -3, -2, -1, -0.5, 0, 0.5, 1, 2, 3, 4, 5];

  return (
    <div className="fixed inset-0 bg-stone-950/90 z-50 flex items-center justify-center p-3 no-print backdrop-blur-md animate-fade-in font-sans">
      <div className="bg-[#101319] rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden border border-stone-800 text-stone-100 flex flex-col max-h-[95vh]">
        
        {/* Header Bar */}
        <div className="p-4 border-b border-stone-800/80 flex justify-between items-center bg-[#090b0e]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-inner">
              <Target size={22} className="animate-spin-slow" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-black tracking-wide uppercase text-stone-100 font-mono">
                  Gold-Standard Commercial Prepress Calibration Suite
                </h2>
                <span className="text-[9.5px] font-bold font-mono px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30 uppercase">
                  Zenith Tier 2.0
                </span>
              </div>
              <p className="text-[11px] text-stone-400 font-mono mt-0.5">
                Optical Strobe Comparator • Anaglyph 3D • 0.05mm Matrix Registration
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 bg-stone-900/90 px-3 py-1.5 rounded-lg border border-stone-800 font-mono text-xs">
              <Activity size={14} className={accuracyScore > 95 ? 'text-emerald-400' : 'text-amber-400'} />
              <span className="text-stone-400 text-[10.5px]">Accuracy:</span>
              <span className={`font-black ${accuracyScore > 95 ? 'text-emerald-400' : accuracyScore > 80 ? 'text-amber-400' : 'text-red-400'}`}>
                {accuracyScore}%
              </span>
            </div>

            <button 
              type="button"
              onClick={onClose}
              className="text-stone-400 hover:text-stone-100 p-1.5 rounded-lg hover:bg-stone-800 transition-colors"
              title="Close Suite"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Modal Scroll Body */}
        <div className="p-5 space-y-4 overflow-y-auto font-sans flex-1">
          
          {/* Top Action Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 font-mono text-xs">
            <button
              type="button"
              onClick={() => {
                handleGenerateCalibrationSheet();
                setSettings(s => ({ ...s, showLightTable: true }));
              }}
              className="py-2 px-3 bg-gradient-to-r from-amber-500/20 to-amber-600/20 hover:from-amber-500/30 hover:to-amber-600/30 text-amber-300 border border-amber-500/50 rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-sm active:scale-95"
            >
              <Printer size={15} /> 1. Print Target Sheet
            </button>

            <button
              type="button"
              onClick={toggleLightTable}
              className={`py-2 px-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 border active:scale-95 ${
                settings.showLightTable 
                  ? 'bg-purple-600/35 text-purple-200 border-purple-500/60 shadow-purple-950/40 shadow-lg' 
                  : 'bg-stone-900 text-stone-300 border-stone-800 hover:bg-stone-800'
              }`}
            >
              <Eye size={15} className={settings.showLightTable ? 'text-purple-300 animate-pulse' : 'text-stone-400'} />
              Light-Table: <span className="uppercase font-black">{settings.showLightTable ? 'ACTIVE' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIs3dFlipped(!is3dFlipped)}
              className={`py-2 px-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 border active:scale-95 ${
                is3dFlipped ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500/50' : 'bg-stone-900 text-stone-300 border-stone-800 hover:bg-stone-800'
              }`}
              title="Hotkey F to flip sheet 180°"
            >
              <RefreshCw size={14} className={is3dFlipped ? 'animate-spin-once' : ''} />
              3D Flip Sheet: <span className="uppercase font-black">{is3dFlipped ? 'BACK (PG 2)' : 'FRONT (PG 1)'}</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="py-2 px-3 bg-stone-900 hover:bg-red-950/40 text-stone-300 hover:text-red-300 border border-stone-800 hover:border-red-800/60 rounded-xl font-bold transition-all flex items-center justify-center gap-2"
            >
              <RotateCcw size={14} /> Reset Shift (0,0)
            </button>
          </div>

          {/* Interactive Reticle Loupe & Optical QC Inspector */}
          <div className="bg-[#151821] p-4 rounded-2xl border border-stone-800 space-y-3 shadow-inner">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-amber-400 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <Compass size={15} /> Optical Inspection Suite &amp; Strobe Comparator
              </span>

              {/* Optical QC Filters Toolbar */}
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
                <div className="flex bg-stone-900 p-0.5 rounded-lg border border-stone-800">
                  <button
                    type="button"
                    onClick={() => setInspectionMode('standard')}
                    className={`px-2 py-0.5 rounded ${inspectionMode === 'standard' ? 'bg-amber-400 text-stone-950 font-bold' : 'text-stone-400 hover:text-stone-200'}`}
                  >
                    Standard
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectionMode('anaglyph')}
                    className={`px-2 py-0.5 rounded ${inspectionMode === 'anaglyph' ? 'bg-cyan-500 text-stone-950 font-bold' : 'text-stone-400 hover:text-stone-200'}`}
                    title="Anaglyph 3D Red/Cyan Optical Overlay"
                  >
                    3D Red/Cyan
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectionMode('blink')}
                    className={`px-2 py-0.5 rounded ${inspectionMode === 'blink' ? 'bg-purple-600 text-white font-bold' : 'text-stone-400 hover:text-stone-200'}`}
                    title="Optical Strobe Comparator (1Hz/2Hz Blink)"
                  >
                    Strobe Blink
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectionMode('wipe')}
                    className={`px-2 py-0.5 rounded ${inspectionMode === 'wipe' ? 'bg-indigo-600 text-white font-bold' : 'text-stone-400 hover:text-stone-200'}`}
                  >
                    Split Wipe
                  </button>
                </div>

                {/* Strobe speed selector */}
                {inspectionMode === 'blink' && (
                  <div className="flex items-center gap-1 bg-purple-950/60 p-0.5 rounded border border-purple-800 text-[10px] text-purple-200">
                    <span>Speed:</span>
                    <button type="button" onClick={() => setBlinkHz(1)} className={`px-1 rounded ${blinkHz === 1 ? 'bg-purple-500 text-white font-bold' : ''}`}>1Hz</button>
                    <button type="button" onClick={() => setBlinkHz(2)} className={`px-1 rounded ${blinkHz === 2 ? 'bg-purple-500 text-white font-bold' : ''}`}>2Hz</button>
                    <button type="button" onClick={() => setBlinkHz(4)} className={`px-1 rounded ${blinkHz === 4 ? 'bg-purple-500 text-white font-bold' : ''}`}>4Hz</button>
                  </div>
                )}

                {/* Zoom Level */}
                <div className="flex bg-stone-900 p-0.5 rounded-lg border border-stone-800">
                  {[200, 400, 800].map(z => (
                    <button
                      key={z}
                      type="button"
                      onClick={() => setLoupeZoom(z)}
                      className={`px-2 py-0.5 rounded ${loupeZoom === z ? 'bg-amber-400 text-stone-950 font-bold' : 'text-stone-400'}`}
                    >
                      {z}%
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Split Wipe Slider Bar */}
            {inspectionMode === 'wipe' && (
              <div className="bg-stone-900 p-2 rounded-xl border border-stone-800 flex items-center gap-3 text-xs font-mono">
                <span className="text-stone-400 flex items-center gap-1">
                  <Split size={14} className="text-indigo-400" /> Wipe Slider:
                </span>
                <input
                  type="range" min="0" max="100" step="1"
                  value={wipePos}
                  onChange={(e) => setWipePos(parseInt(e.target.value))}
                  className="flex-1 h-1.5 bg-stone-800 rounded appearance-none cursor-pointer accent-indigo-400"
                />
                <span className="text-indigo-300 font-bold min-w-[40px] text-right">{wipePos}% Front</span>
              </div>
            )}

            {/* Visual Box & Reticle Loupe Canvas */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
              {/* Loupe reticle view */}
              <div 
                onMouseDown={handleCanvasMouseDown}
                onMouseMove={handleCanvasMouseMove}
                onMouseUp={handleCanvasMouseUp}
                className="md:col-span-1 bg-[#090b0e] border-2 border-amber-500/70 rounded-xl p-3 h-44 flex flex-col items-center justify-center relative overflow-hidden font-mono shadow-inner cursor-grab active:cursor-grabbing select-none"
                style={{
                  perspective: '800px'
                }}
              >
                <div className="text-[9.5px] font-bold text-amber-400 uppercase tracking-widest absolute top-2 left-2.5 z-10 flex items-center gap-1 bg-[#090b0e]/80 px-1.5 py-0.5 rounded border border-amber-500/30">
                  <ZoomIn size={11} /> {loupeZoom}% Reticle Inspector
                </div>

                {/* Hairlines */}
                {showGridLines && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-60 z-20">
                    <div className="w-full h-[1px] bg-amber-400/50"></div>
                    <div className="h-full w-[1px] bg-amber-400/50"></div>
                    <div className="w-24 h-24 border border-amber-400/40 rounded-full"></div>
                    <div className="w-12 h-12 border border-amber-400/30 rounded-full"></div>
                  </div>
                )}

                {/* Transformed Reticle Box with 3D Flip capability */}
                <div 
                  className="w-24 h-24 border-2 border-blue-400/80 bg-blue-500/10 rounded flex items-center justify-center relative transition-transform duration-500" 
                  style={{ 
                    transform: `scale(${loupeZoom / 200}) ${is3dFlipped ? 'rotateY(180deg)' : ''}` 
                  }}
                >
                  <div className="absolute w-full h-[1px] bg-blue-400/80" />
                  <div className="absolute h-full w-[1px] bg-blue-400/80" />

                  {/* Back artwork transformed with selected inspection filter mode */}
                  {!(inspectionMode === 'blink' && blinkState) && (
                    <div 
                      className={`absolute w-24 h-24 border-2 rounded flex items-center justify-center transition-transform duration-100 ${
                        inspectionMode === 'anaglyph' 
                          ? 'border-red-500 bg-red-500/30 text-red-300' 
                          : 'border-emerald-400/90 bg-emerald-400/20 text-emerald-300'
                      }`}
                      style={{
                        transform: `translate(${currentX * (loupeZoom / 100)}px, ${currentY * (loupeZoom / 100)}px) rotate(${currentSkew}deg)`
                      }}
                    >
                      <div className="absolute w-full h-[1px] bg-current" />
                      <div className="absolute h-full w-[1px] bg-current" />
                      <span className="text-[7px] font-bold bg-stone-950 px-0.5 rounded z-10 uppercase">
                        {inspectionMode === 'anaglyph' ? '3D RED BACK' : '⊕ BACK'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="text-[9px] text-stone-400 absolute bottom-1 text-center font-mono bg-[#090b0e]/90 px-2 py-0.5 rounded border border-stone-800">
                  Mode: {inspectionMode.toUpperCase()} • Step: {stepSize}mm
                </div>
              </div>

              {/* Dynamic Readout HUD */}
              <div className="md:col-span-2 space-y-2.5 text-xs">
                <div className="bg-[#0e1015] p-3 rounded-xl border border-stone-800 space-y-1.5 font-mono">
                  <div className="flex justify-between items-center border-b border-stone-800 pb-1">
                    <span className="text-[10.5px] font-bold text-stone-400 uppercase">Prepress Calibration Values:</span>
                    <span className="text-[10px] text-amber-300 bg-amber-950/40 px-2 py-0.5 rounded border border-amber-800/40">
                      Precision: 0.05mm
                    </span>
                  </div>

                  <div className="text-stone-200 font-mono text-[12px] font-bold text-amber-400">
                    X = {currentX > 0 ? `+${currentX}` : currentX} mm | Y = {currentY > 0 ? `+${currentY}` : currentY} mm | Skew = {currentSkew}° | Scale = {currentScaleX}% × {currentScaleY}%
                  </div>

                  <p className="text-stone-300 text-[11px] font-sans leading-relaxed">
                    {currentX === 0 && currentY === 0 
                      ? 'Backside artwork is aligned at perfect zero center.'
                      : `Page 2 artwork is shifted ${currentX < 0 ? `${Math.abs(currentX)}mm LEFT` : currentX > 0 ? `${currentX}mm RIGHT` : '0mm'} and ${currentY < 0 ? `${Math.abs(currentY)}mm UP` : currentY > 0 ? `${currentY}mm DOWN` : '0mm'}.`}
                  </p>
                </div>

                {/* Hotkeys Quick Bar */}
                <div className="text-[10.5px] text-stone-300 bg-stone-900/80 p-2.5 rounded-lg border border-stone-800 space-y-1 font-mono flex flex-wrap justify-between items-center gap-2">
                  <div className="flex items-center gap-1.5 text-amber-300 font-bold">
                    <HelpCircle size={13} /> Shortcuts:
                  </div>
                  <div><kbd className="bg-stone-800 px-1 py-0.5 rounded text-amber-400 font-black">← ↑ → ↓</kbd> Nudge</div>
                  <div><kbd className="bg-stone-800 px-1 py-0.5 rounded text-amber-400 font-black">Shift</kbd> 0.5mm</div>
                  <div><kbd className="bg-stone-800 px-1 py-0.5 rounded text-amber-400 font-black">Ctrl</kbd> 0.05mm</div>
                  <div><kbd className="bg-stone-800 px-1 py-0.5 rounded text-amber-400 font-black">F</kbd> 3D Flip</div>
                  <div><kbd className="bg-stone-800 px-1 py-0.5 rounded text-amber-400 font-black">L</kbd> Light-Table</div>
                </div>
              </div>
            </div>
          </div>

          {/* Strategy Tabs */}
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1 border-b border-stone-800 font-mono text-xs pb-1">
              <button
                type="button"
                onClick={() => setActiveTab('auto')}
                className={`py-2 px-3 rounded-t-lg border-b-2 font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'auto' ? 'border-amber-400 text-amber-300 bg-stone-800/80' : 'border-transparent text-stone-400 hover:text-stone-200'
                }`}
              >
                <Activity size={14} className="text-emerald-400 animate-pulse" /> 1-Click Auto-Align
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('wizard')}
                className={`py-2 px-3 rounded-t-lg border-b-2 font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'wizard' ? 'border-amber-400 text-amber-300 bg-stone-800/80' : 'border-transparent text-stone-400 hover:text-stone-200'
                }`}
              >
                <Sparkles size={14} className="text-amber-400" /> Visual Diagnostic Wizard
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('matrix')}
                className={`py-2 px-3 rounded-t-lg border-b-2 font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'matrix' ? 'border-amber-400 text-amber-300 bg-stone-800/80' : 'border-transparent text-stone-400 hover:text-stone-200'
                }`}
              >
                <Grid size={14} className="text-amber-400" /> 4-Corner Matrix Reader
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('creep')}
                className={`py-2 px-3 rounded-t-lg border-b-2 font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'creep' ? 'border-amber-400 text-amber-300 bg-stone-800/80' : 'border-transparent text-stone-400 hover:text-stone-200'
                }`}
              >
                <BookOpen size={14} className="text-amber-400" /> Signature Creep Calc
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('vernier')}
                className={`py-2 px-3 rounded-t-lg border-b-2 font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'vernier' ? 'border-amber-400 text-amber-300 bg-stone-800/80' : 'border-transparent text-stone-400 hover:text-stone-200'
                }`}
              >
                <Target size={14} /> Center Vernier
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('ruler')}
                className={`py-2 px-3 rounded-t-lg border-b-2 font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'ruler' ? 'border-amber-400 text-amber-300 bg-stone-800/80' : 'border-transparent text-stone-400 hover:text-stone-200'
                }`}
              >
                <Ruler size={14} /> Caliper Calc
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('dpad')}
                className={`py-2 px-3 rounded-t-lg border-b-2 font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'dpad' ? 'border-amber-400 text-amber-300 bg-stone-800/80' : 'border-transparent text-stone-400 hover:text-stone-200'
                }`}
              >
                <Sliders size={14} /> Tactile D-Pad
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('fuser')}
                className={`py-2 px-3 rounded-t-lg border-b-2 font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'fuser' ? 'border-amber-400 text-amber-300 bg-stone-800/80' : 'border-transparent text-stone-400 hover:text-stone-200'
                }`}
              >
                <Flame size={14} className="text-amber-400" /> Fuser Scale
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('presets')}
                className={`py-2 px-3 rounded-t-lg border-b-2 font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'presets' ? 'border-amber-400 text-amber-300 bg-stone-800/80' : 'border-transparent text-stone-400 hover:text-stone-200'
                }`}
              >
                <Bookmark size={14} /> Press Profiles
              </button>
            </div>

            {/* TAB: 1-CLICK AUTO-CALIBRATION ENGINE */}
            {activeTab === 'auto' && (
              <div className="bg-[#151821] p-4 rounded-xl border border-stone-800 space-y-4 animate-fade-in text-xs font-sans">
                <div className="flex flex-wrap items-center justify-between border-b border-stone-800 pb-2 font-mono gap-2">
                  <span className="text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5 text-xs">
                    <Activity size={16} /> Automated Prepress Optical Alignment &amp; Shrink Solver
                  </span>
                  <span className="text-stone-400 text-[11px] bg-stone-900 px-2 py-0.5 rounded border border-stone-800">
                    Engine Confidence: <strong className="text-emerald-400">{autoConfidence}%</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono">
                  <div className="bg-stone-900 p-3 rounded-xl border border-stone-800 space-y-1">
                    <span className="text-stone-400 text-[10.5px] block uppercase">Selected Press Platform:</span>
                    <span className="text-amber-400 font-bold block truncate">
                      {settings.duplexPressModel ? settings.duplexPressModel.toUpperCase() : 'GENERIC COMMERCIAL PRESS'}
                    </span>
                  </div>

                  <div className="bg-stone-900 p-3 rounded-xl border border-stone-800 space-y-1">
                    <span className="text-stone-400 text-[10.5px] block uppercase">Substrate Weight &amp; Stock:</span>
                    <span className="text-amber-400 font-bold block truncate">
                      {settings.duplexSubstrateStock || '12pt C2S Board (300gsm)'}
                    </span>
                  </div>

                  <div className="bg-stone-900 p-3 rounded-xl border border-stone-800 space-y-1">
                    <span className="text-stone-400 text-[10.5px] block uppercase">Mechanical Registration Origin:</span>
                    <span className="text-amber-400 font-bold block uppercase truncate">
                      {settings.duplexReferenceOrigin || 'Gripper Lead Edge'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRunAutoCalibration}
                  className="w-full py-3 bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-500 hover:from-emerald-400 hover:to-amber-400 text-stone-950 font-black rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 font-mono text-xs uppercase tracking-wider active:scale-95 cursor-pointer"
                >
                  <Sparkles size={16} /> Run 1-Click Automated Prepress Calibration Routine
                </button>

                {autoRationale && (
                  <div className="bg-emerald-950/30 p-3 rounded-xl border border-emerald-800/50 space-y-1 font-mono text-[11px]">
                    <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="text-emerald-400" /> Auto-Calibration Applied Rationale:
                    </span>
                    <p className="text-stone-300 font-sans text-xs">{autoRationale}</p>
                  </div>
                )}

                <div className="bg-stone-900/60 p-3 rounded-xl border border-stone-800 text-[11px] text-stone-400 space-y-1">
                  <div className="font-bold text-stone-300 flex items-center gap-1.5 font-mono">
                    <Sliders size={13} className="text-amber-400" /> Granular Manual Override Control:
                  </div>
                  <p className="font-sans leading-relaxed">
                    After running the automated prepress calibration routine, you can switch to any manual tab (<strong className="text-amber-300">Tactile D-Pad</strong>, <strong className="text-amber-300">4-Corner Matrix</strong>, <strong className="text-amber-300">Caliper Calc</strong>, or <strong className="text-amber-300">Fuser Scale</strong>) to fine-tune offsets down to <strong className="text-amber-300">0.01mm micro precision</strong>.
                  </p>
                </div>
              </div>
            )}

            {/* TAB: VISUAL WIZARD */}
            {activeTab === 'wizard' && (
              <div className="bg-[#151821] p-4 rounded-xl border border-stone-800 space-y-4 animate-fade-in text-xs font-sans">
                <div className="flex items-center justify-between border-b border-stone-800 pb-2 font-mono">
                  <span className="text-amber-400 font-bold uppercase tracking-wider flex items-center gap-1.5 text-xs">
                    <Sparkles size={16} /> Commercial Visual Problem Matcher
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 font-mono">
                  <button
                    type="button" onClick={() => handleNudge(0.5, 0)}
                    className="p-3 bg-stone-900 hover:bg-stone-800 border border-stone-800 hover:border-amber-500/50 rounded-xl text-left transition-all"
                  >
                    <div className="font-bold text-amber-300">1. Feed Roller Offset</div>
                    <div className="text-[10px] text-stone-400 font-sans mt-1">Backside image shifted uniformly left/right.</div>
                    <div className="mt-2 text-[10px] font-bold text-emerald-400">Fix: Parallel Nudge</div>
                  </button>

                  <button
                    type="button" onClick={() => handleNudgeSkew(0.2)}
                    className="p-3 bg-stone-900 hover:bg-stone-800 border border-stone-800 hover:border-amber-500/50 rounded-xl text-left transition-all"
                  >
                    <div className="font-bold text-amber-300">2. Paper Intake Skew</div>
                    <div className="text-[10px] text-stone-400 font-sans mt-1">Paper enters paper tray slanted.</div>
                    <div className="mt-2 text-[10px] font-bold text-emerald-400">Fix: Rotational Skew</div>
                  </button>

                  <button
                    type="button" onClick={() => setSettings(s => ({ ...s, duplexScaleY: 99.8 }))}
                    className="p-3 bg-stone-900 hover:bg-stone-800 border border-stone-800 hover:border-amber-500/50 rounded-xl text-left transition-all"
                  >
                    <div className="font-bold text-amber-300">3. Fuser Heat Shrink</div>
                    <div className="text-[10px] text-stone-400 font-sans mt-1">High-heat fuser rollers shrink paper vertically.</div>
                    <div className="mt-2 text-[10px] font-bold text-emerald-400">Fix: Scale Y (99.8%)</div>
                  </button>

                  <button
                    type="button" onClick={() => setSettings(s => ({ ...s, duplexScaleX: 100.1 }))}
                    className="p-3 bg-stone-900 hover:bg-stone-800 border border-stone-800 hover:border-amber-500/50 rounded-xl text-left transition-all"
                  >
                    <div className="font-bold text-amber-300">4. Moisture Swell</div>
                    <div className="text-[10px] text-stone-400 font-sans mt-1">Paper stock expanded horizontally from humidity.</div>
                    <div className="mt-2 text-[10px] font-bold text-emerald-400">Fix: Scale X (100.1%)</div>
                  </button>
                </div>
              </div>
            )}

            {/* TAB: SIGNATURE CREEP CALCULATOR */}
            {activeTab === 'creep' && (
              <div className="bg-[#151821] p-4 rounded-xl border border-stone-800 space-y-4 animate-fade-in text-xs font-sans">
                <div className="flex justify-between items-center border-b border-stone-800 pb-2 font-mono">
                  <span className="text-amber-400 font-bold uppercase tracking-wider flex items-center gap-1.5 text-xs">
                    <BookOpen size={16} /> Paper Caliper &amp; Booklet Signature Creep Calculator
                  </span>
                  <span className="text-stone-400 text-[11px]">Folded Booklet Displacement</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono">
                  <div className="bg-stone-900 p-3.5 rounded-xl border border-stone-800 space-y-2">
                    <span className="font-bold text-amber-300 block">Paper Stock Caliper Thickness:</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number" step="0.01" value={bookletCaliper}
                        onChange={(e) => setBookletCaliper(e.target.value)}
                        className="w-24 bg-stone-950 border border-stone-700 text-amber-400 font-bold px-2 py-1 rounded-lg"
                      />
                      <span className="text-stone-400">mm (e.g. 0.25mm ~ 10pt)</span>
                    </div>
                  </div>

                  <div className="bg-stone-900 p-3.5 rounded-xl border border-stone-800 space-y-2">
                    <span className="font-bold text-amber-300 block">Total Booklet Page Count:</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number" step="4" value={bookletPages}
                        onChange={(e) => setBookletPages(parseInt(e.target.value) || 16)}
                        className="w-24 bg-stone-950 border border-stone-700 text-amber-400 font-bold px-2 py-1 rounded-lg"
                      />
                      <span className="text-stone-400">pages ({Math.ceil(bookletPages / 4)} sheets)</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button" onClick={handleApplyBookletCreep}
                  className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-bold rounded-xl shadow transition-all flex items-center justify-center gap-2 font-mono text-xs active:scale-95"
                >
                  <Sparkles size={16} /> Auto-Calculate &amp; Apply Booklet Creep Shift
                </button>
              </div>
            )}

            {/* TAB: 4-CORNER MATRIX */}
            {activeTab === 'matrix' && (
              <div className="bg-[#151821] p-4 rounded-xl border border-stone-800 space-y-4 animate-fade-in text-xs font-sans">
                <div className="flex justify-between items-center border-b border-stone-800 pb-2 font-mono">
                  <span className="text-amber-400 font-bold uppercase tracking-wider flex items-center gap-1.5 text-xs">
                    <Grid size={16} /> 4-Corner Vernier Multi-Point Matrix Solver
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono">
                  <div className="bg-stone-900/90 p-3 rounded-xl border border-stone-800 space-y-2">
                    <span className="font-bold text-amber-300 block border-b border-stone-800 pb-1">Top-Left (TL) Corner Target:</span>
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400">TL Vernier X:</span>
                      <input type="number" step="0.1" value={cornerTL.x} onChange={(e) => setCornerTL(c => ({ ...c, x: parseFloat(e.target.value) || 0 }))} className="w-16 bg-stone-950 border border-stone-700 text-amber-400 font-bold text-center px-1.5 py-1 rounded-lg" />
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400">TL Vernier Y:</span>
                      <input type="number" step="0.1" value={cornerTL.y} onChange={(e) => setCornerTL(c => ({ ...c, y: parseFloat(e.target.value) || 0 }))} className="w-16 bg-stone-950 border border-stone-700 text-amber-400 font-bold text-center px-1.5 py-1 rounded-lg" />
                    </div>
                  </div>

                  <div className="bg-stone-900/90 p-3 rounded-xl border border-stone-800 space-y-2">
                    <span className="font-bold text-amber-300 block border-b border-stone-800 pb-1">Top-Right (TR) Corner Target:</span>
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400">TR Vernier X:</span>
                      <input type="number" step="0.1" value={cornerTR.x} onChange={(e) => setCornerTR(c => ({ ...c, x: parseFloat(e.target.value) || 0 }))} className="w-16 bg-stone-950 border border-stone-700 text-amber-400 font-bold text-center px-1.5 py-1 rounded-lg" />
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400">TR Vernier Y:</span>
                      <input type="number" step="0.1" value={cornerTR.y} onChange={(e) => setCornerTR(c => ({ ...c, y: parseFloat(e.target.value) || 0 }))} className="w-16 bg-stone-950 border border-stone-700 text-amber-400 font-bold text-center px-1.5 py-1 rounded-lg" />
                    </div>
                  </div>

                  <div className="bg-stone-900/90 p-3 rounded-xl border border-stone-800 space-y-2">
                    <span className="font-bold text-amber-300 block border-b border-stone-800 pb-1">Bottom-Left (BL) Corner Target:</span>
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400">BL Vernier X:</span>
                      <input type="number" step="0.1" value={cornerBL.x} onChange={(e) => setCornerBL(c => ({ ...c, x: parseFloat(e.target.value) || 0 }))} className="w-16 bg-stone-950 border border-stone-700 text-amber-400 font-bold text-center px-1.5 py-1 rounded-lg" />
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400">BL Vernier Y:</span>
                      <input type="number" step="0.1" value={cornerBL.y} onChange={(e) => setCornerBL(c => ({ ...c, y: parseFloat(e.target.value) || 0 }))} className="w-16 bg-stone-950 border border-stone-700 text-amber-400 font-bold text-center px-1.5 py-1 rounded-lg" />
                    </div>
                  </div>

                  <div className="bg-stone-900/90 p-3 rounded-xl border border-stone-800 space-y-2">
                    <span className="font-bold text-amber-300 block border-b border-stone-800 pb-1">Bottom-Right (BR) Corner Target:</span>
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400">BR Vernier X:</span>
                      <input type="number" step="0.1" value={cornerBR.x} onChange={(e) => setCornerBR(c => ({ ...c, x: parseFloat(e.target.value) || 0 }))} className="w-16 bg-stone-950 border border-stone-700 text-amber-400 font-bold text-center px-1.5 py-1 rounded-lg" />
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400">BR Vernier Y:</span>
                      <input type="number" step="0.1" value={cornerBR.y} onChange={(e) => setCornerBR(c => ({ ...c, y: parseFloat(e.target.value) || 0 }))} className="w-16 bg-stone-950 border border-stone-700 text-amber-400 font-bold text-center px-1.5 py-1 rounded-lg" />
                    </div>
                  </div>
                </div>

                <button
                  type="button" onClick={handleSolveMatrix}
                  className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black rounded-xl shadow transition-all flex items-center justify-center gap-2 font-mono text-xs active:scale-95"
                >
                  <Sparkles size={16} /> Auto-Solve 4-Corner Affine Matrix &amp; Apply Alignment
                </button>
              </div>
            )}

            {/* TAB: CENTER VERNIER */}
            {activeTab === 'vernier' && (
              <div className="bg-[#151821] p-4 rounded-xl border border-stone-800 space-y-4 animate-fade-in font-mono text-xs">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-stone-300 font-bold">
                    <span>Horizontal Alignment Mark (X):</span>
                    <span className="text-amber-400">{currentX > 0 ? `+${currentX}` : currentX} mm</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {vernierOptions.map((val) => (
                      <button
                        key={`v-x-${val}`} type="button" onClick={() => setSettings(s => ({ ...s, duplexOffsetX: val }))}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg ${currentX === val ? 'bg-amber-400 text-stone-950 font-black scale-105 shadow-md' : 'bg-stone-800 text-stone-300 hover:bg-stone-700'}`}
                      >
                        {val > 0 ? `+${val}` : val}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5 pt-3 border-t border-stone-800/80">
                  <div className="flex justify-between text-stone-300 font-bold">
                    <span>Vertical Alignment Mark (Y):</span>
                    <span className="text-amber-400">{currentY > 0 ? `+${currentY}` : currentY} mm</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {vernierOptions.map((val) => (
                      <button
                        key={`v-y-${val}`} type="button" onClick={() => setSettings(s => ({ ...s, duplexOffsetY: val }))}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg ${currentY === val ? 'bg-amber-400 text-stone-950 font-black scale-105 shadow-md' : 'bg-stone-800 text-stone-300 hover:bg-stone-700'}`}
                      >
                        {val > 0 ? `+${val}` : val}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: RULER CALIPER */}
            {activeTab === 'ruler' && (
              <div className="bg-[#151821] p-4 rounded-xl border border-stone-800 space-y-4 animate-fade-in text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono">
                  <div className="bg-stone-900/90 p-3 rounded-xl border border-stone-800 space-y-2">
                    <span className="font-bold text-amber-300 block border-b border-stone-800 pb-1">Horizontal Margin (X):</span>
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400">Front Left Margin:</span>
                      <input type="number" step="0.1" value={frontMeasX} onChange={(e) => setFrontMeasX(e.target.value)} className="w-16 bg-stone-950 border border-stone-700 text-amber-400 font-bold text-center px-1.5 py-0.5 rounded-lg" />
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400">Back Left Margin:</span>
                      <input type="number" step="0.1" value={backMeasX} onChange={(e) => setBackMeasX(e.target.value)} className="w-16 bg-stone-950 border border-stone-700 text-amber-400 font-bold text-center px-1.5 py-0.5 rounded-lg" />
                    </div>
                  </div>

                  <div className="bg-stone-900/90 p-3 rounded-xl border border-stone-800 space-y-2">
                    <span className="font-bold text-amber-300 block border-b border-stone-800 pb-1">Vertical Margin (Y):</span>
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400">Front Top Margin:</span>
                      <input type="number" step="0.1" value={frontMeasY} onChange={(e) => setFrontMeasY(e.target.value)} className="w-16 bg-stone-950 border border-stone-700 text-amber-400 font-bold text-center px-1.5 py-0.5 rounded-lg" />
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400">Back Top Margin:</span>
                      <input type="number" step="0.1" value={backMeasY} onChange={(e) => setBackMeasY(e.target.value)} className="w-16 bg-stone-950 border border-stone-700 text-amber-400 font-bold text-center px-1.5 py-0.5 rounded-lg" />
                    </div>
                  </div>
                </div>

                <button
                  type="button" onClick={handleApplyRulerCalculation}
                  className="w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold rounded-xl shadow transition-all flex items-center justify-center gap-2 font-mono text-xs active:scale-95"
                >
                  <Sparkles size={15} /> Auto-Calculate &amp; Apply Offset
                </button>
              </div>
            )}

            {/* TAB: D-PAD */}
            {activeTab === 'dpad' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#151821] p-4 rounded-xl border border-stone-800 animate-fade-in">
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider font-mono">Directional D-Pad</span>
                    <div className="flex items-center gap-1 bg-stone-900 p-0.5 rounded-lg border border-stone-700 text-[10.5px] font-mono">
                      {[0.05, 0.1, 0.5, 1.0].map((sz) => (
                        <button key={sz} type="button" onClick={() => { setStepSize(sz); setSettings(s => ({ ...s, duplexStepSize: sz })); }} className={`px-2 py-0.5 rounded ${stepSize === sz ? 'bg-amber-400 text-stone-950 font-bold' : 'text-stone-400'}`}>{sz}mm</button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-1.5 py-1">
                    <button type="button" onClick={() => handleNudge(0, -stepSize)} className="w-12 h-10 bg-stone-800 hover:bg-stone-700 active:bg-amber-400 active:text-stone-950 text-stone-200 border border-stone-700 rounded-xl flex items-center justify-center font-bold shadow-sm"><ArrowUp size={18} /></button>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => handleNudge(-stepSize, 0)} className="w-12 h-10 bg-stone-800 hover:bg-stone-700 active:bg-amber-400 active:text-stone-950 text-stone-200 border border-stone-700 rounded-xl flex items-center justify-center font-bold shadow-sm"><ArrowLeft size={18} /></button>
                      <button type="button" onClick={handleReset} className="px-2.5 h-10 bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-800/60 rounded-xl flex items-center justify-center text-xs font-mono font-bold"><RotateCcw size={13} className="mr-1" /> 0,0</button>
                      <button type="button" onClick={() => handleNudge(stepSize, 0)} className="w-12 h-10 bg-stone-800 hover:bg-stone-700 active:bg-amber-400 active:text-stone-950 text-stone-200 border border-stone-700 rounded-xl flex items-center justify-center font-bold shadow-sm"><ArrowRight size={18} /></button>
                    </div>
                    <button type="button" onClick={() => handleNudge(0, stepSize)} className="w-12 h-10 bg-stone-800 hover:bg-stone-700 active:bg-amber-400 active:text-stone-950 text-stone-200 border border-stone-700 rounded-xl flex items-center justify-center font-bold shadow-sm"><ArrowDown size={18} /></button>
                  </div>
                </div>

                <div className="space-y-3 flex flex-col justify-between font-mono">
                  <div>
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider block mb-2">Rotation Skew Angle</span>
                    <div className="flex items-center justify-between bg-stone-900 p-2.5 rounded-xl border border-stone-800">
                      <div className="flex gap-1">
                        <button type="button" onClick={() => handleNudgeSkew(-0.5)} className="px-2 py-1 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded text-xs font-bold border border-stone-700">-0.5°</button>
                        <button type="button" onClick={() => handleNudgeSkew(-0.05)} className="px-2 py-1 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded text-xs font-bold border border-stone-700">-0.05°</button>
                      </div>
                      <span className="text-sm font-black text-amber-400">{currentSkew}°</span>
                      <div className="flex gap-1">
                        <button type="button" onClick={() => handleNudgeSkew(0.05)} className="px-2 py-1 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded text-xs font-bold border border-stone-700">+0.05°</button>
                        <button type="button" onClick={() => handleNudgeSkew(0.5)} className="px-2 py-1 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded text-xs font-bold border border-stone-700">+0.5°</button>
                      </div>
                    </div>
                  </div>

                  <div className="bg-stone-900/90 p-3 rounded-xl border border-stone-800 space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400">Shift X:</span>
                      <span className="text-amber-400 font-bold">{currentX} mm</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-stone-400">Shift Y:</span>
                      <span className="text-amber-400 font-bold">{currentY} mm</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: FUSER HEAT */}
            {activeTab === 'fuser' && (
              <div className="bg-[#151821] p-4 rounded-xl border border-stone-800 space-y-4 animate-fade-in text-xs font-mono">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-stone-900 p-3.5 rounded-xl border border-stone-800 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-stone-300 font-bold">Horizontal Scale X:</span>
                      <span className="text-amber-400 font-bold">{currentScaleX}%</span>
                    </div>
                    <input type="range" min="98.0" max="102.0" step="0.05" value={currentScaleX} onChange={(e) => setSettings(s => ({ ...s, duplexScaleX: parseFloat(e.target.value) }))} className="w-full h-1.5 bg-stone-800 rounded appearance-none cursor-pointer accent-amber-400" />
                  </div>

                  <div className="bg-stone-900 p-3.5 rounded-xl border border-stone-800 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-stone-300 font-bold">Vertical Scale Y (Fuser Shrink):</span>
                      <span className="text-amber-400 font-bold">{currentScaleY}%</span>
                    </div>
                    <input type="range" min="98.0" max="102.0" step="0.05" value={currentScaleY} onChange={(e) => setSettings(s => ({ ...s, duplexScaleY: parseFloat(e.target.value) }))} className="w-full h-1.5 bg-stone-800 rounded appearance-none cursor-pointer accent-amber-400" />
                  </div>
                </div>
              </div>
            )}

            {/* TAB: PRESS PROFILES */}
            {activeTab === 'presets' && (
              <div className="bg-[#151821] p-4 rounded-xl border border-stone-800 space-y-4 animate-fade-in text-xs font-mono">
                {/* Save Profile Card */}
                <div className="bg-stone-900 p-3.5 rounded-xl border border-stone-800 space-y-2.5">
                  <span className="font-bold text-amber-400 block">Save Current Shift to Memory:</span>
                  <div className="flex gap-2">
                    <input
                      type="text" placeholder="e.g. Canon Tray 1 (130lb Cardstock)" value={profileNameInput} onChange={(e) => setProfileNameInput(e.target.value)}
                      className="flex-1 bg-stone-950 border border-stone-700 rounded-lg px-3 py-1.5 text-stone-200 text-xs font-mono"
                    />
                    <button type="button" onClick={handleSaveProfile} className="px-4 py-1.5 bg-amber-400 text-stone-950 font-bold rounded-lg shadow-sm active:scale-95 flex items-center gap-1.5"><Save size={14} /> Save</button>
                  </div>
                </div>

                {/* Category & Search Toolbar */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider block">
                      Commercial Digital Press Memory Bank ({savedProfiles.length})
                    </span>
                    <div className="flex gap-2">
                      <button type="button" onClick={handleExportProfilesJson} className="px-3 py-1 bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700 rounded-lg text-[11px] font-bold flex items-center gap-1"><Download size={12} /> Export</button>
                      <button type="button" onClick={() => fileInputRef.current?.click()} className="px-3 py-1 bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700 rounded-lg text-[11px] font-bold flex items-center gap-1"><Upload size={12} /> Import</button>
                      <input type="file" ref={fileInputRef} onChange={handleImportProfilesJson} accept=".json" className="hidden" />
                    </div>
                  </div>

                  {/* Filter & Search Input */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Search press profiles..."
                      value={profileSearchQuery}
                      onChange={(e) => setProfileSearchQuery(e.target.value)}
                      className="sm:col-span-1 bg-stone-950 border border-stone-700 rounded-lg px-3 py-1.5 text-stone-200 text-xs font-mono"
                    />
                    <div className="sm:col-span-2 flex flex-wrap gap-1 bg-stone-900 p-1 rounded-lg border border-stone-800">
                      {[
                        { id: 'all', label: 'All' },
                        { id: 'commercial', label: 'Offset B1/B2' },
                        { id: 'digital-pod', label: 'Digital POD' },
                        { id: 'finishing', label: 'Cutters & Finishing' },
                        { id: 'proofing', label: 'Proofers' },
                        { id: 'desktop', label: 'Desktop' },
                        { id: 'custom', label: 'Custom' }
                      ].map(cat => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setProfileCategoryFilter(cat.id as any)}
                          className={`px-2 py-0.5 rounded text-[10.5px] font-bold transition-all ${
                            profileCategoryFilter === cat.id ? 'bg-amber-400 text-stone-950' : 'text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Profile Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[320px] overflow-y-auto pr-1">
                  {savedProfiles
                    .filter(p => {
                      if (profileCategoryFilter !== 'all' && p.category !== profileCategoryFilter) return false;
                      if (profileSearchQuery.trim() !== '') {
                        const q = profileSearchQuery.toLowerCase();
                        return p.name.toLowerCase().includes(q) || (p.description && p.description.toLowerCase().includes(q));
                      }
                      return true;
                    })
                    .map((p) => {
                      const isSelected = settings.duplexPressModel === p.id;
                      return (
                        <div
                          key={p.id} onClick={() => handleApplyProfile(p)}
                          className={`p-3 bg-stone-900 hover:bg-stone-800 border rounded-xl text-left transition-all cursor-pointer relative ${
                            isSelected ? 'border-amber-400 bg-amber-500/10 shadow-md ring-1 ring-amber-400/50' : 'border-stone-800'
                          }`}
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-amber-400 text-xs block">{p.name}</span>
                                {isSelected && <span className="text-[9px] font-black bg-amber-400 text-stone-950 px-1.5 py-0.2 rounded uppercase">Active</span>}
                              </div>
                              {p.description && <span className="text-[10px] text-stone-400 font-sans block mt-0.5">{p.description}</span>}
                            </div>
                            {p.category === 'custom' && (
                              <button type="button" onClick={(e) => handleDeleteProfile(p.id, e)} className="text-stone-500 hover:text-red-400 p-1 rounded" title="Delete Profile"><Trash2 size={13} /></button>
                            )}
                          </div>

                          <div className="text-[10.5px] text-stone-300 mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-stone-800/80 pt-1.5 font-mono">
                            <div className="flex gap-2">
                              <span>X: <strong>{p.x > 0 ? `+${p.x}` : p.x}mm</strong></span>
                              <span>Y: <strong>{p.y > 0 ? `+${p.y}` : p.y}mm</strong></span>
                              <span>Skew: <strong>{p.skew}°</strong></span>
                              <span>ScaleY: <strong>{p.scaleY}%</strong></span>
                            </div>
                            {p.referenceOrigin && (
                              <span className="text-[9.5px] bg-stone-950 px-1.5 py-0.5 rounded text-amber-300 border border-stone-800 uppercase font-bold">
                                {p.referenceOrigin}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-stone-800 bg-[#090b0e] flex justify-between items-center font-mono">
          <button type="button" onClick={handleReset} className="text-xs text-red-400 hover:text-red-300 hover:underline flex items-center gap-1"><RotateCcw size={13} /> Reset Shift (0,0)</button>
          <button type="button" onClick={onClose} className="px-6 py-2 bg-gradient-to-r from-amber-400 to-amber-500 text-stone-950 rounded-xl font-bold text-xs shadow-md transition-all flex items-center gap-2 active:scale-95"><CheckCircle2 size={16} /> Save Calibration &amp; Close Suite</button>
        </div>
      </div>
    </div>
  );
};
