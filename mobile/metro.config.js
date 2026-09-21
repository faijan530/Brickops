const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Ignore gradle plugin build files in node_modules from metro file map watcher
config.resolver.blockList = [
  /node_modules[\\/]expo-modules-core[\\/]expo-module-gradle-plugin[\\/].*/,
];

module.exports = config;
