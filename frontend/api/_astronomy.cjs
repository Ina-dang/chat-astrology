// The package's ESM entry is a .js file without a module type. Use its explicit
// CommonJS entry and a literal require so serverless file tracing includes it.
module.exports = require('astronomy-engine');
