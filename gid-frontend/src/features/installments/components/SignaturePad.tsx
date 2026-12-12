import { useEffect, useRef, type PointerEvent } from 'react';
import { Button } from '@/components/ui';

/** Longueur de tracé (px) en dessous de laquelle un simple point n'est pas une signature. */
const MIN_LENGTH = 80;

/** `onImage` (optionnel) reçoit l'image PNG de la signature (data URL) après chaque trait, ou null une fois effacée. */
export function SignaturePad({ onChange, onImage }: { onChange: (signed: boolean) => void; onImage?: (dataUrl: string | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const length = useRef(0);

  const clear = () => {
    const c = ref.current!;
    const ratio = window.devicePixelRatio || 1;
    c.width = c.clientWidth * ratio; // redimensionner efface le tracé
    c.height = c.clientHeight * ratio;
    const ctx = c.getContext('2d')!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0F172A';
    length.current = 0;
    onChange(false);
    onImage?.(null);
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(clear, []);

  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const stop = () => {
    last.current = null;
    if (onImage && ref.current && length.current >= MIN_LENGTH) onImage(ref.current.toDataURL('image/png'));
  };

  return (
    <div>
      <canvas ref={ref} aria-label="Zone de signature au doigt"
        className="h-40 w-full touch-none rounded-lg border border-dashed border-line-strong bg-white"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = point(e); }}
        onPointerMove={(e) => {
          if (!last.current) return;
          const p = point(e);
          const ctx = e.currentTarget.getContext('2d')!;
          ctx.beginPath(); ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y); ctx.stroke();
          length.current += Math.hypot(p.x - last.current.x, p.y - last.current.y);
          last.current = p;
          if (length.current >= MIN_LENGTH) onChange(true);
        }}
        onPointerUp={stop} onPointerCancel={stop} />
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-xs text-ink-subtle">Signez dans le cadre avec votre doigt.</p>
        <Button variant="secondary" className="!h-11" onClick={clear}>Effacer</Button>
      </div>
    </div>
  );
}
