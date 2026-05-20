const fs = require('fs');
const integrationService = require('../src/services/integration.service');
const faceService = require('../src/services/face.service');
const knowledgeService = require('../src/services/knowledge.service');
const { Integration, FaceVault, KnowledgeBase } = require('../src/models');

describe('Backend Portal APIs - Services', () => {
  let unlinkSpy;
  let readSpy;
  let existsSpy;
  const originalReadFileSync = fs.readFileSync;

  beforeAll(() => {
    unlinkSpy = jest.spyOn(fs, 'unlinkSync').mockImplementation(() => {});
    existsSpy = jest.spyOn(fs, 'existsSync').mockReturnValue(true);
    readSpy = jest.spyOn(fs, 'readFileSync').mockImplementation((filePath, encoding) => {
      if (filePath.includes('path.txt')) {
        return 'Extracted plain text';
      }
      return originalReadFileSync(filePath, encoding);
    });
  });

  afterAll(() => {
    unlinkSpy.mockRestore();
    existsSpy.mockRestore();
    readSpy.mockRestore();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Integration Service', () => {
    it('should connect an integration (upsert)', async () => {
      const mockIntegration = { userId: 'user-1', type: 'whatsapp', config: { apiKey: 'key' }, active: true };
      jest.spyOn(Integration, 'findOneAndUpdate').mockResolvedValueOnce(mockIntegration);

      const res = await integrationService.connect('user-1', 'whatsapp', { apiKey: 'key' });
      expect(Integration.findOneAndUpdate).toHaveBeenCalledWith(
        { userId: 'user-1', type: 'whatsapp' },
        { config: { apiKey: 'key' }, active: true },
        { new: true, upsert: true }
      );
      expect(res).toEqual(mockIntegration);
    });

    it('should disconnect an integration', async () => {
      const mockIntegration = { userId: 'user-1', type: 'whatsapp', active: false };
      jest.spyOn(Integration, 'findOneAndUpdate').mockResolvedValueOnce(mockIntegration);

      const res = await integrationService.disconnect('user-1', 'whatsapp');
      expect(Integration.findOneAndUpdate).toHaveBeenCalledWith(
        { userId: 'user-1', type: 'whatsapp' },
        { active: false },
        { new: true }
      );
      expect(res.active).toBe(false);
    });

    it('should list active integrations for a user', async () => {
      const mockList = [{ userId: 'user-1', type: 'whatsapp', active: true }];
      jest.spyOn(Integration, 'find').mockResolvedValueOnce(mockList);

      const res = await integrationService.listActive('user-1');
      expect(Integration.find).toHaveBeenCalledWith({ userId: 'user-1', active: true });
      expect(res).toEqual(mockList);
    });
  });

  describe('Face Vault Service', () => {
    it('should add a face registration', async () => {
      const mockFace = { robotId: 'robot-1', personName: 'John', photoUrl: '/uploads/faces/123.jpg', confidence: 0.95 };
      jest.spyOn(FaceVault, 'create').mockResolvedValueOnce(mockFace);

      const res = await faceService.addFace('robot-1', 'John', '/uploads/faces/123.jpg', 0.95);
      expect(FaceVault.create).toHaveBeenCalledWith({
        robotId: 'robot-1',
        personName: 'John',
        photoUrl: '/uploads/faces/123.jpg',
        confidence: 0.95,
      });
      expect(res).toEqual(mockFace);
    });

    it('should list all faces for a robot', async () => {
      const mockList = [{ personName: 'John' }];
      jest.spyOn(FaceVault, 'find').mockResolvedValueOnce(mockList);

      const res = await faceService.listFaces('robot-1');
      expect(FaceVault.find).toHaveBeenCalledWith({ robotId: 'robot-1' });
      expect(res).toEqual(mockList);
    });

    it('should delete a face registration and remove its file', async () => {
      const mockFace = { _id: 'face-1', robotId: 'robot-1', photoUrl: '/uploads/faces/123.jpg' };
      jest.spyOn(FaceVault, 'findOneAndDelete').mockResolvedValueOnce(mockFace);

      const res = await faceService.removeFace('robot-1', 'face-1');
      expect(FaceVault.findOneAndDelete).toHaveBeenCalledWith({ _id: 'face-1', robotId: 'robot-1' });
      expect(unlinkSpy).toHaveBeenCalledWith(expect.stringContaining('123.jpg'));
      expect(res).toEqual(mockFace);
    });
  });

  describe('Knowledge Base Service', () => {
    it('should add txt knowledge and delete the temp file from disk', async () => {
      const mockKB = { robotId: 'robot-1', type: 'txt', filename: 'info.txt', content: 'Extracted plain text' };
      jest.spyOn(KnowledgeBase, 'create').mockResolvedValueOnce(mockKB);

      const res = await knowledgeService.addKnowledge('robot-1', 'txt', 'info.txt', '/tmp/path.txt', 'path.txt');
      expect(readSpy).toHaveBeenCalledWith('/tmp/path.txt', 'utf8');
      expect(unlinkSpy).toHaveBeenCalledWith('/tmp/path.txt');
      expect(KnowledgeBase.create).toHaveBeenCalledWith({
        robotId: 'robot-1',
        type: 'txt',
        filename: 'info.txt',
        content: 'Extracted plain text',
      });
      expect(res).toEqual(mockKB);
    });

    it('should add pdf/video knowledge and keep file on disk', async () => {
      const mockKB = { robotId: 'robot-1', type: 'pdf', filename: 'guide.pdf', content: '/uploads/knowledge/guide.pdf' };
      jest.spyOn(KnowledgeBase, 'create').mockResolvedValueOnce(mockKB);

      const res = await knowledgeService.addKnowledge('robot-1', 'pdf', 'guide.pdf', '/tmp/guide.pdf', 'guide.pdf');
      expect(KnowledgeBase.create).toHaveBeenCalledWith({
        robotId: 'robot-1',
        type: 'pdf',
        filename: 'guide.pdf',
        content: '/uploads/knowledge/guide.pdf',
      });
      expect(res).toEqual(mockKB);
    });

    it('should delete knowledge record and clean up the file for non-txt types', async () => {
      const mockKB = { _id: 'kb-1', robotId: 'robot-1', type: 'pdf', content: '/uploads/knowledge/guide.pdf' };
      jest.spyOn(KnowledgeBase, 'findOneAndDelete').mockResolvedValueOnce(mockKB);

      const res = await knowledgeService.removeKnowledge('robot-1', 'kb-1');
      expect(unlinkSpy).toHaveBeenCalledWith(expect.stringContaining('guide.pdf'));
      expect(res).toEqual(mockKB);
    });
  });
});
