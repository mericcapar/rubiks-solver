// cubejs 1.3.2 (https://github.com/ldez/cubejs, MIT license: see LICENSE).
// We copy its two solver files here instead of installing it from npm, because the
// npm package wrongly depends on an old copy of npm itself, which broke our installs.
// Only change: solve.js always loads cube.js with require().
module.exports = require("./cube");
require("./solve");
