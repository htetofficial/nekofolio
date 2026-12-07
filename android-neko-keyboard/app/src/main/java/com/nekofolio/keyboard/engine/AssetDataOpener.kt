package com.nekofolio.keyboard.engine

import android.content.Context
import java.io.BufferedInputStream
import java.io.BufferedReader
import java.io.InputStreamReader
import java.util.zip.GZIPInputStream

/**
 * Universal Android Asset Opener.
 *
 * Android's `aapt2` resource compiler automatically decompresses `.gz` files inside
 * `src/main/assets/` and strips the `.gz` suffix in the final `.apk` (for example,
 * `dictionaries/ornagai-en-my.tsv.gz` becomes `dictionaries/ornagai-en-my.tsv`).
 * Trying `.gz` directly throws `FileNotFoundException` at runtime!
 *
 * This helper resolves BOTH stripped and `.gz` paths and peeks the first 2 magic bytes
 * (`0x1F 0x8B`) so gzipped and uncompressed assets both load cleanly 100% of the time.
 */
object AssetDataOpener {

    fun openReader(context: Context, assetPath: String): BufferedReader {
        val clean = assetPath.removePrefix("/")
        val base = clean.removeSuffix(".gz")
        val candidates = linkedSetOf(base, clean, "$base.gz")
        var lastErr: Exception? = null

        for (candidate in candidates) {
            try {
                val raw = context.assets.open(candidate)
                val bis = BufferedInputStream(raw, 32 * 1024)
                bis.mark(4)
                val b0 = bis.read()
                val b1 = bis.read()
                bis.reset()
                val stream = if (b0 == 0x1f && b1 == 0x8b) {
                    GZIPInputStream(bis, 32 * 1024)
                } else {
                    bis
                }
                return BufferedReader(InputStreamReader(stream, Charsets.UTF_8), 32 * 1024)
            } catch (e: Exception) {
                lastErr = e
            }
        }
        throw lastErr ?: java.io.FileNotFoundException("Bundled asset not found: $assetPath")
    }

    fun readText(context: Context, assetPath: String): String {
        return openReader(context, assetPath).use { it.readText() }
    }
}
