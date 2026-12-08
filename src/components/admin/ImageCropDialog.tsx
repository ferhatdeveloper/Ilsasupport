import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { ZoomIn, ZoomOut, Move, X } from 'lucide-react';
import { getCmsImagePreset, type CmsImageTarget } from '../../constants/cmsImageAspects';
import {
  clampCrop,
  initialCropForAspect,
  loadImageFromFile,
  renderCroppedImage,
  blobToFile,
  revokeImageObjectUrl,
  type RelativeCrop,
} from '../../utils/cropImage';

const VIEWPORT_MAX_W = 480;
const VIEWPORT_MAX_H = 320;

type Props = {
  open: boolean;
  file: File | null;
  target: CmsImageTarget;
  onClose: () => void;
  onConfirm: (file: File) => void;
};

/**
 * Paylaşılan Dialog kullanılmıyor. Derlenmiş CSS'te `top-[50%]` ve
 * `translate-x-[-50%]` yok; örtü `fixed inset-0` olduğu için panel ekran
 * dışında kalıyor, sayfa siyah perdede kilitleniyordu. Kategori modalı da
 * z-index 50. Bu katman gövdeye portal olur ve her zaman onun üstündedir.
 */
export function ImageCropDialog({ open, file, target, onClose, onConfirm }: Props) {
  const preset = getCmsImagePreset(target);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [crop, setCrop] = useState<RelativeCrop | null>(null);
  const [loadError, setLoadError] = useState('');
  const [processing, setProcessing] = useState(false);
  const [zoom, setZoom] = useState(1);
  const dragCleanup = useRef<(() => void) | null>(null);

  useEffect(() => () => dragCleanup.current?.(), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !processing) onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, processing]);

  useEffect(() => {
    if (!open || !file) {
      setImg(null);
      setCrop(null);
      setLoadError('');
      setZoom(1);
      return;
    }
    let cancelled = false;
    let active: HTMLImageElement | null = null;
    setLoadError('');
    setImg(null);
    setCrop(null);
    loadImageFromFile(file)
      .then((loaded) => {
        if (cancelled) {
          revokeImageObjectUrl(loaded);
          return;
        }
        if (!loaded.naturalWidth || !loaded.naturalHeight) {
          revokeImageObjectUrl(loaded);
          setLoadError('Görsel okunamadı');
          return;
        }
        active = loaded;
        setImg(loaded);
        setCrop(initialCropForAspect(loaded.naturalWidth, loaded.naturalHeight, preset.aspectRatio));
        setZoom(1);
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
      revokeImageObjectUrl(active);
    };
  }, [open, file, preset.aspectRatio]);

  const displayMetrics = useCallback(() => {
    if (!img || !crop) return null;
    const fitScale = Math.min(VIEWPORT_MAX_W / img.naturalWidth, VIEWPORT_MAX_H / img.naturalHeight);
    const scale = fitScale * zoom;
    const dispW = img.naturalWidth * scale;
    const dispH = img.naturalHeight * scale;
    const boxW = crop.width * img.naturalWidth * scale;
    const boxH = crop.height * img.naturalHeight * scale;
    const boxLeft = crop.x * img.naturalWidth * scale;
    const boxTop = crop.y * img.naturalHeight * scale;
    return { scale, dispW, dispH, boxW, boxH, boxLeft, boxTop };
  }, [img, crop, zoom]);

  const metrics = displayMetrics();

  const onPointerDown = (e: ReactPointerEvent) => {
    if (!crop || !metrics) return;
    e.preventDefault();
    e.stopPropagation();
    dragCleanup.current?.();
    const startX = e.clientX;
    const startY = e.clientY;
    const originX = crop.x;
    const originY = crop.y;
    const width = crop.width;
    const height = crop.height;
    const dispW = metrics.dispW;
    const dispH = metrics.dispH;

    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / dispW;
      const dy = (ev.clientY - startY) / dispH;
      setCrop(
        clampCrop({
          x: originX + dx,
          y: originY + dy,
          width,
          height,
        }),
      );
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      dragCleanup.current = null;
    };
    dragCleanup.current = up;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const handleConfirm = async () => {
    if (!img || !crop || !file) return;
    setProcessing(true);
    try {
      const blob = await renderCroppedImage(
        img,
        crop,
        preset.outputWidth,
        preset.outputHeight,
        preset.mimeType,
        preset.quality,
      );
      const out = blobToFile(blob, file.name, preset.mimeType);
      onConfirm(out);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e));
      setProcessing(false);
    }
  };

  if (!open || typeof document === 'undefined') return null;

  const dim = 'rgba(0, 0, 0, 0.55)';

  return createPortal(
    <div
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !processing) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10050,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        background: 'rgba(2, 6, 23, 0.72)',
        pointerEvents: 'auto',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="image-crop-title"
        onMouseDown={(e) => e.stopPropagation()}
        style={{
          width: 'min(36rem, 100%)',
          maxHeight: 'min(90vh, 760px)',
          overflow: 'auto',
          borderRadius: 16,
          border: '1px solid #334155',
          background: '#0f172a',
          color: '#f8fafc',
          padding: 24,
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.45)',
          position: 'relative',
          zIndex: 1,
          pointerEvents: 'auto',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={processing}
          aria-label="Kapat"
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            border: 0,
            background: 'transparent',
            color: '#cbd5e1',
            cursor: 'pointer',
            padding: 4,
          }}
        >
          <X className="w-4 h-4" />
        </button>

        <h2 id="image-crop-title" style={{ margin: '0 32px 8px 0', fontSize: 18, fontWeight: 600 }}>
          Görseli kırp ve boyutlandır
        </h2>
        <p style={{ margin: '0 0 16px', color: '#94a3b8', fontSize: 14 }}>
          {preset.label}: {preset.outputWidth}×{preset.outputHeight} px — {preset.hint}
        </p>

        {loadError ? <p style={{ color: '#f87171', fontSize: 14, marginTop: 0 }}>{loadError}</p> : null}

        {metrics && img ? (
          <div>
            <div
              style={{
                position: 'relative',
                width: metrics.dispW,
                height: metrics.dispH,
                margin: '0 auto',
                overflow: 'hidden',
                borderRadius: 10,
                border: '1px solid #475569',
                background: '#020617',
              }}
            >
              <img
                src={img.src}
                alt=""
                draggable={false}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'fill',
                  pointerEvents: 'none',
                  userSelect: 'none',
                }}
              />
              {metrics.boxTop > 0.5 ? (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: 0,
                    height: metrics.boxTop,
                    background: dim,
                    pointerEvents: 'none',
                  }}
                />
              ) : null}
              {metrics.boxTop + metrics.boxH < metrics.dispH - 0.5 ? (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: metrics.boxTop + metrics.boxH,
                    bottom: 0,
                    background: dim,
                    pointerEvents: 'none',
                  }}
                />
              ) : null}
              {metrics.boxLeft > 0.5 ? (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    width: metrics.boxLeft,
                    top: metrics.boxTop,
                    height: metrics.boxH,
                    background: dim,
                    pointerEvents: 'none',
                  }}
                />
              ) : null}
              {metrics.boxLeft + metrics.boxW < metrics.dispW - 0.5 ? (
                <div
                  style={{
                    position: 'absolute',
                    left: metrics.boxLeft + metrics.boxW,
                    right: 0,
                    top: metrics.boxTop,
                    height: metrics.boxH,
                    background: dim,
                    pointerEvents: 'none',
                  }}
                />
              ) : null}
              <div
                role="presentation"
                onPointerDown={onPointerDown}
                style={{
                  position: 'absolute',
                  left: metrics.boxLeft,
                  top: metrics.boxTop,
                  width: metrics.boxW,
                  height: metrics.boxH,
                  border: '2px solid #c084fc',
                  boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.35)',
                  cursor: 'move',
                  touchAction: 'none',
                }}
              />
            </div>

            <p style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '10px 0 0', color: '#e9d5ff', fontSize: 12 }}>
              <Move className="w-3 h-3" />
              Sürükleyerek konumlandır
            </p>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12, color: '#94a3b8', fontSize: 12 }}>
              <span>Yakınlaştır</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
                aria-label="Uzaklaştır"
                style={iconBtn}
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                style={{ flex: 1, accentColor: '#a855f7' }}
              />
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))}
                aria-label="Yakınlaştır"
                style={iconBtn}
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            <p style={{ margin: '8px 0 0', color: '#64748b', fontSize: 11 }}>
              Çıktı: {preset.outputWidth}×{preset.outputHeight} ({preset.mimeType.replace('image/', '')})
            </p>
          </div>
        ) : !loadError ? (
          <p style={{ color: '#94a3b8', fontSize: 14 }}>Görsel yükleniyor…</p>
        ) : null}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
          <button type="button" onClick={onClose} disabled={processing} style={ghostBtn}>
            İptal
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={processing || !img || !crop}
            style={{
              ...primaryBtn,
              opacity: processing || !img || !crop ? 0.5 : 1,
              cursor: processing || !img || !crop ? 'not-allowed' : 'pointer',
            }}
          >
            {processing ? 'İşleniyor…' : 'Kırp ve yükle'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

const iconBtn: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 32,
  height: 32,
  borderRadius: 8,
  border: '1px solid #334155',
  background: '#1e293b',
  color: '#e2e8f0',
  cursor: 'pointer',
};

const ghostBtn: CSSProperties = {
  padding: '8px 16px',
  borderRadius: 10,
  border: '1px solid #475569',
  background: 'transparent',
  color: '#e2e8f0',
  fontSize: 14,
  cursor: 'pointer',
};

const primaryBtn: CSSProperties = {
  padding: '8px 16px',
  borderRadius: 10,
  border: 0,
  background: '#7e22ce',
  color: '#ffffff',
  fontSize: 14,
  cursor: 'pointer',
};
