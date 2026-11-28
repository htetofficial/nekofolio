import { useMemo, useState } from "react";
import {
  BarChart3,
  Box,
  Shapes,
  Sparkles,
  Type,
  Workflow,
  X,
  Paperclip,
  Heart,
  Trash2,
  Plus,
  Search,
  Upload,
} from "lucide-react";
import { playNekoSound } from "../services/nekoSound";

export type RichObjectTab =
  | "shape"
  | "sticker"
  | "textbox"
  | "wordart"
  | "chart"
  | "smartart"
  | "icon"
  | "object";

type InsertWrapPreset = "inline" | "square-left" | "square-right" | "front";
type StickerCategory = "all" | "cats" | "pride" | "coquette" | "study";

interface RichObjectsModalProps {
  initialTab: RichObjectTab;
  onInsertHtml: (html: string) => void;
  onOpenSymbolStudio?: () => void;
  onClose: () => void;
}

const CHART_PALETTES: Record<string, { label: string; colors: string[] }> = {
  pastel: {
    label: "Pastel Kawaii 🎀",
    colors: ["#f472b6", "#a78bfa", "#38bdf8", "#34d399", "#fbbf24", "#fb7185"],
  },
  transgirl: {
    label: "Transgirl Blossom 🏳️‍⚧️",
    colors: ["#5bcefa", "#f5a9b8", "#38bdf8", "#f472b6", "#93c5fd", "#fbcfe8"],
  },
  lesbian: {
    label: "Lesbian Sunset 🧡🩷",
    colors: ["#d52d00", "#ff9a56", "#d162a4", "#a30262", "#fb923c", "#f472b6"],
  },
  vivid: {
    label: "Modern Vivid",
    colors: ["#2563eb", "#db2777", "#059669", "#7c3aed", "#d97706", "#0ea5e9"],
  },
  matcha: {
    label: "Botanical Matcha 🍵",
    colors: ["#65a30d", "#10b981", "#84cc16", "#0d9488", "#d97706", "#4d7c0f"],
  },
  slate: {
    label: "Academic Slate",
    colors: ["#1e3a8a", "#334155", "#0f766e", "#6366f1", "#475569", "#0369a1"],
  },
};

const CUTE_STICKERS_AND_DIVIDERS: {
  id: string;
  name: string;
  category: Exclude<StickerCategory, "all">;
  kind: "divider" | "sticker";
  widthPx: number;
  svg: string;
}[] = [
  {
    id: "div-ribbon",
    name: "Coquette Ribbon Divider 🎀",
    category: "coquette",
    kind: "divider",
    widthPx: 420,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="44" viewBox="0 0 420 44"><line x1="20" y1="22" x2="176" y2="22" stroke="#f9a8d4" stroke-width="1.8" stroke-dasharray="4 4"/><line x1="244" y1="22" x2="400" y2="22" stroke="#f9a8d4" stroke-width="1.8" stroke-dasharray="4 4"/><path d="M210 22 C194 9 182 14 185 22 C182 30 194 35 210 22 Z" fill="#f472b6" stroke="#db2777" stroke-width="1.4"/><path d="M210 22 C226 9 238 14 235 22 C238 30 226 35 210 22 Z" fill="#f472b6" stroke="#db2777" stroke-width="1.4"/><path d="M206 25 L198 38 M214 25 L222 38" stroke="#db2777" stroke-width="2.2" stroke-linecap="round"/><circle cx="210" cy="22" r="4.2" fill="#fce7f3" stroke="#db2777" stroke-width="1.5"/></svg>`,
  },
  {
    id: "div-transgirl",
    name: "Transgirl Blossom Ribbon 🏳️‍⚧️🎀",
    category: "pride",
    kind: "divider",
    widthPx: 420,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="46" viewBox="0 0 420 46"><rect x="20" y="19" width="150" height="2.4" rx="1.2" fill="#5BCEFA"/><rect x="20" y="23" width="150" height="2.4" rx="1.2" fill="#F5A9B8"/><rect x="250" y="19" width="150" height="2.4" rx="1.2" fill="#5BCEFA"/><rect x="250" y="23" width="150" height="2.4" rx="1.2" fill="#F5A9B8"/><rect x="186" y="10" width="48" height="26" rx="6" fill="#FFFFFF" stroke="#F5A9B8" stroke-width="1.6"/><rect x="188" y="12" width="44" height="4.4" fill="#5BCEFA"/><rect x="188" y="16.4" width="44" height="4.4" fill="#F5A9B8"/><rect x="188" y="20.8" width="44" height="4.4" fill="#FFFFFF"/><rect x="188" y="25.2" width="44" height="4.4" fill="#F5A9B8"/><rect x="188" y="29.6" width="44" height="4.4" fill="#5BCEFA"/></svg>`,
  },
  {
    id: "div-lesbian-sunset",
    name: "Lesbian Sunset Hearts Divider 🧡🩷",
    category: "pride",
    kind: "divider",
    widthPx: 420,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="46" viewBox="0 0 420 46"><defs><linearGradient id="lsDiv" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#D52D00"/><stop offset="28%" stop-color="#FF9A56"/><stop offset="50%" stop-color="#FCE7F3"/><stop offset="72%" stop-color="#D162A4"/><stop offset="100%" stop-color="#A30262"/></linearGradient></defs><rect x="20" y="21" width="380" height="3.2" rx="1.6" fill="url(#lsDiv)"/><path d="M219 16 C219 10 212 10 210 15 C208 10 201 10 201 16 C201 24 210 32 210 32 C210 32 219 24 219 16 Z" fill="#D162A4" stroke="#A30262" stroke-width="1.4"/><circle cx="176" cy="22.5" r="4.5" fill="#FF9A56"/><circle cx="244" cy="22.5" r="4.5" fill="#A30262"/></svg>`,
  },
  {
    id: "div-sakura",
    name: "Sakura Blossom Divider 🌸",
    category: "coquette",
    kind: "divider",
    widthPx: 420,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="44" viewBox="0 0 420 44"><path d="M24 22 Q110 16 178 22" stroke="#fda4af" stroke-width="1.8" fill="none"/><path d="M242 22 Q310 28 396 22" stroke="#fda4af" stroke-width="1.8" fill="none"/><g transform="translate(210,22)"><circle cx="0" cy="-9" r="6" fill="#fbcfe8"/><circle cx="8.5" cy="-2.8" r="6" fill="#fbcfe8"/><circle cx="5.2" cy="7.2" r="6" fill="#fbcfe8"/><circle cx="-5.2" cy="7.2" r="6" fill="#fbcfe8"/><circle cx="-8.5" cy="-2.8" r="6" fill="#fbcfe8"/><circle cx="0" cy="0" r="4" fill="#fb7185"/></g><circle cx="155" cy="19" r="3" fill="#fda4af"/><circle cx="265" cy="25" r="3" fill="#fda4af"/></svg>`,
  },
  {
    id: "div-sparkles",
    name: "Starry Sparkle Divider ✨",
    category: "coquette",
    kind: "divider",
    widthPx: 420,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="40" viewBox="0 0 420 40"><line x1="30" y1="20" x2="170" y2="20" stroke="#c4b5fd" stroke-width="1.5"/><line x1="250" y1="20" x2="390" y2="20" stroke="#c4b5fd" stroke-width="1.5"/><path d="M210 6 L213 17 L224 20 L213 23 L210 34 L207 23 L196 20 L207 17 Z" fill="#a78bfa"/><path d="M184 12 L186 18 L192 20 L186 22 L184 28 L182 22 L176 20 L182 18 Z" fill="#f472b6"/><path d="M236 12 L238 18 L244 20 L238 22 L236 28 L234 22 L228 20 L234 18 Z" fill="#38bdf8"/></svg>`,
  },
  {
    id: "div-hearts",
    name: "Pastel Hearts Garland 💕",
    category: "coquette",
    kind: "divider",
    widthPx: 420,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="40" viewBox="0 0 420 40"><line x1="30" y1="20" x2="390" y2="20" stroke="#fbcfe8" stroke-width="1.6"/><path d="M168 17 C168 13 163 13 161 16 C159 13 154 13 154 17 C154 22 161 27 161 27 C161 27 168 22 168 17 Z" fill="#f9a8d4"/><path d="M218 15 C218 10 212 10 210 14 C208 10 202 10 202 15 C202 22 210 29 210 29 C210 29 218 22 218 15 Z" fill="#f43f5e"/><path d="M266 17 C266 13 261 13 259 16 C257 13 252 13 252 17 C252 22 259 27 259 27 C259 27 266 22 266 17 Z" fill="#f9a8d4"/></svg>`,
  },
  {
    id: "stk-kitty",
    name: "Ink Kitty Sticker 🐱",
    category: "cats",
    kind: "sticker",
    widthPx: 92,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="88" height="88" viewBox="0 0 80 80"><circle cx="40" cy="40" r="36" fill="#fff1f5" stroke="#fbcfe8" stroke-width="2"/><path d="M24 34 L21 19 L34 27 Z" fill="#ffffff" stroke="#f472b6" stroke-width="2.2"/><path d="M56 34 L59 19 L46 27 Z" fill="#ffffff" stroke="#f472b6" stroke-width="2.2"/><rect x="21" y="26" width="38" height="33" rx="16" fill="#ffffff" stroke="#f472b6" stroke-width="2.2"/><circle cx="33" cy="41" r="2.5" fill="#4c0519"/><circle cx="47" cy="41" r="2.5" fill="#4c0519"/><ellipse cx="27" cy="46" rx="3.5" ry="2" fill="#fda4af" opacity="0.7"/><ellipse cx="53" cy="46" rx="3.5" ry="2" fill="#fda4af" opacity="0.7"/><path d="M36 46 Q38 49 40 46.5 Q42 49 44 46" stroke="#4c0519" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M49 23 C45 19 45 26 49 25 C53 26 53 19 49 23 Z" fill="#fb7185"/></svg>`,
  },
  {
    id: "stk-cat-sleep",
    name: "Sleepy Kitty zZz 🐱💤",
    category: "cats",
    kind: "sticker",
    widthPx: 96,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 84 84"><circle cx="42" cy="42" r="38" fill="#fdf2f8" stroke="#f9a8d4" stroke-width="2"/><ellipse cx="42" cy="52" rx="24" ry="15" fill="#ffffff" stroke="#f472b6" stroke-width="2"/><path d="M22 46 L19 32 L32 39 Z" fill="#ffffff" stroke="#f472b6" stroke-width="2"/><path d="M62 46 L65 32 L52 39 Z" fill="#ffffff" stroke="#f472b6" stroke-width="2"/><path d="M31 50 Q35 54 39 50 M45 50 Q49 54 53 50" stroke="#4c0519" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="27" cy="53" rx="3.5" ry="2" fill="#fda4af"/><ellipse cx="57" cy="53" rx="3.5" ry="2" fill="#fda4af"/><text x="56" y="27" font-family="sans-serif" font-size="11" font-weight="800" fill="#a855f7">zZz</text></svg>`,
  },
  {
    id: "stk-cat-yarn",
    name: "Playful Yarn Kitty 🧶",
    category: "cats",
    kind: "sticker",
    widthPx: 96,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 84 84"><circle cx="42" cy="42" r="38" fill="#f0f9ff" stroke="#bae6fd" stroke-width="2"/><circle cx="24" cy="56" r="11" fill="#f472b6" stroke="#db2777" stroke-width="1.8"/><path d="M16 53 Q24 59 32 51 M17 61 Q26 56 32 61" stroke="#fbcfe8" stroke-width="1.5" fill="none"/><path d="M39 36 L36 22 L47 29 Z" fill="#ffffff" stroke="#ec4899" stroke-width="2"/><path d="M63 36 L66 22 L55 29 Z" fill="#ffffff" stroke="#ec4899" stroke-width="2"/><rect x="35" y="29" width="32" height="29" rx="14" fill="#ffffff" stroke="#ec4899" stroke-width="2"/><circle cx="45" cy="42" r="2.2" fill="#3b1d2e"/><circle cx="57" cy="42" r="2.2" fill="#3b1d2e"/><path d="M48 47 Q51 50 54 47" stroke="#3b1d2e" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`,
  },
  {
    id: "stk-cat-crown",
    name: "Princess Kitty 👑🐱",
    category: "cats",
    kind: "sticker",
    widthPx: 96,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 84 84"><circle cx="42" cy="42" r="38" fill="#fffbeb" stroke="#fde68a" stroke-width="2"/><polygon points="30,24 34,13 42,20 50,13 54,24" fill="#fbbf24" stroke="#b45309" stroke-width="1.5" stroke-linejoin="round"/><path d="M25 38 L22 24 L35 31 Z" fill="#ffffff" stroke="#f472b6" stroke-width="2"/><path d="M59 38 L62 24 L49 31 Z" fill="#ffffff" stroke="#f472b6" stroke-width="2"/><rect x="22" y="30" width="40" height="34" rx="17" fill="#ffffff" stroke="#f472b6" stroke-width="2"/><path d="M31 45 Q35 41 39 45 M45 45 Q49 41 53 45" stroke="#4c0519" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="28" cy="50" rx="3.6" ry="2" fill="#f9a8d4"/><ellipse cx="56" cy="50" rx="3.6" ry="2" fill="#f9a8d4"/><path d="M38 51 Q42 54 46 51" stroke="#4c0519" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`,
  },
  {
    id: "stk-transgirl-badge",
    name: "Transgirl Butterfly 🏳️‍⚧️🦋",
    category: "pride",
    kind: "sticker",
    widthPx: 100,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 88 88"><circle cx="44" cy="44" r="40" fill="#f0f9ff" stroke="#5BCEFA" stroke-width="2.2"/><ellipse cx="30" cy="36" rx="15" ry="12" fill="#5BCEFA" stroke="#0284c7" stroke-width="1.5"/><ellipse cx="58" cy="36" rx="15" ry="12" fill="#5BCEFA" stroke="#0284c7" stroke-width="1.5"/><ellipse cx="32" cy="52" rx="11" ry="9" fill="#F5A9B8" stroke="#db2777" stroke-width="1.5"/><ellipse cx="56" cy="52" rx="11" ry="9" fill="#F5A9B8" stroke="#db2777" stroke-width="1.5"/><circle cx="30" cy="36" r="4.5" fill="#ffffff"/><circle cx="58" cy="36" r="4.5" fill="#ffffff"/><rect x="41.5" y="27" width="5" height="32" rx="2.5" fill="#334155"/><path d="M43 27 Q37 18 33 21 M45 27 Q51 18 55 21" stroke="#334155" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`,
  },
  {
    id: "stk-transgirl-sheher",
    name: "She / Her Transgirl Ribbon 🏳️‍⚧️",
    category: "pride",
    kind: "sticker",
    widthPx: 156,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="156" height="56" viewBox="0 0 156 56"><defs><linearGradient id="tgP" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#5BCEFA"/><stop offset="35%" stop-color="#F5A9B8"/><stop offset="50%" stop-color="#FFFFFF"/><stop offset="65%" stop-color="#F5A9B8"/><stop offset="100%" stop-color="#5BCEFA"/></linearGradient></defs><rect x="3" y="3" width="150" height="50" rx="25" fill="url(#tgP)" stroke="#F472B6" stroke-width="2"/><rect x="14" y="12" width="128" height="32" rx="16" fill="rgba(255,255,255,0.88)"/><text x="78" y="33" text-anchor="middle" font-family="sans-serif" font-size="13.5" font-weight="800" fill="#be185d">🎀 SHE / HER ✨</text></svg>`,
  },
  {
    id: "stk-lesbian-badge",
    name: "Lesbian Sunset Floral 🧡🌺",
    category: "pride",
    kind: "sticker",
    widthPx: 100,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 88 88"><defs><linearGradient id="lsB" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#D52D00"/><stop offset="26%" stop-color="#FF9A56"/><stop offset="50%" stop-color="#FFFFFF"/><stop offset="74%" stop-color="#D162A4"/><stop offset="100%" stop-color="#A30262"/></linearGradient></defs><circle cx="44" cy="44" r="39" fill="url(#lsB)" stroke="#A30262" stroke-width="2"/><circle cx="44" cy="44" r="28" fill="rgba(255,255,255,0.85)"/><path d="M56 38 C56 31 48 31 44 37 C40 31 32 31 32 38 C32 48 44 57 44 57 C44 57 56 48 56 38 Z" fill="#D162A4" stroke="#A30262" stroke-width="1.8"/><circle cx="44" cy="44" r="4" fill="#FF9A56"/></svg>`,
  },
  {
    id: "stk-lesbian-pill",
    name: "Sapphic Sunset Stamp 🧡🩷",
    category: "pride",
    kind: "sticker",
    widthPx: 162,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="162" height="56" viewBox="0 0 162 56"><defs><linearGradient id="lsP" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#D52D00"/><stop offset="30%" stop-color="#FF9A56"/><stop offset="50%" stop-color="#FFFFFF"/><stop offset="70%" stop-color="#D162A4"/><stop offset="100%" stop-color="#A30262"/></linearGradient></defs><rect x="3" y="3" width="156" height="50" rx="25" fill="url(#lsP)" stroke="#A30262" stroke-width="2"/><rect x="13" y="12" width="136" height="32" rx="16" fill="rgba(255,255,255,0.9)"/><text x="81" y="33" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="800" fill="#A30262">🧡 SAPPHIC PRIDE 🩷</text></svg>`,
  },
  {
    id: "stk-teacup",
    name: "Cozy Matcha Tea 🍵",
    category: "study",
    kind: "sticker",
    widthPx: 88,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="88" height="88" viewBox="0 0 80 80"><circle cx="40" cy="40" r="36" fill="#f7fee7" stroke="#bef264" stroke-width="2"/><path d="M31 23 Q34 18 31 14 M41 21 Q44 16 41 12 M50 23 Q53 18 50 14" stroke="#84cc16" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M22 33 H54 V49 A14 14 0 0 1 40 63 H36 A14 14 0 0 1 22 49 Z" fill="#ffffff" stroke="#65a30d" stroke-width="2.2"/><path d="M54 37 H59 A6 6 0 0 1 59 49 H54" fill="none" stroke="#65a30d" stroke-width="2.2"/><ellipse cx="38" cy="34" rx="14" ry="3.5" fill="#a3e635"/><circle cx="34" cy="46" r="2" fill="#365314"/><circle cx="44" cy="46" r="2" fill="#365314"/><path d="M37 49 Q39 52 41 49" stroke="#365314" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`,
  },
  {
    id: "stk-tulip",
    name: "Blooming Tulip 🌷",
    category: "coquette",
    kind: "sticker",
    widthPx: 88,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="88" height="88" viewBox="0 0 80 80"><circle cx="40" cy="40" r="36" fill="#fff5f7" stroke="#fda4af" stroke-width="2"/><path d="M40 42 V64" stroke="#16a34a" stroke-width="3" stroke-linecap="round"/><path d="M40 57 Q28 54 27 45 Q36 47 40 54 Z" fill="#86efac" stroke="#16a34a" stroke-width="1.5"/><path d="M40 57 Q52 54 53 45 Q44 47 40 54 Z" fill="#86efac" stroke="#16a34a" stroke-width="1.5"/><path d="M27 25 C27 42 40 44 40 44 C40 44 53 42 53 25 L46 31 L40 20 L34 31 Z" fill="#fb7185" stroke="#e11d48" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  },
  {
    id: "stk-moon",
    name: "Dreamy Moon & Stars 🌙",
    category: "coquette",
    kind: "sticker",
    widthPx: 88,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="88" height="88" viewBox="0 0 80 80"><circle cx="40" cy="40" r="36" fill="#f5f3ff" stroke="#ddd6fe" stroke-width="2"/><path d="M48 22 A19 19 0 1 0 58 52 A15 15 0 1 1 48 22 Z" fill="#fde047" stroke="#eab308" stroke-width="1.8"/><path d="M54 24 L56 29 L61 31 L56 33 L54 38 L52 33 L47 31 L52 29 Z" fill="#a78bfa"/><circle cx="24" cy="24" r="2.5" fill="#f472b6"/></svg>`,
  },
  {
    id: "stk-butterfly",
    name: "Pastel Butterfly 🦋",
    category: "coquette",
    kind: "sticker",
    widthPx: 88,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="88" height="88" viewBox="0 0 80 80"><circle cx="40" cy="40" r="36" fill="#f0f9ff" stroke="#bae6fd" stroke-width="2"/><ellipse cx="28" cy="34" rx="13" ry="11" fill="#f9a8d4" stroke="#db2777" stroke-width="1.6"/><ellipse cx="52" cy="34" rx="13" ry="11" fill="#f9a8d4" stroke="#db2777" stroke-width="1.6"/><ellipse cx="30" cy="49" rx="9" ry="8" fill="#a78bfa" stroke="#7c3aed" stroke-width="1.5"/><ellipse cx="50" cy="49" rx="9" ry="8" fill="#a78bfa" stroke="#7c3aed" stroke-width="1.5"/><rect x="38" y="28" width="4" height="26" rx="2" fill="#4c0519"/><path d="M39 28 Q34 20 31 22 M41 28 Q46 20 49 22" stroke="#4c0519" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>`,
  },
  {
    id: "stk-quill",
    name: "Rose Fountain Pen ✒️",
    category: "study",
    kind: "sticker",
    widthPx: 88,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="88" height="88" viewBox="0 0 80 80"><circle cx="40" cy="40" r="36" fill="#fdf2f8" stroke="#f9a8d4" stroke-width="2"/><path d="M22 58 L34 38 L52 20 L60 28 L42 46 Z" fill="#f472b6" stroke="#be123c" stroke-width="2" stroke-linejoin="round"/><polygon points="22,58 29,55 25,51" fill="#fde047" stroke="#ca8a04" stroke-width="1.2"/><circle cx="44" cy="36" r="2.5" fill="#ffffff"/></svg>`,
  },
  {
    id: "stk-stamp-done",
    name: "Sweet Approved Stamp ✨",
    category: "study",
    kind: "sticker",
    widthPx: 140,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="54" viewBox="0 0 140 54"><rect x="4" y="4" width="132" height="46" rx="23" fill="#fdf2f8" stroke="#f472b6" stroke-width="2.4" stroke-dasharray="5 3"/><text x="70" y="32" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="800" fill="#db2777">✨ COMPLETED ✨</text></svg>`,
  },
  {
    id: "stk-stamp-love",
    name: "Key Takeaway Badge 💖",
    category: "study",
    kind: "sticker",
    widthPx: 150,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="54" viewBox="0 0 150 54"><rect x="4" y="4" width="142" height="46" rx="14" fill="#f5f3ff" stroke="#a78bfa" stroke-width="2.2"/><text x="75" y="32" text-anchor="middle" font-family="sans-serif" font-size="13.5" font-weight="800" fill="#6d28d9">💜 KEY TAKEAWAY</text></svg>`,
  },
];

const VECTOR_ICONS: { name: string; svg: string }[] = [
  { name: "Star", svg: `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="#fbbf24" stroke="#b45309" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>` },
  { name: "Checkmark", svg: `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="#ecfdf5" stroke="#059669" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><polyline points="8 12 11 15 16 9"/></svg>` },
  { name: "Book", svg: `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="#eff6ff" stroke="#2563eb" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>` },
  { name: "Heart", svg: `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="#f472b6" stroke="#be123c" stroke-width="1.6"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>` },
  { name: "Trans Flag", svg: `<svg xmlns="http://www.w3.org/2000/svg" width="42" height="30" viewBox="0 0 30 20"><rect y="0" width="30" height="4" fill="#5BCEFA"/><rect y="4" width="30" height="4" fill="#F5A9B8"/><rect y="8" width="30" height="4" fill="#FFFFFF"/><rect y="12" width="30" height="4" fill="#F5A9B8"/><rect y="16" width="30" height="4" fill="#5BCEFA"/></svg>` },
  { name: "Lesbian Flag", svg: `<svg xmlns="http://www.w3.org/2000/svg" width="42" height="30" viewBox="0 0 30 20"><rect y="0" width="30" height="4" fill="#D52D00"/><rect y="4" width="30" height="4" fill="#FF9A56"/><rect y="8" width="30" height="4" fill="#FFFFFF"/><rect y="12" width="30" height="4" fill="#D162A4"/><rect y="16" width="30" height="4" fill="#A30262"/></svg>` },
  { name: "Sparkles", svg: `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="#ede9fe" stroke="#7c3aed" stroke-width="1.8"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>` },
  { name: "Bulb", svg: `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="#fef3c7" stroke="#d97706" stroke-width="1.9"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/></svg>` },
  { name: "Award", svg: `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="#fff1f2" stroke="#e11d48" stroke-width="1.9"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>` },
  { name: "Globe", svg: `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="#f0f9ff" stroke="#0284c7" stroke-width="1.9"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>` },
  { name: "Calendar", svg: `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="#f5f3ff" stroke="#7c3aed" stroke-width="1.9"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>` },
  { name: "Flag", svg: `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="#fdf2f8" stroke="#db2777" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>` },
  { name: "Leaf", svg: `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="#f7fee7" stroke="#65a30d" stroke-width="1.9"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>` },
  { name: "Crown", svg: `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 24 24" fill="#fef3c7" stroke="#d97706" stroke-width="1.9"><path d="M2 18h20l-2-11-5 4-3-6-3 6-5-4-2 11z"/></svg>` },
];

function svgToDataImg(
  svg: string,
  alt: string,
  widthPx = 460,
  wrapMode: InsertWrapPreset = "inline",
  scalePct = 100
): string {
  const encoded = encodeURIComponent(svg);
  const finalW = Math.max(36, Math.round((widthPx * scalePct) / 100));
  const wrapAttr = wrapMode !== "inline" ? ` data-wrap="${wrapMode}"` : "";
  return `<p style="text-align:center"><img src="data:image/svg+xml;charset=utf-8,${encoded}" alt="${alt.replace(/"/g, "&quot;")}"${wrapAttr} style="width:${finalW}px;max-width:100%;height:auto;display:inline-block" /></p>`;
}

function escXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function RichObjectsModal({
  initialTab,
  onInsertHtml,
  onOpenSymbolStudio,
  onClose,
}: RichObjectsModalProps) {
  const [tab, setTab] = useState<RichObjectTab>(initialTab);
  const [insertWrap, setInsertWrap] = useState<InsertWrapPreset>("inline");
  const [scalePct, setScalePct] = useState<number>(100);
  const [stickerSearch, setStickerSearch] = useState("");
  const [stickerCat, setStickerCat] = useState<StickerCategory>("all");

  // Shapes (12 vector shapes + gradient + pastel/pride presets)
  const [shapeKind, setShapeKind] = useState<
    | "round"
    | "rect"
    | "pill"
    | "ribbon"
    | "arrow"
    | "callout"
    | "cloud"
    | "star"
    | "heart"
    | "diamond"
    | "hex"
    | "bow-card"
  >("bow-card");
  const [shapeLabel, setShapeLabel] = useState("Key Concept ✨");
  const [shapeFill, setShapeFill] = useState("#fff1f7");
  const [shapeFill2, setShapeFill2] = useState("#f5f3ff");
  const [shapeStroke, setShapeStroke] = useState("#f472b6");
  const [shapeGradient, setShapeGradient] = useState(true);

  // Text Box (8 rich presets)
  const [boxTitle, setBoxTitle] = useState("🌸 Aesthetic Study Note");
  const [boxBody, setBoxBody] = useState(
    "Highlight definitions, primary sources, or cozy takeaways inside this styled callout card."
  );
  const [boxPreset, setBoxPreset] = useState<
    | "cute-note"
    | "transgirl-ribbon"
    | "lesbian-sunset-quote"
    | "lavender-tip"
    | "matcha-box"
    | "callout"
    | "abstract"
    | "tint-amber"
  >("cute-note");

  // WordArt (10 vector typography banners)
  const [wordArtText, setWordArtText] = useState("CHAPTER HIGHLIGHTS");
  const [wordArtStyle, setWordArtStyle] = useState<
    | "coquette"
    | "transgirl"
    | "lesbian-sunset"
    | "cotton-candy"
    | "gold"
    | "aurora"
    | "shadow"
    | "matcha"
    | "pride"
    | "royal"
  >("coquette");

  // Charts (Bar, Line, Pie, Donut + 6 palettes)
  const [chartTitle, setChartTitle] = useState("Research Progress (2024–2026)");
  const [chartType, setChartType] = useState<"bar" | "line" | "pie" | "donut">("bar");
  const [chartPaletteKey, setChartPaletteKey] = useState<keyof typeof CHART_PALETTES>("pastel");
  const [chartData, setChartData] = useState([
    { label: "Q1", value: 45 },
    { label: "Q2", value: 72 },
    { label: "Q3", value: 86 },
    { label: "Q4", value: 96 },
  ]);

  // SmartArt (5 diagram layouts)
  const [smartKind, setSmartKind] = useState<"process" | "cycle" | "matrix" | "timeline" | "pyramid">("process");
  const [smartPaletteKey, setSmartPaletteKey] = useState<keyof typeof CHART_PALETTES>("pastel");
  const [smartStepsText, setSmartStepsText] = useState("Research, Outline, Drafting, Polish");

  // Embedded Object
  const [objName, setObjName] = useState("Dataset_Appendix.csv");
  const [objNotes, setObjNotes] = useState("Embedded CSV / Document Object reference");

  const filteredStickers = useMemo(() => {
    const q = stickerSearch.trim().toLowerCase();
    return CUTE_STICKERS_AND_DIVIDERS.filter((item) => {
      if (stickerCat !== "all" && item.category !== stickerCat) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.category.includes(q)) return false;
      return true;
    });
  }, [stickerSearch, stickerCat]);

  const shapeSvg = useMemo(() => {
    const lbl = escXml(shapeLabel || "Concept");
    const fillRef = shapeGradient ? "url(#shpGrad)" : shapeFill;
    const defs = `<defs><linearGradient id="shpGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${shapeFill}"/><stop offset="100%" stop-color="${shapeFill2}"/></linearGradient></defs>`;
    let el = `<rect x="14" y="14" width="372" height="92" rx="22" fill="${fillRef}" stroke="${shapeStroke}" stroke-width="2.5"/>`;
    if (shapeKind === "rect") {
      el = `<rect x="14" y="14" width="372" height="92" rx="5" fill="${fillRef}" stroke="${shapeStroke}" stroke-width="2.5"/>`;
    } else if (shapeKind === "pill") {
      el = `<rect x="24" y="18" width="352" height="84" rx="42" fill="${fillRef}" stroke="${shapeStroke}" stroke-width="2.5"/>`;
    } else if (shapeKind === "ribbon") {
      el = `<polygon points="22,22 378,22 362,60 378,98 22,98 38,60" fill="${fillRef}" stroke="${shapeStroke}" stroke-width="2.5" stroke-linejoin="round"/>`;
    } else if (shapeKind === "arrow") {
      el = `<polygon points="16,36 296,36 296,14 388,60 296,106 296,84 16,84" fill="${fillRef}" stroke="${shapeStroke}" stroke-width="2.5" stroke-linejoin="round"/>`;
    } else if (shapeKind === "callout") {
      el = `<path d="M20,12 H380 A12,12 0 0 1 392,24 V78 A12,12 0 0 1 380,90 H112 L74,114 L82,90 H20 A12,12 0 0 1 8,78 V24 A12,12 0 0 1 20,12 Z" fill="${fillRef}" stroke="${shapeStroke}" stroke-width="2.5"/>`;
    } else if (shapeKind === "cloud") {
      el = `<path d="M98,94 H308 A32,32 0 0 0 314,32 A44,44 0 0 0 232,16 A46,46 0 0 0 144,24 A34,34 0 0 0 98,94 Z" fill="${fillRef}" stroke="${shapeStroke}" stroke-width="2.4"/>`;
    } else if (shapeKind === "star") {
      el = `<polygon points="200,8 232,40 314,40 250,64 274,108 200,82 126,108 150,64 86,40 168,40" fill="${fillRef}" stroke="${shapeStroke}" stroke-width="2.4" stroke-linejoin="round"/>`;
    } else if (shapeKind === "heart") {
      el = `<path d="M200,108 C145,76 112,50 112,30 C112,14 128,8 144,8 C166,8 186,20 200,36 C214,20 234,8 256,8 C272,8 288,14 288,30 C288,50 255,76 200,108 Z" fill="${fillRef}" stroke="${shapeStroke}" stroke-width="2.4"/>`;
    } else if (shapeKind === "diamond") {
      el = `<polygon points="200,8 378,60 200,112 22,60" fill="${fillRef}" stroke="${shapeStroke}" stroke-width="2.5" stroke-linejoin="round"/>`;
    } else if (shapeKind === "hex") {
      el = `<polygon points="62,14 338,14 388,60 338,106 62,106 12,60" fill="${fillRef}" stroke="${shapeStroke}" stroke-width="2.5" stroke-linejoin="round"/>`;
    } else if (shapeKind === "bow-card") {
      el = `<rect x="18" y="22" width="364" height="84" rx="22" fill="${fillRef}" stroke="${shapeStroke}" stroke-width="2.4" stroke-dasharray="6 3"/><path d="M200 22 C186 8 174 14 178 22 C174 30 186 34 200 22 Z" fill="${shapeStroke}"/><path d="M200 22 C214 8 226 14 222 22 C226 30 214 34 200 22 Z" fill="${shapeStroke}"/><circle cx="200" cy="22" r="4" fill="#ffffff" stroke="${shapeStroke}" stroke-width="1.5"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="122" viewBox="0 0 400 122">${defs}${el}<text x="200" y="66" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="16" font-weight="700" fill="#1e293b">${lbl}</text></svg>`;
  }, [shapeKind, shapeLabel, shapeFill, shapeFill2, shapeStroke, shapeGradient]);

  const wordArtSvg = useMemo(() => {
    const txt = escXml(wordArtText || "TITLE");
    const themes: Record<
      typeof wordArtStyle,
      { c1: string; c2: string; c3?: string; bg: string; stroke: string; ornament: string }
    > = {
      coquette: { c1: "#db2777", c2: "#f472b6", bg: "#fff1f7", stroke: "#f9a8d4", ornament: "🎀" },
      transgirl: { c1: "#0284c7", c2: "#f472b6", c3: "#38bdf8", bg: "#f0f9ff", stroke: "#f5a9b8", ornament: "🏳️‍⚧️" },
      "lesbian-sunset": { c1: "#d52d00", c2: "#ff9a56", c3: "#a30262", bg: "#fff7ed", stroke: "#d162a4", ornament: "🧡" },
      "cotton-candy": { c1: "#ec4899", c2: "#38bdf8", bg: "#f0f9ff", stroke: "#bae6fd", ornament: "✨" },
      gold: { c1: "#b45309", c2: "#f59e0b", bg: "#fffbeb", stroke: "#fcd34d", ornament: "✦" },
      aurora: { c1: "#4f46e5", c2: "#06b6d4", bg: "#eef2ff", stroke: "#a5b4fc", ornament: "✦" },
      shadow: { c1: "#1e293b", c2: "#475569", bg: "#f8fafc", stroke: "#cbd5e1", ornament: "" },
      matcha: { c1: "#365314", c2: "#84cc16", bg: "#f7fee7", stroke: "#bef264", ornament: "🍵" },
      pride: { c1: "#e11d48", c2: "#2563eb", c3: "#9333ea", bg: "#fdf4ff", stroke: "#e9d5ff", ornament: "🌈" },
      royal: { c1: "#312e81", c2: "#7c3aed", bg: "#f5f3ff", stroke: "#c4b5fd", ornament: "❖" },
    };
    const t = themes[wordArtStyle];
    const midStop = t.c3 ? `<stop offset="50%" stop-color="${t.c2}"/><stop offset="100%" stop-color="${t.c3}"/>` : `<stop offset="100%" stop-color="${t.c2}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="92" viewBox="0 0 520 92"><defs><linearGradient id="waGrad" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="${t.c1}"/>${midStop}</linearGradient></defs><rect x="6" y="8" width="508" height="76" rx="18" fill="${t.bg}" stroke="${t.stroke}" stroke-width="2"/><text x="262" y="57" text-anchor="middle" font-family="Georgia, serif" font-size="27" font-weight="800" fill="rgba(15,23,42,0.12)">${t.ornament ? `${t.ornament} ` : ""}${txt}${t.ornament ? ` ${t.ornament}` : ""}</text><text x="260" y="55" text-anchor="middle" font-family="Georgia, serif" font-size="27" font-weight="800" fill="url(#waGrad)">${t.ornament ? `${t.ornament} ` : ""}${txt}${t.ornament ? ` ${t.ornament}` : ""}</text></svg>`;
  }, [wordArtText, wordArtStyle]);

  const chartSvg = useMemo(() => {
    const maxVal = Math.max(10, ...chartData.map((d) => Number(d.value) || 0));
    const palette = CHART_PALETTES[chartPaletteKey].colors;
    let bodySvg = "";

    if (chartType === "bar") {
      const barW = Math.min(54, Math.floor(340 / Math.max(1, chartData.length)));
      const gap = Math.floor((420 - chartData.length * barW) / (chartData.length + 1));
      bodySvg =
        `<line x1="36" y1="185" x2="465" y2="185" stroke="#cbd5e1" stroke-width="1.5"/>` +
        `<line x1="36" y1="115" x2="465" y2="115" stroke="#f1f5f9" stroke-width="1" stroke-dasharray="4 4"/>` +
        chartData
          .map((d, i) => {
            const h = Math.round(((Number(d.value) || 0) / maxVal) * 136);
            const x = 40 + gap + i * (barW + gap);
            const y = 185 - h;
            return `<rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="7" fill="${palette[i % palette.length]}"/><text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" font-size="11" font-weight="600" fill="#334155">${d.value}</text><text x="${x + barW / 2}" y="205" text-anchor="middle" font-size="11" fill="#475569">${escXml(d.label)}</text>`;
          })
          .join("");
    } else if (chartType === "line") {
      const pts = chartData.map((d, i) => {
        const x = 60 + Math.round((i / Math.max(1, chartData.length - 1)) * 380);
        const y = 180 - Math.round(((Number(d.value) || 0) / maxVal) * 126);
        return { x, y, ...d };
      });
      const poly = pts.map((p) => `${p.x},${p.y}`).join(" ");
      const area = `${pts[0]?.x ?? 60},185 ${poly} ${pts[pts.length - 1]?.x ?? 440},185`;
      bodySvg =
        `<line x1="36" y1="185" x2="465" y2="185" stroke="#cbd5e1" stroke-width="1.5"/>` +
        `<polygon fill="${palette[0]}22" points="${area}"/>` +
        `<polyline fill="none" stroke="${palette[0]}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${poly}"/>` +
        pts
          .map(
            (p) =>
              `<circle cx="${p.x}" cy="${p.y}" r="5.5" fill="#ffffff" stroke="${palette[1]}" stroke-width="2.8"/><text x="${p.x}" y="${p.y - 11}" text-anchor="middle" font-size="11" font-weight="600" fill="#334155">${p.value}</text><text x="${p.x}" y="205" text-anchor="middle" font-size="11" fill="#475569">${escXml(p.label)}</text>`
          )
          .join("");
    } else {
      const sum = Math.max(1, chartData.reduce((a, b) => a + (Number(b.value) || 0), 0));
      let angle = -Math.PI / 2;
      const cx = 148;
      const cy = 124;
      const r = 74;
      bodySvg =
        chartData
          .map((d, i) => {
            const val = Number(d.value) || 0;
            const slice = (val / sum) * Math.PI * 2;
            const x1 = cx + r * Math.cos(angle);
            const y1 = cy + r * Math.sin(angle);
            angle += slice;
            const x2 = cx + r * Math.cos(angle);
            const y2 = cy + r * Math.sin(angle);
            const large = slice > Math.PI ? 1 : 0;
            const clr = palette[i % palette.length];
            const ly = 66 + i * 24;
            const pct = Math.round((val / sum) * 100);
            return `<path d="M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 ${large},1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${clr}" stroke="#ffffff" stroke-width="2"/><rect x="258" y="${ly - 10}" width="12" height="12" rx="4" fill="${clr}"/><text x="278" y="${ly}" font-size="12" fill="#334155">${escXml(d.label)}: ${val} (${pct}%)</text>`;
          })
          .join("") +
        (chartType === "donut"
          ? `<circle cx="${cx}" cy="${cy}" r="36" fill="#ffffff"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="13" font-weight="700" fill="#334155">${sum}</text>`
          : "");
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="232" viewBox="0 0 500 232"><rect width="500" height="232" rx="14" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/><text x="250" y="28" text-anchor="middle" font-family="-apple-system,sans-serif" font-size="14" font-weight="700" fill="#0f172a">${escXml(chartTitle)}</text>${bodySvg}</svg>`;
  }, [chartData, chartPaletteKey, chartTitle, chartType]);

  const smartArtSvg = useMemo(() => {
    const items = smartStepsText
      .split(/[,;\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);
    const list = items.length > 0 ? items : ["Step 1", "Step 2", "Step 3"];
    const palette = CHART_PALETTES[smartPaletteKey].colors;
    let innerSvg = "";

    if (smartKind === "process") {
      const boxW = Math.floor(412 / list.length);
      innerSvg = list
        .map((txt, i) => {
          const x = 20 + i * (boxW + 14);
          const clr = palette[i % palette.length];
          const arrow =
            i < list.length - 1
              ? `<polygon points="${x + boxW + 2},64 ${x + boxW + 12},72 ${x + boxW + 2},80" fill="#94a3b8"/>`
              : "";
          return `<rect x="${x}" y="40" width="${boxW}" height="64" rx="12" fill="${clr}"/><text x="${x + boxW / 2}" y="76" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#ffffff">${escXml(txt)}</text>${arrow}`;
        })
        .join("");
    } else if (smartKind === "cycle") {
      innerSvg =
        `<circle cx="250" cy="80" r="52" fill="none" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="5 4"/>` +
        list
          .map((txt, i) => {
            const ang = (i / list.length) * Math.PI * 2 - Math.PI / 2;
            const x = 250 + Math.cos(ang) * 124;
            const y = 80 + Math.sin(ang) * 46;
            const clr = palette[i % palette.length];
            return `<rect x="${x - 56}" y="${y - 18}" width="112" height="36" rx="18" fill="${clr}"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#ffffff">${escXml(txt)}</text>`;
          })
          .join("");
    } else if (smartKind === "timeline") {
      const stepX = 410 / Math.max(1, list.length - 1);
      innerSvg =
        `<line x1="45" y1="80" x2="455" y2="80" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round"/>` +
        list
          .map((txt, i) => {
            const cx = list.length === 1 ? 250 : 45 + i * stepX;
            const clr = palette[i % palette.length];
            const above = i % 2 === 0;
            return `<circle cx="${cx}" cy="80" r="10" fill="${clr}" stroke="#ffffff" stroke-width="2.5"/><text x="${cx}" y="${above ? 52 : 114}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#1e293b">${escXml(txt)}</text>`;
          })
          .join("");
    } else if (smartKind === "pyramid") {
      const levels = list.slice(0, 4);
      const lh = 28;
      innerSvg = levels
        .map((txt, i) => {
          const w = 130 + i * 76;
          const x = 250 - w / 2;
          const y = 20 + i * (lh + 4);
          return `<rect x="${x}" y="${y}" width="${w}" height="${lh}" rx="8" fill="${palette[i % palette.length]}"/><text x="250" y="${y + 18}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#ffffff">${escXml(txt)}</text>`;
        })
        .join("");
    } else {
      innerSvg = list
        .slice(0, 4)
        .map((txt, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const x = 34 + col * 222;
          const y = 22 + row * 60;
          return `<rect x="${x}" y="${y}" width="210" height="50" rx="12" fill="${palette[i % palette.length]}"/><text x="${x + 105}" y="${y + 30}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#ffffff">${escXml(txt)}</text>`;
        })
        .join("");
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="156" viewBox="0 0 500 156"><rect width="500" height="156" rx="14" fill="#fafafa" stroke="#e2e8f0" stroke-width="1.5"/>${innerSvg}</svg>`;
  }, [smartKind, smartPaletteKey, smartStepsText]);

  const insertTextBox = () => {
    const safeTitle = escXml(boxTitle);
    const safeBody = escXml(boxBody);
    if (boxPreset === "tint-amber") {
      onInsertHtml(
        `<blockquote data-para-border="box" data-para-bg="tint-amber"><p><strong>${safeTitle}</strong></p><p>${safeBody}</p></blockquote>`
      );
    } else {
      onInsertHtml(
        `<blockquote data-style-id="${boxPreset}"><p><strong>${safeTitle}</strong></p><p>${safeBody}</p></blockquote>`
      );
    }
    onClose();
  };

  const handleUploadCustomSticker = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/svg+xml,image/webp,image/gif,image/jpeg";
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        if (!dataUrl) return;
        const w = Math.max(48, Math.round((160 * scalePct) / 100));
        const wrapAttr = insertWrap !== "inline" ? ` data-wrap="${insertWrap}"` : "";
        onInsertHtml(
          `<p style="text-align:center"><img src="${dataUrl}" alt="${escXml(f.name)}"${wrapAttr} style="width:${w}px;max-width:100%;height:auto;display:inline-block" /></p>`
        );
        onClose();
      };
      reader.readAsDataURL(f);
    };
    input.click();
  };

  const handleAttachFileObject = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return;
      const preview =
        f.type.startsWith("text") || /\.(csv|json|txt|md)$/i.test(f.name)
          ? (await f.text()).slice(0, 260)
          : `${Math.round(f.size / 1024)} KB ${f.type || "Binary Object"}`;
      onInsertHtml(
        `<blockquote data-para-border="box" data-para-bg="tint-blue"><p><strong>📎 Embedded Object: ${escXml(f.name)}</strong></p><p>${escXml(preview)}</p></blockquote>`
      );
      onClose();
    };
    input.click();
  };

  const showPlacementBar = tab !== "textbox" && tab !== "object";

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card rich-objects-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Insert Illustrations, Stickers & Objects"
      >
        <div className="modal-header">
          <div className="sym-studio-title">
            <Sparkles size={16} />
            <h3>Illustrations, Stickers &amp; Objects Studio</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="sym-studio-tabs" style={{ flexWrap: "wrap" }}>
          {(
            [
              ["shape", "Shapes (12)", Shapes],
              ["sticker", `Stickers & Dividers (${CUTE_STICKERS_AND_DIVIDERS.length}) 🎀`, Heart],
              ["textbox", "Callout Cards", Box],
              ["wordart", "WordArt (10)", Sparkles],
              ["chart", "Charts (4)", BarChart3],
              ["smartart", "SmartArt (5)", Workflow],
              ["icon", `Color Badges (${VECTOR_ICONS.length})`, Type],
              ["object", "File Object", Paperclip],
            ] as [RichObjectTab, string, typeof Shapes][]
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              className={`sym-studio-tab ${tab === id ? "active" : ""}`}
              onClick={() => setTab(id)}
            >
              <Icon size={12} /> {label}
            </button>
          ))}
        </div>

        {showPlacementBar && (
          <div className="rich-insert-opts-bar">
            <div className="rich-opt-group">
              <span>Placement:</span>
              {(
                [
                  ["inline", "In Line"],
                  ["square-left", "Float Left"],
                  ["square-right", "Float Right"],
                  ["front", "Free Drag ✥"],
                ] as [InsertWrapPreset, string][]
              ).map(([wm, lbl]) => (
                <button
                  key={wm}
                  type="button"
                  className={`style-cat-pill ${insertWrap === wm ? "active" : ""}`}
                  onClick={() => setInsertWrap(wm)}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <label className="rich-scale-ctrl">
              <span>Size {scalePct}%</span>
              <input
                type="range"
                min={50}
                max={150}
                step={10}
                value={scalePct}
                onChange={(e) => setScalePct(Number(e.target.value))}
              />
            </label>
          </div>
        )}

        {tab === "shape" && (
          <div className="modal-body-stack">
            <div className="rich-live-preview-box" dangerouslySetInnerHTML={{ __html: shapeSvg }} />
            <div className="style-cat-pills">
              {(
                [
                  ["bow-card", "Bow Card 🎀"],
                  ["round", "Rounded"],
                  ["pill", "Pill"],
                  ["ribbon", "Ribbon"],
                  ["callout", "Speech"],
                  ["cloud", "Cloud ☁️"],
                  ["heart", "Heart 💖"],
                  ["star", "Star ★"],
                  ["arrow", "Arrow →"],
                  ["diamond", "Diamond"],
                  ["hex", "Hexagon"],
                  ["rect", "Rectangle"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  className={`style-cat-pill ${shapeKind === k ? "active" : ""}`}
                  onClick={() => setShapeKind(k)}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="field-label">
              Shape Label Text
              <input
                className="text-input"
                value={shapeLabel}
                onChange={(e) => setShapeLabel(e.target.value)}
              />
            </label>
            <div className="settings-row">
              <label className="field-label" style={{ flex: 1 }}>
                Fill 1
                <input type="color" value={shapeFill} onChange={(e) => setShapeFill(e.target.value)} />
              </label>
              <label className="field-label" style={{ flex: 1 }}>
                Fill 2 (Grad)
                <input type="color" value={shapeFill2} onChange={(e) => setShapeFill2(e.target.value)} />
              </label>
              <label className="field-label" style={{ flex: 1 }}>
                Border
                <input type="color" value={shapeStroke} onChange={(e) => setShapeStroke(e.target.value)} />
              </label>
              <label className="rc-toggle-pill" style={{ alignSelf: "flex-end" }}>
                <input
                  type="checkbox"
                  checked={shapeGradient}
                  onChange={(e) => setShapeGradient(e.target.checked)}
                />
                <span>Gradient</span>
              </label>
            </div>
            <div className="style-cat-pills">
              {[
                ["Transgirl 🏳️‍⚧️", "#e0f2fe", "#fce7f3", "#f472b6"],
                ["Lesbian Sunset 🧡", "#fff7ed", "#fdf2f8", "#d52d00"],
                ["Coquette Pink 🎀", "#fff1f7", "#fce7f3", "#f472b6"],
                ["Cotton Candy ✨", "#fdf2f8", "#e0f2fe", "#a78bfa"],
                ["Matcha Cream 🍵", "#f7fee7", "#ecfdf5", "#65a30d"],
                ["Academic Blue", "#eff6ff", "#dbeafe", "#2563eb"],
              ].map(([name, c1, c2, st]) => (
                <button
                  key={name}
                  type="button"
                  className="secondary-btn"
                  style={{ fontSize: 11, padding: "4px 8px" }}
                  onClick={() => {
                    setShapeFill(c1);
                    setShapeFill2(c2);
                    setShapeStroke(st);
                    setShapeGradient(true);
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                onInsertHtml(svgToDataImg(shapeSvg, `Shape: ${shapeLabel}`, 390, insertWrap, scalePct));
                onClose();
              }}
            >
              Insert Vector Shape
            </button>
          </div>
        )}

        {tab === "sticker" && (
          <div className="modal-body-stack">
            <div className="rich-sticker-toolbar">
              <div className="rich-search-wrap">
                <Search size={13} />
                <input
                  className="text-input"
                  value={stickerSearch}
                  onChange={(e) => setStickerSearch(e.target.value)}
                  placeholder="Search cats, ribbons, transgirl, lesbian, sakura…"
                />
              </div>
              <button
                type="button"
                className="secondary-btn"
                onClick={handleUploadCustomSticker}
                title="Upload your own PNG / SVG / WebP sticker"
              >
                <Upload size={13} /> Custom Sticker…
              </button>
            </div>
            <div className="style-cat-pills">
              {(
                [
                  ["all", `All (${CUTE_STICKERS_AND_DIVIDERS.length})`],
                  ["cats", "Cute Cats 🐱"],
                  ["pride", "Transgirl & Lesbian 🏳️‍⚧️🧡"],
                  ["coquette", "Coquette & Floral 🌸"],
                  ["study", "Study & Stamps ✨"],
                ] as [StickerCategory, string][]
              ).map(([cid, lbl]) => (
                <button
                  key={cid}
                  type="button"
                  className={`style-cat-pill ${stickerCat === cid ? "active" : ""}`}
                  onClick={() => setStickerCat(cid)}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="rich-stickers-grid">
              {filteredStickers.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`rich-sticker-card ${item.kind === "divider" ? "is-divider" : ""}`}
                  onClick={() => {
                    playNekoSound(item.category === "cats" ? "pet" : "cute");
                    onInsertHtml(svgToDataImg(item.svg, item.name, item.widthPx, insertWrap, scalePct));
                    onClose();
                  }}
                >
                  <div className="rich-sticker-svg" dangerouslySetInnerHTML={{ __html: item.svg }} />
                  <span>{item.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === "textbox" && (
          <div className="modal-body-stack">
            <div className="style-cat-pills">
              {(
                [
                  ["cute-note", "🎀 Ribbon Note"],
                  ["transgirl-ribbon", "🏳️‍⚧️ Transgirl Ribbon"],
                  ["lesbian-sunset-quote", "🧡 Sunset Quote"],
                  ["lavender-tip", "💜 Lavender Tip"],
                  ["matcha-box", "🍵 Matcha Box"],
                  ["callout", "💎 Sky Callout"],
                  ["abstract", "📘 Academic Box"],
                  ["tint-amber", "✨ Warm Amber"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`style-cat-pill ${boxPreset === id ? "active" : ""}`}
                  onClick={() => setBoxPreset(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="field-label">
              Card Header
              <input className="text-input" value={boxTitle} onChange={(e) => setBoxTitle(e.target.value)} />
            </label>
            <label className="field-label">
              Card Body Text
              <textarea className="text-input" rows={3} value={boxBody} onChange={(e) => setBoxBody(e.target.value)} />
            </label>
            <button type="button" className="primary-btn" onClick={insertTextBox}>
              Insert Styled Callout Card
            </button>
          </div>
        )}

        {tab === "wordart" && (
          <div className="modal-body-stack">
            <div className="rich-live-preview-box" dangerouslySetInnerHTML={{ __html: wordArtSvg }} />
            <label className="field-label">
              WordArt Headline
              <input className="text-input" value={wordArtText} onChange={(e) => setWordArtText(e.target.value)} />
            </label>
            <div className="style-cat-pills">
              {(
                [
                  ["coquette", "Coquette Pink 🎀"],
                  ["transgirl", "Transgirl Blossom 🏳️‍⚧️"],
                  ["lesbian-sunset", "Lesbian Sunset 🧡🩷"],
                  ["cotton-candy", "Cotton Candy ✨"],
                  ["gold", "Gold Foil"],
                  ["aurora", "Aurora"],
                  ["matcha", "Matcha 🍵"],
                  ["royal", "Royal Violet"],
                  ["pride", "Pride 🌈"],
                  ["shadow", "Classic 3D"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`style-cat-pill ${wordArtStyle === id ? "active" : ""}`}
                  onClick={() => setWordArtStyle(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                onInsertHtml(svgToDataImg(wordArtSvg, `WordArt: ${wordArtText}`, 480, insertWrap, scalePct));
                onClose();
              }}
            >
              Insert Vector WordArt Banner
            </button>
          </div>
        )}

        {tab === "chart" && (
          <div className="modal-body-stack">
            <div className="rich-live-preview-box" dangerouslySetInnerHTML={{ __html: chartSvg }} />
            <div className="settings-row">
              <label className="field-label" style={{ flex: 2 }}>
                Chart Title
                <input className="text-input" value={chartTitle} onChange={(e) => setChartTitle(e.target.value)} />
              </label>
              <label className="field-label" style={{ flex: 1 }}>
                Type
                <select value={chartType} onChange={(e) => setChartType(e.target.value as typeof chartType)}>
                  <option value="bar">Bar Chart</option>
                  <option value="line">Area / Line Chart</option>
                  <option value="pie">Pie Chart</option>
                  <option value="donut">Donut Chart</option>
                </select>
              </label>
              <label className="field-label" style={{ flex: 1 }}>
                Palette
                <select
                  value={chartPaletteKey}
                  onChange={(e) => setChartPaletteKey(e.target.value as keyof typeof CHART_PALETTES)}
                >
                  {Object.entries(CHART_PALETTES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 5, maxHeight: 145, overflowY: "auto" }}>
              {chartData.map((row, idx) => (
                <div key={idx} className="chart-row-item">
                  <input
                    className="text-input"
                    value={row.label}
                    onChange={(e) =>
                      setChartData((prev) => prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)))
                    }
                  />
                  <input
                    type="number"
                    className="text-input"
                    style={{ width: 85, flex: "none" }}
                    value={row.value}
                    onChange={(e) =>
                      setChartData((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, value: Number(e.target.value) } : r))
                      )
                    }
                  />
                  {chartData.length > 2 && (
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => setChartData((p) => p.filter((_, i) => i !== idx))}
                      title="Remove Row"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="fi-btn-grid">
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setChartData((p) => [...p, { label: `S${p.length + 1}`, value: 60 }])}
              >
                <Plus size={13} /> Add Data Row
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={() => {
                  onInsertHtml(svgToDataImg(chartSvg, `Chart: ${chartTitle}`, 480, insertWrap, scalePct));
                  onClose();
                }}
              >
                Insert Vector Chart
              </button>
            </div>
          </div>
        )}

        {tab === "smartart" && (
          <div className="modal-body-stack">
            <div className="rich-live-preview-box" dangerouslySetInnerHTML={{ __html: smartArtSvg }} />
            <div className="settings-row">
              <label className="field-label" style={{ flex: 1 }}>
                SmartArt Layout
                <select value={smartKind} onChange={(e) => setSmartKind(e.target.value as typeof smartKind)}>
                  <option value="process">Sequential Process Flow</option>
                  <option value="cycle">Continuous Radial Cycle</option>
                  <option value="matrix">2×2 Strategic Matrix</option>
                  <option value="timeline">Horizontal Milestone Timeline</option>
                  <option value="pyramid">Hierarchy Pyramid</option>
                </select>
              </label>
              <label className="field-label" style={{ flex: 1 }}>
                Color Palette
                <select
                  value={smartPaletteKey}
                  onChange={(e) => setSmartPaletteKey(e.target.value as keyof typeof CHART_PALETTES)}
                >
                  {Object.entries(CHART_PALETTES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field-label">
              Nodes (comma separated)
              <input className="text-input" value={smartStepsText} onChange={(e) => setSmartStepsText(e.target.value)} />
            </label>
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                onInsertHtml(svgToDataImg(smartArtSvg, `SmartArt (${smartKind})`, 480, insertWrap, scalePct));
                onClose();
              }}
            >
              Insert SmartArt Graphic
            </button>
          </div>
        )}

        {tab === "icon" && (
          <div className="modal-body-stack">
            <div className="icon-picker-grid">
              {VECTOR_ICONS.map((ic) => (
                <button
                  key={ic.name}
                  type="button"
                  className="icon-pick-card"
                  onClick={() => {
                    onInsertHtml(svgToDataImg(ic.svg, ic.name, 48, insertWrap, scalePct));
                    onClose();
                  }}
                >
                  <span dangerouslySetInnerHTML={{ __html: ic.svg }} />
                  <small>{ic.name}</small>
                </button>
              ))}
            </div>
            {onOpenSymbolStudio && (
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  onClose();
                  onOpenSymbolStudio();
                }}
              >
                <Sparkles size={13} /> Browse 50,000+ Open-Symbols &amp; Iconify Vector Icons…
              </button>
            )}
          </div>
        )}

        {tab === "object" && (
          <div className="modal-body-stack">
            <p className="panel-note" style={{ margin: 0 }}>
              Embed any external file preview card (.csv, .json, .txt, .pdf, .docx) or create an inline Object Container.
            </p>
            <button type="button" className="secondary-btn" onClick={handleAttachFileObject}>
              <Paperclip size={13} /> Choose File to Embed…
            </button>
            <label className="field-label">
              Object Title
              <input className="text-input" value={objName} onChange={(e) => setObjName(e.target.value)} />
            </label>
            <label className="field-label">
              Description
              <input className="text-input" value={objNotes} onChange={(e) => setObjNotes(e.target.value)} />
            </label>
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                onInsertHtml(
                  `<blockquote data-para-border="box" data-para-bg="tint-blue"><p><strong>📦 Embedded Object: ${escXml(objName)}</strong></p><p>${escXml(objNotes)}</p></blockquote>`
                );
                onClose();
              }}
            >
              Insert Embedded Object Box
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
