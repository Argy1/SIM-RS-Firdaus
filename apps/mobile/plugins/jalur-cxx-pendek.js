/**
 * Config plugin: jalur build C++ (CMake/ninja) pustaka native dipindah ke folder
 * pendek apps/mobile/.cxx/<pustaka>. Jalur pnpm (node_modules/.pnpm/...) di Windows
 * melewati batas 260 karakter sehingga ninja selalu menganggap build.ninja "kotor".
 */
const { withAppBuildGradle, withProjectBuildGradle } = require('expo/config-plugins');

const PENANDA = '// firdaus:jalur-cxx-pendek';
const POTONGAN = `
${PENANDA}
def aturCxxPendek = { p ->
  // Diatur saat plugin dipasang (masih dalam evaluasi), sebelum AGP membaca nilainya.
  p.android.externalNativeBuild.cmake.buildStagingDirectory = new File(rootDir, "../.cxx/" + p.name)
  // Jalur objek yang melewati 240 karakter di-hash oleh CMake (batas Windows 260).
  p.android.defaultConfig.externalNativeBuild.cmake.arguments("-DCMAKE_OBJECT_PATH_MAX=240")
}
subprojects { p ->
  p.pluginManager.withPlugin('com.android.library') { aturCxxPendek(p) }
}
`;

/** Modul aplikasi (appmodules + codegen) diatur langsung di app/build.gradle. */
const POTONGAN_APP = `
${PENANDA}
android {
  externalNativeBuild { cmake { buildStagingDirectory = new File(rootDir, "../.cxx/app").canonicalFile } }
  defaultConfig { externalNativeBuild { cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=250" } } }
}
`;

/**
 * Build rilis menjalankan hermesc lewat `cmd /c` tanpa tanda kutip, sehingga gagal bila
 * jalur proyek berspasi (mis. "D:\Projekan\SIM RS"). Di Windows, hermesc disalin ke folder
 * tanpa spasi lalu dipakai dari sana.
 */
const PENANDA_HERMES = '// firdaus:hermesc-tanpa-spasi';
const POTONGAN_HERMES = `
${PENANDA_HERMES}
def akarAsli = new File(["node", "--print", "require.resolve('hermes-compiler/package.json', { paths: [require.resolve('react-native/package.json')] })"].execute(null, rootDir).text.trim()).getParentFile()
if (System.getProperty("os.name").toLowerCase().contains("windows") && akarAsli.absolutePath.contains(" ")) {
  def akarSalinan = new File(System.getenv("LOCALAPPDATA") ?: System.getProperty("java.io.tmpdir"), "firdaus-hermesc")
  if (!akarSalinan.absolutePath.contains(" ")) {
    project.copy { from(new File(akarAsli, "hermesc")); into(new File(akarSalinan, "hermesc")) }
    react { hermesCommand = akarSalinan.absolutePath.replace(File.separator, '/') + "/hermesc/%OS-BIN%/hermesc" }
  }
}
`;

module.exports = function jalurCxxPendek(config) {
  config = withProjectBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes(PENANDA)) c.modResults.contents += POTONGAN;
    return c;
  });
  return withAppBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes(PENANDA)) c.modResults.contents += POTONGAN_APP;
    if (!c.modResults.contents.includes(PENANDA_HERMES)) c.modResults.contents += POTONGAN_HERMES;
    return c;
  });
};
