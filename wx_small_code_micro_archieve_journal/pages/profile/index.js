const { getAchievements, getCurrentUser, getHomeOverview, getUserTasks, syncBatch, updateProfile } = require('../../utils/api');
const { ensureAuthenticatedPage, handleUnauthorized, requireLogin } = require('../../utils/auth');

Page({
  data: {
    statusBarHeight: 20,
    guestMode: false,
    profile: {
      nickname: '',
      tagline: '',
      focusLine: '',
      syncEnabled: true,
      timezone: 'Asia/Shanghai'
    },
    stats: {
      totalScore: 0,
      totalRecords: 0,
      currentStreak: 0,
      unlocked: 0
    },
    syncText: 'Not synced',
    syncEnabled: true,
    customTasks: []
  },

  onShow() {
    this.syncTabBar();
    this.refresh();
  },

  syncTabBar() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3 });
    }
  },

  async refresh() {
    const guestData = {
      statusBarHeight: getApp().globalData.statusBarHeight,
      profile: {
        nickname: '',
        tagline: '',
        focusLine: '',
        syncEnabled: true,
        timezone: 'Asia/Shanghai'
      },
      stats: {
        totalScore: 0,
        totalRecords: 0,
        currentStreak: 0,
        unlocked: 0
      },
      syncText: '登录后同步',
      syncEnabled: true,
      customTasks: []
    };

    if (!ensureAuthenticatedPage(this, guestData)) {
      return;
    }

    try {
      wx.showLoading({ title: 'Loading', mask: true });
      const [me, achievements, tasks, overview] = await Promise.all([
        getCurrentUser(),
        getAchievements('all'),
        getUserTasks(),
        getHomeOverview()
      ]);

      const customTasks = (tasks || [])
        .filter((item) => item.source_type === 'custom')
        .map((item) => ({
          id: item.id,
          icon: item.icon || '*',
          title: item.title,
          targetValue: item.target_value,
          unit: item.unit,
          level: item.level || item.level_code || ''
        }));

      const unlocked =
        achievements && achievements.stats
          ? achievements.stats.unlocked
          : ((achievements && achievements.results) || []).filter((item) => item.is_unlocked).length;
      const stats = me.stats || {};
      const profile = {
        nickname: me.nickname || '',
        tagline: (me.profile && me.profile.tagline) || '',
        focusLine: (me.profile && me.profile.focus_line) || '',
        syncEnabled: !!(me.profile && me.profile.sync_enabled),
        timezone: (me.profile && me.profile.timezone) || 'Asia/Shanghai'
      };

      this.setData({
        statusBarHeight: getApp().globalData.statusBarHeight,
        profile,
        syncEnabled: profile.syncEnabled,
        syncText: me.sync_text || 'Backend connected',
        customTasks,
        stats: {
          totalScore: stats.total_score || 0,
          totalRecords: stats.total_records || 0,
          currentStreak: stats.current_streak || overview.streak_days || 0,
          unlocked
        }
      });
    } catch (error) {
      if (handleUnauthorized(this, error, guestData)) {
        return;
      }

      wx.showToast({
        title: error.message || 'Load failed',
        icon: 'none'
      });
    } finally {
      wx.hideLoading();
    }
  },

  handleProfileInput(event) {
    const { field } = event.currentTarget.dataset;
    this.setData({
      [`profile.${field}`]: event.detail.value
    });
  },

  toggleSync(event) {
    this.setData({
      syncEnabled: event.detail.value,
      'profile.syncEnabled': event.detail.value
    });
  },

  async saveProfile() {
    if (!requireLogin()) {
      return;
    }

    try {
      await updateProfile({
        nickname: this.data.profile.nickname,
        tagline: this.data.profile.tagline,
        focus_line: this.data.profile.focusLine,
        sync_enabled: this.data.profile.syncEnabled,
        timezone: this.data.profile.timezone
      });

      wx.showToast({
        title: 'Saved',
        icon: 'none'
      });

      await this.refresh();
    } catch (error) {
      wx.showToast({
        title: error.message || 'Save failed',
        icon: 'none'
      });
    }
  },

  async runSync() {
    if (!requireLogin()) {
      return;
    }

    try {
      await syncBatch({
        records: [],
        diaries: []
      });

      wx.showToast({
        title: 'Sync sent',
        icon: 'none'
      });

      await this.refresh();
    } catch (error) {
      wx.showToast({
        title: error.message || 'Sync failed',
        icon: 'none'
      });
    }
  },

  async resetData() {
    if (!requireLogin()) {
      return;
    }

    await this.refresh();
    wx.showToast({
      title: 'Reloaded',
      icon: 'none'
    });
  },

  goLogin() {
    requireLogin();
  },

  noop() {
    return null;
  }
});
