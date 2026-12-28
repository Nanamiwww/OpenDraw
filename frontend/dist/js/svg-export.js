// Shared by the desktop export pipeline and the headless research API.
import {tr} from './locale-core.js';
import {buildScene} from './render.js';
import {svgDocument} from './svgout.js';
import {svgWithFont,svgSubstitution} from './svg-outline.js';

export const PNG_MAX_SIDE = 12000;

// Target width includes the original 2 pt margin on each side. Preserve the
// scene, aspect ratio and text metrics. outputScale is the physical change;
// scale is the pixel density of *output* points, after the raster limit.
export const MIN_WIDTH_CM = 0.1, MAX_WIDTH_CM = 200;
export function exportGeometry(bbox, opts = {}) {
  if (!bbox) return null;
  const margin = opts.margin ?? 2;
  const naturalW = bbox.x2 - bbox.x1 + 2 * margin;
  const naturalH = bbox.y2 - bbox.y1 + 2 * margin;
  const target = opts.targetWidthCm;
  if (target != null && (!Number.isFinite(target) || target < MIN_WIDTH_CM || target > MAX_WIDTH_CM))
    throw new RangeError(tr('宽度须在 {0} 至 {1} cm 之间。', MIN_WIDTH_CM, MAX_WIDTH_CM));
  const wPt = target == null ? naturalW : target / 2.54 * 72;
  const outputScale = target == null ? 1 : wPt / naturalW;
  const hPt = naturalH * outputScale;
  if (target != null && (!Number.isFinite(hPt) || hPt > 14400 || hPt < 0.03))
    throw new RangeError(tr('按此宽度缩放后高度超出范围，请调整宽度或导出选区。'));
  const dpi = opts.dpi || 600;
  let scale = dpi / 72;
  const capped = wPt * scale > PNG_MAX_SIDE || hPt * scale > PNG_MAX_SIDE;
  if (capped) scale = PNG_MAX_SIDE / Math.max(wPt, hPt);
  return {
    margin, wPt, hPt, wCm: target ?? wPt / 72 * 2.54, hCm: hPt / 72 * 2.54, scale, outputScale,
    pxW: Math.max(1, Math.round(wPt * scale)), pxH: Math.max(1, Math.round(hPt * scale)),
    dpi: scale * 72, requestedDpi: dpi, capped,
  };
}

export function sceneFor(doc, only, opts = {}) {
  return buildScene(doc, { only, mono: opts.mono, stereoGroups:true });
}

export function makeSvg(doc, only, opts = {}) {
  const sc = sceneFor(svgWithFont(doc,opts.svgFont), only, opts);
  if (!sc.bbox) return null;
  const g = exportGeometry(sc.bbox, opts);
  return svgDocument(svgSubstitution(sc.items,opts.svgFont), sc.bbox, { margin:g.margin, outputScale:g.outputScale, background:opts.background || null, title:'OpenDraw', groupObjects:true });
}
