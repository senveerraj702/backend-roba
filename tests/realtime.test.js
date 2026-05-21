const SocketService = require('../src/services/socket.service');
const eventManager = require('../src/events/event.manager');
const {
  validateRealtimePayload,
  robotConnectedSchema,
  robotDisconnectedSchema,
  robotStatusUpdateSchema,
  robotTelemetryUpdateSchema,
  robotBatteryUpdateSchema,
  robotCommandAckSchema
} = require('../src/validations/realtime.validation');

// Mock socket.io server
const mockEmit = jest.fn();
const mockTo = jest.fn().mockImplementation(() => ({
  emit: mockEmit
}));
const mockIo = {
  to: mockTo
};

describe('Realtime Integration Tests', () => {
  beforeAll(() => {
    SocketService.init(mockIo);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    SocketService.deduplicationCache.clear();
    SocketService.lastBatteryState.clear();
  });

  describe('Validation Schemas', () => {
    const validUuid = '123e4567-e89b-12d3-a456-426614174000';
    const isoTime = new Date().toISOString();

    it('should validate ROBOT_CONNECTED schema', () => {
      const payload = {
        robotId: validUuid,
        timestamp: isoTime,
        connectionId: 'socket-123'
      };
      const { error } = validateRealtimePayload(robotConnectedSchema, payload);
      expect(error).toBeUndefined();

      const invalidPayload = { robotId: 'not-uuid', timestamp: 'not-iso' };
      const { error: err } = validateRealtimePayload(robotConnectedSchema, invalidPayload);
      expect(err).toBeDefined();
    });

    it('should validate ROBOT_DISCONNECTED schema', () => {
      const payload = {
        robotId: validUuid,
        timestamp: isoTime,
        reason: 'timeout'
      };
      const { error } = validateRealtimePayload(robotDisconnectedSchema, payload);
      expect(error).toBeUndefined();
    });

    it('should validate ROBOT_STATUS_UPDATE schema', () => {
      const payload = {
        robotId: validUuid,
        status: 'online',
        lastSeen: isoTime,
        mode: 'manual'
      };
      const { error } = validateRealtimePayload(robotStatusUpdateSchema, payload);
      expect(error).toBeUndefined();
    });

    it('should validate ROBOT_TELEMETRY_UPDATE schema', () => {
      const payload = {
        robotId: validUuid,
        timestamp: isoTime,
        telemetry: {
          gps: { lat: 37.7749, lng: -122.4194 },
          speed: 1.2,
          heading: 180,
          sensors: { temperature: 24.5 }
        }
      };
      const { error } = validateRealtimePayload(robotTelemetryUpdateSchema, payload);
      expect(error).toBeUndefined();
    });

    it('should validate ROBOT_BATTERY_UPDATE schema', () => {
      const payload = {
        robotId: validUuid,
        percentage: 85,
        isCharging: false,
        timestamp: isoTime
      };
      const { error } = validateRealtimePayload(robotBatteryUpdateSchema, payload);
      expect(error).toBeUndefined();
    });

    it('should validate ROBOT_COMMAND_ACK schema', () => {
      const payload = {
        robotId: validUuid,
        commandId: validUuid,
        status: 'success',
        timestamp: isoTime
      };
      const { error } = validateRealtimePayload(robotCommandAckSchema, payload);
      expect(error).toBeUndefined();
    });
  });

  describe('Telemetry Normalization and Processing', () => {
    const robotId = '123e4567-e89b-12d3-a456-426614174000';

    it('should transform x/y to gps lat/lng and yaw to heading degrees', () => {
      const rawPayload = {
        robotId,
        data: {
          x: -122.4194,
          y: 37.7749,
          yaw: Math.PI, // 180 degrees
          speed: 2.5,
          battery: 90,
          charging: true,
          extra_sensor_data: { temp: 22 }
        }
      };

      eventManager.emit('telemetry:update', rawPayload);

      // Verify standardized event was emitted
      expect(mockTo).toHaveBeenCalledWith(`robot:${robotId}`);
      expect(mockEmit).toHaveBeenCalledWith('ROBOT_TELEMETRY_UPDATE', expect.objectContaining({
        robotId,
        telemetry: expect.objectContaining({
          gps: { lat: 37.7749, lng: -122.4194 },
          speed: 2.5,
          heading: 180,
          sensors: { temp: 22 }
        })
      }));

      // Verify legacy event was also emitted (backward compatibility)
      expect(mockEmit).toHaveBeenCalledWith('telemetry:update', rawPayload);
    });

    it('should extract battery update and emit ROBOT_BATTERY_UPDATE when battery details change', () => {
      const rawPayload1 = {
        robotId,
        data: {
          x: 1.0,
          y: 2.0,
          battery: 80,
          charging: false
        }
      };

      eventManager.emit('telemetry:update', rawPayload1);

      // Verify battery update event
      expect(mockEmit).toHaveBeenCalledWith('ROBOT_BATTERY_UPDATE', expect.objectContaining({
        robotId,
        percentage: 80,
        isCharging: false
      }));

      mockEmit.mockClear();

      // Emit again with same battery status
      const rawPayload2 = {
        robotId,
        data: {
          x: 1.1,
          y: 2.1,
          battery: 80,
          charging: false
        }
      };
      eventManager.emit('telemetry:update', rawPayload2);
      expect(mockEmit).not.toHaveBeenCalledWith('ROBOT_BATTERY_UPDATE', expect.any(Object));

      // Emit with changed battery status
      const rawPayload3 = {
        robotId,
        data: {
          x: 1.2,
          y: 2.2,
          battery: 79,
          charging: false
        }
      };
      eventManager.emit('telemetry:update', rawPayload3);
      expect(mockEmit).toHaveBeenCalledWith('ROBOT_BATTERY_UPDATE', expect.objectContaining({
        robotId,
        percentage: 79,
        isCharging: false
      }));
    });

    it('should deduplicate identical telemetry updates within 50ms', () => {
      const rawPayload = {
        robotId,
        data: {
          x: 1.0,
          y: 2.0,
          yaw: 0,
          speed: 0,
          battery: 100,
          charging: false
        }
      };

      // Emit first telemetry update
      eventManager.emit('telemetry:update', rawPayload);
      expect(mockEmit).toHaveBeenCalledWith('ROBOT_TELEMETRY_UPDATE', expect.any(Object));

      mockEmit.mockClear();

      // Emit immediately again (within 50ms)
      eventManager.emit('telemetry:update', rawPayload);
      expect(mockEmit).not.toHaveBeenCalledWith('ROBOT_TELEMETRY_UPDATE', expect.any(Object));
    });
  });

  describe('Status, Connection, and Command Acknowledgment Normalization', () => {
    const robotId = '123e4567-e89b-12d3-a456-426614174000';
    const commandId = '550e8400-e29b-41d4-a716-446655440000';

    it('should translate legacy state status values to standardized enum', () => {
      eventManager.emit('robot:state', {
        robotId,
        state: { status: 'running', mode: 'auto', timestamp: Date.now() }
      });

      expect(mockEmit).toHaveBeenCalledWith('ROBOT_STATUS_UPDATE', expect.objectContaining({
        robotId,
        status: 'online',
        mode: 'auto'
      }));
    });

    it('should translate legacy command status to success/failed/in_progress enum', () => {
      // Test success
      eventManager.emit('command:ack', { robotId, commandId, status: 'done' });
      expect(mockEmit).toHaveBeenCalledWith('ROBOT_COMMAND_ACK', expect.objectContaining({
        robotId,
        commandId,
        status: 'success'
      }));

      // Test fail
      eventManager.emit('command:ack', { robotId, commandId, status: 'failed', error: 'Blocked by obstacle' });
      expect(mockEmit).toHaveBeenCalledWith('ROBOT_COMMAND_ACK', expect.objectContaining({
        robotId,
        commandId,
        status: 'failed',
        error: 'Blocked by obstacle'
      }));
    });
  });
});
