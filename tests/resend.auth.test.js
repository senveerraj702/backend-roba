const config = require('../src/config/env');
const logger = require('../src/utils/logger');

// Mock winston logger
jest.mock('../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

// Mock the resend library
const mockSend = jest.fn();
jest.mock('resend', () => {
  return {
    Resend: jest.fn().mockImplementation(() => {
      return {
        emails: {
          send: mockSend,
        },
      };
    }),
  };
});

describe('Resend Email OTP Service', () => {
  let resendService;

  beforeEach(() => {
    jest.clearAllMocks();
    // Reset env config values for resend
    config.resend = {
      apiKey: 're_dummy_api_key_for_testing',
      fromEmail: 'notifications@ritwikjoshi.com',
    };
    // Re-require service to trigger initialization with mocked Resend
    jest.isolateModules(() => {
      resendService = require('../src/services/resend.service');
    });
  });

  it('should bypass and return mock when not configured', async () => {
    const originalEnvKey = process.env.RESEND_API_KEY;
    process.env.RESEND_API_KEY = 'your_resend_api_key';
    
    config.resend = {
      apiKey: 'your_resend_api_key', // placeholder
      fromEmail: 'notifications@ritwikjoshi.com',
    };
    
    let localResendService;
    jest.isolateModules(() => {
      localResendService = require('../src/services/resend.service');
    });

    const res = await localResendService.sendOtpEmail('test@example.com', '123456');

    process.env.RESEND_API_KEY = originalEnvKey;

    expect(res).toEqual({ success: true, mock: true });
    expect(logger.info).toHaveBeenCalledWith(expect.stringContaining('[OFFLINE MOCK OTP] Email: test@example.com | OTP Code: 123456'));
  });

  it('should call Resend emails.send endpoint successfully', async () => {
    mockSend.mockResolvedValueOnce({
      data: { id: 'email-id-123' },
      error: null,
    });

    const res = await resendService.sendOtpEmail('test@example.com', '123456');

    expect(res).toEqual({ success: true, emailId: 'email-id-123' });
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'notifications@ritwikjoshi.com',
        to: 'test@example.com',
        subject: 'Your Robosa Login OTP',
        html: expect.stringContaining('123456'),
      })
    );
    expect(logger.info).toHaveBeenCalledWith(expect.stringContaining('OTP email dispatched successfully'));
  });

  it('should throw an error when Resend emails.send returns an error object', async () => {
    mockSend.mockResolvedValueOnce({
      data: null,
      error: { message: 'Invalid API key', code: 401 },
    });

    await expect(resendService.sendOtpEmail('test@example.com', '123456')).rejects.toThrow('Failed to send OTP email: Invalid API key');
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('Resend email dispatch failed'));
  });

  it('should throw an error when Resend emails.send function throws', async () => {
    mockSend.mockRejectedValueOnce(new Error('Network Error'));

    await expect(resendService.sendOtpEmail('test@example.com', '123456')).rejects.toThrow('Network Error');
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('Resend service error'));
  });
});
