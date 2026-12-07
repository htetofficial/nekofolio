export declare const NEKO_MYANMAR_STANDARD_VERSION: "1.0.0";

export type NmsLangId =
  | "myanmar3"
  | "pali"
  | "myanglish"
  | "shan"
  | "mon"
  | "sgaw-karen"
  | "geba-karen"
  | "rakhine"
  | "kayah"
  | "roman-pali"
  | "english";

export type NmsInputMethod = "logical" | "visual";

export interface NmsCompositionState {
  preBase: string;
}

export interface NmsCompositionResult {
  emit: string;
  replacePrevChars: number;
  nextState: NmsCompositionState;
  normalized: boolean;
}

export function getMyanmarMarkOrder(cp: number): number;
export function normalizeMyanmarSyllable(syllable: string): string;
export function autoFixMyanmarVisualOrder(text: string): string;
export function composeMyanmarKeystroke(
  char: string,
  lang: NmsLangId,
  method: NmsInputMethod,
  state: NmsCompositionState,
  trailingContext: string
): NmsCompositionResult;
export function flushMyanmarPreBase(
  trailingContext: string,
  preBase: string,
  followChar?: string
): { emit: string; replacePrevChars: number };
export function computeMyanmarBackspaceDeleteCount(textBeforeCaret: string): number;
