const { KnowledgeBase, FaceVault, AILog, Integration } = require('../src/models');

describe('Mongoose Models Validation', () => {
  describe('KnowledgeBase', () => {
    it('should validate correctly with valid data', async () => {
      const doc = new KnowledgeBase({
        robotId: '123e4567-e89b-12d3-a456-426614174000',
        type: 'pdf',
        filename: 'manual.pdf',
        content: 'Robot manual text content here...',
      });
      await expect(doc.validate()).resolves.toBeUndefined();
      expect(doc.createdAt).toBeDefined();
    });

    it('should fail validation if type is invalid', async () => {
      const doc = new KnowledgeBase({
        robotId: '123e4567-e89b-12d3-a456-426614174000',
        type: 'invalid-type',
        filename: 'manual.pdf',
        content: 'Robot manual text content here...',
      });
      await expect(doc.validate()).rejects.toThrow();
    });

    it('should fail validation if required fields are missing', async () => {
      const doc = new KnowledgeBase({
        robotId: '123e4567-e89b-12d3-a456-426614174000',
      });
      await expect(doc.validate()).rejects.toThrow();
    });
  });

  describe('FaceVault', () => {
    it('should validate correctly with valid data', async () => {
      const doc = new FaceVault({
        robotId: '123e4567-e89b-12d3-a456-426614174000',
        personName: 'John Doe',
        photoUrl: 'https://example.com/photo.jpg',
        confidence: 0.95,
      });
      await expect(doc.validate()).resolves.toBeUndefined();
      expect(doc.lastSeen).toBeDefined();
    });

    it('should fail validation if required fields are missing', async () => {
      const doc = new FaceVault({
        robotId: '123e4567-e89b-12d3-a456-426614174000',
      });
      await expect(doc.validate()).rejects.toThrow();
    });
  });

  describe('AILog', () => {
    it('should validate correctly with valid data', async () => {
      const doc = new AILog({
        robotId: '123e4567-e89b-12d3-a456-426614174000',
        provider: 'claude',
        prompt: 'Hello',
        response: 'Hi there',
      });
      await expect(doc.validate()).resolves.toBeUndefined();
      expect(doc.createdAt).toBeDefined();
    });

    it('should fail validation if provider is invalid', async () => {
      const doc = new AILog({
        robotId: '123e4567-e89b-12d3-a456-426614174000',
        provider: 'gemini',
        prompt: 'Hello',
        response: 'Hi there',
      });
      await expect(doc.validate()).rejects.toThrow();
    });
  });

  describe('Integration', () => {
    it('should validate correctly with valid data', async () => {
      const doc = new Integration({
        userId: '123e4567-e89b-12d3-a456-426614174000',
        type: 'whatsapp',
        config: { apiKey: 'xyz', sandbox: true },
      });
      await expect(doc.validate()).resolves.toBeUndefined();
      expect(doc.active).toBe(true);
      expect(doc.config).toEqual({ apiKey: 'xyz', sandbox: true });
    });

    it('should fail validation if type is invalid', async () => {
      const doc = new Integration({
        userId: '123e4567-e89b-12d3-a456-426614174000',
        type: 'slack',
      });
      await expect(doc.validate()).rejects.toThrow();
    });
  });
});
