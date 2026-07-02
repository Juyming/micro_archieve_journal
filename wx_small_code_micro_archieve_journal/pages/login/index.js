const { TAB_PAGES, isTabPage } = require('../../utils/auth');

Page({
  data: {
    statusBarHeight: 20,
    redirect: '/pages/home/index',
    avatarUrl: '',
    nickname: '',
    submitting: false
  },

  onLoad(options) {
    this.setData({
      statusBarHeight: getApp().globalData.statusBarHeight,
      redirect: options.redirect ? decodeURIComponent(options.redirect) : '/pages/home/index'
    });
  },

  handleChooseAvatar(event) {
    this.setData({
      avatarUrl: (event.detail && event.detail.avatarUrl) || ''
    });
  },

  handleNicknameInput(event) {
    this.setData({
      nickname: event.detail.value
    });
  },

  async submitLogin() {
    if (this.data.submitting) {
      return;
    }

    this.setData({
      submitting: true
    });

    try {
      await getApp().login({
        nickname: (this.data.nickname || '').trim() || '微信用户',
        avatar_url: this.data.avatarUrl || ''
      });

      wx.showToast({
        title: '登录成功',
        icon: 'success'
      });

      const redirect = this.data.redirect || '/pages/home/index';
      const redirectPath = redirect.split('?')[0];
      const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];

      if (pages.length > 1) {
        wx.navigateBack({ delta: 1 });
        return;
      }

      if (isTabPage(redirect)) {
        wx.switchTab({
          url: TAB_PAGES.indexOf(redirectPath) >= 0 ? redirectPath : '/pages/home/index'
        });
        return;
      }

      wx.redirectTo({
        url: redirect
      });
    } catch (error) {
      wx.showToast({
        title: error.message || '登录失败',
        icon: 'none'
      });
    } finally {
      this.setData({
        submitting: false
      });
    }
  },

  closePage() {
    const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];

    if (pages.length > 1) {
      wx.navigateBack({ delta: 1 });
      return;
    }

    wx.switchTab({
      url: '/pages/home/index'
    });
  }
});
