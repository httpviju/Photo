import { LayoutConfig, LayoutId, PhotoCell, PhotoTransform, PrintSettings, LoadedPhoto, CellSlot } from '../types';

export const CANVAS_WIDTH = 1200; // 4 inches @ 300 DPI
export const CANVAS_HEIGHT = 1800; // 6 inches @ 300 DPI
export const DPI = 300;
export const MM_PER_INCH = 25.4;
export const PX_PER_MM = DPI / MM_PER_INCH; // ~11.811 px per mm

export const LAYOUTS: LayoutConfig[] = [
  {
    id: '1-photo',
    name: '1 Photo',
    hindiLabel: '1 फोटो (पूरा 4×6 पेज)',
    description: '1 full sheet photo (4×6 inch / 10×15 cm) — minimal uniform edge margin',
    photoCount: 1,
    cells: [
      {
        x: 16,
        y: 16,
        width: 1168,
        height: 1768,
        label: 'Photo 1 (Full 4×6)',
        physicalMm: { width: 98.9, height: 149.7 },
      },
    ],
  },
  {
    id: 'wallet-2',
    name: 'Wallet (2)',
    hindiLabel: 'वॉलेट - 2 फोटो (1 शीट पर 2 बराबर फोटो)',
    description: '2 exact equal-size Wallet photos on 4×6 sheet (small uniform gap)',
    photoCount: 2,
    cells: [
      {
        x: 16,
        y: 16,
        width: 1168,
        height: 876,
        label: 'Wallet 1 (Top)',
        physicalMm: { width: 98.9, height: 74.2 },
      },
      {
        x: 16,
        y: 908,
        width: 1168,
        height: 876,
        label: 'Wallet 2 (Bottom)',
        physicalMm: { width: 98.9, height: 74.2 },
      },
    ],
  },
  {
    id: '2-photo',
    name: '2 Photo',
    hindiLabel: '2 फोटो (1 शीट पर 2 बराबर फोटो)',
    description: '2 exact equal-size horizontal photos on 4×6 sheet (small uniform gap)',
    photoCount: 2,
    cells: [
      {
        x: 16,
        y: 16,
        width: 1168,
        height: 876,
        label: 'Photo 1 (Top)',
        physicalMm: { width: 98.9, height: 74.2 },
      },
      {
        x: 16,
        y: 908,
        width: 1168,
        height: 876,
        label: 'Photo 2 (Bottom)',
        physicalMm: { width: 98.9, height: 74.2 },
      },
    ],
  },
  {
    id: '4-photo',
    name: '4 Photo',
    hindiLabel: '4 फोटो (2×2 बराबर ग्रिड)',
    description: '4 exact equal-size photos in 2×2 grid (small uniform gap)',
    photoCount: 4,
    cells: [
      { x: 16, y: 16, width: 576, height: 876, label: 'Photo 1 (Top Left)', physicalMm: { width: 48.8, height: 74.2 } },
      { x: 608, y: 16, width: 576, height: 876, label: 'Photo 2 (Top Right)', physicalMm: { width: 48.8, height: 74.2 } },
      { x: 16, y: 908, width: 576, height: 876, label: 'Photo 3 (Bottom Left)', physicalMm: { width: 48.8, height: 74.2 } },
      { x: 608, y: 908, width: 576, height: 876, label: 'Photo 4 (Bottom Right)', physicalMm: { width: 48.8, height: 74.2 } },
    ],
  },
  {
    id: '8-photo',
    name: '8 Photo',
    hindiLabel: '8 फोटो (2×4 बराबर ग्रिड)',
    description: '8 exact equal-size photos in 2×4 grid (small uniform 16px gap)',
    photoCount: 8,
    cells: (() => {
      const cells: PhotoCell[] = [];
      const cols = 2;
      const rows = 4;
      const gap = 16;
      const cellW = (CANVAS_WIDTH - (cols + 1) * gap) / cols; // 576 exact
      const cellH = (CANVAS_HEIGHT - (rows + 1) * gap) / rows; // 430 exact

      let idx = 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          cells.push({
            x: gap + c * (cellW + gap),
            y: gap + r * (cellH + gap),
            width: cellW,
            height: cellH,
            label: `Photo ${idx++}`,
            physicalMm: { width: 48.8, height: 36.4 },
          });
        }
      }
      return cells;
    })(),
  },
  {
    id: '16-photo',
    name: '16 Photo',
    hindiLabel: '16 फोटो (4×4 बराबर मिनी ग्रिड)',
    description: '16 exact equal-size mini photos in 4×4 grid (small uniform 16px gap)',
    photoCount: 16,
    cells: (() => {
      const cells: PhotoCell[] = [];
      const cols = 4;
      const rows = 4;
      const gap = 16;
      const cellW = (CANVAS_WIDTH - (cols + 1) * gap) / cols; // 280 exact
      const cellH = (CANVAS_HEIGHT - (rows + 1) * gap) / rows; // 430 exact

      let idx = 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          cells.push({
            x: gap + c * (cellW + gap),
            y: gap + r * (cellH + gap),
            width: cellW,
            height: cellH,
            label: `P${idx++}`,
            physicalMm: { width: 23.7, height: 36.4 },
          });
        }
      }
      return cells;
    })(),
  },
  {
    id: 'id-35x45-6',
    name: '35 × 45 mm ID (6)',
    hindiLabel: '35×45 mm पासपोर्ट/आईडी (6 फोटो)',
    description: 'Exact 35×45 mm ID / Passport size (6 centered photos, small 24px gap)',
    photoCount: 6,
    isIdPhoto: true,
    cells: [
      // 35mm x 45mm at 300 DPI = 413 x 531 px; symmetric margins & tight 24px gap
      { x: 175, y: 80, width: 413, height: 531, label: 'ID 1', physicalMm: { width: 35, height: 45 } },
      { x: 612, y: 80, width: 413, height: 531, label: 'ID 2', physicalMm: { width: 35, height: 45 } },
      { x: 175, y: 635, width: 413, height: 531, label: 'ID 3', physicalMm: { width: 35, height: 45 } },
      { x: 612, y: 635, width: 413, height: 531, label: 'ID 4', physicalMm: { width: 35, height: 45 } },
      { x: 175, y: 1190, width: 413, height: 531, label: 'ID 5', physicalMm: { width: 35, height: 45 } },
      { x: 612, y: 1190, width: 413, height: 531, label: 'ID 6', physicalMm: { width: 35, height: 45 } },
    ],
  },
  {
    id: 'id-25x36-8',
    name: '25 × 36 mm ID (8)',
    hindiLabel: '25×36 mm स्टैंप/आईडी (8 फोटो)',
    description: 'Exact 25×36 mm Stamp / Small ID (8 centered photos, small 16px/24px gap)',
    photoCount: 8,
    isIdPhoto: true,
    cells: [
      // 25mm x 36mm at 300 DPI = 295 x 425 px; symmetric top/bottom 26px & left/right 293px
      { x: 293, y: 26, width: 295, height: 425, label: 'Stamp 1', physicalMm: { width: 25, height: 36 } },
      { x: 612, y: 26, width: 295, height: 425, label: 'Stamp 2', physicalMm: { width: 25, height: 36 } },
      { x: 293, y: 467, width: 295, height: 425, label: 'Stamp 3', physicalMm: { width: 25, height: 36 } },
      { x: 612, y: 467, width: 295, height: 425, label: 'Stamp 4', physicalMm: { width: 25, height: 36 } },
      { x: 293, y: 908, width: 295, height: 425, label: 'Stamp 5', physicalMm: { width: 25, height: 36 } },
      { x: 612, y: 908, width: 295, height: 425, label: 'Stamp 6', physicalMm: { width: 25, height: 36 } },
      { x: 293, y: 1349, width: 295, height: 425, label: 'Stamp 7', physicalMm: { width: 25, height: 36 } },
      { x: 612, y: 1349, width: 295, height: 425, label: 'Stamp 8', physicalMm: { width: 25, height: 36 } },
    ],
  },
];

/**
 * Helper to get the image and transform for a specific cell index
 */
export function resolveCellImageAndTransform(
  cellIndex: number,
  imageSource: HTMLImageElement | null | LoadedPhoto[],
  transformSource: PhotoTransform | CellSlot[]
): { image: HTMLImageElement | null; transform: PhotoTransform; photoName?: string } {
  const defaultTransform: PhotoTransform = { zoom: 1.0, panX: 0, panY: 0, rotation: 0 };

  if (Array.isArray(imageSource)) {
    const photos = imageSource;
    const slots = Array.isArray(transformSource) ? transformSource : [];
    const slot = slots[cellIndex];

    const currentTransform = slot ? slot.transform : (Array.isArray(transformSource) ? defaultTransform : transformSource);

    if (slot) {
      if (slot.photoId) {
        const found = photos.find((p) => p.id === slot.photoId);
        if (found) {
          return { image: found.image, transform: currentTransform, photoName: found.name };
        }
      }
      // Respect explicitly empty slots (e.g. user reset copies to 0)
      return { image: null, transform: currentTransform };
    }

    // Fallback distribution only when slot array isn't populated yet
    if (photos.length > 0) {
      const defaultPhoto = photos[cellIndex % photos.length] || photos[0];
      return { image: defaultPhoto.image, transform: currentTransform, photoName: defaultPhoto.name };
    }

    return { image: null, transform: currentTransform };
  } else {
    // Single image mode
    const transform = Array.isArray(transformSource)
      ? (transformSource[cellIndex]?.transform || defaultTransform)
      : transformSource;
    return { image: imageSource, transform };
  }
}

/**
 * Draws the high resolution 1200x1800 canvas with all cells, images, borders and cut lines
 */
export function renderCanvas(
  ctx: CanvasRenderingContext2D,
  imageSource: HTMLImageElement | null | LoadedPhoto[],
  layout: LayoutConfig,
  transformSource: PhotoTransform | CellSlot[],
  settings: PrintSettings
) {
  // 1. Clear with Pure White Photo Paper Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // 2. Draw each photo cell
  layout.cells.forEach((cell, index) => {
    const { image, transform } = resolveCellImageAndTransform(index, imageSource, transformSource);
    drawCell(ctx, cell, image, transform, settings, index);
  });

  // 3. Draw cut lines / guide lines if enabled
  if (settings.showCutLines) {
    drawCutGuides(ctx, layout);
  }
}

function drawCell(
  ctx: CanvasRenderingContext2D,
  cell: PhotoCell,
  image: HTMLImageElement | null,
  transform: PhotoTransform,
  settings: PrintSettings,
  cellIndex?: number
) {
  const { x, y, width, height } = cell;

  ctx.save();

  if (image && image.complete && image.naturalWidth > 0) {
    // Clip to cell boundary
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();

    // Calculate source crop & orientation
    const naturalW = image.naturalWidth;
    const naturalH = image.naturalHeight;
    const isRotated90or270 = transform.rotation === 90 || transform.rotation === 270;
    const effectiveImgW = isRotated90or270 ? naturalH : naturalW;
    const effectiveImgH = isRotated90or270 ? naturalW : naturalH;

    const cellAspect = width / height;
    const imgAspect = effectiveImgW / effectiveImgH;

    let drawW: number;
    let drawH: number;

    if (settings.fitMode === 'center-crop') {
      // Fill cell completely without distorting face (Center Crop)
      if (imgAspect > cellAspect) {
        // Image is wider than cell -> match height, crop width
        drawH = height * transform.zoom;
        drawW = drawH * imgAspect;
      } else {
        // Image is taller than cell -> match width, crop height
        drawW = width * transform.zoom;
        drawH = drawW / imgAspect;
      }
    } else {
      // Fit Entire Image inside cell
      if (imgAspect > cellAspect) {
        drawW = width * transform.zoom;
        drawH = drawW / imgAspect;
      } else {
        drawH = height * transform.zoom;
        drawW = drawH * imgAspect;
      }
    }

    // Center coordinates
    const centerX = x + width / 2 + (transform.panX / 100) * width;
    const centerY = y + height / 2 + (transform.panY / 100) * height;

    // Apply rotation & draw
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate((transform.rotation * Math.PI) / 180);

    const actualDrawW = isRotated90or270 ? drawH : drawW;
    const actualDrawH = isRotated90or270 ? drawW : drawH;

    // High quality image smoothing
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(
      image,
      -actualDrawW / 2,
      -actualDrawH / 2,
      actualDrawW,
      actualDrawH
    );
    ctx.restore();
  } else {
    // Empty cell placeholder for preview
    ctx.fillStyle = '#F4F4F6';
    ctx.fillRect(x, y, width, height);

    ctx.strokeStyle = '#D1D5DB';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.strokeRect(x + 2, y + 2, width - 4, height - 4);
    ctx.setLineDash([]);

    // Cell Label
    ctx.fillStyle = '#9CA3AF';
    ctx.font = 'bold 24px "Segoe UI", Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelText = cell.physicalMm
      ? `${cell.label || `Photo ${typeof cellIndex === 'number' ? cellIndex + 1 : ''}`} (${cell.physicalMm.width}×${cell.physicalMm.height} mm)`
      : cell.label || `Slot #${typeof cellIndex === 'number' ? cellIndex + 1 : '1'}`;
    ctx.fillText(labelText, x + width / 2, y + height / 2);
  }

  // Draw border if requested
  if (settings.showBorder) {
    ctx.strokeStyle = settings.borderColor || '#E5E7EB';
    ctx.lineWidth = settings.borderWidthPx || 2;
    ctx.strokeRect(x, y, width, height);
  }

  ctx.restore();
}

function drawCutGuides(ctx: CanvasRenderingContext2D, layout: LayoutConfig) {
  ctx.save();
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 6]);

  for (const cell of layout.cells) {
    const { x, y, width, height } = cell;

    // Short corner cutting ticks (10px) so marks stay cleanly inside 16px gaps
    const tickLen = 10;

    // Top-Left corner
    ctx.beginPath();
    ctx.moveTo(x - tickLen, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y - tickLen);
    ctx.stroke();

    // Top-Right corner
    ctx.beginPath();
    ctx.moveTo(x + width + tickLen, y);
    ctx.lineTo(x + width, y);
    ctx.lineTo(x + width, y - tickLen);
    ctx.stroke();

    // Bottom-Left corner
    ctx.beginPath();
    ctx.moveTo(x - tickLen, y + height);
    ctx.lineTo(x, y + height);
    ctx.lineTo(x, y + height + tickLen);
    ctx.stroke();

    // Bottom-Right corner
    ctx.beginPath();
    ctx.moveTo(x + width + tickLen, y + height);
    ctx.lineTo(x + width, y + height);
    ctx.lineTo(x + width, y + height + tickLen);
    ctx.stroke();
  }

  ctx.restore();
}

