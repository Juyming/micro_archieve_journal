const { requireLogin } = require('../utils/auth');

Component({
  data: {
    selected: 0,
    list: [
      {
        pagePath: '/pages/home/index',
        text: '主页',
        icon: 'H',
        selectedIcon: 'H'
      },
      {
        pagePath: '/pages/checkin/index',
        text: '任务中心',
        icon: 'C',
        selectedIcon: 'C'
      },
      {
        pagePath: '/pages/footprint/index',
        text: '足迹',
        icon: 'R',
        selectedIcon: 'R'
      },
      {
        pagePath: '/pages/profile/index',
        text: '资料',
        icon: 'P',
        selectedIcon: 'P'
      }
    ]
  },

  methods: {
    switchTab(event) {
      const { path, index } = event.currentTarget.dataset;

      if (index === this.data.selected) {
        return;
      }

      if (!requireLogin(path)) {
        return;
      }

      wx.switchTab({
        url: path
      });
    }
  }
});
