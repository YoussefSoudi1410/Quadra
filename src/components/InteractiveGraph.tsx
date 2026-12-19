import { useCallback, useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { Grid3X3, Maximize2, Minus, Plus, RotateCcw, Spline, Layers } from 'lucide-react';
import type { SolvedRun } from '../services/solverAdapter';

interface InteractiveGraphProps {
  run: SolvedRun | null;
  previewFn?: ((x: number) => number) | null;
  previewLabel?: string;
  isDark: boolean;
  showGridDefault?: boolean;
  height?: number;
}

interface Viewport {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

function niceStep(range: number, targetTicks = 8): number {
  const rough = range / targetTicks;
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(rough, 1e-12))));
  const norm = rough / pow;
  if (norm < 1.5) return 1 * pow;
  if (norm < 3) return 2 * pow;
  if (norm < 7) return 5 * pow;
  return 10 * pow;
}

function formatTick(val: number): string {
  if (Math.abs(val) < 1e-10) return '0';
  if (Math.abs(val) >= 1e5 || Math.abs(val) < 1e-3) return val.toExponential(1);
  return Number(val.toPrecision(4)).toString();
}

function computeInitialViewport(
  run: SolvedRun | null,
  previewFn?: ((x: number) => number) | null
): Viewport {
  if (!run) {
    return { xMin: -5, xMax: 5, yMin: -4, yMax: 4 };
  }

  const xs: number[] = [];
  const ys: number[] = [];
  const { method, result, params, plotFn, plotExactFn } = run;

  if (method.category === 'ode') {
    const rXs = result.extra.xs ?? [];
    const rYs = result.extra.ys ?? [];
    xs.push(...rXs);
    ys.push(...rYs);
    if (plotExactFn && rXs.length >= 2) {
      const a = rXs[0];
      const b = rXs[rXs.length - 1];
      for (let i = 0; i <= 60; i++) {
        const x = a + ((b - a) * i) / 60;
        try {
          const y = plotExactFn(x);
          if (Number.isFinite(y)) ys.push(y);
        } catch {
          // skip
        }
      }
    }
  } else if (method.category === 'interpolation') {
    const rXs = result.extra.xs ?? [];
    const rYs = result.extra.ys ?? [];
    xs.push(...rXs);
    ys.push(...rYs);
    if (params.xEval && params.xEval.trim()) {
      const xe = Number(params.xEval);
      if (Number.isFinite(xe)) xs.push(xe);
    }
    if (result.value !== null && Number.isFinite(result.value)) ys.push(result.value);
    if (plotFn && xs.length >= 2) {
      const lo = Math.min(...xs);
      const hi = Math.max(...xs);
      for (let i = 0; i <= 60; i++) {
        const x = lo + ((hi - lo) * i) / 60;
        try {
          const y = plotFn(x);
          if (Number.isFinite(y) && Math.abs(y) < 1e6) ys.push(y);
        } catch {
          // skip
        }
      }
    }
  } else if (method.category === 'integration') {
    const steps = result.steps;
    if (steps.length > 0) {
      for (const s of steps) {
        if (typeof s.x === 'number' && Number.isFinite(s.x)) xs.push(s.x);
        if (typeof s['f(x)'] === 'number' && Number.isFinite(s['f(x)'])) ys.push(s['f(x)']);
      }
      ys.push(0);
    }
  } else {
    // Root finding
    for (const s of result.steps) {
      for (const k of ['a', 'b', 'c', 'x', 'x0', 'x1', 'x2', 'x_new', 'g(x)']) {
        const v = s[k];
        if (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e4) {
          xs.push(v);
        }
      }
      for (const k of ['f(a)', 'f(b)', 'f(c)', 'f(x)', 'f(x0)', 'f(x1)', 'g(x)']) {
        const v = s[k];
        if (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e4) {
          ys.push(v);
        }
      }
    }
    if (result.value !== null && Number.isFinite(result.value) && Math.abs(result.value) < 1e4) {
      xs.push(result.value);
      ys.push(0);
      if (method.id === 'fixed_point') ys.push(result.value);
    }
    if (xs.length === 0 && previewFn) {
      return { xMin: -5, xMax: 5, yMin: -4, yMax: 4 };
    }
  }

  if (xs.length === 0) return { xMin: -5, xMax: 5, yMin: -4, yMax: 4 };

  let xMin = Math.min(...xs);
  let xMax = Math.max(...xs);
  let yMin = ys.length > 0 ? Math.min(...ys) : -4;
  let yMax = ys.length > 0 ? Math.max(...ys) : 4;

  const xSpan = Math.max(xMax - xMin, 1);
  const ySpan = Math.max(yMax - yMin, 1);
  xMin -= xSpan * 0.18;
  xMax += xSpan * 0.18;
  yMin -= ySpan * 0.2;
  yMax += ySpan * 0.2;

  if (method.category === 'root_finding') {
    if (yMin > -0.5) yMin = -0.5 - ySpan * 0.1;
    if (yMax < 0.5) yMax = 0.5 + ySpan * 0.1;
  }

  if (method.id === 'fixed_point') {
    const lo = Math.min(xMin, yMin);
    const hi = Math.max(xMax, yMax);
    return { xMin: lo, xMax: hi, yMin: lo, yMax: hi };
  }

  // Ensure finite bounds
  if (!Number.isFinite(xMin) || !Number.isFinite(xMax) || !Number.isFinite(yMin) || !Number.isFinite(yMax)) {
    return { xMin: -5, xMax: 5, yMin: -4, yMax: 4 };
  }

  return { xMin, xMax, yMin, yMax };
}

export const InteractiveGraph = forwardRef<HTMLCanvasElement, InteractiveGraphProps>(
  function InteractiveGraph(
    { run, previewFn, previewLabel, isDark, showGridDefault = true, height = 390 },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [viewport, setViewport] = useState<Viewport>(() =>
      computeInitialViewport(run, previewFn)
    );
    const [showGrid, setShowGrid] = useState(showGridDefault);
    const [showIterations, setShowIterations] = useState(true);
    const [showOverlays, setShowOverlays] = useState(true);
    const [isDragging, setIsDragging] = useState(false);
    const dragStartRef = useRef<{ x: number; y: number; vp: Viewport } | null>(null);
    const [hover, setHover] = useState<{
      px: number;
      py: number;
      wx: number;
      wy: number;
      fx: number | null;
    } | null>(null);
    const [canvasSize, setCanvasSize] = useState({ width: 720, height });

    useImperativeHandle(ref, () => canvasRef.current as HTMLCanvasElement);

    useEffect(() => {
      setViewport(computeInitialViewport(run, previewFn));
    }, [run, previewFn]);

    useEffect(() => {
      setShowGrid(showGridDefault);
    }, [showGridDefault]);

    // Track container width responsively
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;
      const updateSize = () => {
        const rect = container.getBoundingClientRect();
        if (rect.width > 0) {
          setCanvasSize({ width: Math.floor(rect.width), height });
        }
      };
      updateSize();
      const observer = new ResizeObserver(updateSize);
      observer.observe(container);
      return () => observer.disconnect();
    }, [height]);

    const toPxX = useCallback(
      (x: number) => ((x - viewport.xMin) / (viewport.xMax - viewport.xMin)) * canvasSize.width,
      [viewport, canvasSize.width]
    );
    const toPxY = useCallback(
      (y: number) =>
        canvasSize.height -
        ((y - viewport.yMin) / (viewport.yMax - viewport.yMin)) * canvasSize.height,
      [viewport, canvasSize.height]
    );
    const toWorldX = useCallback(
      (px: number) => viewport.xMin + (px / canvasSize.width) * (viewport.xMax - viewport.xMin),
      [viewport, canvasSize.width]
    );
    const toWorldY = useCallback(
      (py: number) =>
        viewport.yMin +
        ((canvasSize.height - py) / canvasSize.height) * (viewport.yMax - viewport.yMin),
      [viewport, canvasSize.height]
    );

    // Main render pass
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const W = canvasSize.width;
      const H = canvasSize.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const colors = isDark
        ? {
            bg: '#0E1320',
            grid: 'rgba(148, 163, 184, 0.11)',
            axis: 'rgba(203, 213, 225, 0.42)',
            tick: '#94A3B8',
            curve: '#60A5FA',
            curve2: '#34D399',
            accent: '#F59E0B',
            root: '#34D399',
            rootStroke: '#0E1320',
            fill13: 'rgba(16, 185, 129, 0.18)',
            fill38: 'rgba(245, 158, 11, 0.2)',
            fillTrap: 'rgba(59, 130, 246, 0.16)',
            bracket: 'rgba(59, 130, 246, 0.12)',
            bracketEdge: 'rgba(96, 165, 250, 0.5)',
            crosshair: 'rgba(148, 163, 184, 0.35)',
          }
        : {
            bg: '#FFFFFF',
            grid: 'rgba(15, 23, 42, 0.065)',
            axis: 'rgba(15, 23, 42, 0.38)',
            tick: '#64748B',
            curve: '#2563EB',
            curve2: '#059669',
            accent: '#D97706',
            root: '#059669',
            rootStroke: '#FFFFFF',
            fill13: 'rgba(5, 150, 105, 0.15)',
            fill38: 'rgba(217, 119, 6, 0.16)',
            fillTrap: 'rgba(37, 99, 235, 0.12)',
            bracket: 'rgba(37, 99, 235, 0.08)',
            bracketEdge: 'rgba(37, 99, 235, 0.45)',
            crosshair: 'rgba(71, 85, 105, 0.3)',
          };

      ctx.fillStyle = colors.bg;
      ctx.fillRect(0, 0, W, H);

      const xStep = niceStep(viewport.xMax - viewport.xMin, Math.max(5, Math.floor(W / 95)));
      const yStep = niceStep(viewport.yMax - viewport.yMin, Math.max(4, Math.floor(H / 65)));

      // Grid lines
      if (showGrid) {
        ctx.strokeStyle = colors.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const xStart = Math.ceil(viewport.xMin / xStep) * xStep;
        for (let x = xStart; x <= viewport.xMax; x += xStep) {
          const px = Math.round(toPxX(x)) + 0.5;
          ctx.moveTo(px, 0);
          ctx.lineTo(px, H);
        }
        const yStart = Math.ceil(viewport.yMin / yStep) * yStep;
        for (let y = yStart; y <= viewport.yMax; y += yStep) {
          const py = Math.round(toPxY(y)) + 0.5;
          ctx.moveTo(0, py);
          ctx.lineTo(W, py);
        }
        ctx.stroke();
      }

      // Main axes
      const axisY = toPxY(0);
      const axisX = toPxX(0);
      ctx.strokeStyle = colors.axis;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (axisY >= 0 && axisY <= H) {
        ctx.moveTo(0, Math.round(axisY) + 0.5);
        ctx.lineTo(W, Math.round(axisY) + 0.5);
      }
      if (axisX >= 0 && axisX <= W) {
        ctx.moveTo(Math.round(axisX) + 0.5, 0);
        ctx.lineTo(Math.round(axisX) + 0.5, H);
      }
      ctx.stroke();

      // Axis tick labels
      ctx.font = '11px "IBM Plex Mono", monospace';
      ctx.fillStyle = colors.tick;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const xStart = Math.ceil(viewport.xMin / xStep) * xStep;
      const xLabelY = Math.min(Math.max(axisY + 5, 6), H - 18);
      for (let x = xStart; x <= viewport.xMax; x += xStep) {
        if (Math.abs(x) < xStep * 1e-6 && axisX >= 20 && axisX <= W - 20) continue;
        const px = toPxX(x);
        if (px < 18 || px > W - 18) continue;
        ctx.fillText(formatTick(x), px, xLabelY);
      }
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const yStart = Math.ceil(viewport.yMin / yStep) * yStep;
      const yLabelX = Math.min(Math.max(axisX - 6, 46), W - 6);
      for (let y = yStart; y <= viewport.yMax; y += yStep) {
        if (Math.abs(y) < yStep * 1e-6 && axisY >= 14 && axisY <= H - 14) continue;
        const py = toPxY(y);
        if (py < 12 || py > H - 12) continue;
        ctx.fillText(formatTick(y), yLabelX, py);
      }

      const activeFn = run?.plotFn ?? previewFn ?? null;

      // ---------- INTEGRATION AREA OVERLAYS ----------
      if (run && run.method.category === 'integration' && showOverlays && activeFn) {
        const steps = run.result.steps;
        const parts = run.result.extra.parts ?? [];

        if (run.method.id === 'trapezoidal' && steps.length >= 2) {
          for (let i = 0; i < steps.length - 1; i++) {
            const x0 = Number(steps[i].x);
            const y0 = Number(steps[i]['f(x)']);
            const x1 = Number(steps[i + 1].x);
            const y1 = Number(steps[i + 1]['f(x)']);
            if (![x0, y0, x1, y1].every(Number.isFinite)) continue;
            ctx.fillStyle = colors.fillTrap;
            ctx.strokeStyle = colors.curve;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(toPxX(x0), toPxY(0));
            ctx.lineTo(toPxX(x0), toPxY(y0));
            ctx.lineTo(toPxX(x1), toPxY(y1));
            ctx.lineTo(toPxX(x1), toPxY(0));
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        } else if (parts.length > 0) {
          for (const part of parts) {
            ctx.fillStyle = part.rule === '3/8' ? colors.fill38 : colors.fill13;
            ctx.beginPath();
            const samples = Math.max(24, part.n * 12);
            ctx.moveTo(toPxX(part.from), toPxY(0));
            for (let s = 0; s <= samples; s++) {
              const x = part.from + ((part.to - part.from) * s) / samples;
              try {
                const y = activeFn(x);
                if (Number.isFinite(y)) ctx.lineTo(toPxX(x), toPxY(y));
              } catch {
                // skip
              }
            }
            ctx.lineTo(toPxX(part.to), toPxY(0));
            ctx.closePath();
            ctx.fill();
          }
          // Draw vertical node dividers (cap at 120 lines so large n stays clean)
          if (steps.length <= 120) {
            ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.3)' : 'rgba(15,23,42,0.18)';
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            for (const s of steps) {
              const x = Number(s.x);
              const y = Number(s['f(x)']);
              if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
              ctx.moveTo(toPxX(x), toPxY(0));
              ctx.lineTo(toPxX(x), toPxY(y));
            }
            ctx.stroke();
            ctx.setLineDash([]);
          }
        } else if (steps.length >= 2) {
          const a = Number(steps[0].x);
          const b = Number(steps[steps.length - 1].x);
          ctx.fillStyle = run.method.id === 'simpson_38' ? colors.fill38 : colors.fill13;
          ctx.beginPath();
          ctx.moveTo(toPxX(a), toPxY(0));
          for (let s = 0; s <= 120; s++) {
            const x = a + ((b - a) * s) / 120;
            try {
              const y = activeFn(x);
              if (Number.isFinite(y)) ctx.lineTo(toPxX(x), toPxY(y));
            } catch {
              // skip
            }
          }
          ctx.lineTo(toPxX(b), toPxY(0));
          ctx.closePath();
          ctx.fill();
        }
      }

      // ---------- BISECTION BRACKET OVERLAYS ----------
      if (run && run.method.id === 'bisection' && showOverlays) {
        const shownSteps = run.result.steps.slice(0, 12);
        shownSteps.forEach((s, idx) => {
          const a = Number(s.a);
          const b = Number(s.b);
          if (!Number.isFinite(a) || !Number.isFinite(b)) return;
          const x1 = toPxX(a);
          const x2 = toPxX(b);
          ctx.fillStyle = idx === shownSteps.length - 1
            ? (isDark ? 'rgba(52, 211, 153, 0.14)' : 'rgba(5, 150, 105, 0.12)')
            : colors.bracket;
          ctx.fillRect(x1, 0, x2 - x1, H);
          if (idx === 0 || idx === shownSteps.length - 1) {
            ctx.strokeStyle = colors.bracketEdge;
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(x1, 0);
            ctx.lineTo(x1, H);
            ctx.moveTo(x2, 0);
            ctx.lineTo(x2, H);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        });
      }

      // ---------- FIXED-POINT y = x LINE ----------
      if (run && run.method.id === 'fixed_point') {
        ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.48)' : 'rgba(100,116,139,0.5)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(toPxX(viewport.xMin), toPxY(viewport.xMin));
        ctx.lineTo(toPxX(viewport.xMax), toPxY(viewport.xMax));
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // ---------- PRIMARY FUNCTION CURVE ----------
      if (activeFn) {
        ctx.strokeStyle = colors.curve;
        ctx.lineWidth = 2.2;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        let penDown = false;
        let prevY: number | null = null;
        const samples = Math.min(800, Math.max(400, W));
        for (let i = 0; i <= samples; i++) {
          const px = (i / samples) * W;
          const x = toWorldX(px);
          try {
            const y = activeFn(x);
            if (!Number.isFinite(y) || Math.abs(y) > 1e8) {
              penDown = false;
              prevY = null;
              continue;
            }
            const py = toPxY(y);
            // Break path across vertical asymptotes
            if (prevY !== null && Math.abs(py - prevY) > H * 1.6) {
              penDown = false;
            }
            if (!penDown) {
              ctx.moveTo(px, py);
              penDown = true;
            } else {
              ctx.lineTo(px, py);
            }
            prevY = py;
          } catch {
            penDown = false;
            prevY = null;
          }
        }
        ctx.stroke();
      }

      // ---------- NEWTON-RAPHSON TANGENTS ----------
      if (run && run.method.id === 'newton_raphson' && showOverlays) {
        const steps = run.result.steps.slice(0, 10);
        steps.forEach((s) => {
          const x = Number(s.x);
          const fx = Number(s['f(x)']);
          const xNew = Number(s.x_new);
          if (![x, fx, xNew].every(Number.isFinite)) return;
          // vertical guide
          ctx.strokeStyle = isDark ? 'rgba(245, 158, 11, 0.35)' : 'rgba(217, 119, 6, 0.35)';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(toPxX(x), toPxY(0));
          ctx.lineTo(toPxX(x), toPxY(fx));
          ctx.stroke();
          ctx.setLineDash([]);
          // tangent line
          ctx.strokeStyle = colors.accent;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(toPxX(x), toPxY(fx));
          ctx.lineTo(toPxX(xNew), toPxY(0));
          ctx.stroke();
        });
      }

      // ---------- SECANT CHORDS ----------
      if (run && run.method.id === 'secant' && showOverlays) {
        const steps = run.result.steps.slice(0, 8);
        steps.forEach((s) => {
          const x0 = Number(s.x0);
          const f0 = Number(s['f(x0)']);
          const x1 = Number(s.x1);
          const f1 = Number(s['f(x1)']);
          const x2 = Number(s.x2);
          if (![x0, f0, x1, f1, x2].every(Number.isFinite)) return;
          ctx.strokeStyle = colors.accent;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(toPxX(x0), toPxY(f0));
          ctx.lineTo(toPxX(x1), toPxY(f1));
          ctx.lineTo(toPxX(x2), toPxY(0));
          ctx.stroke();
        });
      }

      // ---------- FIXED-POINT COBWEB ----------
      if (run && run.method.id === 'fixed_point' && showOverlays) {
        const steps = run.result.steps.slice(0, 25);
        if (steps.length > 0) {
          ctx.strokeStyle = colors.accent;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          const startX = Number(steps[0].x);
          ctx.moveTo(toPxX(startX), toPxY(0));
          for (const s of steps) {
            const x = Number(s.x);
            const gx = Number(s['g(x)']);
            if (!Number.isFinite(x) || !Number.isFinite(gx) || Math.abs(gx) > 1e6) break;
            ctx.lineTo(toPxX(x), toPxY(gx));
            ctx.lineTo(toPxX(gx), toPxY(gx));
          }
          ctx.stroke();
        }
      }

      // ---------- ODE SOLUTION & EXACT CURVE ----------
      if (run && run.method.category === 'ode') {
        const rXs = run.result.extra.xs ?? [];
        const rYs = run.result.extra.ys ?? [];
        if (run.plotExactFn && rXs.length >= 2) {
          const a = rXs[0];
          const b = rXs[rXs.length - 1];
          ctx.strokeStyle = colors.curve2;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          let down = false;
          for (let i = 0; i <= 240; i++) {
            const x = a + ((b - a) * i) / 240;
            try {
              const y = run.plotExactFn(x);
              if (!Number.isFinite(y)) {
                down = false;
                continue;
              }
              if (!down) {
                ctx.moveTo(toPxX(x), toPxY(y));
                down = true;
              } else {
                ctx.lineTo(toPxX(x), toPxY(y));
              }
            } catch {
              down = false;
            }
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }
        if (rXs.length >= 2) {
          ctx.strokeStyle = colors.curve;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          rXs.forEach((x, idx) => {
            const px = toPxX(x);
            const py = toPxY(rYs[idx]);
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();
        }
        if (showIterations && rXs.length <= 80) {
          rXs.forEach((x, idx) => {
            const isLast = idx === rXs.length - 1;
            ctx.beginPath();
            ctx.arc(toPxX(x), toPxY(rYs[idx]), isLast ? 5.5 : 3.4, 0, Math.PI * 2);
            ctx.fillStyle = isLast ? colors.root : colors.curve;
            ctx.fill();
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = colors.rootStroke;
            ctx.stroke();
          });
        }
      }

      // ---------- ITERATION POINTS & ROOT MARKER ----------
      if (run && showIterations) {
        if (run.method.category === 'integration' && run.result.steps.length <= 80) {
          for (const s of run.result.steps) {
            const x = Number(s.x);
            const y = Number(s['f(x)']);
            if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
            ctx.beginPath();
            ctx.arc(toPxX(x), toPxY(y), 3.2, 0, Math.PI * 2);
            ctx.fillStyle = s.rule === '3/8' ? colors.accent : colors.curve2;
            ctx.fill();
            ctx.lineWidth = 1.4;
            ctx.strokeStyle = colors.rootStroke;
            ctx.stroke();
          }
        }

        if (run.method.category === 'interpolation') {
          const rXs = run.result.extra.xs ?? [];
          const rYs = run.result.extra.ys ?? [];
          rXs.forEach((x, idx) => {
            ctx.beginPath();
            ctx.arc(toPxX(x), toPxY(rYs[idx]), 5, 0, Math.PI * 2);
            ctx.fillStyle = colors.curve;
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = colors.rootStroke;
            ctx.stroke();
          });
          if (
            typeof run.result.extra.xEval === 'number' &&
            run.result.value !== null &&
            Number.isFinite(run.result.value)
          ) {
            const px = toPxX(run.result.extra.xEval);
            const py = toPxY(run.result.value);
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = colors.root;
            ctx.strokeStyle = colors.rootStroke;
            ctx.lineWidth = 2;
            ctx.fillRect(-5.5, -5.5, 11, 11);
            ctx.strokeRect(-5.5, -5.5, 11, 11);
            ctx.restore();
          }
        }

        if (run.method.category === 'root_finding') {
          run.result.steps.slice(0, 30).forEach((s) => {
            let mx: number | null = null;
            let my = 0;
            if (run.method.id === 'bisection') mx = Number(s.c);
            else if (run.method.id === 'newton_raphson') {
              mx = Number(s.x);
              my = Number(s['f(x)']);
            } else if (run.method.id === 'secant') {
              mx = Number(s.x1);
              my = Number(s['f(x1)']);
            } else if (run.method.id === 'fixed_point') {
              mx = Number(s.x);
              my = Number(s['g(x)']);
            }
            if (mx === null || !Number.isFinite(mx) || !Number.isFinite(my)) return;
            ctx.beginPath();
            ctx.arc(toPxX(mx), toPxY(my), 3.3, 0, Math.PI * 2);
            ctx.fillStyle = colors.accent;
            ctx.fill();
          });

          if (run.result.value !== null && Number.isFinite(run.result.value)) {
            const rx = run.result.value;
            const ry = run.method.id === 'fixed_point' ? rx : 0;
            const px = toPxX(rx);
            const py = toPxY(ry);
            ctx.beginPath();
            ctx.arc(px, py, 6.2, 0, Math.PI * 2);
            ctx.fillStyle = colors.root;
            ctx.fill();
            ctx.lineWidth = 2.2;
            ctx.strokeStyle = colors.rootStroke;
            ctx.stroke();

            // Root coordinate label
            const label = `${run.method.id === 'fixed_point' ? 'x*' : 'root'} ≈ ${Number(rx.toFixed(5))}`;
            ctx.font = '600 11px "IBM Plex Mono", monospace';
            const tw = ctx.measureText(label).width;
            const lx = Math.min(Math.max(px - tw / 2, 8), W - tw - 16);
            const ly = py > 34 ? py - 26 : py + 12;
            ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.94)';
            ctx.strokeStyle = colors.root;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(lx, ly, tw + 12, 20, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = colors.root;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, lx + 6, ly + 10);
          }
        }
      }

      // ---------- INTERACTIVE CROSSHAIR ----------
      if (hover) {
        ctx.strokeStyle = colors.crosshair;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(hover.px, 0);
        ctx.lineTo(hover.px, H);
        ctx.moveTo(0, hover.py);
        ctx.lineTo(W, hover.py);
        ctx.stroke();
        ctx.setLineDash([]);

        if (hover.fx !== null && Number.isFinite(hover.fx)) {
          const fy = toPxY(hover.fx);
          if (fy >= 0 && fy <= H) {
            ctx.beginPath();
            ctx.arc(hover.px, fy, 4, 0, Math.PI * 2);
            ctx.fillStyle = colors.curve;
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = colors.rootStroke;
            ctx.stroke();
          }
        }
      }
    }, [run, previewFn, viewport, canvasSize, isDark, showGrid, showIterations, showOverlays, hover, toPxX, toPxY, toWorldX]);

    const zoomBy = (factor: number, centerXRatio = 0.5, centerYRatio = 0.5) => {
      setViewport((vp) => {
        const cx = vp.xMin + (vp.xMax - vp.xMin) * centerXRatio;
        const cy = vp.yMin + (vp.yMax - vp.yMin) * (1 - centerYRatio);
        const halfW = ((vp.xMax - vp.xMin) * factor) / 2;
        const halfH = ((vp.yMax - vp.yMin) * factor) / 2;
        if (halfW < 1e-9 || halfW > 1e8 || halfH < 1e-9 || halfH > 1e8) return vp;
        return { xMin: cx - halfW, xMax: cx + halfW, yMin: cy - halfH, yMax: cy + halfH };
      });
    };

    const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;
      zoomBy(e.deltaY > 0 ? 1.18 : 0.85, rx, ry);
    };

    const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
    const pinchRef = useRef<{ dist: number; vp: Viewport; cxRatio: number; cyRatio: number } | null>(null);

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        const rect = e.currentTarget.getBoundingClientRect();
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const mx = (pts[0].x + pts[1].x) / 2;
        const my = (pts[0].y + pts[1].y) / 2;
        pinchRef.current = {
          dist: Math.max(dist, 10),
          vp: viewport,
          cxRatio: (mx - rect.left) / rect.width,
          cyRatio: (my - rect.top) / rect.height,
        };
        setIsDragging(false);
        dragStartRef.current = null;
        return;
      }

      setIsDragging(true);
      dragStartRef.current = { x: e.clientX, y: e.clientY, vp: viewport };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (activePointersRef.current.size === 2 && pinchRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const scale = pinchRef.current.dist / Math.max(dist, 10);
        const vp = pinchRef.current.vp;
        const cx = vp.xMin + (vp.xMax - vp.xMin) * pinchRef.current.cxRatio;
        const cy = vp.yMin + (vp.yMax - vp.yMin) * (1 - pinchRef.current.cyRatio);
        const halfW = ((vp.xMax - vp.xMin) * scale) / 2;
        const halfH = ((vp.yMax - vp.yMin) * scale) / 2;
        if (halfW >= 1e-9 && halfW <= 1e8 && halfH >= 1e-9 && halfH <= 1e8) {
          setViewport({
            xMin: cx - halfW,
            xMax: cx + halfW,
            yMin: cy - halfH,
            yMax: cy + halfH,
          });
        }
        return;
      }

      if (isDragging && dragStartRef.current) {
        const dx = e.clientX - dragStartRef.current.x;
        const dy = e.clientY - dragStartRef.current.y;
        const vp = dragStartRef.current.vp;
        const wxShift = (dx / rect.width) * (vp.xMax - vp.xMin);
        const wyShift = (dy / rect.height) * (vp.yMax - vp.yMin);
        setViewport({
          xMin: vp.xMin - wxShift,
          xMax: vp.xMax - wxShift,
          yMin: vp.yMin + wyShift,
          yMax: vp.yMax + wyShift,
        });
        return;
      }

      const wx = toWorldX(px);
      const wy = toWorldY(py);
      const fn = run?.plotFn ?? previewFn ?? null;
      let fx: number | null = null;
      if (fn) {
        try {
          const val = fn(wx);
          if (Number.isFinite(val)) fx = val;
        } catch {
          fx = null;
        }
      }
      setHover({ px, py, wx, wy, fx });
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchRef.current = null;
      }
      if (activePointersRef.current.size === 0) {
        setIsDragging(false);
        dragStartRef.current = null;
      }
    };

    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1320] overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111622]">
          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 min-w-0">
            <span className="font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
              {run ? `${run.method.shortName} Plot` : previewLabel || 'Function Plot'}
            </span>
            {hover && (
              <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 truncate">
                x: {hover.wx.toFixed(3)} · y: {hover.wy.toFixed(3)}
                {hover.fx !== null ? ` · f(x): ${hover.fx.toFixed(4)}` : ''}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              title="Toggle grid"
              className={`p-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                showGrid
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                  : 'text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowIterations((v) => !v)}
              title="Toggle iteration markers"
              className={`p-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                showIterations
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                  : 'text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800'
              }`}
            >
              <Spline className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowOverlays((v) => !v)}
              title="Toggle tangents / intervals / shaded regions"
              className={`p-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                showOverlays
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                  : 'text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1" />
            <button
              type="button"
              onClick={() => zoomBy(0.75)}
              title="Zoom in"
              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => zoomBy(1.33)}
              title="Zoom out"
              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport(computeInitialViewport(run, previewFn))}
              title="Reset view"
              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Canvas Stage */}
        <div ref={containerRef} className="relative w-full select-none">
          <canvas
            ref={canvasRef}
            style={{ width: '100%', height: `${height}px` }}
            className={`block touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-crosshair'}`}
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => {
              if (activePointersRef.current.size === 0) {
                setHover(null);
                setIsDragging(false);
                dragStartRef.current = null;
              }
            }}
          />
          {!run && !previewFn && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 text-xs gap-1.5">
              <Maximize2 className="w-4 h-4 opacity-70" />
              <span>Run a calculation or enter a valid equation to plot</span>
            </div>
          )}
        </div>

        {/* Subtle Legend Strip */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3.5 py-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-0.5 bg-blue-600 dark:bg-blue-400 rounded-full" />
            {run?.method.category === 'ode'
              ? 'Numerical y(x)'
              : run?.method.category === 'interpolation'
                ? 'Interpolating P(x)'
                : run?.method.id === 'fixed_point'
                  ? 'g(x)'
                  : 'f(x)'}
          </span>
          {run?.method.id === 'fixed_point' && (
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-0 border-t border-dashed border-slate-500" />
              y = x
            </span>
          )}
          {run?.plotExactFn && (
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-0 border-t-2 border-dashed border-emerald-600 dark:border-emerald-400" />
              Exact y(x)
            </span>
          )}
          {run && ['newton_raphson', 'secant', 'fixed_point'].includes(run.method.id) && (
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 bg-amber-600 dark:bg-amber-400 rounded-full" />
              {run.method.id === 'newton_raphson'
                ? 'Tangents'
                : run.method.id === 'secant'
                  ? 'Secant chords'
                  : 'Cobweb path'}
            </span>
          )}
          {run?.method.category === 'integration' && (
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-sm bg-emerald-500/30" />
              {run.method.id === 'simpson_38'
                ? 'Simpson 3/8 area'
                : run.method.id === 'trapezoidal'
                  ? 'Trapezoid strips'
                  : 'Simpson 1/3 area'}
              {run.result.extra.rule === '1/3 + 3/8' && ' · Amber = 3/8 split'}
            </span>
          )}
          <span className="ml-auto hidden sm:inline">Scroll to zoom · Drag to pan</span>
        </div>
      </div>
    );
  }
);
