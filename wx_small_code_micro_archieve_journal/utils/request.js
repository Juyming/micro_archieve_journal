const { getApiBaseUrl, STORAGE_KEYS } = require('./config');

function getToken() {
  return wx.getStorageSync(STORAGE_KEYS.ACCESS_TOKEN) || '';
}

function setToken(token) {
  wx.setStorageSync(STORAGE_KEYS.ACCESS_TOKEN, token || '');
}

function clearToken() {
  wx.removeStorageSync(STORAGE_KEYS.ACCESS_TOKEN);
  wx.removeStorageSync(STORAGE_KEYS.USER_INFO);

  try {
    const app = getApp();
    if (app && app.globalData) {
      app.globalData.user = null;
    }
  } catch (error) {
    // Ignore getApp failures outside app lifecycle.
  }
}

function buildUrl(path) {
  const apiBaseUrl = getApiBaseUrl();

  if (!path) {
    return apiBaseUrl;
  }

  if (path.indexOf('http://') === 0 || path.indexOf('https://') === 0) {
    return path;
  }

  return `${apiBaseUrl}${path}`;
}

function request({ url, method = 'GET', data, auth = true, header = {} }) {
  if (auth && !getToken()) {
    return Promise.reject(
      Object.assign(new Error('请先登录'), {
        code: 'NEED_LOGIN',
        statusCode: 401
      })
    );
  }

  return doRequest({ url, method, data, auth, header });
}

function doRequest({ url, method = 'GET', data, auth = true, header = {} }) {
  const finalHeader = {
    'Content-Type': 'application/json',
    ...header
  };

  if (auth) {
    const token = getToken();
    if (token) {
      finalHeader.Authorization = `Bearer ${token}`;
    }
  }

  return new Promise((resolve, reject) => {
    wx.request({
      url: buildUrl(url),
      method,
      data,
      header: finalHeader,
      success: (response) => {
        const body = response.data || {};

        if (response.statusCode >= 200 && response.statusCode < 300 && body.code === 0) {
          resolve(body.data);
          return;
        }

        if (response.statusCode === 401) {
          clearToken();
          reject(
            Object.assign(new Error(body.message || '请先登录'), {
              code: 'NEED_LOGIN',
              statusCode: 401,
              response: body
            })
          );
          return;
        }

        const message = body.message || `Request failed: ${response.statusCode}`;
        reject(
          Object.assign(new Error(message), {
            statusCode: response.statusCode,
            response: body
          })
        );
      },
      fail: (error) => {
        reject(error);
      }
    });
  });
}

module.exports = {
  request,
  getToken,
  setToken,
  clearToken
};
