const { wxLogin } = require('./utils/api');
const { STORAGE_KEYS } = require('./utils/config');

App({
  globalData: {
    statusBarHeight: 20,
    navIntent: {},
    user: null
  },

  onLaunch() {
    const systemInfo = wx.getSystemInfoSync();
    this.globalData.statusBarHeight = systemInfo.statusBarHeight || 20;
    this.hydrateSession();
  },

  hydrateSession() {
    const token = wx.getStorageSync(STORAGE_KEYS.ACCESS_TOKEN) || '';
    const user = wx.getStorageSync(STORAGE_KEYS.USER_INFO) || null;

    this.globalData.user = token && user ? user : null;

    if (!token) {
      wx.removeStorageSync(STORAGE_KEYS.USER_INFO);
    }
  },

  hasLogin() {
    return !!(wx.getStorageSync(STORAGE_KEYS.ACCESS_TOKEN) || '');
  },

  setUser(user) {
    this.globalData.user = user || null;

    if (user) {
      wx.setStorageSync(STORAGE_KEYS.USER_INFO, user);
      return;
    }

    wx.removeStorageSync(STORAGE_KEYS.USER_INFO);
  },

  clearSession() {
    wx.removeStorageSync(STORAGE_KEYS.ACCESS_TOKEN);
    wx.removeStorageSync(STORAGE_KEYS.USER_INFO);
    this.globalData.user = null;
  },

  login(profile = {}) {
    return new Promise((resolve, reject) => {
      wx.login({
        success: async (result) => {
          if (!result.code) {
            reject(new Error('WeChat login code missing'));
            return;
          }

          try {
            const loginResult = await wxLogin({
              code: result.code,
              nickname: profile.nickname || '微信用户',
              avatar_url: profile.avatar_url || ''
            });

            this.setUser(loginResult.user || null);
            resolve(loginResult);
          } catch (error) {
            reject(error);
          }
        },
        fail: (error) => {
          reject(error);
        }
      });
    });
  }
});
