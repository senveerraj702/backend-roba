const BaseRobotAdapter = require('./base.adapter');
const logger = require('../utils/logger');
const COMMANDS = require('./commands');
const eventManager = require('../events/event.manager');

class ExampleRobotAdapter extends BaseRobotAdapter {
  constructor() {
    super('example_v1');
    
    // Announce supported capabilities to the portal
    this.registerCapability(COMMANDS.MOVEMENT.MOVE);
    this.registerCapability(COMMANDS.MOVEMENT.STOP);
    this.registerCapability(COMMANDS.CAMERA.PAN);
    this.registerCapability(COMMANDS.SPEECH.SPEAK);
  }

  // Transform vendor-specific payload into universal Portal payload
  normalizeTelemetry(rawTelemetry) {
    return {
      battery: rawTelemetry.bat_level || 100,
      status: rawTelemetry.state === 1 ? 'active' : 'idle',
      coords: { 
        x: rawTelemetry.px || 0, 
        y: rawTelemetry.py || 0 
      }
    };
  }

  // Handles standard Portal commands and translates them to vendor-specific outputs
  async executeCommand(robotId, commandType, payload) {
    if (!this.hasCapability(commandType)) {
      throw new Error(`Capability ${commandType} not supported by adapter ${this.type}`);
    }

    logger.info(`[${this.type}] Translating ${commandType} for robot ${robotId}`);

    let proprietaryPayload = {};

    switch (commandType) {
      case COMMANDS.MOVEMENT.MOVE:
        // Translate abstract {x, y, speed} to vendor proprietary payload
        proprietaryPayload = { cmd: 'M', v: payload.speed, p: [payload.x, payload.y] };
        break;
      case COMMANDS.MOVEMENT.STOP:
        proprietaryPayload = { cmd: 'HALT' };
        break;
      case COMMANDS.SPEECH.SPEAK:
        proprietaryPayload = { cmd: 'S', txt: payload.text };
        break;
      case COMMANDS.CAMERA.PAN:
        proprietaryPayload = { cmd: 'CP', ang: payload.angle };
        break;
    }

    // Publish to eventManager so the MQTT bridge delivers it to the physical robot
    eventManager.emit('command:send', { 
      robotId, 
      commandPayload: proprietaryPayload 
    });

    return { 
      success: true, 
      translated_payload: proprietaryPayload 
    };
  }
}

module.exports = new ExampleRobotAdapter();
