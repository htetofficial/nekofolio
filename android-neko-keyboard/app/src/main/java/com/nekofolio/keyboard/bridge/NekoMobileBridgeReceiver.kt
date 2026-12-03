package com.nekofolio.keyboard.bridge

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.nekofolio.keyboard.model.KeyboardPrefs
import com.nekofolio.keyboard.model.MyanmarLayoutType
import com.nekofolio.keyboard.model.NekoThemes

/**
 * Live Ecosystem Bridge between NekoMobile (com.nekofolio.mobile) and Neko Keyboard (com.nekofolio.keyboard).
 * Allows NekoMobile to:
 * - Sync pastel theme live into Neko Keyboard
 * - Switch active Myanmar layout live
 * - Pin notes/phrases directly into Neko Keyboard's Quick Snippets tray
 *
 * Strictly validates all incoming extras and never exposes sensitive data or clipboard history.
 */
class NekoMobileBridgeReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != ACTION_NEKO_SYNC) return
        val prefs = KeyboardPrefs(context)

        intent.getStringExtra(EXTRA_THEME_ID)?.trim()?.let { rawTheme ->
            val valid = NekoThemes.ALL.firstOrNull { it.id == rawTheme }
            if (valid != null) {
                prefs.themeId = valid.id
            }
        }

        intent.getStringExtra(EXTRA_LAYOUT_ID)?.trim()?.let { rawLayout ->
            val valid = MyanmarLayoutType.entries.firstOrNull { it.id == rawLayout }
            if (valid != null) {
                prefs.myanmarLayout = valid
            }
        }

        intent.getStringExtra(EXTRA_ADD_SNIPPET)?.trim()?.let { rawSnippet ->
            if (rawSnippet.isNotEmpty() && rawSnippet.length <= 280) {
                prefs.addQuickSnippet(rawSnippet)
            }
        }

        intent.getStringExtra(EXTRA_ADD_WORD)?.trim()?.let { rawWord ->
            if (rawWord.length in 2..48 && !rawWord.contains('\n')) {
                prefs.addPersonalWord(rawWord)
            }
        }
    }

    companion object {
        const val ACTION_NEKO_SYNC = "com.nekofolio.keyboard.ACTION_NEKO_SYNC"
        const val EXTRA_THEME_ID = "theme_id"
        const val EXTRA_LAYOUT_ID = "layout_id"
        const val EXTRA_ADD_SNIPPET = "add_snippet"
        const val EXTRA_ADD_WORD = "add_word"
    }
}
