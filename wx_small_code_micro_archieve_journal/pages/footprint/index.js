const { getAchievementDetail, getAchievements, getReport } = require('../../utils/api');
const { ensureAuthenticatedPage, handleUnauthorized, requireLogin } = require('../../utils/auth');

function buildBars(trend, period) {
  const points = trend || [];
  const maxScore = Math.max.apply(
    null,
    points.map((item) => Number(item.score || 0)).concat([1])
  );

  return points.map((item, index) => ({
    id: `${item.date}-${index}`,
    label:
      period === 'year'
        ? `${Number((item.date || '').slice(5, 7)) || index + 1}月`
        : period === 'month'
          ? `${Number((item.date || '').slice(8, 10)) || index + 1}`
          : item.date
            ? item.date.slice(5)
            : `${index + 1}`,
    score: Number(item.score || 0),
    height: `${Math.max(12, Math.round((Number(item.score || 0) / maxScore) * 120))}rpx`
  }));
}

function normalizeReport(report, period) {
  if (!report) {
    return null;
  }

  const bars = buildBars(report.trend, period);
  const chartStepWidth = period === 'year' ? 72 : period === 'month' ? 60 : 0;

  return {
    id: period,
    title: report.title,
    subtitle: report.summary_text || `${report.period_start} - ${report.period_end}`,
    completed: report.completed_count || 0,
    activeDays: report.active_days || 0,
    score: report.total_score || 0,
    overviewCards: (report.overview_cards || []).map((item, index) => ({
      id: `${item.task_title}-${index}`,
      icon: item.icon || '*',
      title: item.task_title || 'Task',
      count: item.count || 0
    })),
    highlights: (report.highlights || []).map((item) => ({
      icon: item.icon || '+',
      label: item.label,
      value: item.value
    })),
    chartCaption: report.title || 'Trend',
    chartScrollable: period === 'month' || period === 'year',
    chartViewportClass: period === 'year' ? 'report-chart__viewport--year' : period === 'month' ? 'report-chart__viewport--month' : '',
    chartBarsClass: period === 'year' ? 'report-chart__bars--year' : period === 'month' ? 'report-chart__bars--month' : '',
    chartItemClass: period === 'year' ? 'report-chart__item--year' : period === 'month' ? 'report-chart__item--month' : '',
    chartContentWidth: chartStepWidth ? `${Math.max(bars.length * chartStepWidth, 320)}rpx` : '',
    bars,
    footerNote: report.summary_text || 'Keep going.'
  };
}

function normalizeAchievement(item) {
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    icon: item.icon || '#',
    theme: item.theme || 'gold',
    unlocked: !!item.is_unlocked,
    progress: Number(item.progress_value || 0),
    target: Number(item.target_value || 0),
    progressPercent: Number(item.progress_percent || 0)
  };
}

Page({
  data: {
    statusBarHeight: 20,
    guestMode: false,
    footprintTab: 'report',
    reportPeriod: 'month',
    reports: {},
    currentReport: null,
    achievementFilter: 'all',
    achievementStats: {
      unlocked: 0,
      ongoing: 0
    },
    allAchievements: [],
    visibleAchievements: []
  },

  onShow() {
    const intent = getApp().globalData.navIntent || {};
    const footprintTab = intent.footprintTab || this.data.footprintTab;
    getApp().globalData.navIntent = {};

    this.setData({
      footprintTab,
      statusBarHeight: getApp().globalData.statusBarHeight
    });

    this.syncTabBar();
    this.refresh();
  },

  syncTabBar() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 });
    }
  },

  async refresh() {
    const guestData = {
      statusBarHeight: getApp().globalData.statusBarHeight,
      reports: {},
      currentReport: null,
      achievementStats: {
        unlocked: 0,
        ongoing: 0
      },
      allAchievements: [],
      visibleAchievements: []
    };

    if (!ensureAuthenticatedPage(this, guestData)) {
      return;
    }

    try {
      wx.showLoading({ title: 'Loading', mask: true });
      const reportPeriods = ['day', 'week', 'month', 'year'];
      const reportResults = await Promise.all(reportPeriods.map((period) => getReport(period)));
      const achievementResult = await getAchievements(this.data.achievementFilter);
      const reports = {};

      reportPeriods.forEach((period, index) => {
        reports[period] = normalizeReport(reportResults[index], period);
      });

      const achievements = ((achievementResult && achievementResult.results) || []).map(normalizeAchievement);
      const stats = achievementResult && achievementResult.stats
        ? achievementResult.stats
        : {
            unlocked: achievements.filter((item) => item.unlocked).length,
            ongoing: achievements.filter((item) => !item.unlocked).length
          };

      this.setData({
        reports,
        currentReport: reports[this.data.reportPeriod] || reports.month,
        allAchievements: achievements,
        achievementStats: stats
      });

      this.applyAchievementFilter(this.data.achievementFilter, achievements);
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

  applyAchievementFilter(filter, source) {
    const achievements = source || this.data.allAchievements;
    let visible = achievements;

    if (filter === 'unlocked') {
      visible = achievements.filter((item) => item.unlocked);
    }

    if (filter === 'ongoing') {
      visible = achievements.filter((item) => !item.unlocked);
    }

    this.setData({
      achievementFilter: filter,
      visibleAchievements: visible
    });
  },

  switchFootprintTab(event) {
    this.setData({
      footprintTab: event.currentTarget.dataset.tab
    });
  },

  switchReportPeriod(event) {
    this.setData({
      reportPeriod: event.currentTarget.dataset.period,
      currentReport: this.data.reports[event.currentTarget.dataset.period] || null
    });
  },

  switchAchievementFilter(event) {
    this.applyAchievementFilter(event.currentTarget.dataset.filter);
  },

  async showAchievementDetail(event) {
    if (!requireLogin()) {
      return;
    }

    const achievementId = event.currentTarget.dataset.achievementId;
    const localTarget = (this.data.visibleAchievements || []).find((item) => item.id === achievementId);

    try {
      const detail = await getAchievementDetail(achievementId);
      const progressText = detail.is_unlocked
        ? 'Unlocked'
        : `Progress ${detail.progress_value}/${detail.target_value}`;

      wx.showModal({
        title: detail.title,
        content: `${detail.description}\n${progressText}`,
        showCancel: false,
        confirmText: 'OK'
      });
    } catch (error) {
      if (!localTarget) {
        wx.showToast({
          title: error.message || 'Load failed',
          icon: 'none'
        });
        return;
      }

      const progressText = localTarget.unlocked
        ? 'Unlocked'
        : `Progress ${localTarget.progress}/${localTarget.target}`;

      wx.showModal({
        title: localTarget.title,
        content: `${localTarget.description}\n${progressText}`,
        showCancel: false,
        confirmText: 'OK'
      });
    }
  },

  goLogin() {
    requireLogin();
  },

  noop() {
    return null;
  }
});
