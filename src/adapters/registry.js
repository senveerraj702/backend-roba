const logger = require('../utils/logger');

class AdapterRegistry {
  constructor() {
    this.adapters = new Map();
  }

  register(adapterInstance) {
    if (!adapterInstance.type) {
      throw new Error('Adapter must define a "type" property');
    }
    this.adapters.set(adapterInstance.type, adapterInstance);
    logger.info(`[Plugin Loaded] Registered robot adapter: ${adapterInstance.type}`);
  }

  getAdapter(type) {
    const adapter = this.adapters.get(type);
    if (!adapter) {
      throw new Error(`Adapter not found for type: ${type}`);
    }
    return adapter;
  }
  
  getAllCapabilities() {
    const cap = {};
    for (const [type, adapter] of this.adapters.entries()) {
      cap[type] = Array.from(adapter.capabilities);
    }
    return cap;
  }
}

module.exports = new AdapterRegistry();
