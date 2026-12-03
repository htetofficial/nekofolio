package com.nekofolio.hub.service

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * Native In-App APK Downloader + SHA-256 Verifier + Android Package Installer launcher.
 */
object ApkDownloaderInstaller {

    data class DownloadOutcome(
        val file: File?,
        val sha256: String = "",
        val error: String? = null,
    )

    fun downloadApk(
        context: Context,
        downloadUrl: String,
        fileName: String,
        expectedSha256: String = "",
        onProgress: (percent: Int, downloadedMb: Double, totalMb: Double) -> Unit,
    ): DownloadOutcome {
        val dir = File(context.cacheDir, "apks").apply { mkdirs() }
        val safeName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_").ifBlank { "neko_app.apk" }
        val target = File(dir, safeName)
        val tmp = File(dir, "$safeName.tmp")

        try {
            var currentUrl = downloadUrl
            var conn: HttpURLConnection
            var redirects = 0
            while (true) {
                conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 20000
                    readTimeout = 30000
                    instanceFollowRedirects = false
                    setRequestProperty("User-Agent", "NekoHub-Android/1.1.0")
                }
                val code = conn.responseCode
                if (code in listOf(301, 302, 303, 307, 308) && redirects < 6) {
                    val next = conn.getHeaderField("Location") ?: break
                    conn.disconnect()
                    currentUrl = next
                    redirects++
                } else {
                    break
                }
            }
            if (conn.responseCode !in 200..299) {
                return DownloadOutcome(null, error = "HTTP ${conn.responseCode}")
            }

            val total = conn.contentLengthLong.coerceAtLeast(1L)
            val digest = MessageDigest.getInstance("SHA-256")
            var downloaded = 0L
            conn.inputStream.use { input ->
                FileOutputStream(tmp).use { out ->
                    val buf = ByteArray(16384)
                    var read: Int
                    while (input.read(buf).also { read = it } != -1) {
                        out.write(buf, 0, read)
                        digest.update(buf, 0, read)
                        downloaded += read
                        val pct = ((downloaded * 100L) / total).toInt().coerceIn(1, 100)
                        onProgress(pct, downloaded / (1024.0 * 1024.0), total / (1024.0 * 1024.0))
                    }
                }
            }
            conn.disconnect()

            val computedSha = digest.digest().joinToString("") { "%02x".format(it) }
            if (expectedSha256.isNotBlank() && !computedSha.equals(expectedSha256.trim(), ignoreCase = true)) {
                tmp.delete()
                return DownloadOutcome(null, computedSha, error = "SHA-256 checksum mismatch!")
            }
            if (target.exists()) target.delete()
            tmp.renameTo(target)
            return DownloadOutcome(target, computedSha)
        } catch (e: Exception) {
            tmp.delete()
            return DownloadOutcome(null, error = e.message ?: "Download failed")
        }
    }

    fun launchSystemPackageInstaller(context: Context, apkFile: File): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.packageManager.canRequestPackageInstalls()) {
            val permIntent = Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:${context.packageName}"),
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(permIntent)
            return false
        }
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", apkFile)
        val installIntent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(installIntent)
        return true
    }
}
