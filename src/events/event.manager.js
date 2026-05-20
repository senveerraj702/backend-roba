const EventEmitter = require('events');

class EventManager extends EventEmitter {
  constructor() {
    super();
    // Increase limit if many listeners are expected
    this.setMaxListeners(20);
  }
}

// Singleton instance to bridge MQTT, WebSockets, and internal services
const eventManager = new EventManager();

module.exports = eventManager;
