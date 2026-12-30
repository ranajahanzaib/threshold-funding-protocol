const path = require("node:path");

module.exports = {
  transpilePackages: [
    "@assurance/contract-abis",
    "@assurance/chain-config",
    "@assurance/shared",
  ],
  outputFileTracingRoot: path.join(__dirname, "../.."),
};
