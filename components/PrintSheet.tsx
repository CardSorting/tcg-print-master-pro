import React, { useMemo, useState } from 'react';
import { Download, Check, RefreshCw, Layout, Wand2, Eye, EyeOff, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, RotateCcw, Target, Trash2, X } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { CardSlot } from './CardSlot';
import { CardData, PrintSettings, PageSize, TemplateType } from '../types';
import { getLayoutSpecs, formatDimension, getDuplexMirroredCards, clearAllOverlaysAndGuides, restoreStandardOverlays } from '../utils';
import {
  convertRenderedSheetDeltaToMm,
  getDuplexTransformOrigin,
  LASERJET_TARGET_INSET_MM,
  LASERJET_TARGET_RULER_MINOR_STEP_MM,
  LASERJET_TARGET_RULER_RANGE_MM,
} from '../duplexCalibration';

interface PrintSheetProps {
  cards: CardData[];
  settings: PrintSettings;
  setSettings?: React.Dispatch<React.SetStateAction<PrintSettings>>;
  templateType: TemplateType;
  onUpdateCard: (id: string, updates: Partial<CardData>) => void;
  onRemoveCard: (id: string) => void;
  onDuplicateCard?: (id: string) => void;
  onFillEmptySlots?: (id: string) => void;
  onMoveCard?: (id: string, direction: 'left' | 'right') => void;
  numPages: number;
  onAddPage: () => void;
  onRemovePage: () => void;
  onOptimizeLayout?: () => void;
  onOpenCalibrationModal?: () => void;
  onClearPage?: (pageIdx: number) => void;
  onDeletePage?: (pageIdx: number) => void;
}

const buildPhysicalTicks = (start: number, end: number, step: number): number[] => (
  Array.from(
    { length: Math.round((end - start) / step) + 1 },
    (_, index) => Math.round((start + index * step) * 100) / 100,
  )
);

const duplexTargetRulerGridPath = (() => {
  let path = '';
  for (let tick = -LASERJET_TARGET_RULER_RANGE_MM; tick <= LASERJET_TARGET_RULER_RANGE_MM; tick++) {
    if (tick !== 0 && Number.isInteger(tick)) {
      path += `M ${tick} ${-LASERJET_TARGET_RULER_RANGE_MM} L ${tick} ${LASERJET_TARGET_RULER_RANGE_MM} M ${-LASERJET_TARGET_RULER_RANGE_MM} ${tick} L ${LASERJET_TARGET_RULER_RANGE_MM} ${tick} `;
    }
  }
  return path;
})();

const duplexTargetRulerTicksPath = (() => {
  let path = '';
  for (let tick = -LASERJET_TARGET_RULER_RANGE_MM; tick <= LASERJET_TARGET_RULER_RANGE_MM; tick += 0.25) {
    const isMajor = Number.isInteger(tick);
    const isHalf = Number.isInteger(tick * 2);
    const length = isMajor ? 1.05 : isHalf ? 0.68 : 0.38;
    const t = Math.round(tick * 100) / 100;
    path += `M ${t} ${-length} L ${t} ${length} M ${-length} ${t} L ${length} ${t} `;
  }
  return path;
})();

const referenceRulerTicks = buildPhysicalTicks(0, 100, 1);

type WorkspaceRulerRank = 'minor' | 'quarter' | 'half' | 'major' | 'edge';

interface WorkspaceRulerTick {
  key: string;
  positionMm: number;
  label?: string;
  rank: WorkspaceRulerRank;
}

const buildWorkspaceRulerTicks = (lengthMm: number, units: 'in' | 'mm'): WorkspaceRulerTick[] => {
  if (units === 'mm') {
    const ticks: WorkspaceRulerTick[] = Array.from({ length: Math.floor(lengthMm) + 1 }, (_, value) => ({
      key: `mm-${value}`,
      positionMm: value,
      label: value % 10 === 0 ? String(value) : undefined,
      rank: value % 10 === 0 ? 'major' : value % 5 === 0 ? 'half' : 'minor',
    }));
    if (Math.abs(lengthMm - Math.floor(lengthMm)) > 0.001) {
      ticks.push({ key: 'mm-edge', positionMm: lengthMm, rank: 'edge' });
    }
    return ticks;
  }

  const lengthIn = lengthMm / 25.4;
  const stepIn = 1 / 16;
  const tickCount = Math.floor(lengthIn / stepIn + 1e-7);
  const ticks: WorkspaceRulerTick[] = Array.from({ length: tickCount + 1 }, (_, index) => {
    const valueIn = index * stepIn;
    const sixteenths = index % 16;
    const rank: WorkspaceRulerRank = sixteenths === 0
      ? 'major'
      : sixteenths === 8
        ? 'half'
        : sixteenths % 4 === 0
          ? 'quarter'
          : 'minor';
    return {
      key: `in-${index}`,
      positionMm: valueIn * 25.4,
      label: rank === 'major' ? String(Math.round(valueIn)) : undefined,
      rank,
    };
  });
  const lastPosition = ticks[ticks.length - 1]?.positionMm ?? 0;
  if (Math.abs(lengthMm - lastPosition) > 0.001) {
    ticks.push({ key: 'in-edge', positionMm: lengthMm, rank: 'edge' });
  }
  return ticks;
};

export const PrintSheet: React.FC<PrintSheetProps> = ({ 
  cards, 
  settings, 
  setSettings,
  templateType,
  onUpdateCard, 
  onRemoveCard,
  onDuplicateCard,
  onFillEmptySlots,
  onMoveCard,
  numPages,
  onAddPage,
  onRemovePage,
  onOptimizeLayout,
  onOpenCalibrationModal,
  onClearPage,
  onDeletePage
}) => {
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'single' | 'all'>('single');
  const [exportStates, setExportStates] = useState<Record<number, 'idle' | 'loading' | 'success' | 'error'>>({});
  const [batchExportProgress, setBatchExportProgress] = useState<{ active: boolean; current: number; total: number }>({ active: false, current: 0, total: 0 });
  const [rulerCursor, setRulerCursor] = useState<{ pageIndex: number; xMm: number; yMm: number } | null>(null);

  // Direct Mouse Drag-to-Align State for Light Table
  const [isDraggingLt, setIsDraggingLt] = useState(false);
  const ltDragRef = React.useRef<{
    startX: number;
    startY: number;
    initX: number;
    initY: number;
    renderedSheetWidthPx: number;
    renderedSheetHeightPx: number;
  } | null>(null);

  const handleLtMouseDown = (e: React.MouseEvent) => {
    if (!setSettings) return;
    e.stopPropagation();
    const sheet = e.currentTarget.closest('.physical-page') as HTMLElement | null;
    const sheetRect = sheet?.getBoundingClientRect();
    if (!sheetRect || sheetRect.width <= 0 || sheetRect.height <= 0) return;
    setIsDraggingLt(true);
    ltDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initX: settings.duplexOffsetX || 0,
      initY: settings.duplexOffsetY || 0,
      renderedSheetWidthPx: sheetRect.width,
      renderedSheetHeightPx: sheetRect.height,
    };
  };

  const handleLtMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingLt || !ltDragRef.current || !setSettings) return;
    const delta = convertRenderedSheetDeltaToMm(
      e.clientX - ltDragRef.current.startX,
      e.clientY - ltDragRef.current.startY,
      ltDragRef.current.renderedSheetWidthPx,
      ltDragRef.current.renderedSheetHeightPx,
      pageWidthMm,
      pageHeightMm,
    );

    const newX = Math.round((ltDragRef.current.initX + delta.x) * 100) / 100;
    const newY = Math.round((ltDragRef.current.initY + delta.y) * 100) / 100;

    setSettings(s => ({
      ...s,
      duplexOffsetX: Math.min(15, Math.max(-15, newX)),
      duplexOffsetY: Math.min(15, Math.max(-15, newY)),
    }));
  };

  const handleLtMouseUp = () => {
    setIsDraggingLt(false);
    ltDragRef.current = null;
  };

  const handleExportPagePng = async (pageIdx: number) => {
    const el = document.getElementById(`physical-page-${pageIdx}`);
    if (!el) {
      alert('Could not find page element for export');
      return;
    }

    setExportStates(prev => ({ ...prev, [pageIdx]: 'loading' }));

    // Check if the page is currently hidden in Single Page view mode
    const pageWrapper = el.closest('.page-wrapper') as HTMLElement | null;
    const wasHidden = pageWrapper?.classList.contains('hidden');

    if (wasHidden && pageWrapper) {
      pageWrapper.classList.remove('hidden');
      pageWrapper.style.position = 'absolute';
      pageWrapper.style.left = '-9999px';
      pageWrapper.style.top = '-9999px';
    }

    try {
      // 1. Wait for all images inside the page element to be fully decoded
      const imgs = Array.from(el.querySelectorAll('img'));
      await Promise.all(
        imgs.map(img => {
          if (img.complete && img.naturalWidth > 0) return Promise.resolve();
          return new Promise(res => {
            img.onload = res;
            img.onerror = res;
          });
        })
      );

      // Brief layout pause for DOM stability
      await new Promise(r => setTimeout(r, 120));

      // 180 DPI target scale normalized for devicePixelRatio
      const deviceRatio = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
      const targetScale = Math.min(1.8, (180 / 96) / deviceRatio);

      const canvas = await html2canvas(el, {
        scale: targetScale,
        useCORS: true,
        allowTaint: false, // CRITICAL: false prevents canvas tainting corruption on toDataURL/toBlob
        backgroundColor: '#ffffff',
        logging: false,
        imageTimeout: 20000,
        onclone: (clonedDoc) => {
          const clonedEl = clonedDoc.getElementById(`physical-page-${pageIdx}`);
          if (clonedEl) {
            // Strip CSS 3D transforms & distortion so exported PNG is crisp and level
            clonedEl.style.transform = 'none';
            clonedEl.style.boxShadow = 'none';
            clonedEl.style.filter = 'none';
            clonedEl.style.webkitFilter = 'none';
            
            // Hide all screen-only UI controls, rulers, hover overlays in export
            const noPrints = clonedEl.querySelectorAll('.no-print');
            noPrints.forEach(n => ((n as HTMLElement).style.display = 'none'));
          }
        }
      });

      // Generate Blob link to prevent Base64 URL corruption in V8/Browsers
      const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/jpeg', 0.82));
      if (!blob) {
        throw new Error('Failed to generate PNG blob');
      }

      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = `tcg-sheet-page-${pageIdx + 1}.jpg`;
      link.href = blobUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);

      setExportStates(prev => ({ ...prev, [pageIdx]: 'success' }));
      setTimeout(() => {
        setExportStates(prev => ({ ...prev, [pageIdx]: 'idle' }));
      }, 2500);

    } catch (err) {
      console.error('Failed to export page image:', err);
      setExportStates(prev => ({ ...prev, [pageIdx]: 'error' }));
      alert('Failed to generate image. Ensuring images are loaded correctly and not blocked by cross-origin security.');
      setTimeout(() => {
        setExportStates(prev => ({ ...prev, [pageIdx]: 'idle' }));
      }, 4000);
    } finally {
      // Restore original visibility state if unhidden for export
      if (wasHidden && pageWrapper) {
        pageWrapper.classList.add('hidden');
        pageWrapper.style.position = '';
        pageWrapper.style.left = '';
        pageWrapper.style.top = '';
      }
    }
  };

  const handleExportSoloCardPng = async () => {
    const el = document.querySelector('.card-slot-print') as HTMLElement | null;
    if (!el) {
      alert('Could not find card slot for export.');
      return;
    }
    try {
      const deviceRatio = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
      const targetScale = Math.min(2.0, (200 / 96) / deviceRatio);

      const canvas = await html2canvas(el, {
        scale: targetScale,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (clonedDoc) => {
          const clonedSlot = clonedDoc.querySelector('.card-slot-print') as HTMLElement | null;
          if (clonedSlot) {
            clonedSlot.style.transform = 'none';
            clonedSlot.style.boxShadow = 'none';
            const noPrints = clonedSlot.querySelectorAll('.no-print');
            noPrints.forEach(n => ((n as HTMLElement).style.display = 'none'));
          }
        }
      });

      const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/png', 0.9));
      if (!blob) throw new Error('Failed to generate solo card PNG blob');

      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = `solo-card-${settings.cardFormat || 'id-card'}.png`;
      link.href = blobUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
    } catch (err) {
      console.error('Failed to export solo card PNG:', err);
      alert('Failed to export solo card PNG.');
    }
  };

  const handleExportMultiPagePdf = async () => {
    try {
      setBatchExportProgress({ active: true, current: 0, total: numPages });
      const isLandscape = settings.sheetOrientation === 'landscape';
      const pdf = new jsPDF({
        orientation: isLandscape ? 'landscape' : 'portrait',
        unit: 'in',
        format: [pageWidth, pageHeight],
        compress: true,
      });

      for (let i = 0; i < numPages; i++) {
        setBatchExportProgress({ active: true, current: i + 1, total: numPages });
        const el = document.getElementById(`physical-page-${i}`);
        if (el) {
          const deviceRatio = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
          const targetScale = Math.min(1.0, 1 / deviceRatio);

          const canvas = await html2canvas(el, {
            scale: targetScale,
            useCORS: true,
            allowTaint: false,
            backgroundColor: '#ffffff',
            logging: false,
            onclone: (clonedDoc) => {
              const clonedEl = clonedDoc.getElementById(`physical-page-${i}`);
              if (clonedEl) {
                clonedEl.style.transform = 'none';
                clonedEl.style.boxShadow = 'none';
                clonedEl.style.filter = 'none';
                clonedEl.style.webkitFilter = 'none';
              }
            }
          });

          const imgData = canvas.toDataURL('image/jpeg', 0.55);
          if (i > 0) {
            pdf.addPage([pageWidth, pageHeight], isLandscape ? 'landscape' : 'portrait');
          }
          pdf.addImage(imgData, 'JPEG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
        }
      }

      pdf.save(`tcg-prepress-${settings.jobName ? settings.jobName.replace(/\s+/g, '-').toLowerCase() : 'deck'}.pdf`);
    } catch (err) {
      console.error(err);
      alert('Failed to generate multi-page PDF.');
    } finally {
      setBatchExportProgress({ active: false, current: 0, total: 0 });
    }
  };

  // Call shared layout specs calculator
  const specs = useMemo(() => {
    return getLayoutSpecs(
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
  }, [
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

  const { 
    pageWidth, 
    pageHeight, 
    cardWidth, 
    cardHeight, 
    columns, 
    rows, 
    slotsPerPage: safeSlotsPerPage,
    gridWidth,
    gridHeight,
    paddingX,
    paddingY,
    isFitValid,
    warnings
  } = specs;

  // Determine page labels
  const pageLabel = useMemo(() => {
    let lbl = 'US Letter';
    if (settings.pageSize === PageSize.A4) lbl = 'A4';
    if (settings.pageSize === PageSize.Photo4x6) lbl = 'Photo 4x6';
    if (settings.sheetOrientation === 'landscape') lbl += ' (Landscape)';
    else lbl += ' (Portrait)';
    return lbl;
  }, [settings.pageSize, settings.sheetOrientation]);

  const pageDims = { width: pageWidth, height: pageHeight, label: pageLabel };
  const pageWidthMm = pageDims.width * 25.4;
  const pageHeightMm = pageDims.height * 25.4;
  const supports100MmReferences = pageWidthMm >= 120 && pageHeightMm >= 120;
  const duplexTransformOrigin = getDuplexTransformOrigin(settings.duplexReferenceOrigin);
  const bleed = settings.bleed !== undefined ? settings.bleed : 0.2;
  const bleedW = bleed;
  const bleedH = cardWidth > 0 ? bleed * (cardHeight / cardWidth) : bleed;
  const cardDims = { 
    width: cardWidth + bleedW, 
    height: cardHeight + bleedH, 
    rotated: false
  };

  // Expand cards by their quantity copy count (e.g. quantity: 4 creates 4 grid slot items)
  const expandedCards = useMemo(() => {
    const expanded: CardData[] = [];
    for (const card of cards) {
      const count = Math.max(1, card.quantity || 1);
      for (let q = 0; q < count; q++) {
        expanded.push({
          ...card,
          id: q === 0 ? card.id : `${card.id}-copy-${q}`
        });
      }
    }
    return expanded;
  }, [cards]);

  // Group Cards into Pages (Respecting numPages prop)
  const pages = useMemo(() => {
    const chunks: CardData[][] = [];
    const minPagesForCopies = Math.ceil(expandedCards.length / safeSlotsPerPage);
    const targetPageCount = Math.max(1, numPages || 1, minPagesForCopies);

    for (let p = 0; p < targetPageCount; p++) {
      const pageCards = expandedCards.slice(p * safeSlotsPerPage, (p + 1) * safeSlotsPerPage);
      while (pageCards.length < safeSlotsPerPage) {
        pageCards.push({ id: `empty-p${p}-slot${pageCards.length}`, imageUrl: null });
      }
      chunks.push(pageCards);
    }

    return chunks;
  }, [expandedCards, safeSlotsPerPage, numPages]);

  const isIframe = typeof window !== 'undefined' && window.self !== window.top;

  // Guard the currentPageIndex in case of layout or count adjustments
  const activePageIndex = Math.max(0, Math.min(currentPageIndex, pages.length - 1));

  // Safely clamp currentPageIndex when pages array changes
  React.useEffect(() => {
    if (currentPageIndex >= pages.length && pages.length > 0) {
      setCurrentPageIndex(Math.max(0, pages.length - 1));
    }
  }, [pages.length, currentPageIndex]);

  const workspaceRulerUnits = settings.units === 'mm' ? 'mm' : 'in';
  const horizontalRulerTicks = useMemo(
    () => buildWorkspaceRulerTicks(pageWidthMm, workspaceRulerUnits),
    [pageWidthMm, workspaceRulerUnits],
  );
  const verticalRulerTicks = useMemo(
    () => buildWorkspaceRulerTicks(pageHeightMm, workspaceRulerUnits),
    [pageHeightMm, workspaceRulerUnits],
  );

  const formatRulerCoordinate = (valueMm: number): string => workspaceRulerUnits === 'mm'
    ? `${valueMm.toFixed(1)} mm`
    : `${(valueMm / 25.4).toFixed(3)} in`;

  const handleSheetPointerMove = (event: React.PointerEvent<HTMLDivElement>, pageIndex: number) => {
    if (!settings.showRulers) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return;
    const xMm = Math.min(pageWidthMm, Math.max(0, (event.clientX - bounds.left) * pageWidthMm / bounds.width));
    const yMm = Math.min(pageHeightMm, Math.max(0, (event.clientY - bounds.top) * pageHeightMm / bounds.height));
    setRulerCursor({
      pageIndex,
      xMm: Math.round(xMm * 10) / 10,
      yMm: Math.round(yMm * 10) / 10,
    });
  };

  const rulerTickLength = (rank: WorkspaceRulerRank): number => {
    if (rank === 'edge') return 17;
    if (rank === 'major') return 14;
    if (rank === 'half') return 10;
    if (rank === 'quarter') return 7;
    return 4;
  };

  const renderHorizontalRuler = () => {
    if (!settings.showRulers) return null;

    return (
      <div 
        data-html2canvas-ignore="true"
        className="absolute bottom-full left-0 z-[95] h-9 w-full select-none rounded-t border border-stone-400 bg-[#fbfaf6] no-print font-mono shadow-sm"
      >
        <div 
          className="absolute bottom-0 h-1 border-x border-amber-700/50 bg-amber-500/15"
          style={{ left: `${paddingX}in`, right: `${paddingX}in` }}
          title="Exact imposed grid width"
        />
        <div className="absolute left-1.5 top-0.5 text-[8px] font-bold uppercase tracking-wide text-stone-700">
          {pageDims.label} · {pageWidthMm.toFixed(2)} mm / {pageDims.width.toFixed(3)} in
        </div>
        <div className="absolute right-1 top-0.5 rounded bg-stone-800 px-1 text-[7px] font-black uppercase text-amber-300">
          {workspaceRulerUnits} · {workspaceRulerUnits === 'mm' ? '1 mm' : '1/16 in'} divisions
        </div>
        {horizontalRulerTicks.map(tick => (
          <div
            key={tick.key}
            className="absolute bottom-0 border-l border-stone-500"
            style={{ left: `${tick.positionMm}mm`, height: `${rulerTickLength(tick.rank)}px` }}
          >
            {tick.label !== undefined && (
              <span
                className="absolute bottom-[13px] whitespace-nowrap text-[8px] font-bold text-stone-700"
                style={{
                  transform: tick.positionMm < 0.001
                    ? 'translateX(1px)'
                    : pageWidthMm - tick.positionMm < 0.001
                      ? 'translateX(calc(-100% - 1px))'
                      : 'translateX(-50%)',
                }}
              >
                {tick.label}
              </span>
            )}
          </div>
        ))}
      </div>
    );
  };

  const renderVerticalRuler = () => {
    return null;
  };

  const renderWorkspaceMeasurementGuides = () => {
    return null;
  };

  const renderRulerCursorGuides = (_pageIndex: number) => {
    return null;
  };

  // Prepress Registration Mark (Crosshair circle)
  const renderRegistrationMark = (_position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right') => {
    return null;
  };

  // Fixed, page-referenced LaserJet targets.
  const renderLaserJetCalibrationTargets = (_isBack: boolean) => {
    return null;
  };

  // Optical CCD Camera Fiducial Registration Dots (Zünd ZCC, Kongsberg i-cut)
  const renderOpticalFiducials = () => {
    if (!settings.showOpticalFiducials) return null;
    const dotMm = settings.fiducialSize || 6;
    const dotPx = (dotMm / 25.4) * 96;

    const positions: Record<string, React.CSSProperties> = {
      'top-left': { top: `max(0.25in, calc(${paddingY}in - 36px))`, left: `max(0.25in, calc(${paddingX}in - 36px))` },
      'top-right': { top: `max(0.25in, calc(${paddingY}in - 36px))`, left: `calc(100% - max(0.25in, calc(${paddingX}in - 36px)))` },
      'bottom-left': { top: `calc(100% - max(0.25in, calc(${paddingY}in - 36px)))`, left: `max(0.25in, calc(${paddingX}in - 36px))` },
      'bottom-right': { top: `calc(100% - max(0.25in, calc(${paddingY}in - 36px)))`, left: `calc(100% - max(0.25in, calc(${paddingX}in - 36px)))` },
    };

    return (
      <>
        {Object.entries(positions).map(([key, pos]) => (
          <div 
            key={key}
            className="absolute bg-black rounded-full pointer-events-none z-50 select-none shadow-sm -translate-x-1/2 -translate-y-1/2 ring-1 ring-white/50"
            style={{ ...pos, width: `${dotPx}px`, height: `${dotPx}px` }}
            title={`CCD Camera Optical Registration Dot (${dotMm}mm)`}
          />
        ))}
      </>
    );
  };

  // Graphtec ARMS (Auto Registration Mark System) 4-Corner L-Bracket Target Marks
  const renderGraphtecArms = () => {
    if (!settings.showGraphtecArms) return null;

    const armSize = '0.35in';
    const borderW = '2.5px';
    const padY = `max(12px, calc(${paddingY}in - 36px))`;
    const padX = `max(12px, calc(${paddingX}in - 36px))`;

    return (
      <>
        <div className="absolute pointer-events-none z-22 select-none" style={{ top: padY, left: padX, width: armSize, height: armSize, borderTop: `${borderW} solid black`, borderLeft: `${borderW} solid black` }} title="Graphtec ARMS Corner Bracket Mark" />
        <div className="absolute pointer-events-none z-22 select-none" style={{ top: padY, right: padX, width: armSize, height: armSize, borderTop: `${borderW} solid black`, borderRight: `${borderW} solid black` }} title="Graphtec ARMS Corner Bracket Mark" />
        <div className="absolute pointer-events-none z-22 select-none" style={{ bottom: padY, left: padX, width: armSize, height: armSize, borderBottom: `${borderW} solid black`, borderLeft: `${borderW} solid black` }} title="Graphtec ARMS Corner Bracket Mark" />
        <div className="absolute pointer-events-none z-22 select-none" style={{ bottom: padY, right: padX, width: armSize, height: armSize, borderBottom: `${borderW} solid black`, borderRight: `${borderW} solid black` }} title="Graphtec ARMS Corner Bracket Mark" />
      </>
    );
  };

  // Summa OPOS-CAM Leading Edge Optical Barcode Target
  const renderSummaOposBarcode = () => {
    if (!settings.showOposBarcode) return null;

    return (
      <div 
        className="absolute flex items-center gap-0.5 pointer-events-none z-22 select-none bg-white p-0.5 border border-gray-400 shadow-sm"
        style={{ top: `max(4px, calc(${paddingY}in - 46px))`, right: `calc(${paddingX}in + 12px)` }}
        title="Summa OPOS-CAM Leading Edge Barcode Target"
      >
        <span className="text-[6px] font-mono font-bold text-black">OPOS:</span>
        <div className="flex items-end h-2.5 gap-[1px]">
          {Array.from({ length: 14 }).map((_, i) => (
            <div key={i} className="bg-black" style={{ width: i % 2 === 0 ? '1.5px' : '1px', height: '100%' }} />
          ))}
        </div>
      </div>
    );
  };

  // Duplo DC-646/746 Automated Card Slitter Channel Blade Markers
  const renderDuploSlitterChannels = () => {
    if (!settings.showDuploChannels) return null;

    const channelMarkers = [];
    for (let c = 0; c <= columns; c++) {
      const leftOffset = paddingX + c * cardDims.width + (c > 0 ? (c - 0.5) * settings.gap : -0.0625);
      channelMarkers.push(
        <div 
          key={`duplo-ch-${c}`}
          className="absolute pointer-events-none z-22 select-none flex flex-col items-center gap-0.5 text-[6.5px] font-mono font-extrabold text-blue-700 -translate-x-1/2"
          style={{ left: `${leftOffset}in`, top: `max(4px, calc(${paddingY}in - 36px))` }}
          title={`Duplo DC-646 Slitter Channel ${c + 1}`}
        >
          <div className="w-1.5 h-3 bg-blue-600 rounded-sm" />
          <span>CH{c + 1}</span>
        </div>
      );
    }
    return <>{channelMarkers}</>;
  };

  // Prepress Gutter Hairline Cut Marks
  const renderGutterMarks = () => {
    if (!settings.showGutterMarks) return null;

    const gutterLines = [];
    // Vertical column hair lines
    for (let c = 1; c < columns; c++) {
      const leftOffset = paddingX + c * cardDims.width + (c - 0.5) * settings.gap;
      gutterLines.push(
        <div 
          key={`v-gutter-${c}`}
          className="absolute top-0 bottom-0 pointer-events-none z-20 select-none border-l border-dashed border-gray-400 opacity-60"
          style={{ left: `${leftOffset}in` }}
        />
      );
    }
    // Horizontal row hair lines
    for (let r = 1; r < rows; r++) {
      const topOffset = paddingY + r * cardDims.height + (r - 0.5) * settings.gap;
      gutterLines.push(
        <div 
          key={`h-gutter-${r}`}
          className="absolute left-0 right-0 pointer-events-none z-20 select-none border-t border-dashed border-gray-400 opacity-60"
          style={{ top: `${topOffset}in` }}
        />
      );
    }
    return <>{gutterLines}</>;
  };

  // Double-Knife Slitter Gutter Waste Strip Hairlines
  const renderDoubleKnifeGutters = () => {
    if (!settings.showDoubleKnifeGutter || settings.gap <= 0) return null;

    const wasteLines = [];
    for (let c = 1; c < columns; c++) {
      const left1 = paddingX + c * cardDims.width + (c - 1) * settings.gap;
      const left2 = left1 + settings.gap;
      wasteLines.push(
        <React.Fragment key={`v-double-${c}`}>
          <div className="absolute top-0 bottom-0 border-l border-red-500/80 pointer-events-none z-22 select-none opacity-80" style={{ left: `${left1}in` }} />
          <div className="absolute top-0 bottom-0 border-l border-red-500/80 pointer-events-none z-22 select-none opacity-80" style={{ left: `${left2}in` }} />
        </React.Fragment>
      );
    }
    return <>{wasteLines}</>;
  };

  // Top & Bottom Edge Duplex Orientation Banners (Lead Edge / Top & Trail Edge / Bottom)
  const renderTopBottomIndicators = (pageIndex: number) => {
    if (!settings.showTopBottomIndicators) return null;
    const isEvenPage = pageIndex % 2 === 1;
    const binding = settings.duplexBinding || 'long-edge';

    let topText = '▲ TOP / LEAD EDGE (FEED DIRECTION) ▲';
    let topSubtext = 'SIDE A (FRONT) • HEAD OF PAGE';
    let topBg = 'bg-stone-900 text-amber-400 border-stone-800';

    let bottomText = '▼ BOTTOM / TRAIL EDGE (REAR EDGE) ▼';
    let bottomSubtext = 'SIDE A (FRONT) • FOOT OF PAGE';
    let bottomBg = 'bg-stone-100 text-stone-800 border-stone-300';

    if (isEvenPage) {
      if (binding === 'long-edge') {
        topText = '▲ TOP / HEAD (FLIPPED LEFT ↔ RIGHT | LONG EDGE) ▲';
        topSubtext = 'SIDE B (BACK) • MATCHES FRONT TOP EDGE ▲';
        topBg = 'bg-indigo-950 text-indigo-200 border-indigo-700';

        bottomText = '▼ BOTTOM / TRAIL EDGE (FLIPPED LEFT ↔ RIGHT) ▼';
        bottomSubtext = 'SIDE B (BACK) • MATCHES FRONT BOTTOM EDGE ▼';
        bottomBg = 'bg-indigo-50 text-indigo-900 border-indigo-300';
      } else {
        // short-edge flip (top-bottom flip / work & tumble / head-to-toe)
        topText = '▼ TOP OF SHEET (WAS FRONT BOTTOM) • FLIPPED TOP ↕ BOTTOM ▼';
        topSubtext = 'SIDE B (BACK) • HEAD IS AT BOTTOM EDGE ▼';
        topBg = 'bg-amber-950 text-amber-200 border-amber-700';

        bottomText = '▲ BOTTOM OF SHEET (WAS FRONT TOP) • FLIPPED TOP ↕ BOTTOM ▲';
        bottomSubtext = 'SIDE B (BACK) • HEAD IS AT THIS EDGE ▲';
        bottomBg = 'bg-amber-100 text-amber-950 border-amber-400';
      }
    }

    return (
      <>
        {/* Top Edge Indicator Banner (Pushed further away from cards into page margin) */}
        <div 
          className={`absolute flex flex-col items-center justify-center pointer-events-none select-none z-24 text-center border px-2 py-0.5 rounded shadow-2xs ${topBg}`}
          style={{ 
            top: `max(2px, calc(${paddingY}in - 110px))`, 
            left: `calc(${paddingX}in + 32px)`, 
            right: `calc(${paddingX}in + 32px)` 
          }}
          title="Top Sheet Orientation & Duplex Lead Edge Indicator"
        >
          <div className="flex items-center gap-2 font-mono text-[8px] font-extrabold tracking-widest uppercase">
            <span className="text-red-500 font-black">▲</span>
            <span>{topText}</span>
            <span className="text-red-500 font-black">▲</span>
          </div>
          <div className="text-[6.5px] font-mono opacity-85 font-medium tracking-tight">
            {topSubtext}
          </div>
        </div>

        {/* Bottom Edge Indicator Banner (Pushed further away from cards into page margin) */}
        <div 
          className={`absolute flex flex-col items-center justify-center pointer-events-none select-none z-24 text-center border px-2 py-0.5 rounded shadow-2xs ${bottomBg}`}
          style={{ 
            bottom: `max(2px, calc(${paddingY}in - 110px))`, 
            left: `calc(${paddingX}in + 32px)`, 
            right: `calc(${paddingX}in + 32px)` 
          }}
          title="Bottom Sheet Orientation & Duplex Trail Edge Indicator"
        >
          <div className="flex items-center gap-2 font-mono text-[8px] font-extrabold tracking-widest uppercase">
            <span className="text-red-500 font-black">▼</span>
            <span>{bottomText}</span>
            <span className="text-red-500 font-black">▼</span>
          </div>
          <div className="text-[6.5px] font-mono opacity-85 font-medium tracking-tight">
            {bottomSubtext}
          </div>
        </div>
      </>
    );
  };

  // Central Duplex Flip Axis Guide Lines & Orientation Marks
  const renderFlipAxisGuides = () => {
    if (!settings.showDuplexFlipGuides) return null;
    const binding = settings.duplexBinding || 'long-edge';

    if (binding === 'long-edge') {
      // Vertical Center Flip Axis (Long Edge / Work & Turn)
      return (
        <div 
          className="absolute top-0 bottom-0 left-1/2 border-l-2 border-dashed border-emerald-600 pointer-events-none z-25 select-none opacity-90 -translate-x-1/2 flex flex-col justify-between items-center py-2"
          title="Long-Edge Duplex Flip Axis Line (Flip Left ↔ Right)"
        >
          <div className="bg-emerald-950 text-emerald-300 border border-emerald-500 font-mono text-[7px] font-extrabold px-2 py-0.5 rounded shadow-md flex items-center gap-1">
            <span>◀</span>
            <span>🔄 FLIP AXIS (LONG EDGE / LEFT ↔ RIGHT)</span>
            <span>▶</span>
          </div>
          <div className="bg-emerald-950 text-emerald-300 border border-emerald-500 font-mono text-[7px] font-extrabold px-2 py-0.5 rounded shadow-md flex items-center gap-1">
            <span>◀</span>
            <span>🔄 FLIP AXIS (LONG EDGE / LEFT ↔ RIGHT)</span>
            <span>▶</span>
          </div>
        </div>
      );
    } else {
      // Horizontal Center Flip Axis (Short Edge / Work & Tumble)
      return (
        <div 
          className="absolute left-0 right-0 top-1/2 border-t-2 border-dashed border-amber-600 pointer-events-none z-25 select-none opacity-90 -translate-y-1/2 flex justify-between items-center px-2"
          title="Short-Edge Duplex Flip Axis Line (Flip Top ↕ Bottom)"
        >
          <div className="bg-amber-950 text-amber-300 border border-amber-500 font-mono text-[7px] font-extrabold px-2 py-0.5 rounded shadow-md flex items-center gap-1">
            <span>▲</span>
            <span>🔄 FLIP AXIS (SHORT EDGE / TOP ↕ BOTTOM)</span>
            <span>▼</span>
          </div>
          <div className="bg-amber-950 text-amber-300 border border-amber-500 font-mono text-[7px] font-extrabold px-2 py-0.5 rounded shadow-md flex items-center gap-1">
            <span>▲</span>
            <span>🔄 FLIP AXIS (SHORT EDGE / TOP ↕ BOTTOM)</span>
            <span>▼</span>
          </div>
        </div>
      );
    }
  };

  // High-Precision Center Target Registration Crosshairs & Side Lay Indicators
  const renderDuplexCenterTargets = () => {
    if (!settings.showDuplexCrosshairs) return null;

    return (
      <>
        {/* Top-Center Alignment Crosshair */}
        <div 
          className="absolute pointer-events-none z-30 flex flex-col items-center select-none -translate-x-1/2" 
          style={{ top: `max(2px, calc(${paddingY}in - 56px))`, left: '50%' }}
          title="Top Center Duplex Alignment Target"
        >
          <div className="w-3.5 h-3.5 rounded-full border border-stone-900 bg-white/90 relative flex items-center justify-center shadow-2xs">
            <div className="absolute w-5 h-[0.75px] bg-stone-900" />
            <div className="absolute h-5 w-[0.75px] bg-stone-900" />
          </div>
        </div>

        {/* Bottom-Center Alignment Crosshair */}
        <div 
          className="absolute pointer-events-none z-30 flex flex-col items-center select-none -translate-x-1/2" 
          style={{ bottom: `max(2px, calc(${paddingY}in - 56px))`, left: '50%' }}
          title="Bottom Center Duplex Alignment Target"
        >
          <div className="w-3.5 h-3.5 rounded-full border border-stone-900 bg-white/90 relative flex items-center justify-center shadow-2xs">
            <div className="absolute w-5 h-[0.75px] bg-stone-900" />
            <div className="absolute h-5 w-[0.75px] bg-stone-900" />
          </div>
        </div>

        {/* Left-Center Side Lay Registration Mark */}
        <div 
          className="absolute pointer-events-none z-30 flex items-center gap-1 select-none -translate-y-1/2" 
          style={{ left: `max(2px, calc(${paddingX}in - 72px))`, top: '50%' }}
          title="Left Side Lay Registration Marker"
        >
          <div className="w-3.5 h-3.5 rounded-full border border-stone-900 bg-white/90 relative flex items-center justify-center shadow-2xs">
            <div className="absolute w-5 h-[0.75px] bg-stone-900" />
            <div className="absolute h-5 w-[0.75px] bg-stone-900" />
          </div>
          <span className="text-[6.5px] font-mono font-extrabold text-stone-700 bg-white/80 px-1 border border-stone-300 rounded shadow-2xs">SIDE LAY ◄</span>
        </div>

        {/* Right-Center Side Lay Registration Mark */}
        <div 
          className="absolute pointer-events-none z-30 flex items-center gap-1 select-none -translate-y-1/2" 
          style={{ right: `max(2px, calc(${paddingX}in - 72px))`, top: '50%' }}
          title="Right Side Lay Registration Marker"
        >
          <span className="text-[6.5px] font-mono font-extrabold text-stone-700 bg-white/80 px-1 border border-stone-300 rounded shadow-2xs">► SIDE LAY</span>
          <div className="w-3.5 h-3.5 rounded-full border border-stone-900 bg-white/90 relative flex items-center justify-center shadow-2xs">
            <div className="absolute w-5 h-[0.75px] bg-stone-900" />
            <div className="absolute h-5 w-[0.75px] bg-stone-900" />
          </div>
        </div>
      </>
    );
  };

  // 4-Corner Physical Paper Location Tracking Badges (C1/C2/C3/C4)
  const renderCornerTrackingBadges = (pageIndex: number) => {
    if (!settings.showCornerTrackingBadges) return null;
    const isEvenPage = pageIndex % 2 === 1;
    const binding = settings.duplexBinding || 'long-edge';

    let c1 = 'C1: FRONT TOP-LEFT';
    let c2 = 'C2: FRONT TOP-RIGHT';
    let c3 = 'C3: FRONT BTM-LEFT';
    let c4 = 'C4: FRONT BTM-RIGHT';
    let badgeStyle = 'bg-stone-900/90 text-amber-300 border-stone-700';

    if (isEvenPage) {
      if (binding === 'long-edge') {
        c1 = 'C1: WAS FRONT TOP-RIGHT ↔';
        c2 = 'C2: WAS FRONT TOP-LEFT ↔';
        c3 = 'C3: WAS FRONT BTM-RIGHT ↔';
        c4 = 'C4: WAS FRONT BTM-LEFT ↔';
        badgeStyle = 'bg-indigo-950/90 text-indigo-200 border-indigo-600';
      } else {
        c1 = 'C1: WAS FRONT BTM-LEFT ↕';
        c2 = 'C2: WAS FRONT BTM-RIGHT ↕';
        c3 = 'C3: WAS FRONT TOP-LEFT ↕';
        c4 = 'C4: WAS FRONT TOP-RIGHT ↕';
        badgeStyle = 'bg-amber-950/90 text-amber-200 border-amber-600';
      }
    }

    return (
      <>
        {/* Top-Left Corner Stamp */}
        <div 
          className={`absolute pointer-events-none z-30 font-mono text-[6.5px] font-extrabold px-1 py-0.2 rounded border shadow-2xs ${badgeStyle}`}
          style={{ top: `max(2px, calc(${paddingY}in - 56px))`, left: `max(2px, calc(${paddingX}in - 56px))` }}
        >
          {c1}
        </div>

        {/* Top-Right Corner Stamp */}
        <div 
          className={`absolute pointer-events-none z-30 font-mono text-[6.5px] font-extrabold px-1 py-0.2 rounded border shadow-2xs ${badgeStyle}`}
          style={{ top: `max(2px, calc(${paddingY}in - 56px))`, right: `max(2px, calc(${paddingX}in - 56px))` }}
        >
          {c2}
        </div>

        {/* Bottom-Left Corner Stamp */}
        <div 
          className={`absolute pointer-events-none z-30 font-mono text-[6.5px] font-extrabold px-1 py-0.2 rounded border shadow-2xs ${badgeStyle}`}
          style={{ bottom: `max(2px, calc(${paddingY}in - 56px))`, left: `max(2px, calc(${paddingX}in - 56px))` }}
        >
          {c3}
        </div>

        {/* Bottom-Right Corner Stamp */}
        <div 
          className={`absolute pointer-events-none z-30 font-mono text-[6.5px] font-extrabold px-1 py-0.2 rounded border shadow-2xs ${badgeStyle}`}
          style={{ bottom: `max(2px, calc(${paddingY}in - 56px))`, right: `max(2px, calc(${paddingX}in - 56px))` }}
        >
          {c4}
        </div>
      </>
    );
  };

  // High-Visibility On-Screen Physical Paper Re-Feed Action Guide (Back Pages / Side B)
  const renderPhysicalReFeedGuide = (pageIndex: number) => {
    const isEvenPage = pageIndex % 2 === 1;
    if (!isEvenPage) return null;
    const binding = settings.duplexBinding || 'long-edge';
    const isLongEdge = binding === 'long-edge';

    return (
      <div className="w-full max-w-4xl mx-auto mb-3 bg-gradient-to-r from-amber-950 via-stone-900 to-indigo-950 border-2 border-amber-400 rounded-xl p-3.5 text-white shadow-xl no-print animate-fade-in space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 pb-2">
          <div className="flex items-center gap-2 text-amber-300 font-mono font-bold text-xs">
            <span className="text-base">🚨</span>
            <span className="tracking-wider">PHYSICAL PRINTER RE-FEED GUIDE (SIDE B - BACKS)</span>
            <span className={`text-[10px] px-2 py-0.5 rounded font-black uppercase border ${isLongEdge ? 'bg-indigo-900 text-indigo-200 border-indigo-500' : 'bg-amber-900 text-amber-200 border-amber-500'}`}>
              Flip Mode: {isLongEdge ? 'Long Edge (Left ↔ Right)' : 'Short Edge (Top ↕ Bottom)'}
            </span>
          </div>

          {setSettings && (
            <button
              type="button"
              onClick={() => setSettings(s => ({ ...s, duplexFlipAnimation: !s.duplexFlipAnimation }))}
              className={`px-3 py-1 rounded text-xs font-mono font-extrabold transition-all border flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer ${
                settings.duplexFlipAnimation
                  ? 'bg-amber-400 text-stone-950 border-amber-300 animate-pulse'
                  : 'bg-stone-800 text-amber-300 border-stone-700 hover:bg-stone-700'
              }`}
            >
              <span>🔄 {settings.duplexFlipAnimation ? '3D Flip Preview ON' : 'Preview 3D Sheet Flip'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs font-mono pt-1">
          <div className="bg-stone-900/80 p-2 rounded border border-stone-700 flex items-start gap-2">
            <span className="bg-amber-400 text-stone-950 font-black px-1.5 py-0.5 rounded text-[11px]">1</span>
            <div>
              <div className="font-bold text-amber-300 text-[11px]">TAKE PRINTED SIDE A</div>
              <p className="text-[10.5px] text-stone-300 mt-0.5 font-sans leading-tight">Remove printed Page 1 (Fronts) from the printer output tray.</p>
            </div>
          </div>

          <div className="bg-stone-900/80 p-2 rounded border border-stone-700 flex items-start gap-2">
            <span className="bg-amber-400 text-stone-950 font-black px-1.5 py-0.5 rounded text-[11px]">2</span>
            <div>
              <div className="font-bold text-amber-300 text-[11px]">
                {isLongEdge ? 'FLIP SIDEWAYS ↔ (LONG EDGE)' : 'FLIP HEAD-TO-TOE ↕ (SHORT EDGE)'}
              </div>
              <p className="text-[10.5px] text-stone-300 mt-0.5 font-sans leading-tight">
                {isLongEdge 
                  ? 'Turn the sheet over horizontally like turning a book page. Keep Top Edge at Top.' 
                  : 'Turn the sheet over vertically (upside down). Top Edge becomes Bottom Edge.'}
              </p>
            </div>
          </div>

          <div className="bg-stone-900/80 p-2 rounded border border-stone-700 flex items-start gap-2">
            <span className="bg-amber-400 text-stone-950 font-black px-1.5 py-0.5 rounded text-[11px]">3</span>
            <div>
              <div className="font-bold text-amber-300 text-[11px]">RE-FEED INTO TRAY</div>
              <p className="text-[10.5px] text-stone-300 mt-0.5 font-sans leading-tight">Re-insert the stack into printer feed tray with Lead Edge ▲ pointing forward.</p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Gripper Edge & Press Feed Direction Indicator Arrow
  const renderGripperArrow = () => {
    const areAllHidden = !settings.showCutLines && !settings.showCropMarks && !settings.showSafeZone && settings.idBadgeHole === 'none';
    if (settings.showGripperArrow === false || areAllHidden) return null;

    return (
      <div 
        className="absolute left-0 right-0 flex items-center justify-center gap-1.5 text-[8px] font-mono font-bold text-stone-800 pointer-events-none select-none z-20 uppercase tracking-widest"
        style={{ top: `max(2px, calc(${paddingY}in - 46px))` }}
        title="Press Gripper Edge Feed Direction"
      >
        <span className="text-red-700">▲</span>
        <span>GRIPPER EDGE / FEED DIRECTION</span>
        <span className="text-red-700">▲</span>
      </div>
    );
  };

  // Commercial Signature Fold Line Hairlines
  const renderSignatureFoldLines = () => {
    if (!settings.signatureType || settings.signatureType === 'none') return null;

    return (
      <>
        {/* Center Vertical Spine Fold Line */}
        <div 
          className="absolute top-0 bottom-0 left-1/2 border-l-2 border-dashed border-red-500 pointer-events-none z-22 select-none opacity-80 flex items-center justify-center"
          title="Press Signature Spine Fold Line"
        >
          <span className="bg-red-700 text-white font-mono text-[7px] font-bold px-1 py-0.5 rounded -rotate-90 shadow-2xs">SPINE FOLD</span>
        </div>

        {/* 8-Page Booklet Horizontal Cross Fold */}
        {settings.signatureType === 'booklet-8' && (
          <div 
            className="absolute left-0 right-0 top-1/2 border-t-2 border-dashed border-red-500 pointer-events-none z-22 select-none opacity-80 flex items-center justify-center"
            title="8-Page Signature Cross Fold Line"
          >
            <span className="bg-red-700 text-white font-mono text-[7px] font-bold px-1 py-0.5 rounded shadow-2xs">CROSS FOLD</span>
          </div>
        )}
      </>
    );
  };

  // FOGRA39 / GATF Industry Standard Press Color Control Strip
  const renderFograColorBar = () => {
    if (!settings.showColorBar) return null;

    const cmykPatches = [
      { name: 'C100', bg: '#009fe3' },
      { name: 'M100', bg: '#e5007d' },
      { name: 'Y100', bg: '#ffed00' },
      { name: 'K100', bg: '#000000' },
      { name: 'C50', bg: '#80cf00' },
      { name: 'M50', bg: '#f280bf' },
      { name: 'Y50', bg: '#fff680' },
      { name: 'K50', bg: '#808080' },
      { name: 'C+M', bg: '#1f2a80' },
      { name: 'M+Y', bg: '#e30613' },
      { name: 'C+Y', bg: '#009640' },
      { name: 'K10', bg: '#e6e6e6' },
      { name: 'K25', bg: '#bfbfbf' },
      { name: 'K75', bg: '#404040' },
    ];

    return (
      <div 
        className="absolute left-1/2 -translate-x-1/2 flex items-center border border-stone-400 bg-white pointer-events-none select-none z-20 shadow-2xs"
        style={{ top: `max(2px, calc(${paddingY}in - 88px))` }}
        title="FOGRA39 / GATF Press Color Control Strip"
      >
        <span className="text-[6.5px] font-mono font-bold px-1 bg-stone-100 border-r border-stone-300 text-stone-700">FOGRA39</span>
        {cmykPatches.map((p, idx) => (
          <div key={idx} className="w-2.5 h-2.5 border-r border-stone-300" style={{ backgroundColor: p.bg }} />
        ))}
      </div>
    );
  };

  // Prepress Job Slug & Color Calibration Strip
  const renderPrepressSlug = (pageIndex: number) => {
    if (settings.showPrepressSlug === false) return null;
    const isEvenPage = pageIndex % 2 === 1;
    const sideLabel = isEvenPage ? 'SIDE B - DUPLEX BACK' : 'SIDE A - FRONT';

    return (
      <div 
        className="absolute flex justify-between items-center text-[7.5px] font-mono text-stone-600 pointer-events-none select-none z-20 border-t border-stone-300 pt-0.5"
        style={{ 
          bottom: `max(2px, calc(${paddingY}in - 46px))`, 
          left: `calc(${paddingX}in + 12px)`, 
          right: `calc(${paddingX}in + 12px)` 
        }}
      >
        <div className="flex items-center gap-2 font-bold tracking-tight text-stone-800">
          <span className="text-stone-900 font-bold">{settings.jobName ? settings.jobName.toUpperCase() : 'JOB: TCG DECK'}</span>
          <span>•</span>
          <span className="text-stone-900 font-bold">{sideLabel}</span>
          <span>•</span>
          <span>SHEET: {pageDims.label}</span>
          <span>•</span>
          <span>PAGE {pageIndex + 1} OF {pages.length}</span>
          <span>•</span>
          <span>IMPOSITION: {(settings.impositionMode || 'sequential').toUpperCase()}</span>
          <span>•</span>
          <span>GRID: {columns}x{rows} ({safeSlotsPerPage} slots)</span>
          <span>•</span>
          <span>BLEED: {bleed}"</span>
          <span>•</span>
          <span>SCALE 100% (DO NOT FIT)</span>
        </div>

        {/* Prepress Machine-Readable GS1 Barcode & Cutter QR Target */}
        {settings.showPlateBarcode && (
          <div className="flex items-center gap-2 border-l border-gray-300 pl-2">
            <div className="flex items-end h-3 gap-[1px]" title="Press Plate GS1 Tracking Barcode">
              {Array.from({ length: 18 }).map((_, i) => (
                <div 
                  key={i} 
                  className="bg-black" 
                  style={{ width: i % 3 === 0 ? '2px' : '1px', height: '100%' }} 
                />
              ))}
            </div>
            <div className="w-3.5 h-3.5 border border-black p-[1px] bg-white grid grid-cols-3 gap-[1px]" title="Zünd Cutter Auto-Registration QR Target">
              <div className="bg-black" /><div className="bg-black" /><div className="bg-black" />
              <div className="bg-black" /><div className="bg-white" /><div className="bg-black" />
              <div className="bg-black" /><div className="bg-black" /><div className="bg-black" />
            </div>
          </div>
        )}

        {/* Prepress Color Calibration Bar */}
        <div className="flex items-center gap-1">
          <span className="text-[6.5px] text-gray-400 font-sans uppercase">Color Bar:</span>
          <div className="flex border border-gray-300 rounded overflow-hidden">
            <div className="w-2.5 h-2 bg-[#00ffff]" title="Cyan" />
            <div className="w-2.5 h-2 bg-[#ff00ff]" title="Magenta" />
            <div className="w-2.5 h-2 bg-[#ffff00]" title="Yellow" />
            <div className="w-2.5 h-2 bg-[#000000]" title="Key / Black" />
            <div className="w-2.5 h-2 bg-[#ff0000]" title="Red" />
            <div className="w-2.5 h-2 bg-[#00ff00]" title="Green" />
            <div className="w-2.5 h-2 bg-[#0000ff]" title="Blue" />
            <div className="w-2.5 h-2 bg-[#808080]" title="50% Gray" />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col items-center gap-12 pb-20 pt-8 print-sheet">
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page {
            size: ${pageDims.width}in ${pageDims.height}in;
            margin: 0px !important;
          }
          
          /* Enforce exact paper physical margins and layout width */
          html, body {
            width: ${pageDims.width}in !important;
            height: auto !important;
            min-height: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
          }

          #root, #root > div, main {
            width: ${pageDims.width}in !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            overflow: visible !important;
            display: block !important;
            position: static !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          /* Ensure all page wrappers display during print regardless of screen view mode */
          .page-wrapper {
            display: flex !important;
          }

          /* Force exact physical page and card grid aspect ratios */
          .physical-page {
            width: ${pageDims.width}in !important;
            height: ${pageDims.height}in !important;
            min-width: ${pageDims.width}in !important;
            min-height: ${pageDims.height}in !important;
            max-width: ${pageDims.width}in !important;
            max-height: ${pageDims.height}in !important;
            box-sizing: border-box !important;
            margin: 0 auto !important;
            padding: 0 !important;
            page-break-after: always !important;
            break-after: page !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            background: #ffffff !important;
            box-shadow: none !important;
            border: none !important;
            transform: none !important;
          }

          .duplex-calibration-layer {
            width: 100% !important;
            height: 100% !important;
            box-sizing: border-box !important;
            padding-top: ${paddingY}in !important;
            padding-bottom: ${paddingY}in !important;
            padding-left: ${paddingX}in !important;
            padding-right: ${paddingX}in !important;
          }

          .duplex-calibration-layer-even {
            transform: translate(${settings.duplexOffsetX || 0}mm, ${settings.duplexOffsetY || 0}mm) rotate(${settings.duplexSkewAngle || 0}deg) scale(${(settings.duplexScaleX || 100) / 100}, ${(settings.duplexScaleY || 100) / 100}) !important;
            transform-origin: ${duplexTransformOrigin} !important;
          }

          .physical-page:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }

          .print-card-grid {
            grid-template-columns: repeat(${columns}, ${cardDims.width}in) !important;
            grid-auto-rows: ${cardDims.height}in !important;
            gap: ${settings.gap}in !important;
            width: fit-content !important;
            margin: 0 auto !important;
          }

          .card-slot-print {
            width: ${cardDims.width}in !important;
            height: ${cardDims.height}in !important;
            min-width: ${cardDims.width}in !important;
            min-height: ${cardDims.height}in !important;
            max-width: ${cardDims.width}in !important;
            max-height: ${cardDims.height}in !important;
            box-sizing: border-box !important;
          }
        }
      `}} />

      {/* Iframe detection alert (Screen only) */}
      {isIframe && (
        <div className="w-full max-w-4xl mx-auto px-4 no-print -mb-6">
          <div className="bg-[#fbfaf6] border-2 border-stone-800 text-stone-900 rounded p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-paper text-center sm:text-left">
            <div className="flex items-center gap-3">
              <span className="text-xl">⚠️</span>
              <div>
                <h4 className="font-bold font-display text-stone-900 text-sm">Preview Iframe Detected</h4>
                <p className="text-xs text-stone-700 mt-0.5 font-sans leading-relaxed">
                  For <strong>1:1 physical print accuracy</strong> (e.g. <span className="font-mono font-bold px-1 bg-stone-200 rounded">2.5" × 3.5"</span>), open the workspace in a dedicated browser window to prevent canvas auto-scaling.
                </p>
              </div>
            </div>
            <a 
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-4 py-2 bg-stone-900 hover:bg-stone-800 text-amber-400 rounded text-xs font-mono font-bold transition-all active:scale-95 whitespace-nowrap cursor-pointer no-underline border border-stone-800 shadow-xs btn-tactile"
            >
              Open in New Tab
            </a>
          </div>
        </div>
      )}

      {/* Pre-Flight Status Diagnostic Header */}
      <div className="w-full max-w-[min(100%,8.5in)] mx-auto px-4 py-2.5 bg-[#fbfaf6] border border-stone-300 rounded shadow-paper no-print flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <div className={`px-2.5 py-1 rounded font-mono font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5 ${
            isFitValid 
              ? 'bg-emerald-950/20 text-emerald-800 border border-emerald-700/40' 
              : 'bg-amber-950/20 text-amber-900 border border-amber-700/40'
          }`}>
            <span className={`w-2 h-2 rounded-full ${isFitValid ? 'bg-emerald-600' : 'bg-amber-600'}`} />
            {isFitValid ? 'Pre-Flight Passed' : 'Fit Warning'}
          </div>
          
          <div className="text-stone-700 font-medium">
            Grid: <span className="font-bold font-mono text-stone-900">{columns}x{rows} ({safeSlotsPerPage} cards/sheet)</span>
            <span className="mx-1.5 text-stone-300">|</span>
            Active Area: <span className="font-mono font-bold text-stone-900">{formatDimension(gridWidth, settings.units)} x {formatDimension(gridHeight, settings.units)}</span>
            <span className="mx-1.5 text-stone-300">|</span>
            Card Size + Bleed: <span className="font-mono font-bold text-red-900">{formatDimension(cardWidth + bleed, settings.units)} x {formatDimension(cardHeight + bleed, settings.units)}</span> <span className="text-[10px] text-stone-500 font-mono">({bleed}" Total / {(bleed / 2).toFixed(3)}" edge)</span>
          </div>

          {settings.printLayoutMode === 'single' && (
            <span className="text-[10px] font-mono font-extrabold bg-amber-100 text-amber-900 px-2 py-0.5 rounded border border-amber-300">
              ⚡ SINGULAR ITEM MODE (1-UP)
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-stone-600 font-mono text-[11px]">
          <span>Margins X: <strong>{formatDimension(paddingX, settings.units)}</strong></span>
          <span>Y: <strong>{formatDimension(paddingY, settings.units)}</strong></span>
          {bleed > 0 && <span className="text-red-800 font-bold bg-red-50 px-1.5 py-0.5 rounded border border-red-200">{formatDimension(bleed, settings.units)} Bleed</span>}
          {settings.duplexMirror && <span className="text-emerald-900 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">Duplex Mirror</span>}
        </div>
      </div>

      {/* Pages View Controller & Pagination Bar (Screen only) */}
      <div className="w-full max-w-[min(100%,8.5in)] mx-auto px-1 no-print flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#fbfaf6] border border-stone-300 rounded p-3 shadow-paper animate-fade-in">
        {/* Layout Mode & View Switcher */}
        <div className="flex flex-wrap items-center gap-3">
          {setSettings && (
            <div className="flex items-center gap-1.5 bg-amber-950/10 p-1 rounded font-mono border border-amber-800/20">
              <span className="text-[10px] font-bold text-amber-900 px-1.5 font-sans">Print Layout:</span>
              <button
                type="button"
                onClick={() => setSettings(s => ({ ...s, printLayoutMode: 'sheet' }))}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all ${
                  settings.printLayoutMode !== 'single'
                    ? 'bg-stone-900 text-amber-400 shadow-xs border border-stone-800'
                    : 'text-stone-700 hover:text-stone-900'
                }`}
              >
                Sheet Grid
              </button>
              <button
                type="button"
                onClick={() => setSettings(s => ({ ...s, printLayoutMode: 'single' }))}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all ${
                  settings.printLayoutMode === 'single'
                    ? 'bg-stone-900 text-amber-400 shadow-xs border border-stone-800'
                    : 'text-stone-700 hover:text-stone-900'
                }`}
                title="Single Item Mode: Print/Export 1 solo card centered per page"
              >
                Singular Item (1-Up)
              </button>
            </div>
          )}

          <div className="flex bg-stone-200 p-1 rounded font-mono">
            <button
              type="button"
              onClick={() => setViewMode('single')}
              className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                viewMode === 'single'
                  ? 'bg-stone-900 text-amber-400 shadow-xs border border-stone-800'
                  : 'text-stone-700 hover:text-stone-900'
              }`}
            >
              Single Page
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                viewMode === 'all'
                  ? 'bg-stone-900 text-amber-400 shadow-xs border border-stone-800'
                  : 'text-stone-700 hover:text-stone-900'
              }`}
            >
              All Pages ({pages.length})
            </button>
          </div>

          {/* 1-Click Hide/Restore All Overlays & Guides Button */}
          {setSettings && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const areAllHidden = !settings.showCutLines && !settings.showCropMarks && !settings.showSafeZone && settings.idBadgeHole === 'none';
                  if (areAllHidden) {
                    setSettings(s => restoreStandardOverlays(s));
                  } else {
                    setSettings(s => clearAllOverlaysAndGuides(s));
                  }
                }}
                className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold font-mono transition-all border shadow-2xs active:scale-95 ${
                  !settings.showCutLines && !settings.showCropMarks && !settings.showSafeZone && settings.idBadgeHole === 'none'
                    ? 'bg-amber-400 text-stone-950 border-amber-500 hover:bg-amber-300'
                    : 'bg-stone-900 text-amber-400 border-stone-800 hover:bg-stone-800'
                }`}
                title="1-Click toggle to turn off all visual overlays, cut lines, crop marks, and guides"
              >
                {!settings.showCutLines && !settings.showCropMarks && !settings.showSafeZone && settings.idBadgeHole === 'none' ? (
                  <>
                    <Eye size={13} />
                    <span>Restore Prepress Guides</span>
                  </>
                ) : (
                  <>
                    <EyeOff size={13} />
                    <span>Hide All Guides &amp; Overlays</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSettings(s => ({ ...s, showTopBottomIndicators: s.showTopBottomIndicators === false ? true : false }))}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold font-mono transition-all border shadow-2xs active:scale-95 ${
                  settings.showTopBottomIndicators !== false
                    ? 'bg-amber-100 text-amber-950 border-amber-300'
                    : 'bg-stone-100 text-stone-500 border-stone-300'
                }`}
                title="Toggle Top (Lead Edge) and Bottom (Trail Edge) duplex orientation banners"
              >
                <span>↕ Top/Bottom Banners</span>
              </button>

              <button
                type="button"
                onClick={() => setSettings(s => ({ ...s, showDuplexFlipGuides: s.showDuplexFlipGuides === false ? true : false, showDuplexCrosshairs: s.showDuplexCrosshairs === false ? true : false }))}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold font-mono transition-all border shadow-2xs active:scale-95 ${
                  settings.showDuplexFlipGuides !== false
                    ? 'bg-emerald-100 text-emerald-950 border-emerald-300'
                    : 'bg-stone-100 text-stone-500 border-stone-300'
                }`}
                title="Toggle Duplex flip axis lines, flip direction stamps, and center crosshairs"
              >
                <span>🔄 Flip Guides &amp; Marks</span>
              </button>

              <button
                type="button"
                onClick={() => setSettings(s => ({ ...s, showCornerTrackingBadges: s.showCornerTrackingBadges === false ? true : false }))}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold font-mono transition-all border shadow-2xs active:scale-95 ${
                  settings.showCornerTrackingBadges !== false
                    ? 'bg-purple-100 text-purple-950 border-purple-300'
                    : 'bg-stone-100 text-stone-500 border-stone-300'
                }`}
                title="Toggle 4-Corner physical paper location tracking stamps (C1/C2/C3/C4)"
              >
                <span>📍 Corner Badges</span>
              </button>

              <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded border border-stone-300 font-mono text-[11px]">
                <span className="text-[10px] font-bold text-stone-600 px-1">Flip:</span>
                <button
                  type="button"
                  onClick={() => setSettings(s => ({ ...s, duplexBinding: 'long-edge' }))}
                  className={`px-2 py-0.5 rounded font-bold transition-all ${
                    (!settings.duplexBinding || settings.duplexBinding === 'long-edge')
                      ? 'bg-stone-900 text-amber-400'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                  title="Long-Edge Binding: Flip paper sideways (Left ↔ Right)"
                >
                  Long Edge ↔
                </button>
                <button
                  type="button"
                  onClick={() => setSettings(s => ({ ...s, duplexBinding: 'short-edge' }))}
                  className={`px-2 py-0.5 rounded font-bold transition-all ${
                    settings.duplexBinding === 'short-edge'
                      ? 'bg-stone-900 text-amber-400'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                  title="Short-Edge Binding: Flip paper top-to-bottom (Head-to-Toe / Top ↕ Bottom)"
                >
                  Short Edge ↕
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Pagination navigation controls (Single Page Mode) */}
        {viewMode === 'single' && pages.length > 1 && (
          <div className="flex items-center gap-2 justify-center">
            <button
              type="button"
              disabled={activePageIndex === 0}
              onClick={() => setCurrentPageIndex(prev => Math.max(0, prev - 1))}
              className={`flex items-center justify-center p-2 rounded border border-stone-300 transition-all ${
                activePageIndex === 0
                  ? 'bg-stone-100 text-stone-300 cursor-not-allowed'
                  : 'bg-white hover:bg-stone-200 text-stone-800 border-stone-300 active:scale-95'
              }`}
              title="Previous Page"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
              </svg>
            </button>

            <span className="text-xs font-bold text-stone-900 font-mono bg-stone-100 px-3.5 py-1 rounded border border-stone-300 min-w-[105px] text-center">
              Page {activePageIndex + 1} of {pages.length}
            </span>

            <button
              type="button"
              disabled={activePageIndex >= pages.length - 1}
              onClick={() => setCurrentPageIndex(prev => Math.min(pages.length - 1, prev + 1))}
              className={`flex items-center justify-center p-2 rounded border border-stone-300 transition-all ${
                activePageIndex >= pages.length - 1
                  ? 'bg-stone-100 text-stone-300 cursor-not-allowed'
                  : 'bg-white hover:bg-stone-200 text-stone-800 border-stone-300 active:scale-95'
              }`}
              title="Next Page"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        )}

        {/* Page Add/Remove Quick Shortcuts */}
        <div className="flex items-center gap-2 justify-end">
          {settings.printLayoutMode === 'single' && (
            <button
              type="button"
              onClick={handleExportSoloCardPng}
              className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-stone-950 rounded-lg text-xs font-bold font-mono tracking-tight shadow transition-all active:scale-95 border border-amber-500"
              title="Download high-resolution 1:1 solo card asset without paper margins"
            >
              <Download size={13} />
              <span>Export Solo Card (1:1 PNG)</span>
            </button>
          )}

          {onOptimizeLayout && settings.printLayoutMode !== 'single' && (
            <button
              type="button"
              onClick={onOptimizeLayout}
              className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white border border-indigo-600 hover:bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold tracking-tight transition-all active:scale-95 shadow-sm"
              title="Compact filled slots and minimize page count"
            >
              <Wand2 size={13} />
              <span>Optimize Layout</span>
            </button>
          )}
          <button
            type="button"
            disabled={batchExportProgress.active}
            onClick={handleExportMultiPagePdf}
            className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-lg text-xs font-bold tracking-tight shadow transition-all active:scale-95 disabled:opacity-50"
            title="Generates a single multi-page PDF containing all front and back sheets"
          >
            {batchExportProgress.active ? (
              <>
                <RefreshCw size={13} className="animate-spin" />
                <span>PDF Page {batchExportProgress.current}/{batchExportProgress.total}...</span>
              </>
            ) : (
              <>
                <Download size={13} />
                <span>Export Multi-Page PDF</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onAddPage}
            className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-bold tracking-tight shadow-sm transition-all active:scale-95"
            title="Add Physical Page"
          >
            <span>+ Add Page</span>
          </button>
          <button
            type="button"
            onClick={onRemovePage}
            disabled={numPages <= 1}
            className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-600 rounded-lg text-xs font-bold tracking-tight transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
            title="Delete Last Page"
          >
            <span>Delete Page</span>
          </button>
        </div>
      </div>

      {/* Pages Container: In print mode all pages render; on screen hidden pages are suppressed when in single mode */}
      {pages.map((pageCards, pageIndex) => {
        const isHiddenOnScreen = viewMode === 'single' && pageIndex !== activePageIndex;

        return (
          <div 
            key={pageIndex} 
            className={`page-wrapper relative flex flex-col gap-2 ${isHiddenOnScreen ? 'hidden print:flex' : ''} ${settings.showRulers ? 'pt-10' : ''}`}
          >
             {/* Page Label (Screen Only) */}
             <div className="flex justify-between items-center text-xs font-semibold text-gray-400 uppercase tracking-wider px-1 no-print mb-1">
                <span className="flex items-center gap-1.5 text-gray-500">
                  <Layout size={12} className="text-gray-400" />
                  <span>Page {pageIndex + 1}</span>
                  <span className="text-[10px] text-gray-450 font-normal bg-gray-100 px-1.5 py-0.5 rounded ml-1 lowercase">
                    {safeSlotsPerPage} slots ({columns} x {rows})
                  </span>
                </span>
                
                <div className="flex items-center gap-2">
                  {onClearPage && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Are you sure you want to clear all artwork on Page ${pageIndex + 1}?`)) {
                          onClearPage(pageIndex);
                        }
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-bold transition-all border border-stone-300 shadow-2xs cursor-pointer active:scale-95 capitalize"
                      title={`Clear all card image artwork on Page ${pageIndex + 1}`}
                    >
                      <Trash2 size={13} className="text-stone-500" />
                      <span>Clear Page Artwork</span>
                    </button>
                  )}

                  {setSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        const areAllHidden = !settings.showCutLines && !settings.showCropMarks && !settings.showSafeZone && settings.idBadgeHole === 'none';
                        if (areAllHidden) {
                          setSettings(s => restoreStandardOverlays(s));
                        } else {
                          setSettings(s => clearAllOverlaysAndGuides(s));
                        }
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold font-mono transition-all border shadow-2xs cursor-pointer active:scale-95 capitalize ${
                        !settings.showCutLines && !settings.showCropMarks && !settings.showSafeZone && settings.idBadgeHole === 'none'
                          ? 'bg-amber-400 text-stone-950 border-amber-500 hover:bg-amber-300'
                          : 'bg-stone-900 text-amber-400 border-stone-800 hover:bg-stone-800'
                      }`}
                      title="1-Click toggle to turn off all visual overlays, cut lines, crop marks, and guides"
                    >
                      {!settings.showCutLines && !settings.showCropMarks && !settings.showSafeZone && settings.idBadgeHole === 'none' ? (
                        <>
                          <Eye size={13} />
                          <span>Restore Prepress Guides</span>
                        </>
                      ) : (
                        <>
                          <EyeOff size={13} />
                          <span>Hide All Guides &amp; Overlays</span>
                        </>
                      )}
                    </button>
                  )}

                  {(onDeletePage || onRemovePage) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (pages.length <= 1) {
                          if (window.confirm('Clear all card images on this page?')) {
                            if (onClearPage) onClearPage(0);
                            else onRemovePage();
                          }
                        } else {
                          if (window.confirm(`Are you sure you want to delete Page ${pageIndex + 1} and remove its slots?`)) {
                            if (onDeletePage) onDeletePage(pageIndex);
                            else onRemovePage();
                          }
                        }
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-xs font-bold transition-all border border-red-200 shadow-2xs cursor-pointer active:scale-95 capitalize"
                      title={`Delete Page ${pageIndex + 1}`}
                    >
                      <X size={13} className="text-red-500" />
                      <span>Delete Page</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleExportPagePng(pageIndex)}
                    disabled={exportStates[pageIndex] === 'loading'}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm tracking-normal capitalize cursor-pointer ${
                      exportStates[pageIndex] === 'loading'
                        ? 'bg-amber-100 text-amber-800 cursor-wait'
                        : exportStates[pageIndex] === 'success'
                        ? 'bg-green-100 text-green-800'
                        : exportStates[pageIndex] === 'error'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 active:scale-95'
                    }`}
                  >
                  {exportStates[pageIndex] === 'loading' ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Rendering PNG...</span>
                    </>
                  ) : exportStates[pageIndex] === 'success' ? (
                    <>
                      <Check size={13} />
                      <span>Saved!</span>
                    </>
                  ) : exportStates[pageIndex] === 'error' ? (
                    <span>Export Failed</span>
                  ) : (
                    <>
                      <Download size={13} />
                      <span>Save Page as PNG</span>
                    </>
                  )}
                </button>
              </div>
             </div>

              {/* High-Visibility Physical Printer Re-Feed Action Guide (Side B / Backs) */}
              {renderPhysicalReFeedGuide(pageIndex)}

              {/* On-Screen Duplex Light-Table Live Alignment Bar */}
              {settings.showLightTable && setSettings && (
                <div className="w-full max-w-4xl mx-auto mb-3 bg-[#13161c] border border-purple-500/40 rounded-xl p-3 text-white shadow-lg no-print animate-fade-in space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-500/20 pb-2 text-xs">
                    <div className="flex items-center gap-2 text-purple-300 font-mono font-bold">
                      <Eye size={16} className="text-purple-400 animate-pulse" />
                      <span>LIGHT-TABLE DUPLEX REGISTRATION TOOL</span>
                      <span className="text-[10px] bg-purple-900/60 text-purple-200 px-2 py-0.5 rounded border border-purple-700">
                        Shift: X = {settings.duplexOffsetX || 0}mm | Y = {settings.duplexOffsetY || 0}mm
                      </span>
                    </div>

                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-[10.5px] bg-stone-900 text-amber-300 px-2 py-0.5 rounded border border-stone-800">
                        Hotkey <kbd className="font-black text-amber-400">L</kbd> to Toggle Light-Table
                      </span>
                      {onOpenCalibrationModal && (
                        <button
                          type="button"
                          onClick={onOpenCalibrationModal}
                          className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 text-stone-950 text-[10.5px] font-mono font-extrabold rounded shadow flex items-center gap-1 active:scale-95"
                          title="Open Prepress Calibration Suite Modal"
                        >
                          <Target size={12} /> Full Calibration Suite
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, duplexOffsetX: 0, duplexOffsetY: 0, duplexSkewAngle: 0, duplexCalibrationLocked: false, duplexCalibrationSource: 'nominal', duplexCalibrationSavedAt: undefined }))}
                        className="px-2 py-1 bg-red-950/40 hover:bg-red-900/60 text-red-300 text-[10.5px] font-mono rounded border border-red-800/60 flex items-center gap-1"
                      >
                        <RotateCcw size={12} /> Reset (0,0)
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                    {/* D-Pad Buttons */}
                    <div className="flex items-center gap-1.5 font-mono">
                      <span className="text-stone-400 font-sans text-[11px] mr-1">Live Nudge:</span>
                      <button
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, duplexOffsetX: Math.round(((s.duplexOffsetX || 0) - 0.1) * 100) / 100 }))}
                        className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 active:bg-amber-400 active:text-stone-950 text-stone-200 rounded font-bold border border-stone-700 flex items-center gap-1"
                        title="Nudge Left 0.1mm"
                      >
                        <ArrowLeft size={13} /> Left
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, duplexOffsetY: Math.round(((s.duplexOffsetY || 0) - 0.1) * 100) / 100 }))}
                        className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 active:bg-amber-400 active:text-stone-950 text-stone-200 rounded font-bold border border-stone-700 flex items-center gap-1"
                        title="Nudge Up 0.1mm"
                      >
                        <ArrowUp size={13} /> Up
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, duplexOffsetY: Math.round(((s.duplexOffsetY || 0) + 0.1) * 100) / 100 }))}
                        className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 active:bg-amber-400 active:text-stone-950 text-stone-200 rounded font-bold border border-stone-700 flex items-center gap-1"
                        title="Nudge Down 0.1mm"
                      >
                        <ArrowDown size={13} /> Down
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings(s => ({ ...s, duplexOffsetX: Math.round(((s.duplexOffsetX || 0) + 0.1) * 100) / 100 }))}
                        className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 active:bg-amber-400 active:text-stone-950 text-stone-200 rounded font-bold border border-stone-700 flex items-center gap-1"
                        title="Nudge Right 0.1mm"
                      >
                        Right <ArrowRight size={13} />
                      </button>
                    </div>

                    {/* Light Table Blend Modes & Opacity */}
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <div className="flex items-center gap-1">
                        <span className="text-stone-400 font-sans">Blend:</span>
                        <div className="flex bg-stone-900 p-0.5 rounded border border-stone-800 text-[10px]">
                          <button
                            type="button"
                            onClick={() => setSettings(s => ({ ...s, lightTableMode: 'multiply' }))}
                            className={`px-1.5 py-0.5 rounded ${(!settings.lightTableMode || settings.lightTableMode === 'multiply') ? 'bg-purple-600 text-white font-bold' : 'text-stone-400 hover:text-white'}`}
                          >
                            Multiply
                          </button>
                          <button
                            type="button"
                            onClick={() => setSettings(s => ({ ...s, lightTableMode: 'difference' }))}
                            className={`px-1.5 py-0.5 rounded ${settings.lightTableMode === 'difference' ? 'bg-purple-600 text-white font-bold' : 'text-stone-400 hover:text-white'}`}
                            title="Misaligned edges glow in neon contrast!"
                          >
                            Edge Glow
                          </button>
                          <button
                            type="button"
                            onClick={() => setSettings(s => ({ ...s, lightTableMode: 'anaglyph' }))}
                            className={`px-1.5 py-0.5 rounded ${settings.lightTableMode === 'anaglyph' ? 'bg-purple-600 text-white font-bold' : 'text-stone-400 hover:text-white'}`}
                            title="3D Red/Cyan Optical Overlay Mode"
                          >
                            Anaglyph 3D
                          </button>
                          <button
                            type="button"
                            onClick={() => setSettings(s => ({ ...s, lightTableMode: 'xray' }))}
                            className={`px-1.5 py-0.5 rounded ${settings.lightTableMode === 'xray' ? 'bg-purple-600 text-white font-bold' : 'text-stone-400 hover:text-white'}`}
                          >
                            X-Ray
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-stone-400 font-sans">Light:</span>
                        <input
                          type="range"
                          min="20"
                          max="90"
                          step="5"
                          value={settings.lightTableOpacity !== undefined ? settings.lightTableOpacity : 50}
                          onChange={(e) => setSettings(s => ({ ...s, lightTableOpacity: parseInt(e.target.value) }))}
                          className="w-16 h-1.5 bg-stone-800 rounded appearance-none cursor-pointer accent-purple-400"
                        />
                        <span className="text-purple-300 font-bold min-w-[28px]">{settings.lightTableOpacity !== undefined ? settings.lightTableOpacity : 50}%</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

             {/* The Physical Sheet */}
             {(() => {
               const isEvenPage = pageIndex % 2 === 1;
               const isCalibrationPage = pageCards.some(card => card.id.startsWith('calib-'));
               const isFlipped = settings.isFlippedPreview && activePageIndex === pageIndex;
               const offsetX = isEvenPage ? (settings.duplexOffsetX || 0) : 0;
               const offsetY = isEvenPage ? (settings.duplexOffsetY || 0) : 0;
               const skew = isEvenPage ? (settings.duplexSkewAngle || 0) : 0;
               const scaleX = isEvenPage ? ((settings.duplexScaleX || 100) / 100) : 1;
               const scaleY = isEvenPage ? ((settings.duplexScaleY || 100) / 100) : 1;
               const isAnimFlipped = settings.duplexFlipAnimation && isEvenPage;
               const isLongEdgeAnim = (settings.duplexBinding || 'long-edge') === 'long-edge';
               const animFlipTransform = isAnimFlipped ? (isLongEdgeAnim ? 'rotateY(180deg)' : 'rotateX(180deg)') : '';

               return (
                 <div 
                 id={`physical-page-${pageIndex}`}
                  className={`bg-white shadow-xl print:shadow-none physical-page ${isEvenPage ? 'physical-page-even' : ''} ${settings.showRulers ? 'cursor-crosshair' : ''} relative mx-auto transition-all duration-500`}
                  onPointerMove={event => handleSheetPointerMove(event, pageIndex)}
                  onPointerLeave={() => setRulerCursor(current => current?.pageIndex === pageIndex ? null : current)}
                  style={{
                    width: `${pageDims.width}in`,
                    height: `${pageDims.height}in`,
                    boxSizing: 'border-box',
                    padding: 0,
                    transform: `${isFlipped ? 'rotateY(180deg)' : ''} ${animFlipTransform}`.trim() || undefined,
                    transformOrigin: '50% 50%',
                    filter: settings.showCmykProofing ? 'contrast(1.05) saturate(0.92) sepia(0.04)' : undefined
                  }}
                >
                  {/* Workspace measurement references stay fixed to the sheet;
                      backside calibration transforms only the artwork layer. */}
                  {renderHorizontalRuler()}
                  {renderVerticalRuler()}
                  {renderWorkspaceMeasurementGuides()}
                  {renderRulerCursorGuides(pageIndex)}
                  <div
                    className={`duplex-calibration-layer ${isEvenPage ? 'duplex-calibration-layer-even' : ''} relative transition-transform duration-200`}
                    style={{
                      width: '100%',
                      height: '100%',
                      paddingTop: `${paddingY}in`,
                      paddingBottom: `${paddingY}in`,
                      paddingLeft: `${paddingX}in`,
                      paddingRight: `${paddingX}in`,
                      boxSizing: 'border-box',
                      transform: `translate(${offsetX}mm, ${offsetY}mm) rotate(${skew}deg) scale(${scaleX}, ${scaleY})`,
                      transformOrigin: duplexTransformOrigin,
                    }}
                  >
                  {isCalibrationPage && renderLaserJetCalibrationTargets(isEvenPage)}
                  {/* Gripper and production overlays move with calibrated artwork. */}
                  {renderGripperArrow()}
                  {renderTopBottomIndicators(pageIndex)}
                  {renderFlipAxisGuides()}
                  {renderDuplexCenterTargets()}
                  {renderCornerTrackingBadges(pageIndex)}
                  {renderFograColorBar()}

                  {/* Corner Prepress Registration Targets & Gutter Hairlines */}
                  {renderRegistrationMark('top-left')}
                  {renderRegistrationMark('top-right')}
                  {renderRegistrationMark('bottom-left')}
                  {renderRegistrationMark('bottom-right')}
                  {renderOpticalFiducials()}
                  {renderGraphtecArms()}
                  {renderSummaOposBarcode()}
                  {renderDuploSlitterChannels()}
                  {renderGutterMarks()}
                  {renderDoubleKnifeGutters()}
                  {renderSignatureFoldLines()}

                  {/* Calibration targets use the same imposed card grid as the
                      production job, so every physical slot is independently
                      visible and measurable on both sides. */}
                  <div 
                    className="print-card-grid grid relative"
                    style={{
                      gridTemplateColumns: `repeat(${columns}, ${cardDims.width}in)`,
                      gridAutoRows: `${cardDims.height}in`,
                      gap: `${settings.gap}in`,
                      width: 'fit-content',
                      margin: '0 auto',
                    }}
                  >
                    {(() => {
                      let displayCards = pageCards;

                      // 1. Populating Card Back Art for Even Pages (Individual Card Back > Master Card Back > Front Image Fallback > Null)
                      if (isEvenPage && !isCalibrationPage) {
                        displayCards = displayCards.map(c => ({
                          ...c,
                          imageUrl: c.backImageUrl || settings.globalCardBackUrl || c.imageUrl || null
                        }));
                      }

                      // 2. Advanced Duplex Mirror Mapping (Long-Edge vs Short-Edge)
                      if (settings.duplexMirror && isEvenPage) {
                        displayCards = getDuplexMirroredCards(
                          displayCards, 
                          columns, 
                          rows, 
                          settings.sheetOrientation, 
                          settings.duplexBinding || 'long-edge'
                        );
                      }

                  return displayCards.map((card, slotIndex) => (
                    <div key={card.id} className="relative group/slot">
                      <CardSlot 
                        card={card}
                        width={`${cardDims.width}in`}
                        height={`${cardDims.height}in`}
                        showCutLines={settings.showCutLines}
                        showCropMarks={settings.showCropMarks}
                        showSafeZone={settings.showSafeZone}
                        showCornerRadius={settings.showCornerRadius}
                        showCardTitles={settings.showCardTitles}
                        idBadgeHole={settings.idBadgeHole}
                        showMagstripeZone={settings.showMagstripeZone}
                        magstripePosition={settings.magstripePosition}
                        showSmartChipZone={settings.showSmartChipZone}
                        showResinKPanelMask={settings.showResinKPanelMask}
                        fargoColorProfile={settings.fargoColorProfile}
                        showFargoUvInspector={settings.showFargoUvInspector}
                        fargoDyeSubDensity={settings.fargoDyeSubDensity}
                        fargoChromaSaturation={settings.fargoChromaSaturation}
                        fargoDyeSubIntensity={settings.fargoDyeSubIntensity}
                        fargoResinKHeat={settings.fargoResinKHeat}
                        fargoChromaBoost={settings.fargoChromaBoost}
                        fargoGammaCorrection={settings.fargoGammaCorrection}
                        autoQualityCalibration={settings.autoQualityCalibration}
                        colorCorrectionMode={settings.colorCorrectionMode}
                        lutBlendIntensity={settings.lutBlendIntensity}
                        foilEffect={settings.foilEffect}
                        autoBleedMirror={settings.autoBleedMirror}
                        bleed={bleed}
                        bleedColor={settings.bleedColor}
                        bleedStyle={settings.bleedStyle}
                        variant={templateType}
                        imageFit={settings.imageFit || 'cover'}
                        onUpdate={onUpdateCard}
                        onRemove={onRemoveCard}
                        rotate={cardDims.rotated ? -90 : 0}
                        onDuplicate={onDuplicateCard}
                        onFillEmptySlots={onFillEmptySlots}
                        onMoveLeft={onMoveCard ? (id) => onMoveCard(id, 'left') : undefined}
                        onMoveRight={onMoveCard ? (id) => onMoveCard(id, 'right') : undefined}
                      />
                      {/* Slot Sequence Inspector Overlay Tag (F1 ↔ B1) */}
                      {settings.showSlotSequenceOverlay && (
                        <div className="absolute bottom-1.5 right-1.5 bg-black/85 text-white font-mono text-[9px] font-extrabold px-1.5 py-0.5 rounded shadow pointer-events-none z-30 tracking-tight border border-white/30">
                          {isEvenPage ? `B${slotIndex + 1}` : `F${slotIndex + 1}`}
                        </div>
                      )}
                    </div>
                  ));
                })()}

                {/* Light Table Alignment Overlay (Screen Only preview with interactive Mouse Drag-to-Align) */}
                {settings.showLightTable && pageIndex % 2 === 0 && pages[pageIndex + 1] && (
                  <div 
                    onMouseDown={handleLtMouseDown}
                    onMouseMove={handleLtMouseMove}
                    onMouseUp={handleLtMouseUp}
                    onMouseLeave={handleLtMouseUp}
                    className={`absolute inset-0 z-40 no-print border-2 border-dashed rounded grid transition-transform duration-75 select-none ${
                      settings.lightTableMode === 'difference' ? 'mix-blend-difference bg-black border-amber-400/80' :
                      settings.lightTableMode === 'xray' ? 'mix-blend-screen bg-purple-950/80 border-cyan-400/80' :
                      'mix-blend-multiply bg-purple-100/20 border-purple-500'
                    } ${
                      isDraggingLt ? 'cursor-grabbing border-amber-400 scale-[1.002]' : 'cursor-grab hover:border-amber-400'
                    }`}
                    style={{
                      opacity: (settings.lightTableOpacity !== undefined ? settings.lightTableOpacity : 50) / 100,
                      gridTemplateColumns: `repeat(${columns}, ${cardDims.width}in)`,
                      gridAutoRows: `${cardDims.height}in`,
                      gap: `${settings.gap}in`,
                      transform: `translate(${settings.duplexOffsetX || 0}mm, ${settings.duplexOffsetY || 0}mm) rotate(${settings.duplexSkewAngle || 0}deg) scale(${(settings.duplexScaleX || 100) / 100}, ${(settings.duplexScaleY || 100) / 100})`,
                      transformOrigin: duplexTransformOrigin,
                    }}
                    title="Drag with mouse to align backside artwork directly!"
                  >
                    {/* Floating Mouse Drag Indicator Tag */}
                    <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-purple-950/90 text-purple-200 border border-purple-400 px-3 py-1 rounded-full text-[10px] font-mono font-bold shadow-lg pointer-events-none z-50 flex items-center gap-1.5 backdrop-blur-xs">
                      <span>🖱️ Click &amp; Drag Overlay to Align</span>
                      <span className="text-amber-300">({settings.duplexOffsetX || 0}mm, {settings.duplexOffsetY || 0}mm)</span>
                    </div>

                    {(() => {
                      let backCards = pages[pageIndex + 1];
                      if (settings.globalCardBackUrl) {
                        backCards = backCards.map(c => ({ ...c, imageUrl: c.imageUrl || settings.globalCardBackUrl || null }));
                      }
                      const mirroredBack = getDuplexMirroredCards<CardData>(
                        backCards,
                        columns,
                        rows,
                        settings.sheetOrientation,
                        settings.duplexBinding || 'long-edge'
                      );

                      return mirroredBack.map((card, idx) => (
                        <div key={`light-table-${idx}`} className="w-full h-full border border-purple-400 overflow-hidden flex items-center justify-center bg-purple-200/20 relative">
                          {card.imageUrl ? (
                            <img src={card.imageUrl} alt="Backside" className="w-full h-full object-cover grayscale pointer-events-none" />
                          ) : (
                            <span className="text-[9px] font-bold text-purple-700 font-mono pointer-events-none">BACK SLOT {idx + 1}</span>
                          )}
                        </div>
                      ));
                    })()}
                  </div>
                )}

                {/* Split-Wipe Imposition Inspector (Screen Only preview wiping between Side A & Side B) */}
                {settings.showWipeInspector && pageIndex % 2 === 0 && pages[pageIndex + 1] && (
                  <div 
                    className="absolute inset-0 pointer-events-none z-45 no-print border-r-2 border-indigo-600 shadow-2xl overflow-hidden bg-white"
                    style={{
                      width: `${settings.wipePosition !== undefined ? settings.wipePosition : 50}%`
                    }}
                  >
                    <div 
                      className="grid h-full"
                      style={{
                        gridTemplateColumns: `repeat(${columns}, ${cardDims.width}in)`,
                        gridAutoRows: `${cardDims.height}in`,
                        gap: `${settings.gap}in`,
                        width: 'fit-content',
                      }}
                    >
                      {(() => {
                        let backCards = pages[pageIndex + 1];
                        if (settings.globalCardBackUrl) {
                          backCards = backCards.map(c => ({ ...c, imageUrl: c.imageUrl || settings.globalCardBackUrl || null }));
                        }
                        const mirroredBack = getDuplexMirroredCards<CardData>(
                          backCards,
                          columns,
                          rows,
                          settings.sheetOrientation,
                          settings.duplexBinding || 'long-edge'
                        );

                        return mirroredBack.map((card, idx) => (
                          <div key={`wipe-${idx}`} className="w-full h-full border border-indigo-200 overflow-hidden flex items-center justify-center bg-gray-50">
                            {card.imageUrl ? (
                              <img src={card.imageUrl} alt="Backside" className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-[9px] font-bold text-indigo-700 font-mono">BACK {idx + 1}</span>
                            )}
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                )}
              </div>

              {/* Prepress Job Slug Metadata & Color Strip */}
              {renderPrepressSlug(pageIndex)}

              {/* Cut Line Guides (Corner Marks for the whole block) - Optional Visual Aid */}
               {settings.showCutLines && (
                  <div className="absolute inset-0 pointer-events-none no-print border-[0.5px] border-gray-100 mix-blend-multiply" />
               )}
                  </div>
             </div>
          );
        })()}
      </div>
    );
})}
      
      <div className="no-print text-center space-y-4">
         <p className="text-sm text-gray-500">
          {viewMode === 'single'
            ? `Viewing page ${activePageIndex + 1} of ${pages.length}. Total ${cards.length} items.`
            : `Showing all ${pages.length} pages. Total ${cards.length} items.`
          }
        </p>

        {pages.length > 1 && (
          <div className="flex justify-center gap-4 py-1">
            <button
              type="button"
              disabled={batchExportProgress.active}
              onClick={async () => {
                setBatchExportProgress({ active: true, current: 1, total: pages.length });
                try {
                  for (let i = 0; i < pages.length; i++) {
                    setBatchExportProgress({ active: true, current: i + 1, total: pages.length });
                    await handleExportPagePng(i);
                    await new Promise(r => setTimeout(r, 600)); // delay to avoid standard browser simultaneous download blocks
                  }
                } finally {
                  setBatchExportProgress({ active: false, current: 0, total: 0 });
                }
              }}
              className={`flex items-center gap-2 px-5 py-2.5 font-bold text-xs rounded-xl border shadow-sm transition-all cursor-pointer ${
                batchExportProgress.active
                  ? 'bg-amber-100 text-amber-900 border-amber-300 cursor-wait'
                  : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 active:scale-95 hover:shadow'
              }`}
            >
              {batchExportProgress.active ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
                  <span>Exporting Page {batchExportProgress.current} of {batchExportProgress.total}...</span>
                </>
              ) : (
                <>
                  <Download size={14} />
                  <span>Download All ({pages.length}) Pages as PNG</span>
                </>
              )}
            </button>
          </div>
        )}

        <p className="text-xs text-gray-400">
          Layout is automatically centered. Margins: X: {paddingX.toFixed(2)}", Y: {paddingY.toFixed(2)}"
        </p>

        {/* Interactive Print Settings Guide & Help Sheet */}
        <div className="w-full max-w-4xl mx-auto bg-amber-50 rounded-xl p-5 border border-amber-200 shadow-sm text-left animate-fade-in space-y-4">
          <h4 className="flex items-center gap-2 font-bold text-amber-900 text-sm">
            <svg className="w-4 h-4 text-amber-700 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Critical 1:1 Scale Print Guide (2.5" x 3.5" Exact Sizing)
          </h4>
          
          {isIframe && (
            <div className="bg-white/80 rounded-lg p-3 border border-amber-300 text-xs text-amber-900 font-medium">
              🚨 <span className="font-bold">Important:</span> You are currently viewing the app inside a preview frame. To ensure your printed sheet outputs cards that measure EXACTLY 2.5" x 3.5" (1 to 1 scale) with your ruler, please <a href={window.location.href} target="_blank" rel="noopener noreferrer" className="underline text-indigo-700 font-bold hover:text-indigo-800">open the app in a new tab</a> first and print from there.
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-amber-800 leading-relaxed">
            <div className="space-y-2.5">
              <p className="flex gap-2">
                <span className="font-bold text-amber-950">1. Print Scale:</span> 
                <span>Set your browser's print scale to exactly <span className="underline font-bold font-mono text-amber-950">100%</span> (or "Custom" and enter <span className="font-bold">100</span>). Do NOT use "Fit to Page", "Fit to printable area", or "Fit to paper" as they shrink your cards to fit the borders.</span>
              </p>
              <p className="flex gap-2">
                <span className="font-bold text-amber-950">2. Margins setting:</span> 
                <span>Set browser margins to <span className="underline font-bold font-mono text-amber-950">None</span> (or "Borderless"). Standard margins create border spacing, forcing the browser to scale down your 8.5" x 11" printable sheet.</span>
              </p>
            </div>
            <div className="space-y-2.5">
              <p className="flex gap-2">
                <span className="font-bold text-amber-950">3. Paper Size:</span> 
                <span>Verify that your Printer's Paper option matches your layout selection (<span className="underline font-semibold font-mono">{pageDims.label}</span>).</span>
              </p>
              <p className="flex gap-2">
                <span className="font-bold text-amber-950">4. Background Graphics:</span> 
                <span>Enable <span className="underline font-bold font-mono text-amber-950">Background graphics</span> (under Options or More Settings) so card art and custom frames show up in your printout!</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
