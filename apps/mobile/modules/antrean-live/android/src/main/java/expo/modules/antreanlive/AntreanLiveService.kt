package expo.modules.antreanlive

import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder

/**
 * Layanan latar selama pasien menunggu giliran: menjaga proses aplikasi tetap hidup
 * (koneksi realtime ke server antrean) dan memegang notifikasi yang menempel.
 * Pembaruan isi berikutnya dikirim modul langsung lewat NotificationManager.
 */
class AntreanLiveService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val data = intent?.extras?.let { DataAntrean.dariBundle(it) }
    if (data == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    val notif = AntreanLiveNotif.bangun(this, data)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(AntreanLiveNotif.ID_NOTIF, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(AntreanLiveNotif.ID_NOTIF, notif)
    }
    return START_NOT_STICKY
  }

  override fun onTimeout(startId: Int, fgsType: Int) {
    stopSelf()
  }
}
