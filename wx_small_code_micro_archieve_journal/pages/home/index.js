const {
  deleteDiary,
  getDiary,
  getHomeCalendar,
  getHomeOverview,
  getRecords,
  saveDiary,
  createRecord,
  updateRecord,
  deleteRecord
} = require('../../utils/api');
const {
  formatDateLabel,
  formatMonthKey,
  formatMonthTitle,
  formatTime,
  getTodayKey,
  getWeekdayLabel,
  shiftMonthKey
} = require('../../utils/date');
const { ensureAuthenticatedPage, handleUnauthorized, requireLogin } = require('../../utils/auth');
const { buildCheckinPrompt, getInitialCheckinPrompt } = require('../../utils/checkinConfirmation');

function getPromptActualValue(prompt) {
  const index = (prompt.pickerValue && prompt.pickerValue[0]) || 0;
  return Number(prompt.amountOptions[index] || 0);
}

function getStatusText(status, actualValue, targetValue, unit) {
  if (status === 'done') {
    return '已完成';
  }

  if (status === 'partial') {
    return `Progress ${actualValue}/${targetValue}${unit || ''}`;
  }

  return '还未完成';
}

function getProgressText(actualValue, targetValue, unit) {
  return `${actualValue || 0}/${targetValue || 0}${unit || ''}`;
}

function buildTaskItem(task, recordMap) {
  const record = recordMap[task.user_task_id] || {};
  const actualValue = Number(record.actual_value || task.actual_value || 0);
  const targetValue = Number(task.target_value || record.target_value || 0);
  const status = record.status || task.status || 'missed';

  return {
    id: task.user_task_id,
    recordId: record.record_id || task.record_id || null,
    title: task.title,
    subtitle: task.subtitle || '',
    icon: task.icon || '*',
    level: task.level || task.level_code || '',
    targetValue,
    actualValue,
    currentValue: actualValue,
    unit: task.unit || record.unit || '',
    quickMode: task.quick_mode || 'increment',
    quickStep: Number(task.quick_step || 1),
    status,
    completed: status === 'done',
    progressed: actualValue > 0,
    progressText: getProgressText(actualValue, targetValue, task.unit),
    progressPercent: targetValue > 0 ? Math.min(actualValue / targetValue, 1) : 0,
    statusText: getStatusText(status, actualValue, targetValue, task.unit),
    buttonText: status === 'done' ? '反馈' : task.button_text || '打卡',
    canUndo: actualValue > 0,
    note: record.note || '',
    feedback:
      record.feedback ||
      (record.feedback_body || record.feedback_short || record.feedback_title
        ? {
            title: record.feedback_title || 'Feedback',
            body: record.feedback_body || record.feedback_short || '',
            short: record.feedback_short || ''
          }
        : null)
  };
}

function buildWeekTrack(source) {
  return (source || []).map((item) => ({
    id: item.date,
    weekday:
      item.weekday ||
      getWeekdayLabel(new Date(item.date).getDay() === 0 ? 6 : new Date(item.date).getDay() - 1),
    date: item.date ? item.date.slice(-2) : '',
    dateKey: item.date,
    active: !!item.done_count || !!item.has_diary,
    isToday: item.date === getTodayKey(),
    doneCount: item.done_count || 0,
    hasDiary: !!item.has_diary
  }));
}

function buildCalendarRecord(item) {
  return {
    id: item.record_id || `${item.task_title}-${item.created_at || item.event_date}`,
    icon: item.icon || '*',
    title: item.task_title || item.title || 'Record',
    done: item.status === 'done',
    statusText: item.status === 'done' ? 'Done' : item.status === 'partial' ? 'Partial' : 'Missed',
    time: item.created_at ? formatTime(item.created_at) : '--:--',
    kindLabel: item.scope === 'goal' ? 'Goal' : 'Micro',
    amountText: `${item.actual_value || 0}/${item.target_value || 0}${item.unit || ''}`,
    note: item.note || ''
  };
}

Page({
  data: {
    statusBarHeight: 20,
    guestMode: false,
    heroSubtitle: '小成就，大成长',
    completedCount: 0,
    taskCount: 0,
    todayScore: 0,
    streakDays: 0,
    todayTasks: [],
    weekTrack: [],
    moodTitle: 'Today',
    focusLine: 'Start with one small thing.',
    diaryTitle: 'Diary',
    diaryBody: 'Write down a small feeling for today.',
    diaryMeta: '',
    diaryButtonText: 'Write',
    noteCardDateKey: '',
    quote: 'Growth comes from repeating small actions.',
    calendarWeekdays: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    calendarVisible: false,
    calendarAnchorKey: '',
    calendarSelectedKey: '',
    calendarTitle: '',
    calendarDays: [],
    calendarSelectedLabel: '',
    calendarSelectedRecords: [],
    calendarSelectedDiary: null,
    calendarHasContent: false,
    diaryVisible: false,
    diaryDateKey: '',
    diaryLabel: '',
    diaryContent: '',
    checkinPrompt: getInitialCheckinPrompt()
  },

  onShow() {
    this.syncTabBar();
    this.refresh();
  },

  syncTabBar() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
  },

  async refresh(keepCalendar) {
    const todayKey = getTodayKey();
    const guestData = {
      statusBarHeight: getApp().globalData.statusBarHeight,
      completedCount: 0,
      taskCount: 0,
      todayScore: 0,
      streakDays: 0,
      todayTasks: [],
      weekTrack: [],
      diaryMeta: '登录后查看你的记录',
      diaryBody: '登录后可以记录当天心情和小事。',
      diaryButtonText: '去登录',
      calendarVisible: false,
      diaryVisible: false,
      checkinPrompt: getInitialCheckinPrompt()
    };

    if (!ensureAuthenticatedPage(this, guestData)) {
      return;
    }

    try {
      wx.showLoading({ title: 'Loading', mask: true });
      const [overview, records] = await Promise.all([getHomeOverview(todayKey), getRecords(todayKey)]);
      const recordMap = {};

      (records || []).forEach((item) => {
        recordMap[item.user_task_id] = item;
      });

      const todayTasks = (overview.today_tasks || []).map((item) => buildTaskItem(item, recordMap));
      const latestDiary = overview.latest_diary || null;

      this.setData({
        statusBarHeight: getApp().globalData.statusBarHeight,
        heroSubtitle: overview.hero_subtitle || 'Turn small actions into visible growth.',
        completedCount: overview.completed_count || 0,
        taskCount: overview.task_count || todayTasks.length,
        todayScore: overview.today_score || 0,
        streakDays: overview.streak_days || 0,
        todayTasks,
        weekTrack: buildWeekTrack(overview.week_track),
        focusLine: overview.focus_line || 'Start with one small thing.',
        diaryTitle: latestDiary ? '日记' : '日记',
        diaryBody: latestDiary ? latestDiary.content : 'Write down a small feeling for today.',
        diaryMeta: latestDiary ? latestDiary.entry_date : 'No diary yet',
        diaryButtonText: latestDiary ? '点击继续写' : '写日记',
        noteCardDateKey: latestDiary ? latestDiary.entry_date : todayKey,
        moodTitle: latestDiary ? '对自己说' : 'Today'
      });

      if (this.data.calendarVisible || keepCalendar) {
        await this.updateCalendar(this.data.calendarAnchorKey || todayKey, this.data.calendarSelectedKey || todayKey);
      }

      if (this.data.diaryVisible) {
        await this.loadDiary(this.data.diaryDateKey || todayKey);
      }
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

  async updateCalendar(anchorKey, selectedKey) {
    const month = formatMonthKey(anchorKey);
    const data = await getHomeCalendar(month, selectedKey);
    const selectedDate = data.selected_date || selectedKey;

    this.setData({
      calendarAnchorKey: anchorKey,
      calendarSelectedKey: selectedDate,
      calendarTitle: formatMonthTitle(anchorKey),
      calendarDays: (data.days || []).map((item) => ({
        dateKey: item.date,
        day: item.day,
        currentMonth: item.current_month,
        active: !!item.has_record || !!item.has_diary,
        isSelected: item.date === selectedDate,
        markerText: item.done_count ? `${item.done_count}` : item.has_diary ? 'N' : '',
        isToday: item.date === getTodayKey()
      })),
      calendarSelectedLabel: formatDateLabel(selectedDate),
      calendarSelectedRecords: (data.selected_records || []).map(buildCalendarRecord),
      calendarSelectedDiary: data.selected_diary
        ? {
            content: data.selected_diary.content,
            time: data.selected_diary.updated_at ? formatTime(data.selected_diary.updated_at) : ''
          }
        : null,
      calendarHasContent: !!(data.selected_records || []).length || !!data.selected_diary
    });
  },

  async loadDiary(dateKey) {
    try {
      const diary = await getDiary(dateKey);
      this.setData({
        diaryContent: diary ? diary.content || '' : ''
      });
    } catch (error) {
      this.setData({
        diaryContent: ''
      });
    }
  },

  async handlePrimaryAction(event) {
    const { taskId } = event.currentTarget.dataset;
    const task = (this.data.todayTasks || []).find((item) => item.id === taskId);

    if (!task) {
      return;
    }

    if (task.completed && task.feedback) {
      this.showTaskFeedback(task.feedback);
      return;
    }

    const promptResult = await this.openCheckinPrompt(task);
    if (!promptResult || !promptResult.confirmed) {
      return;
    }

    const nextActualValue = Number(promptResult.actualValue || 0);
    const nextStatus = nextActualValue >= task.targetValue ? 'done' : nextActualValue > 0 ? 'partial' : 'missed';

    try {
      if (nextActualValue <= 0) {
        wx.showToast({
          title: '您并没有完成这个任务',
          icon: 'none'
        });
        return;
      }

      const result = task.recordId
        ? await updateRecord(task.recordId, {
            actual_value: nextActualValue,
            status: nextStatus
          })
        : await createRecord({
            user_task_id: task.id,
            event_date: getTodayKey(),
            actual_value: nextActualValue,
            target_value: task.targetValue,
            status: nextStatus,
            note: task.note || '',
            source_client: 'wx-miniapp'
          });

      const score = result.score || {};
      wx.showToast({
        title: `+${score.total_score || 0}`,
        icon: 'none'
      });

      await this.refresh(true);

      if (result.feedback) {
        this.showTaskFeedback(result.feedback);
      }
    } catch (error) {
      wx.showToast({
        title: error.message || 'Submit failed',
        icon: 'none'
      });
    }
  },

  openCheckinPrompt(task) {
    return new Promise((resolve) => {
      this._checkinPromptResolver = resolve;
      this.setData({
        checkinPrompt: buildCheckinPrompt(task)
      });
    });
  },

  resolveCheckinPrompt(result) {
    const resolver = this._checkinPromptResolver;
    this._checkinPromptResolver = null;
    this.setData({
      checkinPrompt: getInitialCheckinPrompt()
    });

    if (resolver) {
      resolver(result);
    }
  },

  cancelCheckinPrompt() {
    this.resolveCheckinPrompt({ confirmed: false });
  },

  handleCheckinPromptInput(event) {
    this.setData({
      'checkinPrompt.inputValue': event.detail.value
    });
  },

  handleCheckinPromptPickerChange(event) {
    const pickerValue = event.detail.value || [0];
    const index = pickerValue[0] || 0;
    const selectedAmount = this.data.checkinPrompt.amountOptions[index] || '0';

    this.setData({
      'checkinPrompt.pickerValue': pickerValue,
      'checkinPrompt.selectedAmount': selectedAmount
    });
  },

  confirmCheckinPrompt() {
    const prompt = this.data.checkinPrompt;

    if (prompt.mode === 'complete') {
      if ((prompt.inputValue || '').trim() !== prompt.expectedText) {
        wx.showToast({
          title: '输入内容不匹配',
          icon: 'none'
        });
        return;
      }

      this.resolveCheckinPrompt({
        confirmed: true,
        actualValue: Number(prompt.targetValue || 1)
      });
      return;
    }

    this.resolveCheckinPrompt({
      confirmed: true,
      actualValue: getPromptActualValue(prompt)
    });
  },

  async undoPunch(event) {
    const { taskId } = event.currentTarget.dataset;
    const task = (this.data.todayTasks || []).find((item) => item.id === taskId);

    if (!task || !task.recordId) {
      return;
    }

    try {
      await deleteRecord(task.recordId);
      wx.showToast({
        title: 'Reverted',
        icon: 'none'
      });
      await this.refresh(true);
    } catch (error) {
      wx.showToast({
        title: error.message || 'Revert failed',
        icon: 'none'
      });
    }
  },

  showTaskFeedback(feedback) {
    wx.showModal({
      title: feedback.title || 'Feedback',
      content: feedback.body || feedback.short || 'Completed.',
      showCancel: false,
      confirmText: 'OK'
    });
  },

  async openCalendar(event) {
    const selectedKey = event.currentTarget.dataset.dateKey || getTodayKey();

    try {
      await this.updateCalendar(this.data.calendarAnchorKey || selectedKey, selectedKey);
      this.setData({
        calendarVisible: true
      });
    } catch (error) {
      wx.showToast({
        title: error.message || 'Calendar failed',
        icon: 'none'
      });
    }
  },

  closeCalendar() {
    this.setData({
      calendarVisible: false
    });
  },

  async pickCalendarDay(event) {
    const { dateKey } = event.currentTarget.dataset;

    try {
      await this.updateCalendar(this.data.calendarAnchorKey, dateKey);
    } catch (error) {
      wx.showToast({
        title: error.message || 'Load failed',
        icon: 'none'
      });
    }
  },

  async prevCalendarMonth() {
    const nextAnchor = shiftMonthKey(this.data.calendarAnchorKey || getTodayKey(), -1);
    await this.updateCalendar(nextAnchor, this.data.calendarSelectedKey || getTodayKey());
  },

  async nextCalendarMonth() {
    const nextAnchor = shiftMonthKey(this.data.calendarAnchorKey || getTodayKey(), 1);
    await this.updateCalendar(nextAnchor, this.data.calendarSelectedKey || getTodayKey());
  },

  async openDiaryEditor(event) {
    const dateKey =
      event.currentTarget.dataset.dateKey ||
      this.data.calendarSelectedKey ||
      this.data.diaryDateKey ||
      getTodayKey();

    this.setData({
      diaryVisible: true,
      diaryDateKey: dateKey,
      diaryLabel: formatDateLabel(dateKey),
      diaryContent: ''
    });

    await this.loadDiary(dateKey);
  },

  closeDiaryEditor() {
    this.setData({
      diaryVisible: false
    });
  },

  handleDiaryInput(event) {
    this.setData({
      diaryContent: event.detail.value
    });
  },

  async submitDiary() {
    const dateKey = this.data.diaryDateKey || getTodayKey();
    const content = (this.data.diaryContent || '').trim();

    try {
      if (!content) {
        await deleteDiary(dateKey);
      } else {
        await saveDiary({
          entry_date: dateKey,
          content
        });
      }

      wx.showToast({
        title: content ? 'Saved' : 'Deleted',
        icon: 'none'
      });

      this.setData({
        diaryVisible: false
      });

      await this.refresh(true);
    } catch (error) {
      wx.showToast({
        title: error.message || 'Save failed',
        icon: 'none'
      });
    }
  },

  async uploadDiary() {
    await this.submitDiary();
  },

  openCheckin() {
    if (!requireLogin()) {
      return;
    }

    wx.switchTab({
      url: '/pages/checkin/index'
    });
  },

  openGoalEntry() {
    if (!requireLogin()) {
      return;
    }

    getApp().globalData.navIntent = {
      checkinTab: 'goal'
    };

    wx.switchTab({
      url: '/pages/checkin/index'
    });
  },

  openFootprint() {
    if (!requireLogin()) {
      return;
    }

    wx.switchTab({
      url: '/pages/footprint/index'
    });
  },

  goLogin() {
    requireLogin();
  },

  noop() {
    return null;
  }
});
