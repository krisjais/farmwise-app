const path = require("node:path");

// Keep Metro rooted strictly inside mobile/ (prevents EMFILE & React 19 mismatch from parent dirs)
process.env.EXPO_NO_METRO_WORKSPACE_ROOT = "1";

const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Limit workers to prevent Windows EMFILE: too many open files
config.maxWorkers = 2;
config.watchFolders = [__dirname];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];

// Block Metro from ever resolving React/modules from parent FarmWise-brief directories while allowing nested node_modules inside mobile/
config.resolver.blockList = [
  /[\\/]FarmWise-brief[\\/](node_modules|frontend|backend|\.mongo-rs0)[\\/]/,
  /\.wt$/,
];

module.exports = config;
