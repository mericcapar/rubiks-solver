// Metro bundles the app. We only add one thing to Expo's default settings:
// ".bin" files are assets, so the solver tables (assets/solver-tables.bin) ship with the app.
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push("bin");

module.exports = config;
