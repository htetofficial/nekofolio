/**
 * NekoChartSvg — Lightweight, 100% Offline, Publication-Grade SVG Chart Engine
 * Shared by NekoGrid (Charts & Graphs Studio) and NekoFrame (Slide Charts + Lossless PPTX Image Embed).
 * Supports Bar, Line, Area, and Pie/Donut charts with crisp Myanmar + English typography.
 */

export type NekoChartKind = "bar" | "line" | "area" | "pie" | "donut";

export interface NekoChartDatum {
  label: string;
  value: number;
}

export interface NekoChartConfig {
  kind: NekoChartKind;
  title: string;
  data: NekoChartDatum[];
  palette?: string[];
  darkText?: boolean;
}

export const CHART_PALETTES: Record<string, { name: string; colors: string[] }> = {
  myanmarGold: {
    name: "Myanmar Gold & Jade",
    colors: ["#d97706", "#059669", "#2563eb", "#db2777", "#7c3aed", "#0891b2", "#ea580c"],
  },
  ocean: {
    name: "Ocean Indigo",
    colors: ["#2563eb", "#0ea5e9", "#6366f1", "#14b8a6", "#8b5cf6", "#3b82f6", "#06b6d4"],
  },
  blossom: {
    name: "Blossom Pastel",
    colors: ["#ec4899", "#38bdf8", "#a855f7", "#f59e0b", "#10b981", "#fb7185", "#818cf8"],
  },
  emerald: {
    name: "Emerald Academic",
    colors: ["#059669", "#10b981", "#0d9488", "#0284c7", "#65a30d", "#16a34a", "#0891b2"],
  },
};

function esc(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtVal(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return Number(n.toFixed(2)).toString();
}

/**
 * Generates a standalone clean SVG string (ideal for rendering inline, exporting SVG/PNG,
 * embedding into NekoFolio Word documents, AND rasterizing cleanly into .pptx slides!).
 */
export function buildNekoChartSvgString(
  cfg: NekoChartConfig,
  width = 560,
  height = 300
): string {
  const colors = cfg.palette || CHART_PALETTES.myanmarGold.colors;
  const fg = cfg.darkText === false ? "#f8fafc" : "#0f172a";
  const muted = cfg.darkText === false ? "#cbd5e1" : "#64748b";
  const grid = cfg.darkText === false ? "rgba(255,255,255,0.14)" : "#e2e8f0";
  const bg = cfg.darkText === false ? "rgba(15,23,42,0.45)" : "#ffffff";

  const cleanData = (cfg.data || [])
    .filter((d) => d.label.trim() !== "" && Number.isFinite(d.value))
    .slice(0, 14);

  if (cleanData.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
      <rect width="100%" height="100%" rx="12" fill="${bg}"/>
      <text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="${muted}" font-family="Pyidaungsu,system-ui,sans-serif" font-size="14">No numeric chart data selected</text>
    </svg>`;
  }

  const titleXml = cfg.title
    ? `<text x="${width / 2}" y="24" text-anchor="middle" fill="${fg}" font-family="Pyidaungsu,Noto Sans Myanmar,system-ui,sans-serif" font-size="15" font-weight="700">${esc(cfg.title)}</text>`
    : "";

  if (cfg.kind === "pie" || cfg.kind === "donut") {
    const total = cleanData.reduce((s, d) => s + Math.max(0, d.value), 0) || 1;
    const cx = width * 0.34;
    const cy = height * 0.55;
    const r = Math.min(width * 0.25, height * 0.36);
    const innerR = cfg.kind === "donut" ? r * 0.52 : 0;
    let angle = -Math.PI / 2;
    const slices: string[] = [];
    const legends: string[] = [];

    cleanData.forEach((d, idx) => {
      const val = Math.max(0, d.value);
      const frac = val / total;
      const sweep = Math.max(0.001, frac * Math.PI * 2);
      const nextAngle = angle + sweep;
      const largeArc = sweep > Math.PI ? 1 : 0;
      const x1 = cx + r * Math.cos(angle);
      const y1 = cy + r * Math.sin(angle);
      const x2 = cx + r * Math.cos(nextAngle);
      const y2 = cy + r * Math.sin(nextAngle);
      const col = colors[idx % colors.length];

      let pathD: string;
      if (innerR > 0) {
        const ix1 = cx + innerR * Math.cos(nextAngle);
        const iy1 = cy + innerR * Math.sin(nextAngle);
        const ix2 = cx + innerR * Math.cos(angle);
        const iy2 = cy + innerR * Math.sin(angle);
        pathD = `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} L ${ix1.toFixed(2)} ${iy1.toFixed(2)} A ${innerR} ${innerR} 0 ${largeArc} 0 ${ix2.toFixed(2)} ${iy2.toFixed(2)} Z`;
      } else {
        pathD = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
      }
      slices.push(`<path d="${pathD}" fill="${col}" stroke="${bg}" stroke-width="1.5"><title>${esc(d.label)}: ${d.value}</title></path>`);
      const ly = 56 + idx * 22;
      if (ly < height - 12) {
        legends.push(
          `<g transform="translate(${Math.round(width * 0.62)},${ly})">
            <rect width="12" height="12" rx="3" fill="${col}"/>
            <text x="18" y="10" fill="${fg}" font-family="Pyidaungsu,system-ui,sans-serif" font-size="11.5">${esc(d.label.slice(0, 18))} (${Math.round(frac * 100)}%)</text>
          </g>`
        );
      }
      angle = nextAngle;
    });

    const centerText =
      cfg.kind === "donut"
        ? `<text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="${fg}" font-size="13" font-weight="700" font-family="system-ui,sans-serif">${fmtVal(total)}</text>`
        : "";

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
      <rect width="100%" height="100%" rx="12" fill="${bg}"/>
      ${titleXml}
      ${slices.join("")}
      ${centerText}
      ${legends.join("")}
    </svg>`;
  }

  // Cartesian Chart: Bar, Line, or Area
  const padL = 56;
  const padR = 24;
  const padT = 44;
  const padB = 52;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxVal = Math.max(...cleanData.map((d) => d.value), 1) * 1.12;
  const minVal = Math.min(0, ...cleanData.map((d) => d.value));
  const span = maxVal - minVal || 1;
  const yOf = (v: number) => padT + plotH - ((v - minVal) / span) * plotH;
  const zeroY = yOf(0);

  // Horizontal gridlines & Y ticks
  const gridLines: string[] = [];
  for (let t = 0; t <= 4; t++) {
    const val = minVal + (span * t) / 4;
    const y = yOf(val);
    gridLines.push(
      `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="${grid}" stroke-dasharray="${t === 0 ? "" : "3 3"}"/>`,
      `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="${muted}" font-size="10.5" font-family="system-ui,sans-serif">${fmtVal(val)}</text>`
    );
  }

  let seriesXml = "";
  const xLabels: string[] = [];
  const stepX = plotW / Math.max(1, cleanData.length);

  if (cfg.kind === "bar") {
    const barW = Math.max(12, Math.min(48, stepX * 0.62));
    seriesXml = cleanData
      .map((d, i) => {
        const cx = padL + stepX * i + stepX / 2;
        const x = cx - barW / 2;
        const y = yOf(Math.max(0, d.value));
        const barH = Math.max(2, Math.abs(zeroY - yOf(d.value)));
        const barTop = d.value >= 0 ? y : zeroY;
        const col = colors[i % colors.length];
        xLabels.push(
          `<text x="${cx.toFixed(1)}" y="${height - 16}" text-anchor="middle" fill="${muted}" font-size="10.5" font-family="Pyidaungsu,system-ui,sans-serif">${esc(d.label.slice(0, 12))}</text>`
        );
        return `<g>
          <rect x="${x.toFixed(1)}" y="${barTop.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="5" fill="${col}"><title>${esc(d.label)}: ${d.value}</title></rect>
          <text x="${cx.toFixed(1)}" y="${(barTop - 5).toFixed(1)}" text-anchor="middle" fill="${fg}" font-size="10" font-weight="700" font-family="system-ui,sans-serif">${fmtVal(d.value)}</text>
        </g>`;
      })
      .join("");
  } else {
    const pts = cleanData.map((d, i) => {
      const cx =
        cleanData.length === 1
          ? padL + plotW / 2
          : padL + (plotW * i) / (cleanData.length - 1);
      const cy = yOf(d.value);
      xLabels.push(
        `<text x="${cx.toFixed(1)}" y="${height - 16}" text-anchor="middle" fill="${muted}" font-size="10.5" font-family="Pyidaungsu,system-ui,sans-serif">${esc(d.label.slice(0, 12))}</text>`
      );
      return { cx, cy, d };
    });
    const polyPts = pts.map((p) => `${p.cx.toFixed(1)},${p.cy.toFixed(1)}`).join(" ");
    const strokeCol = colors[0];
    const areaXml =
      cfg.kind === "area"
        ? `<polygon points="${pts[0].cx.toFixed(1)},${zeroY.toFixed(1)} ${polyPts} ${pts[pts.length - 1].cx.toFixed(1)},${zeroY.toFixed(1)}" fill="${strokeCol}" fill-opacity="0.2"/>`
        : "";
    const dotsXml = pts
      .map(
        (p) =>
          `<circle cx="${p.cx.toFixed(1)}" cy="${p.cy.toFixed(1)}" r="4.5" fill="${strokeCol}" stroke="${bg}" stroke-width="2"><title>${esc(p.d.label)}: ${p.d.value}</title></circle>
           <text x="${p.cx.toFixed(1)}" y="${(p.cy - 9).toFixed(1)}" text-anchor="middle" fill="${fg}" font-size="10" font-weight="700" font-family="system-ui,sans-serif">${fmtVal(p.d.value)}</text>`
      )
      .join("");
    seriesXml = `${areaXml}<polyline fill="none" stroke="${strokeCol}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round" points="${polyPts}"/>${dotsXml}`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
    <rect width="100%" height="100%" rx="12" fill="${bg}"/>
    ${titleXml}
    ${gridLines.join("")}
    ${seriesXml}
    ${xLabels.join("")}
  </svg>`;
}

export function svgStringToDataUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return `data:image/svg+xml;base64,${btoa(bin)}`;
}

/**
 * Rasterizes an SVG string cleanly into a PNG Data URL (needed for 100% Microsoft PowerPoint .pptx image embeds!).
 */
export async function svgStringToPngDataUrl(
  svg: string,
  width = 840,
  height = 450
): Promise<string> {
  return await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/png"));
          return;
        }
      } catch {
        // fallback
      }
      resolve(svgStringToDataUrl(svg));
    };
    img.onerror = () => resolve(svgStringToDataUrl(svg));
    img.src = svgStringToDataUrl(svg);
  });
}

export function NekoChartPreview({
  config,
  width = 560,
  height = 290,
}: {
  config: NekoChartConfig;
  width?: number;
  height?: number;
}) {
  const svg = buildNekoChartSvgString(config, width, height);
  return (
    <img
      src={svgStringToDataUrl(svg)}
      alt={config.title || "Chart"}
      className="nf-chart-svg-img"
      draggable={false}
    />
  );
}
