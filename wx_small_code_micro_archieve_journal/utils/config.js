let API_BASE_URL_OVERRIDE = '';

try {
  const localDevConfig = require('./local-dev-config');
  API_BASE_URL_OVERRIDE = localDevConfig.API_BASE_URL_OVERRIDE || '';
} catch (error) {
  API_BASE_URL_OVERRIDE = '';
}

const STORAGE_KEYS = {
  ACCESS_TOKEN: 'micro-achievement.access-token',
  USER_INFO: 'micro-achievement.user-info',
  API_BASE_URL: 'micro-achievement.api-base-url'
};

const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000/api/v1';

function getApiBaseUrl() {
  if (API_BASE_URL_OVERRIDE) {
    return API_BASE_URL_OVERRIDE;
  }

  try {
    const customBaseUrl = wx.getStorageSync(STORAGE_KEYS.API_BASE_URL);
    if (customBaseUrl) {
      return customBaseUrl;
    }
  } catch (error) {
    // Ignore access errors before wx is ready.
  }

  return DEFAULT_API_BASE_URL;
}

module.exports = {
  DEFAULT_API_BASE_URL,
  getApiBaseUrl,
  STORAGE_KEYS
};

