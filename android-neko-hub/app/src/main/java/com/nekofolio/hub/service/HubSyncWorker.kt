package com.nekofolio.hub.service

import android.content.Context
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import com.nekofolio.hub.data.HubCatalogRepository
import java.util.concurrent.TimeUnit

/**
 * Periodic Background Sync Worker — automatically discovers newly published Neko Apps
 * & available updates and triggers real Android system notifications!
 */
class HubSyncWorker(
    appContext: Context,
    params: WorkerParameters,
) : Worker(appContext, params) {

    override fun doWork(): Result {
        val repo = HubCatalogRepository(applicationContext)
        if (!repo.notificationsEnabled) return Result.success()
        return try {
            val res = repo.syncLiveCatalog()
            if (res.newNotifications.isNotEmpty()) {
                HubNotificationHelper.showSystemNotifications(applicationContext, res.newNotifications)
            }
            Result.success()
        } catch (_: Exception) {
            Result.retry()
        }
    }

    companion object {
        private const val UNIQUE_WORK = "neko_hub_periodic_sync"

        fun schedule(context: Context, intervalHours: Long) {
            val wm = WorkManager.getInstance(context)
            if (intervalHours <= 0L) {
                wm.cancelUniqueWork(UNIQUE_WORK)
                return
            }
            val safeHours = intervalHours.coerceIn(1L, 24L)
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val req = PeriodicWorkRequestBuilder<HubSyncWorker>(safeHours, TimeUnit.HOURS)
                .setConstraints(constraints)
                .build()
            wm.enqueueUniquePeriodicWork(
                UNIQUE_WORK,
                ExistingPeriodicWorkPolicy.UPDATE,
                req,
            )
        }
    }
}
