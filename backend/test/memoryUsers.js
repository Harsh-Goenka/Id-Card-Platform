import { randomUUID } from "crypto";
import { Query, update } from "mingo";
import mongoose from "mongoose";

const id = (value) => value?.toHexString?.() ?? value;

// ObjectIds are compared as text, dates as dates.
const plain = (value) => {
  if (value instanceof mongoose.Types.ObjectId) return id(value);
  if (value instanceof Date || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(plain);
  return Object.fromEntries(Object.entries(value.toObject?.() ?? value).map(([key, item]) => [key, plain(item)]));
};

/**
 * Replaces one model's MongoDB collection with a list in memory. Mongoose
 * still casts, sanitises and validates everything, so the real queries run.
 */
export const useMemoryCollection = (model) => {
  const documents = [];
  const find = (filter) => documents.find((item) => new Query(plain(filter)).test(item));
  const change = (item, filter, operation, options) =>
    update(item, plain(operation), options?.arrayFilters ?? [], plain(filter));

  const project = (item, projection = {}) => {
    if (!item) return null;
    const copy = structuredClone(item);
    Object.entries(projection).forEach(([key, shown]) => {
      if (!shown) delete copy[key];
    });
    copy._id = new mongoose.Types.ObjectId(copy._id);
    return copy;
  };

  Object.assign(model.collection, {
    findOne: async (filter, options) => project(find(filter), options?.projection),
    insertOne: async (document) => {
      documents.push(plain(document));
      return { acknowledged: true, insertedId: document._id };
    },
    updateOne: async (filter, operation, options) => {
      const item = find(filter);
      if (item) change(item, filter, operation, options);
      return { acknowledged: true, matchedCount: item ? 1 : 0, modifiedCount: item ? 1 : 0 };
    },
    deleteOne: async (filter) => {
      const item = find(filter);
      if (item) documents.splice(documents.indexOf(item), 1);
      return { acknowledged: true, deletedCount: item ? 1 : 0 };
    },
    deleteMany: async (filter) => {
      const query = new Query(plain(filter));
      const gone = documents.filter((item) => query.test(item));
      gone.forEach((item) => documents.splice(documents.indexOf(item), 1));
      return { acknowledged: true, deletedCount: gone.length };
    },
    findOneAndUpdate: async (filter, operation, options) => {
      const item = find(filter);
      if (!item) return null;
      const before = project(item, options?.projection);
      change(item, filter, operation, options);
      return before;
    },
  });

  return documents;
};

export const uniqueEmail = () => `${randomUUID()}@example.com`;
