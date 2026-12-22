import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
  computeChromaticScales,
  computeLiquidGlassDisplacement,
} from '../utils/liquidGlassMap';

interface LiquidGlassProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  variant?: 'pill' | 'panel';
}

function detectChromiumSvgBackdrop(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /Chrome|Chromium|Edg\//i.test(ua) && !/Firefox|FxiOS/i.test(ua);
}

/**
 * Floating chrome glass surface.
 * shortcut: live SVG backdrop-filter refraction is Chromium-only; Firefox/Safari fall back to frosted blur.
 */
export function LiquidGlass({
  children,
  className = '',
  style,
  variant = 'pill',
}: LiquidGlassProps) {
  const isPill = variant === 'pill';
  const rawId = useId();
  const filterId = `lg-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dims, setDims] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [mapUrl, setMapUrl] = useState<string>('');
  const supportsSvgBackdrop = useMemo(
    () => (isPill ? detectChromiumSvgBackdrop() : false),
    [isPill]
  );

  useEffect(() => {
    if (!isPill || !supportsSvgBackdrop) return;
    const node = containerRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;

    const updateSize = (width: number, height: number) => {
      const nextW = Math.round(width);
      const nextH = Math.round(height);
      setDims((prev) =>
        prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }
      );
    };

    const rect = node.getBoundingClientRect();
    updateSize(rect.width, rect.height);

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const box = entry.borderBoxSize?.[0];
      if (box) {
        updateSize(box.inlineSize, box.blockSize);
      } else {
        const r = node.getBoundingClientRect();
        updateSize(r.width, r.height);
      }
    });

    observer.observe(node);
    return () => observer.disconnect();
  }, [isPill, supportsSvgBackdrop]);

  useEffect(() => {
    if (!isPill || !supportsSvgBackdrop || dims.width <= 0 || dims.height <= 0) {
      setMapUrl('');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = dims.width;
    canvas.height = dims.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const data = computeLiquidGlassDisplacement(dims.width, dims.height);
    if (data.length === 0) return;

    const imageData = ctx.createImageData(dims.width, dims.height);
    imageData.data.set(data);
    ctx.putImageData(imageData, 0, 0);
    setMapUrl(canvas.toDataURL('image/png'));
  }, [isPill, supportsSvgBackdrop, dims.width, dims.height]);

  if (!isPill) {
    return (
      <div className={`glass-surface ${className}`} style={style}>
        {children}
      </div>
    );
  }

  const svgActive = supportsSvgBackdrop && mapUrl !== '' && dims.width > 0 && dims.height > 0;
  const scales = computeChromaticScales(dims.height);
  const activeBackdropStyle: CSSProperties | undefined = svgActive
    ? {
        backdropFilter: `url(#${filterId})`,
        WebkitBackdropFilter: `url(#${filterId})`,
      }
    : undefined;

  return (
    <div
      ref={containerRef}
      className={`glass-surface glass-surface--liquid ${svgActive ? 'is-svg-active' : ''} ${className}`}
      style={style}
    >
      {svgActive && (
        <svg className="liquid-glass-svg" aria-hidden="true">
          <defs>
            <filter
              id={filterId}
              x="0%"
              y="0%"
              width="100%"
              height="100%"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={mapUrl}
                x="0"
                y="0"
                width={dims.width}
                height={dims.height}
                preserveAspectRatio="none"
                result="dispMap"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="dispMap"
                xChannelSelector="R"
                yChannelSelector="G"
                scale={scales.r}
                result="dispR"
              />
              <feColorMatrix
                in="dispR"
                type="matrix"
                values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
                result="red"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="dispMap"
                xChannelSelector="R"
                yChannelSelector="G"
                scale={scales.g}
                result="dispG"
              />
              <feColorMatrix
                in="dispG"
                type="matrix"
                values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
                result="green"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="dispMap"
                xChannelSelector="R"
                yChannelSelector="G"
                scale={scales.b}
                result="dispB"
              />
              <feColorMatrix
                in="dispB"
                type="matrix"
                values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
                result="blue"
              />
              <feBlend in="red" in2="green" mode="screen" result="rg" />
              <feBlend in="rg" in2="blue" mode="screen" result="rgb" />
              <feColorMatrix in="rgb" type="saturate" values="1.22" />
            </filter>
          </defs>
        </svg>
      )}
      <span className="liquid-glass-backdrop" aria-hidden="true" style={activeBackdropStyle} />
      <span className="liquid-glass-rim" aria-hidden="true" />
      {children}
    </div>
  );
}
