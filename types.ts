export type TemplateType = 'trading-card' | 'pinback-button' | 'large-button';

export type CardFormat = 'standard' | 'japanese-mini' | 'bridge-card' | 'tarot' | 'mini-card' | 'business-card' | 'id-card' | 'cr79-id' | 'cr100-badge' | 'jumbo' | 'square' | 'postcard-4x6' | 'bookmark-2x6' | 'pinback-button' | 'large-button';

export type MarginProfile = 'none' | 'standard' | 'wide';

export type PrintUnits = 'in' | 'mm';

export interface CardData {
  id: string;
  imageUrl: string | null;
  backImageUrl?: string | null;
  title?: string;
  quantity?: number;
  rotation?: number; // 0, 90, 180, 270
  rarity?: 'common' | 'uncommon' | 'rare' | 'secret-rare';
}

export enum PageSize {
  Letter = 'Letter', // 8.5 x 11 in
  A4 = 'A4',          // 8.27 x 11.69 in
  Photo4x6 = 'Photo4x6', // 4 x 6 in
  Legal = 'Legal',    // 8.5 x 14 in
  Tabloid = 'Tabloid', // 11 x 17 in
  SuperB = 'SuperB',   // 13 x 19 in
  CR80 = 'CR80'        // 3.375 x 2.125 in Direct PVC Plastic ID Card
}

export type ImpositionMode = 'sequential' | 'work-and-turn' | 'work-and-tumble' | 'step-and-repeat';

export interface PrintSettings {
  pageSize: PageSize;
  cardFormat?: CardFormat;
  customCardWidth?: number;
  customCardHeight?: number;
  impositionMode?: ImpositionMode;
  printLayoutMode?: 'sheet' | 'single';
  idBadgeHole?: 'none' | 'lanyard-slot' | 'round-hole';
  showMagstripeZone?: boolean;
  magstripePosition?: 'top' | 'bottom';
  showSmartChipZone?: boolean;
  showResinKPanelMask?: boolean;
  fargoColorProfile?: 'none' | 'fargo-dtc4500-ymcko' | 'fargo-dtc4500-clr' | 'fargo-dtc4500-clr-l' | 'fargo-dtc4500-max' | 'fargo-dtc4500-uv' | 'fargo-dtc4500-k-resin' | 'fargo-dtc4500-metallic';
  showFargoUvInspector?: boolean;
  autoFargoPrepressEnabled?: boolean;
  fargoDyeSubDensity?: number; // 100 to 200 (default 140 for deep non-faint print)
  fargoChromaSaturation?: number; // 100 to 200 (default 145 for rich color)
  fargoDyeSubIntensity?: number; // 100 to 200 (default 160% YMC printhead heat)
  fargoResinKHeat?: number; // 100 to 200 (default 150% K-resin panel heat)
  fargoChromaBoost?: number; // 100 to 220 (default 165% saturation gain)
  fargoGammaCorrection?: number; // 0.50 to 1.00 (default 0.75 thermal density gamma)
  autoQualityCalibration?: boolean; // Auto-levels dynamic contrast & saturation on upload
  colorCorrectionMode?: 'none' | 'von-kries-auto' | 'fogra39-cmyk' | 'kodak-dye-sub' | 'prophoto-vivid';
  lutBlendIntensity?: number; // 0 to 100% (default 100)
  jobName?: string;
  showCutLines: boolean;
  showCropMarks: boolean;
  showGutterMarks?: boolean;
  showRegistrationMarks?: boolean;
  showPrepressSlug?: boolean;
  showColorBar?: boolean;
  showPlateBarcode?: boolean;
  showOpticalFiducials?: boolean;
  showGraphtecArms?: boolean;
  showOposBarcode?: boolean;
  fiducialSize?: 5 | 6 | 8; // mm diameter
  cornerStyle?: 'rounded-3.5mm' | 'rounded-5mm' | 'chamfer-45';
  cornerRadiusMm?: number; // mm e.g. 0, 2.5, 3.5, 5.0, 6.0
  showWasteStrippers?: boolean;
  showFoilMaskLayer?: boolean;
  showSpotUvMask?: boolean;
  showDuploChannels?: boolean;
  showDoubleKnifeGutter?: boolean;
  stockProfile?: 'blue-300' | 'black-310' | 'casino-330' | 'artboard-350' | 'pvc-12pt';
  dutchCutMode?: boolean;
  showMagnifier?: boolean;
  showSafeZone?: boolean;
  showCornerRadius?: boolean;
  showCardTitles?: boolean;
  showCmykProofing?: boolean;
  showTacHeatmap?: boolean;
  creepCompensation?: number; // inches horizontal creep shift per signature layer e.g. 0.00 to 0.05
  signatureType?: 'none' | 'folio-4' | 'booklet-8';
  foilEffect?: 'none' | 'rainbow-holo' | 'gold-foil' | 'linen-texture' | 'matte';
  showGripperArrow?: boolean;
  showTopBottomIndicators?: boolean; // Top (Lead Edge) & Bottom (Trail Edge) duplex orientation banners
  showDuplexFlipGuides?: boolean; // Central flip axis guide line & duplex flip orientation stamps
  showDuplexCrosshairs?: boolean; // Center target crosshairs at sheet margins for light-table / manual flip alignment
  showCornerTrackingBadges?: boolean; // 4-corner physical paper location tracking stamps (C1/C2/C3/C4)
  showSlotSequenceOverlay?: boolean;
  autoBleedMirror?: boolean;
  duplexMirror?: boolean;
  duplexBinding?: 'long-edge' | 'short-edge';
  duplexOffsetX?: number; // mm calibration shift on even pages, e.g. -15.0 to +15.0
  duplexOffsetY?: number; // mm calibration shift on even pages, e.g. -15.0 to +15.0
  duplexSkewAngle?: number; // degrees skew angle on even pages, e.g. -3.0 to +3.0
  duplexScaleX?: number; // percent scale X on even pages, e.g. 98.0 to 102.0
  duplexScaleY?: number; // percent scale Y on even pages, e.g. 98.0 to 102.0
  duplexCornerOffsets?: {
    tlX: number; tlY: number;
    trX: number; trY: number;
    blX: number; blY: number;
    brX: number; brY: number;
  };
  duplexPressModel?: string;
  duplexStepSize?: number; // 0.01, 0.05, 0.1, 0.5, 1.0 mm
  duplexTrapezoidSkew?: number; // degrees trapezoidal feed skew
  duplexCreepCaliper?: number; // paper caliper in mm e.g. 0.25mm / 10pt
  duplexFlipAnimation?: boolean; // 3D sheet flip animation
  duplexReferenceOrigin?: 'center' | 'gripper-lead' | 'side-lay' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  duplexSubstrateStock?: 'plain-20lb' | 'plain-24lb' | 'laser-32lb' | 'laser-cover-65lb' | 'laser-cover-80lb';
  duplexCoupledShift?: boolean;
  duplexCalibrationLocked?: boolean; // Preserve a measured printer correction when auto-align is run
  duplexCalibrationSource?: 'nominal' | 'profile' | 'measured';
  duplexCalibrationSavedAt?: string; // ISO timestamp for the last explicit calibration commit
  duplexPrinterName?: string; // Exact LaserJet model, e.g. HP LaserJet Pro M404dn
  duplexPaperTray?: 'auto' | 'tray-1' | 'tray-2' | 'tray-3' | 'manual-feed';
  duplexCalibrationContextKey?: string; // Printer/tray/media/page/orientation/binding fingerprint
  duplexMeasurementSampleCount?: number;
  duplexResidualErrorMm?: number;
  showWipeInspector?: boolean;
  wipePosition?: number; // 0 to 100 percentage
  wipeMode?: 'horizontal' | 'vertical';
  globalCardBackUrl?: string | null;
  showLightTable?: boolean;
  lightTableOpacity?: number; // 20 to 100 percentage (default 50)
  lightTableMode?: 'multiply' | 'difference' | 'xray' | 'anaglyph' | 'blink'; // blend mode
  lightTableBlinkRate?: 1 | 2 | 4; // Hz strobe frequency
  isFlippedPreview?: boolean;
  showRulers?: boolean;
  units?: PrintUnits;
  bleed?: number; // inches, e.g. 0, 0.125, 0.2, 0.25
  bleedColor?: string; // hex or color e.g. '#000000', '#ffffff', '#1e1b4b'
  bleedStyle?: 'solid' | 'mirror'; // solid color vs mirrored edge extension
  gap: number; // inches
  orientation: 'portrait' | 'landscape'; // Card orientation, usually portrait (2.5x3.5)
  sheetOrientation: 'portrait' | 'landscape'; // entire paper orientation
  marginProfile: MarginProfile;
  imageFit?: 'cover' | 'contain';
  cardsPerPage?: 'auto' | 1 | 2 | 3;
}

export interface PreflightItem {
  id: string;
  category: 'imposition' | 'bleed' | 'resolution' | 'safezone' | 'pairing';
  status: 'pass' | 'warning' | 'fail';
  title: string;
  message: string;
}

export interface PreflightReport {
  passed: boolean;
  score: number; // 0 - 100
  items: PreflightItem[];
}
