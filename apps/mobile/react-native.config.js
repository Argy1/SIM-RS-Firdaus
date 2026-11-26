/**
 * react-native-worklets dan react-native-reanimated ikut terpasang otomatis sebagai peer
 * opsional (expo-modules-core, expo-router), padahal aplikasi tidak memakai Reanimated. Dikeluarkan dari autolinking agar build
 * C++-nya (yang jalurnya melebihi batas 260 karakter Windows) tidak ikut dikompilasi.
 */
module.exports = {
  dependencies: {
    'react-native-worklets': { platforms: { android: null, ios: null } },
    'react-native-reanimated': { platforms: { android: null, ios: null } },
  },
};
