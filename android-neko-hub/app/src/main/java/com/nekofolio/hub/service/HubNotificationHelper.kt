package com.nekofolio.hub.service

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.nekofolio.hub.R
import com.nekofolio.hub.model.HubNotiType
import com.nekofolio.hub.model.HubNotificationItem
import com.nekofolio.hub.ui.MainActivity

/**
 * Real Android Notification Channels & Status Bar Notifier for Neko Hub v1.1.0.
 */
object HubNotificationHelper {

    const val CHANNEL_NEW_APPS = "neko_hub_new_apps"
    const val CHANNEL_UPDATES = "neko_hub_updates"

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
            nm.createNotificationChannel(
                NotificationChannel(
                    CHANNEL_NEW_APPS,
                    "New Neko Apps · App အသစ်များ",
                    NotificationManager.IMPORTANCE_HIGH,
                ).apply {
                    description = "Alerts whenever a brand-new Neko Ecosystem app is published."
                }
            )
            nm.createNotificationChannel(
                NotificationChannel(
                    CHANNEL_UPDATES,
                    "Neko App Updates · ဗားရှင်းအသစ်များ",
                    NotificationManager.IMPORTANCE_DEFAULT,
                ).apply {
                    description = "Alerts when installed or tracked Neko apps have a new version."
                }
            )
        }
    }

    fun hasNotificationPermission(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true
        return ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED
    }

    fun showSystemNotifications(context: Context, items: List<HubNotificationItem>) {
        if (items.isEmpty() || !hasNotificationPermission(context)) return
        ensureChannels(context)
        val nm = NotificationManagerCompat.from(context)

        items.take(4).forEachIndexed { idx, item ->
            val channel = if (item.type == HubNotiType.NEW_APP) CHANNEL_NEW_APPS else CHANNEL_UPDATES
            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("open_tab", "alerts")
                putExtra("focus_app_id", item.appId)
            }
            val pi = PendingIntent.getActivity(
                context,
                item.id.hashCode(),
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            val notif = NotificationCompat.Builder(context, channel)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(item.title)
                .setContentText(item.body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(item.body))
                .setPriority(if (item.type == HubNotiType.NEW_APP) NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_DEFAULT)
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build()
            try {
                nm.notify((System.currentTimeMillis().toInt() + idx), notif)
            } catch (_: SecurityException) {
                // permission denied at runtime
            }
        }
    }
}
