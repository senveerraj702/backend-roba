const supabaseService = require('../src/services/supabase.service');
const logger = require('../src/utils/logger');
const config = require('../src/config/env');

// Mock winston logger to verify output and prevent console output flooding
jest.mock('../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

describe('Supabase Service', () => {
  let originalFetch;
  
  beforeAll(() => {
    originalFetch = global.fetch;
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    // Setup environment config mock values
    config.supabase = {
      url: 'https://xyz.supabase.co',
      anonKey: 'anon-key-123',
    };
  });

  it('should skip saving if url or anon key are missing', async () => {
    const originalUrl = process.env.SUPABASE_URL;
    const originalKey = process.env.SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_ANON_KEY;
    config.supabase = null;

    await supabaseService.saveUserLogin('user-1', 'test@example.com', '127.0.0.1', 'Mozilla');

    process.env.SUPABASE_URL = originalUrl;
    process.env.SUPABASE_ANON_KEY = originalKey;

    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('not configured'));
  });

  it('should skip saving if configurations are placeholder values', async () => {
    config.supabase = {
      url: 'https://[APNA_SUPABASE_URL_YAHAN_DALO]',
      anonKey: '[APNI_ANON_KEY_YAHAN_DALO]',
    };
    await supabaseService.saveUserLogin('user-1', 'test@example.com', '127.0.0.1', 'Mozilla');
    expect(logger.debug).toHaveBeenCalledWith(expect.stringContaining('placeholder values'));
  });

  it('should save user login successfully on the first attempt', async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
    });
    global.fetch = mockFetch;

    await supabaseService.saveUserLogin('user-1', 'test@example.com', '127.0.0.1', 'Mozilla');

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith(
      'https://xyz.supabase.co/rest/v1/user_logins',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'apikey': 'anon-key-123',
          'Authorization': 'Bearer anon-key-123',
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal',
        },
        body: expect.any(String),
      })
    );

    const callPayload = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(callPayload).toEqual(
      expect.objectContaining({
        user_id: 'user-1',
        email: 'test@example.com',
        ip_address: '127.0.0.1',
        user_agent: 'Mozilla',
        login_time: expect.any(String),
      })
    );

    expect(logger.info).toHaveBeenCalledWith(
      expect.stringMatching(/Login data saved for user: test@example\.com at .*/)
    );
  });

  it('should retry once and succeed if the first attempt fails', async () => {
    const mockFetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        text: () => Promise.resolve('Database connection failure'),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
      });
    global.fetch = mockFetch;

    await supabaseService.saveUserLogin('user-1', 'test@example.com', '127.0.0.1', 'Mozilla');

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('Retrying once'));
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringMatching(/Login data saved for user: test@example\.com at .*/)
    );
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('should handle errors silently after a failed retry attempt', async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: () => Promise.resolve('Database connection failure'),
    });
    global.fetch = mockFetch;

    await supabaseService.saveUserLogin('user-1', 'test@example.com', '127.0.0.1', 'Mozilla');

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('Retrying once'));
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('Failed to save login data to Supabase (attempt 2/final)'));
  });
});
