const registry = require('./registry');
const exampleAdapter = require('./example.adapter');

// Bootstrap & Load Plugins
registry.register(exampleAdapter);

module.exports = registry;
