const mongoose = require('mongoose');
const KnowledgeBaseModel = require('./KnowledgeBase');
const FaceVaultModel = require('./FaceVault');
const AILogModel = require('./AILog');
const IntegrationModel = require('./Integration');

// Helper to check if Mongo is connected
const isConnected = () => mongoose.connection.readyState === 1;

// Simple in-memory DB for Mongo
const mongoMockDb = {
  integrations: [],
  faces: [],
  knowledge: [],
  ailogs: []
};

const mockUuid = () => require('crypto').randomUUID?.() || require('crypto').randomBytes(16).toString('hex');

// A generic wrapper generator for Mongoose Models to run queries in-memory if offline
const wrapModel = (model, key) => {
  // Bypass in Jest test environments to avoid conflicts with jest.spyOn mock wrappers
  if (process.env.NODE_ENV === 'test') {
    return model;
  }

  const handler = {
    get(target, prop) {
      if (!isConnected()) {
        if (prop === 'find') {
          return async (queryObj) => {
            let results = [...mongoMockDb[key]];
            for (const [k, v] of Object.entries(queryObj || {})) {
              results = results.filter(item => item[k] === v);
            }
            return results;
          };
        }
        if (prop === 'create') {
          return async (data) => {
            const newItem = { _id: mockUuid(), ...data, createdAt: new Date() };
            mongoMockDb[key].push(newItem);
            return newItem;
          };
        }
        if (prop === 'findOneAndUpdate') {
          return async (queryObj, updateObj, options = {}) => {
            let item = mongoMockDb[key].find(item => {
              for (const [k, v] of Object.entries(queryObj || {})) {
                if (item[k] !== v) return false;
              }
              return true;
            });
            
            const updateFields = updateObj.$set || updateObj || {};
            if (!item && options.upsert) {
              item = { _id: mockUuid(), ...queryObj, ...updateFields, createdAt: new Date() };
              mongoMockDb[key].push(item);
            } else if (item) {
              Object.assign(item, updateFields);
            }
            return item;
          };
        }
        if (prop === 'findOneAndDelete') {
          return async (queryObj) => {
            const idx = mongoMockDb[key].findIndex(item => {
              for (const [k, v] of Object.entries(queryObj || {})) {
                if (item[k] !== v) return false;
              }
              return true;
            });
            if (idx !== -1) {
              const deleted = mongoMockDb[key][idx];
              mongoMockDb[key].splice(idx, 1);
              return deleted;
            }
            return null;
          };
        }
      }
      return target[prop];
    }
  };
  return new Proxy(model, handler);
};

module.exports = {
  KnowledgeBase: wrapModel(KnowledgeBaseModel, 'knowledge'),
  FaceVault: wrapModel(FaceVaultModel, 'faces'),
  AILog: wrapModel(AILogModel, 'ailogs'),
  Integration: wrapModel(IntegrationModel, 'integrations'),
};
