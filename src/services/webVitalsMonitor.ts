/* Zero-Dependency Core Web Vitals Monitor (INP, LCP, CLS, FCP, TTFB)
 * Uses native browser PerformanceObserver APIs to measure real responsiveness & loading metrics
 * locally with zero telemetry sent to external servers.
 * Fully capability-guarded so older Safari/iPadOS or restricted WebViews never throw.
 */

export interface CoreWebVitalsSnapshot {
  inpMs: number | null;
  lcpMs: number | null;
  cls: number | null;
  fcpMs: number | null;
  ttfbMs: number | null;
  interactionCount: number;
}

const vitals: CoreWebVitalsSnapshot = {
  inpMs: null,
  lcpMs: null,
  cls: null,
  fcpMs: null,
  ttfbMs: null,
  interactionCount: 0,
};

let initialized = false;
const interactionDurations: number[] = [];

function recordInteractionDuration(durationMs: number) {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return;
  vitals.interactionCount += 1;
  interactionDurations.push(durationMs);
  if (interactionDurations.length > 200) {
    interactionDurations.shift();
  }
  const sorted = [...interactionDurations].sort((a, b) => a - b);
  // Google Web Vitals INP approximates the 98th percentile of interaction latency
  const p98Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.98));
  vitals.inpMs = Math.round(sorted[p98Idx]);
}

export function initWebVitalsMonitor(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  try {
    // 1. TTFB from Navigation Timing
    try {
      if (typeof performance !== "undefined" && typeof performance.getEntriesByType === "function") {
        const nav = performance.getEntriesByType("navigation")[0] as
          | PerformanceNavigationTiming
          | undefined;
        if (nav && nav.responseStart > 0) {
          vitals.ttfbMs = Math.round(nav.responseStart - nav.startTime);
        }
      }
    } catch {
      // ignore
    }

    if (typeof PerformanceObserver === "undefined") return;
    const rawSupported = PerformanceObserver.supportedEntryTypes;
    const supported = Array.isArray(rawSupported) ? rawSupported : [];
    if (supported.length === 0) return;

    // 2. INP (Interaction to Next Paint) via Event Timing API
    if (supported.includes("event")) {
      try {
        const inpObs = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const ev = entry as PerformanceEntry & {
              interactionId?: number;
              duration: number;
            };
            if (ev.interactionId && ev.interactionId > 0) {
              recordInteractionDuration(ev.duration);
            }
          }
        });
        inpObs.observe({
          type: "event",
          buffered: true,
          durationThreshold: 16,
        } as PerformanceObserverInit);
      } catch {
        // ignore unsupported option on Safari < 17 / WebKit
      }
    }

    // 3. LCP (Largest Contentful Paint)
    if (supported.includes("largest-contentful-paint")) {
      try {
        const lcpObs = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const last = entries[entries.length - 1];
          if (last) vitals.lcpMs = Math.round(last.startTime);
        });
        lcpObs.observe({ type: "largest-contentful-paint", buffered: true });
      } catch {
        // ignore
      }
    }

    // 4. CLS (Cumulative Layout Shift)
    if (supported.includes("layout-shift")) {
      try {
        let clsScore = 0;
        const clsObs = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const ls = entry as PerformanceEntry & {
              value?: number;
              hadRecentInput?: boolean;
            };
            if (!ls.hadRecentInput && typeof ls.value === "number") {
              clsScore += ls.value;
              vitals.cls = Number(clsScore.toFixed(4));
            }
          }
        });
        clsObs.observe({ type: "layout-shift", buffered: true });
      } catch {
        // ignore
      }
    }

    // 5. FCP (First Contentful Paint)
    if (supported.includes("paint")) {
      try {
        const paintObs = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.name === "first-contentful-paint") {
              vitals.fcpMs = Math.round(entry.startTime);
            }
          }
        });
        paintObs.observe({ type: "paint", buffered: true });
      } catch {
        // ignore
      }
    }
  } catch {
    // Optional telemetry must never block or crash startup
  }
}

export function getCoreWebVitalsSnapshot(): CoreWebVitalsSnapshot {
  if (!initialized) initWebVitalsMonitor();
  return { ...vitals };
}
