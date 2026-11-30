/* Dedicated Off-Main-Thread Proofing & Grammar Web Worker
 * Runs Harper WASM English grammar, Hunspell English spelling, write-good prose style,
 * and 68,506-word Myanmar SymSpell + Zawgyi detection completely off the UI thread.
 */
import {
  lintEnglishBlocksForEditor,
  type InlineLintMatch,
  type TextBlockSlice,
} from "../services/inlineEnglishGrammar";
import {
  checkMyanmarTextOffline,
  type MyanmarSpellMatch,
  type MyanmarSpellOptions,
} from "../services/myanmarSpellEngine";

type ProofingReq =
  | {
      id: number;
      type: "lintBlocks";
      blocks: TextBlockSlice[];
      options: {
        enableSpell: boolean;
        enableGrammar: boolean;
        enableStyle: boolean;
        customDictionary?: string[];
        ignoredKeys?: string[];
      };
    }
  | {
      id: number;
      type: "checkMyanmar";
      text: string;
      options?: MyanmarSpellOptions;
    };

self.addEventListener("message", (event: MessageEvent<ProofingReq>) => {
  const msg = event.data;
  void (async () => {
    try {
      if (msg.type === "lintBlocks") {
        const t0 = performance.now();
        const matches: InlineLintMatch[] = await lintEnglishBlocksForEditor(msg.blocks, {
          enableSpell: msg.options.enableSpell,
          enableGrammar: msg.options.enableGrammar,
          enableStyle: msg.options.enableStyle,
          customDictionary: msg.options.customDictionary,
          ignoredKeys: msg.options.ignoredKeys ? new Set(msg.options.ignoredKeys) : undefined,
        });
        self.postMessage({
          id: msg.id,
          ok: true,
          data: { matches, durationMs: Number((performance.now() - t0).toFixed(2)) },
        });
      } else if (msg.type === "checkMyanmar") {
        const t0 = performance.now();
        const matches: MyanmarSpellMatch[] = checkMyanmarTextOffline(msg.text, msg.options);
        self.postMessage({
          id: msg.id,
          ok: true,
          data: { matches, durationMs: Number((performance.now() - t0).toFixed(2)) },
        });
      }
    } catch (err) {
      self.postMessage({
        id: msg.id,
        ok: false,
        error: err instanceof Error ? err.message : "Proofing worker error",
      });
    }
  })();
});
