package com.nekofolio.mobile.bridge

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.view.inputmethod.InputMethodManager

/**
 * Live OS-Level Integration Bridge between NekoMobile, Neko Keyboard (com.nekofolio.keyboard)
 * and Neko Hub (com.nekofolio.hub).
 */
object NekoKeyboardBridge {

    const val KEYBOARD_PACKAGE = "com.nekofolio.keyboard"
    const val HUB_PACKAGE = "com.nekofolio.hub"
    const val ACTION_NEKO_SYNC = "com.nekofolio.keyboard.ACTION_NEKO_SYNC"
    const val EXTRA_THEME_ID = "theme_id"
    const val EXTRA_LAYOUT_ID = "layout_id"
    const val EXTRA_ADD_SNIPPET = "add_snippet"
    const val EXTRA_ADD_WORD = "add_word"

    const val KEYBOARD_DOWNLOAD_URL =
        "https://github.com/htetofficial/nekofolio/releases/download/v1.2.2-neko-keyboard/Neko-Keyboard_1.2.2_Android.apk"
    const val NEKO_HUB_WEB_URL = "https://htetofficial.github.io/nekofolio/hub/"

    enum class ConnectionState {
        NOT_INSTALLED,
        INSTALLED_NOT_ENABLED,
        ENABLED_NOT_ACTIVE,
        ACTIVE_CONNECTED,
    }

    fun getConnectionState(context: Context): ConnectionState {
        if (!isInstalled(context)) return ConnectionState.NOT_INSTALLED
        if (!isEnabled(context)) return ConnectionState.INSTALLED_NOT_ENABLED
        if (!isActiveDefault(context)) return ConnectionState.ENABLED_NOT_ACTIVE
        return ConnectionState.ACTIVE_CONNECTED
    }

    fun isPackageInstalled(context: Context, pkg: String): Boolean {
        val pm = context.packageManager
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.getPackageInfo(pkg, PackageManager.PackageInfoFlags.of(0))
            } else {
                @Suppress("DEPRECATION")
                pm.getPackageInfo(pkg, 0)
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    fun isInstalled(context: Context): Boolean {
        if (isPackageInstalled(context, KEYBOARD_PACKAGE)) return true
        val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager ?: return false
        return imm.inputMethodList.any { it.packageName == KEYBOARD_PACKAGE }
    }

    fun isEnabled(context: Context): Boolean {
        val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager ?: return false
        return imm.enabledInputMethodList.any { it.packageName == KEYBOARD_PACKAGE }
    }

    fun isActiveDefault(context: Context): Boolean {
        val current = Settings.Secure.getString(context.contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD).orEmpty()
        return current.startsWith("$KEYBOARD_PACKAGE/")
    }

    fun syncTheme(context: Context, themeId: String): Boolean {
        if (!isInstalled(context)) return false
        val intent = Intent(ACTION_NEKO_SYNC).apply {
            setPackage(KEYBOARD_PACKAGE)
            putExtra(EXTRA_THEME_ID, themeId)
        }
        context.sendBroadcast(intent)
        return true
    }

    fun syncLayout(context: Context, layoutId: String): Boolean {
        if (!isInstalled(context)) return false
        val intent = Intent(ACTION_NEKO_SYNC).apply {
            setPackage(KEYBOARD_PACKAGE)
            putExtra(EXTRA_LAYOUT_ID, layoutId)
        }
        context.sendBroadcast(intent)
        return true
    }

    fun pinSnippetToKeyboard(context: Context, text: String): Boolean {
        val clean = text.trim()
        if (clean.isEmpty() || !isInstalled(context)) return false
        val intent = Intent(ACTION_NEKO_SYNC).apply {
            setPackage(KEYBOARD_PACKAGE)
            putExtra(EXTRA_ADD_SNIPPET, clean.take(280))
        }
        context.sendBroadcast(intent)
        return true
    }

    fun addPersonalWordToKeyboard(context: Context, word: String): Boolean {
        val clean = word.trim()
        if (clean.length !in 2..48 || clean.contains('\n') || !isInstalled(context)) return false
        val intent = Intent(ACTION_NEKO_SYNC).apply {
            setPackage(KEYBOARD_PACKAGE)
            putExtra(EXTRA_ADD_WORD, clean)
        }
        context.sendBroadcast(intent)
        return true
    }

    fun openNekoKeyboardApp(context: Context): Boolean {
        val launchIntent = context.packageManager.getLaunchIntentForPackage(KEYBOARD_PACKAGE) ?: return false
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(launchIntent)
        return true
    }

    fun openNekoHubOrWeb(context: Context) {
        val launchIntent = context.packageManager.getLaunchIntentForPackage(HUB_PACKAGE)
        if (launchIntent != null) {
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(launchIntent)
        } else {
            openUrl(context, NEKO_HUB_WEB_URL)
        }
    }

    fun openEnableKeyboardSettings(context: Context) {
        context.startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        })
    }

    fun showKeyboardPicker(context: Context) {
        val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
        imm?.showInputMethodPicker()
    }

    fun openUrl(context: Context, url: String) {
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        })
    }
}
