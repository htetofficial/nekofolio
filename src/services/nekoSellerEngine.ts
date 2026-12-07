/**
 * Neko Online Shop Assistant / Seller Mode Engine (Web & Shared Logic)
 *
 * Offline-first MSME Seller toolkit synced with Android Native Keyboard (`neko_seller_data.json`):
 * - 16 Categories (300+ Ready Myanmar Shop Replies for FB/TikTok/Telegram/Viber/Live Sale)
 * - 3 Adaptive Seller Tones: "female" (ရှင့်), "male" (ခင်ဗျာ), "neutral"
 * - 31 Quick Text-Expansion Shortcuts (`;mg`, `;ty`, `;price`, `;ss`, `;form`, ...) + Custom Shortcuts
 * - Seller Invoice Calculator (Unit Price × Qty - Discount % + Delivery Fee - Deposit = Total & Balance)
 * - 101 Shop/Fashion/Cosmetics Bilingual Vocab pairs, 12 Payment Abbreviations, 6 Promo Festival packs
 * - Shop Profile (Shop Name, Payment Account Lines, Default Fee) stored 100% locally in localStorage
 */

import sellerBundle from "../assets/neko-seller-data.json";

export type SellerTone = "female" | "male" | "neutral";

export interface SellerToneText {
  female: string;
  male: string;
  neutral: string;
}

export interface SellerCategoryDef {
  id: string;
  icon: string;
  labelMy: string;
  labelEn: string;
  industry: string;
}

export interface SellerTemplateItem {
  id: string;
  category: string;
  industry: string;
  language: string;
  shortcut: string | null;
  text: SellerToneText;
  keywords: string[];
  variables: Array<{ name: string; type: string }>;
  favorite: boolean;
  offline: boolean;
}

export interface SellerShortcutEntry {
  shortcut: string;
  text: SellerToneText;
}

export interface SellerVocabPair {
  en: string;
  my: string;
}

export interface SellerProfile {
  shopName: string;
  paymentAccounts: string;
  defaultPrice: string;
  defaultDeliveryFee: number;
  defaultDays: string;
  tone: SellerTone;
  favorites: string[];
  customShortcuts: Array<{ shortcut: string; text: string }>;
}

const SELLER_PROFILE_KEY = "nekofolio_seller_profile_v1";

export const DEFAULT_SELLER_PROFILE: SellerProfile = {
  shopName: "",
  paymentAccounts: "",
  defaultPrice: "15000",
  defaultDeliveryFee: 2500,
  defaultDays: "2-3",
  tone: "female",
  favorites: [
    "seller_greeting_001",
    "seller_pricing_001",
    "seller_stock_001",
    "seller_order_011",
    "seller_customer_info_001",
    "seller_payment_010",
  ],
  customShortcuts: [],
};

export const SELLER_CATEGORIES = sellerBundle.categories as SellerCategoryDef[];
export const SELLER_TEMPLATES = sellerBundle.items as SellerTemplateItem[];
export const SELLER_SHORTCUTS = sellerBundle.shortcuts as SellerShortcutEntry[];
export const SELLER_SHOP_VOCAB = sellerBundle.shopVocabulary as SellerVocabPair[];
export const SELLER_FASHION_VOCAB = sellerBundle.fashionVocabulary as SellerVocabPair[];
export const SELLER_COSMETICS_VOCAB = sellerBundle.cosmeticsVocabulary as SellerVocabPair[];
export const SELLER_PAYMENT_ABBREVS = sellerBundle.paymentAbbreviations as Array<{ abbr: string; meaning: string }>;
export const SELLER_PROMO_FESTIVALS = sellerBundle.promoFestivals as Array<{ label: string; keywords: string[] }>;
export const SELLER_WORD_BANKS = sellerBundle.wordBanks as Array<{ category: string; words: string[] }>;
export const SELLER_ORDER_FORM = sellerBundle.orderForm as SellerToneText;

/** Flat list of unique seller Myanmar words for prediction enrichment */
export const ALL_SELLER_WORDS: string[] = Array.from(
  new Set(SELLER_WORD_BANKS.flatMap((wb) => wb.words))
);

export function loadSellerProfile(): SellerProfile {
  try {
    const raw = localStorage.getItem(SELLER_PROFILE_KEY);
    if (!raw) return DEFAULT_SELLER_PROFILE;
    const parsed = JSON.parse(raw) as Partial<SellerProfile>;
    return {
      ...DEFAULT_SELLER_PROFILE,
      ...parsed,
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : DEFAULT_SELLER_PROFILE.favorites,
      customShortcuts: Array.isArray(parsed.customShortcuts) ? parsed.customShortcuts : [],
    };
  } catch {
    return DEFAULT_SELLER_PROFILE;
  }
}

export function saveSellerProfile(profile: SellerProfile): void {
  try {
    localStorage.setItem(SELLER_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function adaptToneString(text: string, tone: SellerTone): string {
  if (tone === "female") return text;
  if (tone === "male") {
    return text.replace(/ချစ်တို့ရေ/g, "မိတ်ဆွေတို့ရေ").replace(/ရှင့်/g, "ခင်ဗျာ");
  }
  return text
    .replace(/ပါရှင့်။$/gm, "ပါ။")
    .replace(/ပါတယ်ရှင့်။$/gm, "ပါတယ်။")
    .replace(/မယ်ရှင့်။$/gm, "မယ်။")
    .replace(/လဲရှင့်။$/gm, "လဲ။")
    .replace(/လားရှင့်။$/gm, "လား။")
    .replace(/ရှင့်။$/gm, "။")
    .replace(/ရှင့်\s*/g, "")
    .replace(/ချစ်တို့ရေ/g, "Customer များ")
    .replace(/။။/g, "။");
}

export function renderSellerText(
  toneText: SellerToneText,
  tone: SellerTone,
  profile: SellerProfile
): string {
  const base = toneText[tone] || toneText.female;
  return base
    .replace(/\{price\}/g, profile.defaultPrice || "15000")
    .replace(/\{days\}/g, profile.defaultDays || "2-3")
    .replace(/\{fee\}/g, String(profile.defaultDeliveryFee || 2500))
    .replace(/\{deposit\}/g, "10000")
    .replace(/\{balance\}/g, "19500")
    .replace(/\{total\}/g, "29500")
    .replace(/\{months\}/g, "6");
}

/**
 * Matches a `;shortcut` at the end of `textBeforeCaret` and returns replacement info.
 */
export function matchSellerShortcutAtEnd(
  textBeforeCaret: string,
  profile: SellerProfile
): { shortcut: string; expanded: string; replaceLen: number } | null {
  const m = textBeforeCaret.match(/(?:^|\s)(;[a-zA-Z0-9_]{2,16})$/);
  if (!m) return null;
  const typed = m[1].toLowerCase();

  const custom = profile.customShortcuts.find((c) => c.shortcut.toLowerCase() === typed);
  if (custom) {
    return {
      shortcut: typed,
      expanded: adaptToneString(custom.text, profile.tone),
      replaceLen: typed.length,
    };
  }

  const builtIn = SELLER_SHORTCUTS.find((s) => s.shortcut.toLowerCase() === typed);
  if (!builtIn) return null;
  return {
    shortcut: typed,
    expanded: renderSellerText(builtIn.text, profile.tone, profile),
    replaceLen: typed.length,
  };
}

/** Suggest matching `;` shortcuts while the user is typing `;...` */
export function suggestSellerShortcuts(
  prefixBeforeCaret: string,
  profile: SellerProfile,
  limit = 6
): Array<{ shortcut: string; expanded: string; replaceLen: number }> {
  const m = prefixBeforeCaret.match(/(?:^|\s)(;[a-zA-Z0-9_]*)$/);
  if (!m) return [];
  const token = m[1].toLowerCase();
  const out: Array<{ shortcut: string; expanded: string; replaceLen: number }> = [];

  for (const c of profile.customShortcuts) {
    if (c.shortcut.toLowerCase().startsWith(token)) {
      out.push({ shortcut: c.shortcut, expanded: adaptToneString(c.text, profile.tone), replaceLen: token.length });
    }
  }
  for (const s of SELLER_SHORTCUTS) {
    if (s.shortcut.toLowerCase().startsWith(token)) {
      out.push({ shortcut: s.shortcut, expanded: renderSellerText(s.text, profile.tone, profile), replaceLen: token.length });
    }
    if (out.length >= limit) break;
  }
  return out.slice(0, limit);
}

export function filterSellerTemplates(
  category: string,
  query: string,
  profile: SellerProfile,
  favoritesOnly = false
): SellerTemplateItem[] {
  const q = query.trim().toLowerCase();
  const favSet = new Set(profile.favorites);
  return SELLER_TEMPLATES.filter((item) => {
    if (favoritesOnly && !favSet.has(item.id)) return false;
    if (!favoritesOnly && !q && category !== "all" && item.category !== category) return false;
    if (!q) return true;
    return (
      item.text.female.toLowerCase().includes(q) ||
      item.text.male.toLowerCase().includes(q) ||
      (item.shortcut?.toLowerCase().includes(q) ?? false) ||
      item.keywords.some((k) => k.toLowerCase().includes(q))
    );
  });
}

export interface SellerInvoiceInput {
  itemName?: string;
  unitPrice: number;
  qty: number;
  discountPct: number;
  deliveryFee: number;
  paidAmount: number;
  tone: SellerTone;
  shopName?: string;
  paymentAccounts?: string;
}

export interface SellerInvoiceResult {
  subtotal: number;
  discountAmount: number;
  total: number;
  balanceDue: number;
  formattedText: string;
}

function fmtMMK(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

export function calculateSellerInvoice(inp: SellerInvoiceInput): SellerInvoiceResult {
  const unitPrice = Math.max(0, Number.isFinite(inp.unitPrice) ? inp.unitPrice : 0);
  const qty = Math.max(1, Number.isFinite(inp.qty) ? inp.qty : 1);
  const discountPct = Math.max(0, Math.min(100, Number.isFinite(inp.discountPct) ? inp.discountPct : 0));
  const deliveryFee = Math.max(0, Number.isFinite(inp.deliveryFee) ? inp.deliveryFee : 0);
  const paidAmount = Math.max(0, Number.isFinite(inp.paidAmount) ? inp.paidAmount : 0);

  const subtotal = Math.round(unitPrice * qty);
  const discountAmount = Math.round((subtotal * discountPct) / 100);
  const total = Math.max(0, subtotal - discountAmount + deliveryFee);
  const balanceDue = Math.max(0, total - paidAmount);

  const suffix = inp.tone === "female" ? "ပါရှင့်။" : inp.tone === "male" ? "ပါခင်ဗျာ။" : "ပါ။";
  const lines: string[] = [];
  if (inp.shopName?.trim()) lines.push(`🧾 ${inp.shopName.trim()} — Invoice`);
  else lines.push("🧾 ငွေတောင်းခံလွှာ (Invoice)");
  if (inp.itemName?.trim()) lines.push(`ပစ္စည်း — ${inp.itemName.trim()}`);
  lines.push(`ပစ္စည်းဖိုး (${fmtMMK(unitPrice)} × ${qty}) — ${fmtMMK(subtotal)} ကျပ်`);
  if (discountAmount > 0) lines.push(`လျှော့ဈေး (${discountPct}%) — −${fmtMMK(discountAmount)} ကျပ်`);
  if (deliveryFee > 0) lines.push(`ပို့ခ — ${fmtMMK(deliveryFee)} ကျပ်`);
  lines.push(`စုစုပေါင်း — ${fmtMMK(total)} ကျပ်`);
  if (paidAmount > 0) lines.push(`ပေးချေပြီးငွေ — ${fmtMMK(paidAmount)} ကျပ်`);
  lines.push(`ကျန်ငွေ — ${fmtMMK(balanceDue)} ကျပ်${suffix}`);
  if (inp.paymentAccounts?.trim()) {
    lines.push("", "💳 ငွေလွှဲရန်:", inp.paymentAccounts.trim());
  }

  return {
    subtotal,
    discountAmount,
    total,
    balanceDue,
    formattedText: lines.join("\n"),
  };
}

export function generateSellerPromoCaption(
  productName: string,
  priceStr: string,
  festivalTag: string,
  tone: SellerTone,
  shopName?: string
): string {
  const prod = productName.trim() || "ပစ္စည်းအသစ်လေး";
  const price = priceStr.trim() || "15,000";
  const head = festivalTag ? `✨ [${festivalTag}] ${prod} ✨` : `✨ ${prod} ရောက်ပါပြီနော် ✨`;
  const shopTag = shopName?.trim() ? `🏪 ${shopName.trim()} · ` : "";
  const body =
    `💰 အထူးဈေး — ${price} ကျပ်\n` +
    `📦 Instock အသင့်ရှိ · မြန်မာနိုင်ငံအနှံ့ Delivery ပို့ဆောင်ပေးပါတယ်\n` +
    `💬 မှာယူလိုပါက Chat Box (သို့) Comment မှာ မေးမြန်းနိုင်ပါတယ်${tone === "female" ? "ရှင့်။" : tone === "male" ? "ခင်ဗျာ။" : "။"}\n` +
    `${shopTag}#OnlineShopMM #MyanmarShop #NekoSeller #ReadyStock`;
  return `${head}\n${body}`;
}
