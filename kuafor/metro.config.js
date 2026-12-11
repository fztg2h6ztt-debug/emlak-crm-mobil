// Bu klasör ayrı bir uygulama ama paketleri depo kökündeki node_modules'tan kullanır.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const rootModules = path.resolve(__dirname, '..', 'node_modules');
config.watchFolders = [rootModules];
config.resolver.nodeModulesPaths = [rootModules];
module.exports = config;
