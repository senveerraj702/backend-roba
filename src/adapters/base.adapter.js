const eventManager = require('../events/event.manager');

class BaseRobotAdapter {
  constructor(type) {
    if (new.target === BaseRobotAdapter) {
      throw new TypeError("Cannot construct BaseRobotAdapter instances directly");
    }
    this.type = type;
    this.capabilities = new Set();
  }

  registerCapability(capability) {
    this.capabilities.add(capability);
  }

  hasCapability(capability) {
    return this.capabilities.has(capability);
  }

  // Base execute method that subclasses MUST override
  async executeCommand(robotId, commandType, payload) {
    throw new Error(`executeCommand not implemented in ${this.type} adapter`);
  }

  // --- Common Abstract APIs ---

  async move(robotId, payload) {
    return this.executeCommand(robotId, 'movement:move', payload);
  }
  
  async stop(robotId) {
    return this.executeCommand(robotId, 'movement:stop', {});
  }

  async panCamera(robotId, angle) {
    return this.executeCommand(robotId, 'camera:pan', { angle });
  }

  async speak(robotId, text) {
    return this.executeCommand(robotId, 'speech:speak', { text });
  }

  // --- Telemetry Abstraction ---
  // Subclasses override this to transform proprietary vendor telemetry into normalized portal telemetry
  normalizeTelemetry(rawTelemetry) {
    return rawTelemetry; 
  }

  // Internal helper to broadcast structured portal events
  emitEvent(robotId, eventType, data) {
    eventManager.emit(eventType, { robotId, ...data });
  }
}

module.exports = BaseRobotAdapter;
