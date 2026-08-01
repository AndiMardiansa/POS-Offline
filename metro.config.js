const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Tambahkan ekstensi wasm ke assetExts
config.resolver.assetExts.push('wasm');

module.exports = config;