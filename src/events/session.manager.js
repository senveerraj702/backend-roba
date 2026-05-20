const logger = require('../utils/logger');

class SessionManager {
  constructor() {
    // Map of robotId -> { status, lastSeen, ... }
    this.activeRobots = new Map();
    // Map of userId -> Set of socketIds
    this.activeUsers = new Map();
  }

  setRobotStatus(robotId, status) {
    logger.info(`SessionManager: Robot ${robotId} status changed to ${status}`);
    this.activeRobots.set(robotId, { status, lastSeen: Date.now() });
  }

  getRobotStatus(robotId) {
    return this.activeRobots.get(robotId)?.status || 'offline';
  }

  addUserSession(userId, socketId) {
    if (!this.activeUsers.has(userId)) {
      this.activeUsers.set(userId, new Set());
    }
    this.activeUsers.get(userId).add(socketId);
  }

  removeUserSession(userId, socketId) {
    if (this.activeUsers.has(userId)) {
      this.activeUsers.get(userId).delete(socketId);
      if (this.activeUsers.get(userId).size === 0) {
        this.activeUsers.delete(userId);
      }
    }
  }
}

module.exports = new SessionManager();
