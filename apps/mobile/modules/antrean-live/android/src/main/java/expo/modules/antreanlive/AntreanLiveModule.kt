package expo.modules.antreanlive

import android.content.Context
import android.content.Intent
import android.os.Build
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * JS: AntreanLive.mulai(data) saat check-in (aplikasi di depan), perbarui(data) tiap
 * ada panggilan baru, selesai(data) saat dilayani (bisa diusap), hentikan() untuk melepas.
 */
class AntreanLiveModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext ?: throw Exceptions.AppContextLost()

  private var layananJalan = false

  override fun definition() = ModuleDefinition {
    Name("AntreanLive")

    Function("mulai") { data: Map<String, Any?> ->
      val d = DataAntrean.dariMap(data)
      val i = Intent(ctx, AntreanLiveService::class.java).putExtras(d.keBundle())
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) ctx.startForegroundService(i) else ctx.startService(i)
        layananJalan = true
      } catch (e: Exception) {
        // Android melarang memulai layanan latar dari belakang; tampilkan notifikasi biasa saja.
        AntreanLiveNotif.tampilkan(ctx, d)
      }
    }

    Function("perbarui") { data: Map<String, Any?> ->
      AntreanLiveNotif.tampilkan(ctx, DataAntrean.dariMap(data))
    }

    Function("selesai") { data: Map<String, Any?> ->
      val d = DataAntrean.dariMap(data).copy(selesai = true)
      if (layananJalan) {
        ctx.stopService(Intent(ctx, AntreanLiveService::class.java))
        layananJalan = false
      }
      AntreanLiveNotif.tampilkan(ctx, d)
    }

    Function("pesan") { d: Map<String, Any?> ->
      @Suppress("UNCHECKED_CAST")
      val aksi = (d["aksi"] as? List<Map<String, Any?>>).orEmpty().map { (it["label"] as? String ?: "") to (it["url"] as? String ?: "/") }
      AntreanLiveNotif.pesan(ctx, d["saluran"] as? String ?: "pengingat", d["judul"] as? String ?: "", d["isi"] as? String ?: "", d["url"] as? String ?: "/notifikasi", aksi)
    }

    Function("hentikan") {
      ctx.stopService(Intent(ctx, AntreanLiveService::class.java))
      layananJalan = false
      AntreanLiveNotif.hapus(ctx)
    }
  }
}
