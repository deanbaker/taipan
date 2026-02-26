/**
 * Taipan! — Save/Load via localStorage
 */

'use strict';

const STORAGE_KEY = 'taipan_save';
const STORAGE_VERSION = 1;

const Storage = {
  save(state) {
    try {
      const data = {
        version: STORAGE_VERSION,
        timestamp: Date.now(),
        state: state
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error('Save failed:', e);
      return false;
    }
  },

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (data.version !== STORAGE_VERSION) {
        console.warn('Save version mismatch, discarding');
        this.delete();
        return null;
      }
      return data.state;
    } catch (e) {
      console.error('Load failed:', e);
      return null;
    }
  },

  exists() {
    return localStorage.getItem(STORAGE_KEY) !== null;
  },

  delete() {
    localStorage.removeItem(STORAGE_KEY);
  }
};
