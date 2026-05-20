const authService = require('../src/services/auth.service');
const { query } = require('../src/database/connection');
const bcrypt = require('bcryptjs');

// Mock the DB connection query
jest.mock('../src/database/connection', () => ({
  query: jest.fn(),
}));

describe('Auth Service', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createUser', () => {
    it('should hash password and insert into db', async () => {
      const userData = { email: 'test@example.com', password: 'password123', name: 'Test' };
      
      // Mock getUserByEmail returning nothing (no existing user)
      query.mockResolvedValueOnce({ rows: [] });
      
      // Mock insert returning user
      query.mockResolvedValueOnce({ rows: [{ id: 'uuid', email: userData.email, name: userData.name, is_verified: false }] });
      
      const user = await authService.createUser(userData);
      
      expect(query).toHaveBeenCalledTimes(2);
      expect(user).toHaveProperty('id');
      expect(user.email).toBe(userData.email);
    });

    it('should throw error if email taken', async () => {
      const userData = { email: 'test@example.com', password: 'password123', name: 'Test' };
      
      // Mock existing user
      query.mockResolvedValueOnce({ rows: [{ id: 'uuid', email: userData.email }] });
      
      await expect(authService.createUser(userData)).rejects.toThrow('Email already taken');
    });
  });

  describe('loginUserWithEmailAndPassword', () => {
    it('should login user with correct credentials', async () => {
      const hashedPassword = await bcrypt.hash('password123', 10);
      query.mockResolvedValueOnce({ rows: [{ id: 'uuid', email: 'test@example.com', password: hashedPassword }] });
      
      const user = await authService.loginUserWithEmailAndPassword('test@example.com', 'password123');
      expect(user).toHaveProperty('id');
    });

    it('should throw error with incorrect credentials', async () => {
      const hashedPassword = await bcrypt.hash('password123', 10);
      query.mockResolvedValueOnce({ rows: [{ id: 'uuid', email: 'test@example.com', password: hashedPassword }] });
      
      await expect(authService.loginUserWithEmailAndPassword('test@example.com', 'wrongpassword')).rejects.toThrow('Incorrect email or password');
    });
  });
});
