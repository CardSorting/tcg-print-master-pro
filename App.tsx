import React, { useState, useCallback, useMemo } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { 
  Printer, Download, X, Upload, RefreshCw, Eye, CheckCircle2, AlertTriangle, ArrowLeft, Grid
} from 'lucide-react';
import { PrintSheet } from './components/PrintSheet';
import { DeckControlPanel } from './components/DeckControlPanel';
import { EnterpriseSidebar } from './components/EnterpriseSidebar';
import { ProductCatalog } from './components/ProductCatalog';
import { DuplexCalibrationModal } from './components/DuplexCalibrationModal';
import { CardData, PrintSettings, PageSize, TemplateType, CardFormat } from './types';
import { 
  compressImage, getLayoutSpecs, formatDimension,
  performPreflightCheck, generate52CardPokerDeck, generateNativeMirroredBleedImage
} from './utils';
import {
  applyLaserJetProfile,
  calibrationMatchesCurrentContext,
  findMatchingLaserJetProfile,
  generateLaserJetCalibrationCards,
  loadActiveDuplexCalibration,
  loadLaserJetProfiles,
  lockLaserJetCalibration,
  persistActiveDuplexCalibration,
  preserveActiveDuplexCalibration,
  resetLaserJetCalibration,
  resolveLaserJetCalibrationForContext,
} from './duplexCalibration';

const INITIAL_SETTINGS: PrintSettings = {
  pageSize: PageSize.Letter,
  printLayoutMode: 'sheet',
  showCutLines: true,
  showCropMarks: true,
  showRegistrationMarks: true,
  showPrepressSlug: true,
  showSafeZone: false,
  showGripperArrow: true,
  showSlotSequenceOverlay: false,
  autoBleedMirror: true,
  duplexMirror: true,
  duplexBinding: 'long-edge',
  duplexOffsetX: 0,
  duplexOffsetY: 0,
  duplexSkewAngle: 0,
  duplexScaleX: 100,
  duplexScaleY: 100,
  duplexPressModel: 'laserjet-neutral',
  duplexReferenceOrigin: 'center',
  duplexSubstrateStock: 'plain-20lb',
  duplexPrinterName: 'Standard LaserJet',
  duplexPaperTray: 'auto',
  duplexCalibrationLocked: false,
  duplexCalibrationSource: 'nominal',
  showWipeInspector: false,
  wipePosition: 50,
  units: 'in',
  bleed: 0.35,
  bleedColor: '#000000',
  bleedStyle: 'solid',
  gap: 0,
  orientation: 'portrait',
  sheetOrientation: 'portrait',
  marginProfile: 'standard',
  imageFit: 'cover'
};

const SAVED_WORKSPACE_STORAGE_KEY = 'printmaster_saved_deck';

interface InitialWorkspace {
  templateType: TemplateType;
  numPages: number;
  cards: CardData[];
  settings: PrintSettings;
}

const isRecord = (value: unknown): value is Record<string, unknown> => (
  typeof value === 'object' && value !== null && !Array.isArray(value)
);

const isTemplateType = (value: unknown): value is TemplateType => (
  value === 'trading-card' || value === 'pinback-button' || value === 'large-button'
);

const createEmptyCards = (settings: PrintSettings, templateType: TemplateType): CardData[] => {
  const specs = getLayoutSpecs(
    settings.pageSize,
    settings.sheetOrientation,
    settings.marginProfile,
    templateType,
    settings.orientation,
    settings.gap,
    settings.bleed ?? 0.2,
    settings.cardFormat,
    settings.printLayoutMode,
    settings.customCardWidth,
    settings.customCardHeight,
    settings.cardsPerPage
  );
  return Array.from({ length: specs.slotsPerPage }).map(() => ({ id: uuidv4(), imageUrl: null }));
};

/** Hydrates before the first render so the auto-save effect cannot overwrite a working calibration. */
const loadInitialWorkspace = (): InitialWorkspace => {
  let saved: Record<string, unknown> | null = null;
  try {
    const raw = typeof window !== 'undefined'
      ? window.localStorage.getItem(SAVED_WORKSPACE_STORAGE_KEY)
      : null;
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (isRecord(parsed)) saved = parsed;
  } catch {
    saved = null;
  }

  const savedSettings = isRecord(saved?.settings)
    ? saved.settings as Partial<PrintSettings>
    : null;
  const activeCalibration = loadActiveDuplexCalibration();
  let settings = {
    ...INITIAL_SETTINGS,
    ...(savedSettings || {}),
  } as PrintSettings;

  if (!savedSettings && activeCalibration?.context) {
    settings = {
      ...settings,
      pageSize: activeCalibration.context.pageSize as PageSize,
      sheetOrientation: activeCalibration.context.sheetOrientation,
      duplexBinding: activeCalibration.context.duplexBinding,
      duplexPrinterName: activeCalibration.context.printerName,
      duplexPaperTray: activeCalibration.context.paperTray,
      duplexSubstrateStock: activeCalibration.context.substrate,
    };
  }

  const activeCalibrationIsLockedMatch = activeCalibration?.settings.duplexCalibrationLocked === true
    && calibrationMatchesCurrentContext(activeCalibration.settings, settings);
  if (activeCalibrationIsLockedMatch && activeCalibration) {
    settings = { ...settings, ...activeCalibration.settings };
  } else if (!(settings.duplexCalibrationLocked && calibrationMatchesCurrentContext(settings, settings))) {
    const matchingProfile = findMatchingLaserJetProfile(settings, loadLaserJetProfiles());
    if (matchingProfile) {
      settings = applyLaserJetProfile(settings, matchingProfile);
    } else if (activeCalibration || settings.duplexCalibrationLocked) {
      settings = resetLaserJetCalibration(settings);
    }
  }

  // Migrate a manually adjusted pre-v1 calibration into the protected device profile.
  const hasLegacyManualCalibration = !activeCalibration && !!savedSettings
    && !savedSettings.duplexCalibrationContextKey && (
    (typeof savedSettings.duplexOffsetX === 'number' && savedSettings.duplexOffsetX !== 0)
    || (typeof savedSettings.duplexOffsetY === 'number' && savedSettings.duplexOffsetY !== 0)
    || (typeof savedSettings.duplexSkewAngle === 'number' && savedSettings.duplexSkewAngle !== 0)
    || (typeof savedSettings.duplexScaleX === 'number' && savedSettings.duplexScaleX !== 100)
    || (typeof savedSettings.duplexScaleY === 'number' && savedSettings.duplexScaleY !== 100)
  );

  if (!activeCalibration && !savedSettings?.duplexPressModel && !hasLegacyManualCalibration) {
    settings = preserveActiveDuplexCalibration(settings, INITIAL_SETTINGS);
  } else if (!settings.duplexPressModel) {
    settings.duplexPressModel = 'laserjet-neutral';
  }

  if (hasLegacyManualCalibration) {
    settings = lockLaserJetCalibration(settings);
  }

  const legacyLaserMedia: Partial<Record<string, NonNullable<PrintSettings['duplexSubstrateStock']>>> = {
    'paper-80lb': 'plain-20lb',
    'cover-100lb': 'laser-cover-80lb',
    'c2s-12pt': 'laser-cover-80lb',
    'linen-300gsm': 'laser-cover-80lb',
    'artboard-350gsm': 'laser-cover-80lb',
    'pvc-12pt': 'laser-cover-80lb',
  };
  const migratedMedia = settings.duplexSubstrateStock
    ? legacyLaserMedia[settings.duplexSubstrateStock]
    : undefined;
  if (migratedMedia) {
    settings.duplexSubstrateStock = migratedMedia;
    settings.duplexPressModel = settings.duplexCalibrationLocked ? 'laserjet-measured' : 'laserjet-neutral';
  }
  if (settings.duplexCalibrationLocked && (!settings.duplexCalibrationContextKey || migratedMedia)) {
    settings = lockLaserJetCalibration(settings);
  }

  // Retire old manufacturer preset IDs. Preserve only corrections that were
  // explicitly measured and locked; nominal industrial presets return to neutral.
  if (!settings.duplexPressModel?.startsWith('laserjet-')) {
    settings = settings.duplexCalibrationLocked && settings.duplexCalibrationSource === 'measured'
      ? lockLaserJetCalibration({ ...settings, duplexPressModel: 'laserjet-measured' })
      : resetLaserJetCalibration(settings);
  }

  if (!Object.values(PageSize).includes(settings.pageSize)) settings.pageSize = INITIAL_SETTINGS.pageSize;
  if (settings.orientation !== 'portrait' && settings.orientation !== 'landscape') {
    settings.orientation = INITIAL_SETTINGS.orientation;
  }
  if (settings.sheetOrientation !== 'portrait' && settings.sheetOrientation !== 'landscape') {
    settings.sheetOrientation = INITIAL_SETTINGS.sheetOrientation;
  }
  if (!['none', 'standard', 'wide'].includes(settings.marginProfile)) {
    settings.marginProfile = INITIAL_SETTINGS.marginProfile;
  }
  if (!Number.isFinite(settings.gap)) settings.gap = INITIAL_SETTINGS.gap;

  const templateType = isTemplateType(saved?.templateType) ? saved.templateType : 'trading-card';
  let cards = Array.isArray(saved?.cards)
    ? saved.cards.filter((card): card is CardData => (
        isRecord(card)
        && typeof card.id === 'string'
        && (card.imageUrl === null || typeof card.imageUrl === 'string')
      ))
    : [];

  if (cards.length === 0) {
    try {
      cards = createEmptyCards(settings, templateType);
    } catch {
      settings = activeCalibration && calibrationMatchesCurrentContext(activeCalibration.settings, INITIAL_SETTINGS)
        ? { ...INITIAL_SETTINGS, ...activeCalibration.settings }
        : { ...INITIAL_SETTINGS };
      cards = createEmptyCards(settings, 'trading-card');
    }
  }

  const savedPageCount = typeof saved?.numPages === 'number' && Number.isFinite(saved.numPages)
    ? Math.max(1, Math.floor(saved.numPages))
    : 1;

  return { templateType, numPages: savedPageCount, cards, settings };
};

export const App: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [initialWorkspace] = useState<InitialWorkspace>(() => loadInitialWorkspace());
  const [templateType, setTemplateType] = useState<TemplateType>(initialWorkspace.templateType);
  const [numPages, setNumPages] = useState<number>(initialWorkspace.numPages);
  const [cards, setCards] = useState<CardData[]>(initialWorkspace.cards);
  const [settings, setSettings] = useState<PrintSettings>(initialWorkspace.settings);
  const [showCalibrationModal, setShowCalibrationModal] = useState<boolean>(false);

  const layoutSpecs = useMemo(() => getLayoutSpecs(
    settings.pageSize,
    settings.sheetOrientation,
    settings.marginProfile,
    templateType,
    settings.orientation,
    settings.gap,
    settings.bleed ?? 0.2,
    settings.cardFormat,
    settings.printLayoutMode,
    settings.customCardWidth,
    settings.customCardHeight,
    settings.cardsPerPage
  ), [
    settings.pageSize,
    settings.sheetOrientation,
    settings.marginProfile,
    templateType,
    settings.orientation,
    settings.gap,
    settings.bleed,
    settings.cardFormat,
    settings.printLayoutMode,
    settings.customCardWidth,
    settings.customCardHeight,
    settings.cardsPerPage
  ]);
  
  // Preflight Inspection Modal State
  const [showPreflightModal, setShowPreflightModal] = useState(false);
  const bulkUploadRef = React.useRef<HTMLInputElement>(null);
  const cardBackUploadRef = React.useRef<HTMLInputElement>(null);
  const projectInputRef = React.useRef<HTMLInputElement>(null);

  // A measured correction is valid only for the same printer, tray, stock, sheet,
  // orientation, and flip edge. Swap in an exact matching LaserJet profile or return
  // to neutral whenever that physical feed context changes.
  React.useEffect(() => {
    setSettings(current => resolveLaserJetCalibrationForContext(current, loadLaserJetProfiles()));
  }, [
    settings.pageSize,
    settings.sheetOrientation,
    settings.duplexBinding,
    settings.duplexPrinterName,
    settings.duplexPaperTray,
    settings.duplexSubstrateStock,
  ]);

  // Reserve the small device profile before attempting the much larger deck write.
  // This keeps calibration durable when image-heavy session storage reaches quota.
  React.useEffect(() => {
    persistActiveDuplexCalibration(settings);
  }, [settings]);

  // Auto-save session state to LocalStorage
  React.useEffect(() => {
    try {
      const sessionData = JSON.stringify({
        version: 2,
        templateType,
        numPages,
        cards,
        settings
      });
      localStorage.setItem(SAVED_WORKSPACE_STORAGE_KEY, sessionData);
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }
  }, [templateType, numPages, cards, settings]);

  const slotsPerPage = layoutSpecs.slotsPerPage || 9;

  // Self-healing page count sync: Auto-expand numPages if cards count requires more pages (e.g. bulk upload, format change)
  const requiredPageCount = Math.max(1, Math.ceil(cards.length / slotsPerPage));
  React.useEffect(() => {
    if (requiredPageCount > numPages) {
      setNumPages(requiredPageCount);
    }
  }, [requiredPageCount, numPages]);

  const addNewCard = () => {
    setCards(prev => [...prev, { id: uuidv4(), imageUrl: null }]);
  };

  const clearAll = useCallback(() => {
    if (window.confirm('Are you sure you want to clear all card images across all pages?')) {
      setCards(prev => prev.map(c => ({ ...c, imageUrl: null, backImageUrl: null, title: undefined })));
    }
  }, []);

  const handleAddPage = useCallback(() => {
    setCards(prev => {
      const emptySlots: CardData[] = Array.from({ length: slotsPerPage }).map((_, i) => ({
        id: `empty-slot-${Date.now()}-${i}`,
        imageUrl: null
      }));
      return [...prev, ...emptySlots];
    });
    setNumPages(prev => prev + 1);
  }, [slotsPerPage]);

  const handleRemovePage = useCallback(() => {
    setCards(prev => {
      const newCardCount = Math.max(slotsPerPage, prev.length - slotsPerPage);
      return prev.slice(0, newCardCount);
    });
    setNumPages(prev => Math.max(1, prev - 1));
  }, [slotsPerPage]);

  const handleClearPage = useCallback((pageIdx: number) => {
    const startIdx = pageIdx * slotsPerPage;
    const endIdx = startIdx + slotsPerPage;
    setCards(prev => prev.map((c, idx) => {
      if (idx >= startIdx && idx < endIdx) {
        return { ...c, imageUrl: null, backImageUrl: null, title: undefined };
      }
      return c;
    }));
  }, [slotsPerPage]);

  const handleDeletePage = useCallback((pageIdx: number) => {
    const startIdx = pageIdx * slotsPerPage;
    setCards(prev => {
      if (prev.length <= slotsPerPage) {
        return prev.map(c => ({ ...c, imageUrl: null, backImageUrl: null, title: undefined }));
      }
      const updated = [...prev];
      updated.splice(startIdx, slotsPerPage);
      return updated;
    });
    setNumPages(prev => Math.max(1, prev - 1));
  }, [slotsPerPage]);

  const handlePairDuplexPages = () => {
    setNumPages(prev => (prev % 2 === 1 ? prev + 1 : prev));
  };

  // Global Keyboard Shortcuts for Light Table: 'L' key toggle & Arrow key nudging
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeElement = document.activeElement as HTMLElement | null;
      if (activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeElement.tagName)) {
        return;
      }

      // Hotkey 'L' toggles Light-Table mode
      if (e.key.toLowerCase() === 'l' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        setSettings(s => ({ ...s, showLightTable: !s.showLightTable }));
        return;
      }

      if (!settings.showLightTable) return;

      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 0.5 : 0.1;

        setSettings(s => {
          let x = s.duplexOffsetX || 0;
          let y = s.duplexOffsetY || 0;

          if (e.key === 'ArrowLeft') x -= step;
          if (e.key === 'ArrowRight') x += step;
          if (e.key === 'ArrowUp') y -= step;
          if (e.key === 'ArrowDown') y += step;

          return {
            ...s,
            duplexOffsetX: Math.round(x * 100) / 100,
            duplexOffsetY: Math.round(y * 100) / 100
          };
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [settings.showLightTable]);

  const handleUpdateCard = useCallback((id: string, updates: Partial<CardData>) => {
    setCards(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
  }, []);

  const handleRemoveCard = useCallback((id: string) => {
    setCards(prev => prev.map(c => c.id === id ? { ...c, imageUrl: null, backImageUrl: null } : c));
  }, []);

  const handleDuplicateCard = useCallback((id: string) => {
    setCards(prev => {
      const idx = prev.findIndex(c => c.id === id);
      if (idx === -1) return prev;
      const targetCard = prev[idx];
      const duplicated: CardData = {
        ...targetCard,
        id: uuidv4(),
        title: targetCard.title ? `${targetCard.title} (Copy)` : undefined
      };
      const next = [...prev];
      next.splice(idx + 1, 0, duplicated);
      return next;
    });
  }, []);

  const handleFillEmptySlots = useCallback((sourceCardId: string) => {
    setCards(prev => {
      const sourceCard = prev.find(c => c.id === sourceCardId);
      if (!sourceCard || !sourceCard.imageUrl) return prev;

      return prev.map(c => {
        if (!c.imageUrl) {
          return {
            ...c,
            imageUrl: sourceCard.imageUrl,
            backImageUrl: sourceCard.backImageUrl || c.backImageUrl,
            title: sourceCard.title
          };
        }
        return c;
      });
    });
  }, []);

  const handleMoveCard = useCallback((id: string, direction: 'left' | 'right') => {
    setCards(prev => {
      const index = prev.findIndex(c => c.id === id);
      if (index === -1) return prev;

      const targetIndex = direction === 'left' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;

      const newCards = [...prev];
      const temp = newCards[index];
      newCards[index] = newCards[targetIndex];
      newCards[targetIndex] = temp;
      return newCards;
    });
  }, []);



  const handleGeneratePokerDeck = () => {
    if (window.confirm('Generate a standard 52-card poker deck (Spades, Hearts, Diamonds, Clubs)? This will replace current card artwork.')) {
      const pokerCards = generate52CardPokerDeck();
      setCards(pokerCards);
      setTemplateType('trading-card');
      setSettings(s => ({ ...s, cardFormat: 'standard', pageSize: PageSize.Letter }));
    }
  };

  const handleLaunchSampleDeck = (type: 'poker' | 'tarot' | 'business') => {
    if (type === 'poker') {
      const pokerCards = generate52CardPokerDeck();
      setCards(pokerCards);
      setTemplateType('trading-card');
      setSettings(s => ({ ...s, cardFormat: 'standard', pageSize: PageSize.Letter }));
    }
    navigate('/studio');
  };

  const handleGenerateCalibrationSheet = () => {
    // A calibration run must always exercise every physical production slot.
    // Do not inherit the 1-up preview mode, which previously generated a single
    // center target even when the selected card format supports a full sheet.
    const specs = getLayoutSpecs(
      settings.pageSize,
      settings.sheetOrientation,
      settings.marginProfile,
      templateType,
      settings.orientation,
      settings.gap,
      settings.bleed ?? 0.2,
      settings.cardFormat,
      'sheet',
      settings.customCardWidth,
      settings.customCardHeight,
    );
    const testCards = generateLaserJetCalibrationCards(specs.slotsPerPage, {
      widthMm: specs.cardWidth * 25.4,
      heightMm: specs.cardHeight * 25.4,
      columns: specs.columns,
    });
    setCards(testCards);
    setNumPages(2);
    setSettings(s => ({
      ...s,
      printLayoutMode: 'sheet',
      duplexMirror: true,
      showCutLines: false,
      showCropMarks: false,
      showSafeZone: false,
      showCornerRadius: false,
      showGutterMarks: false,
      showRegistrationMarks: false,
      showPrepressSlug: false,
      showColorBar: false,
      showPlateBarcode: false,
      showOpticalFiducials: false,
      showGraphtecArms: false,
      showOposBarcode: false,
      showDuploChannels: false,
      showDoubleKnifeGutter: false,
      showWasteStrippers: false,
      showFoilMaskLayer: false,
      showSpotUvMask: false,
      showGripperArrow: false,
      showTopBottomIndicators: false,
      showDuplexFlipGuides: false,
      showDuplexCrosshairs: false,
      showCornerTrackingBadges: false,
      showSlotSequenceOverlay: false,
      showLightTable: false,
      showWipeInspector: false,
      showCmykProofing: false,
      showCardTitles: false,
      showMagstripeZone: false,
      showSmartChipZone: false,
      showResinKPanelMask: false,
      showFargoUvInspector: false,
      fargoColorProfile: 'none',
      autoQualityCalibration: false,
      colorCorrectionMode: 'none',
      foilEffect: 'none',
      autoBleedMirror: false,
      imageFit: 'contain',
      showRulers: true,
      units: 'mm',
      duplexReferenceOrigin: 'center'
    }));
  };

  const handleOptimizeLayout = () => {
    setSettings(s => ({
      ...s,
      gap: 0,
      marginProfile: 'none',
      bleed: 0.2
    }));
  };

  const handleSelectProductFromCatalog = (tType: TemplateType, cFormat: CardFormat) => {
    setTemplateType(tType);
    setSettings(s => ({ ...s, cardFormat: cFormat }));
    navigate('/studio');
  };

  const handleSaveProjectJson = () => {
    const projectData = {
      appName: 'PrintMaster',
      version: '6.4.0',
      exportedAt: new Date().toISOString(),
      templateType,
      numPages,
      settings,
      cards
    };

    const jsonStr = JSON.stringify(projectData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `print-master-deck-${settings.jobName ? settings.jobName.replace(/\s+/g, '-').toLowerCase() : 'project'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleLoadProjectJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.cards && Array.isArray(parsed.cards)) {
          setCards(parsed.cards);
          if (parsed.templateType) setTemplateType(parsed.templateType);
          if (parsed.numPages) setNumPages(parsed.numPages);
          if (parsed.settings) {
            setSettings(current => preserveActiveDuplexCalibration(
              { ...INITIAL_SETTINGS, ...parsed.settings },
              current,
            ));
          }
          alert('Successfully loaded project deck and layout settings!');
          navigate('/studio');
        } else {
          alert('Invalid project JSON format.');
        }
      } catch (err) {
        alert('Failed to parse project JSON file.');
      }
    };
    reader.readAsText(file);
    if (projectInputRef.current) projectInputRef.current.value = '';
  };

  const handleResetProject = () => {
    if (window.confirm('Reset entire workspace to default template and clear all cards?')) {
      setSettings(current => preserveActiveDuplexCalibration({ ...INITIAL_SETTINGS }, current));
      setTemplateType('trading-card');
      setNumPages(1);
      const specs = getLayoutSpecs(
        INITIAL_SETTINGS.pageSize,
        INITIAL_SETTINGS.sheetOrientation,
        INITIAL_SETTINGS.marginProfile,
        'trading-card',
        INITIAL_SETTINGS.orientation,
        INITIAL_SETTINGS.gap,
        INITIAL_SETTINGS.bleed ?? 0.2
      );
      setCards(Array.from({ length: specs.slotsPerPage }).map(() => ({ id: uuidv4(), imageUrl: null })));
    }
  };

  const preflightReport = performPreflightCheck(settings, cards, numPages, layoutSpecs);

  const handleBulkUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];
    if (files.length === 0) return;

    const readers = files.map(file => {
      return new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = async (event) => {
          if (event.target?.result) {
            const rawUrl = event.target.result as string;
            const compressed = await compressImage(rawUrl);
            resolve(compressed);
          }
        };
        reader.readAsDataURL(file);
      });
    });

    Promise.all(readers).then(validUrls => {
      setCards(prevCards => {
        const newCards = [...prevCards];
        let imageIdx = 0;

        for (let i = 0; i < newCards.length; i++) {
          if (!newCards[i].imageUrl && imageIdx < validUrls.length) {
            newCards[i] = { ...newCards[i], imageUrl: validUrls[imageIdx] };
            imageIdx++;
          }
        }

        while (imageIdx < validUrls.length) {
          newCards.push({ id: uuidv4(), imageUrl: validUrls[imageIdx] });
          imageIdx++;
        }

        return newCards;
      });
      
      if (bulkUploadRef.current) bulkUploadRef.current.value = '';
    });
  };

  const isStudioRoute = location.pathname === '/studio';

  return (
    <div className={`min-h-screen flex flex-col font-sans bg-[#f6f5f1] ${isStudioRoute ? 'h-screen overflow-hidden' : 'min-h-screen overflow-y-auto'}`}>
      {/* Editorial Craft Top App Header */}
      <header className="bg-[#121418] border-b border-stone-800 z-20 no-print flex-shrink-0 flex items-center justify-between px-5 h-15 text-stone-100 shadow-md">
        {/* Brand Logo & Title */}
        <div className="flex items-center gap-3">
          {isStudioRoute && (
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-md text-xs font-medium border border-stone-700 transition-all mr-1"
              title="Return to Product Catalog Picker"
            >
              <ArrowLeft size={14} /> Catalog
            </button>
          )}

          <div className="w-8 h-8 bg-red-700 rounded flex items-center justify-center text-white shadow-sm font-mono font-bold">
            <Printer size={18} />
          </div>
          <div>
            <h1 className="text-sm font-bold font-display text-white tracking-tight flex items-center gap-2">
              PRINT MASTER
              <span className="stamp-badge text-[9px] text-amber-400 border-amber-500/40 bg-amber-950/40">
                POD STUDIO
              </span>
            </h1>
          </div>
        </div>

        {/* Center Format Indicator (in Studio mode) */}
        {isStudioRoute && (
          <div className="hidden lg:flex items-center gap-2.5 bg-stone-950 text-stone-300 px-3.5 py-1.2 rounded border border-stone-800 font-mono text-[11px]">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-stone-400 font-sans text-xs">Format:</span>
            <strong className="text-amber-400 uppercase font-mono tracking-wide">{settings.cardFormat || 'Standard'}</strong>
            <span className="text-stone-700">•</span>
            <strong className="text-stone-200">{settings.pageSize} ({layoutSpecs.slotsPerPage} slots/sheet)</strong>
          </div>
        )}
        
        {/* Actions Toolbar */}
        <div className="flex items-center gap-2">
          {isStudioRoute && (
            <>
              {/* Print Check Badge */}
              <button 
                type="button"
                onClick={() => setShowPreflightModal(true)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono font-semibold transition-all border ${
                  preflightReport.passed 
                    ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800/60 hover:bg-emerald-900/60' 
                    : 'bg-amber-950/50 text-amber-300 border-amber-800/60 hover:bg-amber-900/60'
                }`}
                title="Click to check artwork resolution & alignment score"
              >
                {preflightReport.passed ? (
                  <CheckCircle2 size={14} className="text-emerald-400" />
                ) : (
                  <AlertTriangle size={14} className="text-amber-400" />
                )}
                <span>Check: {preflightReport.score}%</span>
              </button>

              {/* Compare Front / Back */}
              <button 
                type="button"
                onClick={() => setSettings(s => ({ ...s, showWipeInspector: !s.showWipeInspector }))}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border transition-all ${
                  settings.showWipeInspector 
                    ? 'bg-stone-700 text-white border-stone-600' 
                    : 'bg-stone-800 text-stone-300 border-stone-700 hover:bg-stone-700'
                }`}
                title="Compare front artwork and back alignment"
              >
                <Eye size={14} />
                <span>Compare</span>
              </button>
            </>
          )}

          <button 
            type="button"
            onClick={handleSaveProjectJson}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 rounded text-xs font-medium transition-all"
            title="Save project deck file"
          >
            <Download size={14} /> Save
          </button>

          <button 
            type="button"
            onClick={() => projectInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 rounded text-xs font-medium transition-all"
            title="Open project deck file"
          >
            <Upload size={14} /> Open
          </button>

          {isStudioRoute && (
            <button 
              onClick={window.print}
              className="flex items-center gap-2 bg-red-700 hover:bg-red-600 text-white px-4 py-1.5 rounded text-xs font-bold font-sans tracking-wide shadow-sm transition-all active:scale-95 ml-1 btn-tactile"
            >
              <Printer size={15} /> Print / Export PDF
            </button>
          )}
        </div>
      </header>

      {/* Main View Routes */}
      <Routes>
        {/* Catalog Landing Route */}
        <Route 
          path="/" 
          element={
            <ProductCatalog 
              onSelectProduct={handleSelectProductFromCatalog}
              onOpenBlankWorkspace={() => navigate('/studio')}
              onLaunchSampleDeck={handleLaunchSampleDeck}
            />
          } 
        />

        <Route 
          path="/catalog" 
          element={
            <ProductCatalog 
              onSelectProduct={handleSelectProductFromCatalog}
              onOpenBlankWorkspace={() => navigate('/studio')}
              onLaunchSampleDeck={handleLaunchSampleDeck}
            />
          } 
        />
        
        {/* Studio Workspace Route */}
        <Route 
          path="/studio" 
          element={
            <div className="flex flex-1 overflow-hidden">
              {/* Left Studio Control Panel */}
              <DeckControlPanel
                templateType={templateType}
                settings={settings}
                setSettings={setSettings}
                cards={cards}
                setCards={setCards}
                numPages={numPages}
                handleAddPage={handleAddPage}
                handleRemovePage={handleRemovePage}
                handlePairDuplexPages={handlePairDuplexPages}
                handleGeneratePokerDeck={handleGeneratePokerDeck}
                handleOptimizeLayout={handleOptimizeLayout}
                addNewCard={addNewCard}
                clearAll={clearAll}
                bulkUploadRef={bulkUploadRef}
                cardBackUploadRef={cardBackUploadRef}
                onChangeProductFormat={() => navigate('/')}
                handleGenerateCalibrationSheet={handleGenerateCalibrationSheet}
              />

              {/* Center Live Print Sheet Canvas */}
              <main className="flex-1 bg-draft-grid relative overflow-y-auto">
                <PrintSheet 
                  cards={cards} 
                  settings={settings}
                  setSettings={setSettings}
                  templateType={templateType}
                  onUpdateCard={handleUpdateCard}
                  onRemoveCard={handleRemoveCard}
                  onDuplicateCard={handleDuplicateCard}
                  onFillEmptySlots={handleFillEmptySlots}
                  onMoveCard={handleMoveCard}
                  numPages={numPages}
                  onAddPage={handleAddPage}
                  onRemovePage={handleRemovePage}
                  onOptimizeLayout={handleOptimizeLayout}
                  onOpenCalibrationModal={() => setShowCalibrationModal(true)}
                  onClearPage={handleClearPage}
                  onDeletePage={handleDeletePage}
                />
              </main>

              {/* Right Enterprise Tools Sidebar */}
              <EnterpriseSidebar
                settings={settings}
                setSettings={setSettings}
                cards={cards}
                numPages={numPages}
                layoutSpecs={layoutSpecs}
                handleGenerateCalibrationSheet={handleGenerateCalibrationSheet}
              />
            </div>
          } 
        />

        {/* Fallback Redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Print Quality Inspector Modal */}
      {showPreflightModal && (
        <div className="fixed inset-0 bg-stone-950/70 z-50 flex items-center justify-center p-4 no-print backdrop-blur-xs">
          <div className="bg-[#fbfaf6] rounded-lg shadow-2xl w-full max-w-lg overflow-hidden border border-stone-300">
            <div className="p-4 border-b border-stone-200 flex justify-between items-center bg-stone-900 text-stone-100">
              <div className="flex items-center gap-2 text-stone-100 font-display font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <span className="text-xs uppercase tracking-wider font-mono">Preflight & Print Inspection</span>
              </div>
              <button 
                type="button" 
                onClick={() => setShowPreflightModal(false)}
                className="text-stone-400 hover:text-stone-200 p-1 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="flex items-center justify-between p-4 bg-stone-900 text-white rounded border border-stone-800">
                <div>
                  <h4 className="text-xs font-mono font-bold uppercase text-amber-400 tracking-wider">Overall Print Readiness</h4>
                  <p className="text-[11px] text-stone-400 mt-0.5">LaserJet-safe 300 DPI output checks</p>
                </div>
                <div className={`text-2xl font-bold font-mono px-3.5 py-1 rounded border ${preflightReport.passed ? 'bg-emerald-950 text-emerald-400 border-emerald-800' : 'bg-amber-950 text-amber-400 border-amber-800'}`}>
                  {preflightReport.score}%
                </div>
              </div>

              <div className="space-y-2">
                {preflightReport.items.map((item, idx) => (
                  <div key={idx} className={`p-3 rounded border flex items-start gap-2.5 font-sans ${item.status === 'pass' ? 'bg-emerald-950/10 border-emerald-700/40 text-emerald-950' : item.status === 'warning' ? 'bg-amber-950/10 border-amber-700/40 text-amber-950' : 'bg-red-950/10 border-red-700/40 text-red-950'}`}>
                    {item.status === 'pass' ? <CheckCircle2 size={16} className="text-emerald-700 mt-0.5 flex-shrink-0" /> : <AlertTriangle size={16} className="text-amber-700 mt-0.5 flex-shrink-0" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between items-center">
                        <strong className="text-xs font-bold font-display">{item.title}</strong>
                        <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.2 rounded bg-stone-900 text-stone-100 border border-stone-800">{item.status}</span>
                      </div>
                      <p className="text-[11px] text-stone-800 mt-0.5 leading-relaxed">{item.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 bg-stone-100 border-t border-stone-200 flex justify-end">
              <button 
                type="button"
                onClick={() => setShowPreflightModal(false)}
                className="px-4 py-2 bg-stone-900 text-white rounded text-xs font-bold hover:bg-stone-800 transition-all font-sans"
              >
                Close & Return to Workspace
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden File Inputs */}
      <input 
        type="file" 
        ref={bulkUploadRef}
        onChange={handleBulkUpload}
        accept="image/*"
        multiple
        className="hidden"
      />

      <input 
        type="file" 
        ref={cardBackUploadRef}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            const reader = new FileReader();
            reader.onload = async (event) => {
              if (event.target?.result) {
                const compressed = await compressImage(event.target.result as string);
                setSettings(s => ({ ...s, globalCardBackUrl: compressed }));
              }
            };
            reader.readAsDataURL(file);
          }
        }}
        accept="image/*"
        className="hidden"
      />

      <input 
        type="file" 
        ref={projectInputRef}
        onChange={handleLoadProjectJson}
        accept=".json"
        className="hidden"
      />

      {/* Commercial Prepress Duplex Calibration Modal */}
      <DuplexCalibrationModal
        isOpen={showCalibrationModal}
        onClose={() => setShowCalibrationModal(false)}
        settings={settings}
        setSettings={setSettings}
        handleGenerateCalibrationSheet={handleGenerateCalibrationSheet}
      />
    </div>
  );
};

export default App;
