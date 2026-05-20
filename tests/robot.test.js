const robotService = require('../src/services/robot.service');
const { query } = require('../src/database/connection');

jest.mock('../src/database/connection', () => ({
  query: jest.fn(),
}));

describe('Robot Service', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should register a new robot', async () => {
    const robotData = { name: 'TestBot', type: 'universal' };
    
    query.mockResolvedValueOnce({ rows: [{ id: 'uuid-1', name: 'TestBot', type: 'universal', status: 'registered' }] });
    
    const robot = await robotService.register(robotData);
    
    expect(robot).toHaveProperty('id');
    expect(robot.name).toBe('TestBot');
    expect(robot.status).toBe('registered');
  });

  it('should retrieve registered robots', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 'uuid-1', name: 'TestBot' }] });
    const robots = await robotService.getAll();
    expect(Array.isArray(robots)).toBe(true);
    expect(robots.length).toBeGreaterThan(0);
  });
});

