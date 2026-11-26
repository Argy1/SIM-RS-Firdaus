package expo.modules.antreanlive

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle

/**
 * Isi notifikasi antrean yang menempel. Satu data kelas, satu pembangun, dipakai
 * oleh modul (perbarui langsung) dan oleh layanan latar (startForeground).
 */
data class DataAntrean(
  val kode: String,
  val judul: String,
  val isi: String,
  val kiri: String,
  val kanan: String,
  val terisi: Int,
  val total: Int,
  val nomorAnda: String,
  val giliran: Boolean,
  val selesai: Boolean,
) {
  fun keBundle() = Bundle().apply {
    putString("kode", kode); putString("judul", judul); putString("isi", isi)
    putString("kiri", kiri); putString("kanan", kanan); putInt("terisi", terisi)
    putInt("total", total); putString("nomorAnda", nomorAnda)
    putBoolean("giliran", giliran); putBoolean("selesai", selesai)
  }

  companion object {
    fun dariBundle(b: Bundle) = DataAntrean(
      kode = b.getString("kode") ?: "",
      judul = b.getString("judul") ?: "",
      isi = b.getString("isi") ?: "",
      kiri = b.getString("kiri") ?: "",
      kanan = b.getString("kanan") ?: "",
      terisi = b.getInt("terisi"),
      total = b.getInt("total"),
      nomorAnda = b.getString("nomorAnda") ?: "",
      giliran = b.getBoolean("giliran"),
      selesai = b.getBoolean("selesai"),
    )

    fun dariMap(m: Map<String, Any?>) = DataAntrean(
      kode = m["kode"] as? String ?: "",
      judul = m["judul"] as? String ?: "",
      isi = m["isi"] as? String ?: "",
      kiri = m["kiri"] as? String ?: "",
      kanan = m["kanan"] as? String ?: "",
      terisi = (m["terisi"] as? Number)?.toInt() ?: 0,
      total = (m["total"] as? Number)?.toInt() ?: 0,
      nomorAnda = m["nomorAnda"] as? String ?: "",
      giliran = m["giliran"] as? Boolean ?: false,
      selesai = m["selesai"] as? Boolean ?: false,
    )
  }
}

object AntreanLiveNotif {
  const val ID_NOTIF = 4012
  const val KANAL = "antrean_menempel"
  private const val KANAL_LAMA = "antrean_live"
  private const val NAVY = 0xFF1C3968.toInt()

  fun siapkanKanal(ctx: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    nm.deleteNotificationChannel(KANAL_LAMA)
    if (nm.getNotificationChannel(KANAL) != null) return
    // Prioritas normal (tampil di bagian utama & layar kunci) tetapi tanpa bunyi/getar:
    // bunyi "3 nomor lagi" dan "Giliran Anda" datang dari saluran Antrean.
    val k = NotificationChannel(KANAL, "Antrean live", NotificationManager.IMPORTANCE_DEFAULT).apply {
      description = "Posisi antrean yang menempel di layar kunci sampai giliran Anda"
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setSound(null, null)
      enableVibration(false)
      setShowBadge(false)
    }
    nm.createNotificationChannel(k)
  }

  private fun tautan(ctx: Context, uri: String, kodeReq: Int): PendingIntent {
    val i = Intent(Intent.ACTION_VIEW, Uri.parse(uri)).apply {
      setPackage(ctx.packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
    return PendingIntent.getActivity(ctx, kodeReq, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun ikonKecil(ctx: Context): Int {
    val id = ctx.resources.getIdentifier("notification_icon", "drawable", ctx.packageName)
    return if (id != 0) id else ctx.applicationInfo.icon
  }

  fun bangun(ctx: Context, d: DataAntrean): Notification {
    siapkanKanal(ctx)
    val b = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(ctx, KANAL)
    else @Suppress("DEPRECATION") Notification.Builder(ctx)

    val buka = tautan(ctx, "firdauscare://karcis/${d.kode}", 1)
    val arah = tautan(ctx, "firdauscare://karcis/${d.kode}?arah=1", 2)

    b.setSmallIcon(ikonKecil(ctx))
      .setColor(NAVY)
      .setContentTitle(d.judul)
      .setContentText(d.isi)
      .setSubText(if (d.kanan.isNotBlank()) "${d.kiri} · ${d.kanan}" else d.kiri)
      .setContentIntent(buka)
      .setOngoing(!d.selesai)
      .setAutoCancel(d.selesai)
      .setOnlyAlertOnce(true)
      .setShowWhen(false)
      .setCategory(Notification.CATEGORY_PROGRESS)
      // Grup sendiri: tanpa ini Android mengelompokkan otomatis dan ringkasan grup membuat semuanya senyap.
      .setGroup("fc_antrean_live")
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setStyle(Notification.BigTextStyle().bigText("${d.isi}\n${d.kiri} · ${d.kanan}"))

    if (!d.selesai) {
      b.addAction(Notification.Action.Builder(null, "Lihat karcis", buka).build())
      b.addAction(Notification.Action.Builder(null, "Arah ke ruang", arah).build())
    }

    val total = d.total.coerceAtLeast(1)
    if (!d.selesai && Build.VERSION.SDK_INT >= 36) {
      // Android 16: gaya progres bersegmen dengan titik posisi pasien, dan Live Update di bilah status.
      val gaya = Notification.ProgressStyle()
        .setStyledByProgress(true)
        .setProgress(d.terisi.coerceIn(0, total))
      for (i in 1..total) gaya.addProgressSegment(Notification.ProgressStyle.Segment(1).setColor(NAVY))
      gaya.addProgressPoint(Notification.ProgressStyle.Point(total).setColor(if (d.giliran) 0xFFF37A74.toInt() else NAVY))
      b.setStyle(gaya)
      b.setShortCriticalText(d.nomorAnda)
      b.extras.putBoolean("android.requestPromotedOngoing", true)
    } else if (!d.selesai) {
      b.setProgress(total, d.terisi.coerceIn(0, total), false)
    }
    if (d.giliran) b.setColorized(false)
    return b.build()
  }

  fun tampilkan(ctx: Context, d: DataAntrean) {
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    nm.notify(ID_NOTIF, bangun(ctx, d))
  }

  /**
   * Push biasa (giliran, jadwal, hasil, pengingat) di saluran yang dibuat expo-notifications.
   * Ketukan & tombol berupa tautan firdauscare://… yang dibuka Expo Router.
   */
  fun pesan(ctx: Context, saluran: String, judul: String, isi: String, url: String, aksi: List<Pair<String, String>>) {
    val b = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(ctx, saluran)
    else @Suppress("DEPRECATION") Notification.Builder(ctx)
    val kode = (System.currentTimeMillis() % 100000).toInt()
    b.setSmallIcon(ikonKecil(ctx))
      .setColor(NAVY)
      .setContentTitle(judul)
      .setContentText(isi)
      .setStyle(Notification.BigTextStyle().bigText(isi))
      .setAutoCancel(true)
      .setCategory(if (saluran == "antrean") Notification.CATEGORY_REMINDER else Notification.CATEGORY_MESSAGE)
      .setVisibility(if (saluran == "antrean") Notification.VISIBILITY_PUBLIC else Notification.VISIBILITY_PRIVATE)
      .setContentIntent(tautan(ctx, "firdauscare:/$url", kode))
      .setGroup("fc_${saluran}_$kode")
    aksi.forEachIndexed { i, (label, tujuan) -> b.addAction(Notification.Action.Builder(null, label, tautan(ctx, "firdauscare:/$tujuan", kode * 10 + i + 1)).build()) }
    @Suppress("DEPRECATION")
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) b.setPriority(if (saluran == "antrean" || saluran == "jadwal") Notification.PRIORITY_MAX else Notification.PRIORITY_DEFAULT)
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    nm.notify(kode, b.build())
  }

  fun hapus(ctx: Context) {
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    nm.cancel(ID_NOTIF)
  }
}
