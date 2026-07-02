const {
  createRecord,
  createTaskFromTemplate,
  createUserTask,
  deleteUserTask,
  deleteRecord,
  getRecords,
  getTaskTemplates,
  getUserTasks,
  updateUserTask,
  updateRecord
} = require('../../utils/api');
const { getTodayKey, formatTime } = require('../../utils/date');
const { ensureAuthenticatedPage, handleUnauthorized, requireLogin } = require('../../utils/auth');
const { buildCheckinPrompt, getInitialCheckinPrompt } = require('../../utils/checkinConfirmation');

const LEVEL_OPTIONS = [
  { id: 'L1', label: 'L1 Activate' },
  { id: 'L2', label: 'L2 Routine' },
  { id: 'L3', label: 'L3 Deep Work' },
  { id: 'L4', label: 'L4 Challenge' }
];

function getTaskStatusText(status, actualValue, targetValue, unit) {
  if (status === 'done') {
    return 'Done today';
  }

  if (status === 'partial') {
    return `Progress ${actualValue}/${targetValue}${unit || ''}`;
  }

  return 'No record yet';
}

function getTaskStepText(task, targetValue, unit) {
  if (task.quick_mode === 'complete') {
    return `一次完成 ${targetValue}${unit || ''}`;
  }

  return `累计到 ${targetValue}${unit || ''}`;
}

function getPromptActualValue(prompt) {
  const index = (prompt.pickerValue && prompt.pickerValue[0]) || 0;
  return Number(prompt.amountOptions[index] || 0);
}

function buildTaskView(task, record, kind) {
  const actualValue = Number(record ? record.actualValue : 0);
  const targetValue = Number(task.target_value || 0);
  const status = record ? record.status : 'missed';
  const unit = task.unit || '';

  return {
    id: task.id,
    recordId: record ? record.recordId : null,
    title: task.title,
    subtitle: task.subtitle || '',
    category: task.category || '',
    level: task.level || task.level_code || '',
    icon: task.icon || (kind === 'goal' ? 'O' : '*'),
    unit,
    targetValue,
    actualValue,
    currentValue: actualValue,
    quickMode: task.quick_mode || 'increment',
    quickStep: Number(task.quick_step || 1),
    progressText: `${actualValue}/${targetValue}${unit}`,
    stepText: getTaskStepText(task, targetValue, unit),
    progressed: actualValue > 0,
    completed: status === 'done',
    progressPercent: targetValue > 0 ? Math.min(actualValue / targetValue, 1) : 0,
    statusText: getTaskStatusText(status, actualValue, targetValue, unit),
    buttonText: status === 'done' ? '反馈' : '打卡',
    canUndo: !!record,
    recordStatus: status,
    note: record ? record.note || '' : '',
    feedback: record
      ? {
          title: record.feedbackTitle || 'Feedback',
          body: record.feedbackBody || record.feedbackShort || 'Completed.',
          short: record.feedbackShort || ''
        }
      : null
  };
}

function buildTemplateCard(template, existingTasks, scope) {
  const added = (existingTasks || []).some((item) => item.template_id === template.id || item.title === template.title);

  return {
    id: template.id,
    icon: template.icon || (scope === 'goal' ? 'O' : '*'),
    title: template.title,
    subtitle: template.subtitle || '',
    category: template.category || '',
    targetValue: Number(template.target_value || 0),
    targetText: `${template.target_value}${template.unit || ''}`,
    unit: template.unit || '',
    quickStep: Number(template.quick_step || 1),
    quickMode: template.quick_mode || 'increment',
    level: template.level ? template.level.code || template.level : '',
    levelName: template.level ? template.level.name || template.level : '',
    alreadyAdded: added,
    stateText: added ? 'Already added' : 'Available'
  };
}

function normalizeRecordList(records) {
  return (records || []).map((item) => ({
    recordId: item.record_id || item.id,
    userTaskId: item.user_task_id,
    taskTitle: item.task_title || 'Task',
    status: item.status,
    actualValue: item.actual_value || 0,
    targetValue: item.target_value || 0,
    unit: item.unit || '',
    totalScore: item.total_score || 0,
    note: item.note || '',
    feedbackTitle: (item.feedback && item.feedback.title) || item.feedback_title || 'Feedback',
    feedbackBody: (item.feedback && item.feedback.body) || item.feedback_body || item.feedback_short || '',
    feedbackShort: (item.feedback && item.feedback.short) || item.feedback_short || '',
    createdAt: item.created_at || ''
  }));
}

Page({
  data: {
    statusBarHeight: 20,
    guestMode: false,
    currentTab: 'micro',
    goalMode: 'list',
    microTasks: [],
    goalTasks: [],
    goalTemplates: [],
    availableMicroLibrary: [],
    availableGoalLibrary: [],
    feedbackHistory: [],
    todayScore: 0,
    queueCount: 0,
    taskSheetVisible: false,
    addSheetVisible: false,
    libraryEditorVisible: false,
    libraryEditorMode: 'template',
    editingTaskId: '',
    editingTaskKind: 'micro',
    checkinPrompt: getInitialCheckinPrompt(),
    selectedTaskId: '',
    selectedTaskKind: 'micro',
    selectedLibraryTemplateId: '',
    taskForm: {
      status: 'done',
      actualValue: '',
      note: ''
    },
    creatorLevels: LEVEL_OPTIONS,
    goalForm: {
      taskId: '',
      actualValue: '',
      targetValue: '',
      note: '',
      unit: ''
    },
    addScope: 'micro',
    addSheetTab: 'library',
    libraryForm: {
      title: '',
      subtitle: '',
      unit: '',
      targetValue: '',
      quickStep: '',
      level: 'L2',
      quickMode: 'increment',
      category: ''
    },
    customForm: {
      title: '',
      subtitle: '',
      unit: '',
      targetValue: '',
      quickStep: '',
      level: 'L2',
      quickMode: 'increment'
    }
  },

  onShow() {
    const intent = getApp().globalData.navIntent || {};
    const currentTab = intent.checkinTab || this.data.currentTab;
    getApp().globalData.navIntent = {};

    this.setData({ currentTab });
    this.syncTabBar();
    this.refresh();
  },

  syncTabBar() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
  },

  async refresh(keepForms) {
    const guestData = {
      statusBarHeight: getApp().globalData.statusBarHeight,
      microTasks: [],
      goalTasks: [],
      goalTemplates: [],
      availableMicroLibrary: [],
      availableGoalLibrary: [],
      feedbackHistory: [],
      todayScore: 0,
      queueCount: 0,
      taskSheetVisible: false,
      addSheetVisible: false,
      libraryEditorVisible: false,
      libraryEditorMode: 'template',
      editingTaskId: '',
      editingTaskKind: 'micro',
      checkinPrompt: getInitialCheckinPrompt()
    };

    if (!ensureAuthenticatedPage(this, guestData)) {
      return;
    }

    try {
      wx.showLoading({ title: 'Loading', mask: true });
      const today = getTodayKey();
      const [microTasksRaw, goalTasksRaw, microLibraryRaw, goalLibraryRaw, recordsRaw] = await Promise.all([
        getUserTasks('micro', false),
        getUserTasks('goal', false),
        getTaskTemplates('micro'),
        getTaskTemplates('goal'),
        getRecords(today)
      ]);

      const records = normalizeRecordList(recordsRaw);
      const recordMap = {};
      let todayScore = 0;

      records.forEach((item) => {
        recordMap[item.userTaskId] = item;
        todayScore += Number(item.totalScore || 0);
      });

      const microTasks = (microTasksRaw || []).map((item) => buildTaskView(item, recordMap[item.id], 'micro'));
      const goalTasks = (goalTasksRaw || []).map((item) => buildTaskView(item, recordMap[item.id], 'goal'));
      const goalTemplates = goalTasks.map((item) => ({
        id: item.id,
        title: item.title,
        icon: item.icon,
        targetValue: item.targetValue,
        unit: item.unit,
        category: item.category
      }));

      const nextData = {
        statusBarHeight: getApp().globalData.statusBarHeight,
        microTasks,
        goalTasks,
        goalTemplates,
        availableMicroLibrary: (microLibraryRaw || []).map((item) => buildTemplateCard(item, microTasksRaw, 'micro')),
        availableGoalLibrary: (goalLibraryRaw || []).map((item) => buildTemplateCard(item, goalTasksRaw, 'goal')),
        feedbackHistory: records
          .filter((item) => item.feedbackBody || item.feedbackShort)
          .slice(0, 3)
          .map((item) => ({
            id: item.recordId,
            taskTitle: item.taskTitle,
            scoreText: `+${item.totalScore}`,
            title: item.feedbackTitle,
            body: item.feedbackBody || item.feedbackShort,
            time: item.createdAt ? formatTime(item.createdAt) : ''
          })),
        todayScore: Number(todayScore.toFixed(1)),
        queueCount: 0
      };

      if (!keepForms) {
        const defaultGoal = goalTemplates[0] || null;
        nextData.goalForm = defaultGoal
          ? {
              taskId: defaultGoal.id,
              actualValue: '',
              targetValue: `${defaultGoal.targetValue}`,
              note: '',
              unit: defaultGoal.unit
            }
          : {
              taskId: '',
              actualValue: '',
              targetValue: '',
              note: '',
              unit: ''
            };
      }

      this.setData(nextData);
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

  switchTab(event) {
    this.setData({
      currentTab: event.currentTarget.dataset.tab
    });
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

  switchGoalMode(event) {
    this.setData({
      goalMode: event.currentTarget.dataset.mode
    });
  },

  async handleQuickTaskAction(event) {
    if (!requireLogin()) {
      return;
    }

    const { kind, taskId } = event.currentTarget.dataset;
    const source = kind === 'goal' ? this.data.goalTasks : this.data.microTasks;
    const task = (source || []).find((item) => item.id === taskId);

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

    const actualValue = Number(promptResult.actualValue || 0);
    const status = actualValue >= task.targetValue ? 'done' : actualValue > 0 ? 'partial' : 'missed';

    try {
      if (actualValue <= 0) {
        wx.showToast({
          title: '您并没有完成这个任务',
          icon: 'none'
        });
        return;
      }

      const result = task.recordId
        ? await updateRecord(task.recordId, {
            actual_value: actualValue,
            status
          })
        : await createRecord({
            user_task_id: task.id,
            event_date: getTodayKey(),
            actual_value: actualValue,
            target_value: task.targetValue,
            status,
            note: task.note || '',
            source_client: 'wx-miniapp'
          });

      wx.showToast({
        title: `+${(result.score && result.score.total_score) || 0}`,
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

  async undoQuickTaskAction(event) {
    if (!requireLogin()) {
      return;
    }

    const { kind, taskId } = event.currentTarget.dataset;
    const source = kind === 'goal' ? this.data.goalTasks : this.data.microTasks;
    const task = (source || []).find((item) => item.id === taskId);

    if (!task || !task.recordId) {
      return;
    }

    try {
      await deleteRecord(task.recordId);
      wx.showToast({
        title: 'Deleted',
        icon: 'none'
      });
      await this.refresh(true);
    } catch (error) {
      wx.showToast({
        title: error.message || 'Delete failed',
        icon: 'none'
      });
    }
  },

  async removeTask(event) {
    if (!requireLogin()) {
      return;
    }

    const { kind, taskId } = event.currentTarget.dataset;
    const source = kind === 'goal' ? this.data.goalTasks : this.data.microTasks;
    const task = (source || []).find((item) => item.id === taskId);

    if (!task) {
      return;
    }

    const modalResult = await new Promise((resolve) => {
      wx.showModal({
        title: '删除任务',
        content: `确定删除「${task.title}」吗？相关打卡记录、最近反馈、足迹统计和得分都会一起删除。`,
        confirmText: '删除',
        confirmColor: '#d05b45',
        success: resolve,
        fail: () => resolve({ confirm: false })
      });
    });

    if (!modalResult.confirm) {
      return;
    }

    try {
      await deleteUserTask(task.id);
      wx.showToast({
        title: '已删除',
        icon: 'none'
      });
      await this.refresh(true);
    } catch (error) {
      wx.showToast({
        title: error.message || 'Delete failed',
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

  openTaskEditor(event) {
    if (!requireLogin()) {
      return;
    }

    const { kind, taskId } = event.currentTarget.dataset;
    const source = kind === 'goal' ? this.data.goalTasks : this.data.microTasks;
    const task = (source || []).find((item) => item.id === taskId);

    if (!task) {
      return;
    }

    this.setData({
      addSheetVisible: false,
      libraryEditorVisible: true,
      libraryEditorMode: 'task',
      editingTaskId: task.id,
      editingTaskKind: kind,
      libraryForm: {
        title: task.title,
        subtitle: task.subtitle,
        unit: task.unit,
        targetValue: `${task.targetValue}`,
        quickStep: `${task.quickStep}`,
        level: task.level || 'L2',
        quickMode: task.quickMode || 'increment',
        category: task.category || (kind === 'goal' ? 'goal' : 'micro')
      }
    });
  },

  openTaskSheet(event) {
    if (!requireLogin()) {
      return;
    }

    const { kind, taskId } = event.currentTarget.dataset;
    const source = kind === 'goal' ? this.data.goalTasks : this.data.microTasks;
    const task = (source || []).find((item) => item.id === taskId);

    if (!task) {
      return;
    }

    this.setData({
      selectedTaskId: taskId,
      selectedTaskKind: kind,
      taskSheetVisible: true,
      taskForm: {
        status: task.recordStatus === 'missed' ? 'done' : task.recordStatus,
        actualValue: task.actualValue ? `${task.actualValue}` : '',
        note: task.note || ''
      }
    });
  },

  closeTaskSheet() {
    this.setData({
      taskSheetVisible: false
    });
  },

  selectTaskStatus(event) {
    this.setData({
      'taskForm.status': event.currentTarget.dataset.status
    });
  },

  handleTaskInput(event) {
    const { field } = event.currentTarget.dataset;
    this.setData({
      [`taskForm.${field}`]: event.detail.value
    });
  },

  async submitTaskSheet() {
    const source = this.data.selectedTaskKind === 'goal' ? this.data.goalTasks : this.data.microTasks;
    const task = (source || []).find((item) => item.id === this.data.selectedTaskId);

    if (!task) {
      return;
    }

    const actualValue = Number(this.data.taskForm.actualValue || 0);
    const status = this.data.taskForm.status;

    try {
      if (status === 'missed' && task.recordId) {
        await deleteRecord(task.recordId);
      } else {
        const payload = {
          actual_value: actualValue,
          status,
          note: this.data.taskForm.note || ''
        };

        if (task.recordId) {
          await updateRecord(task.recordId, payload);
        } else {
          await createRecord({
            user_task_id: task.id,
            event_date: getTodayKey(),
            target_value: task.targetValue,
            source_client: 'wx-miniapp',
            ...payload
          });
        }
      }

      wx.showToast({
        title: 'Saved',
        icon: 'none'
      });

      this.setData({
        taskSheetVisible: false
      });

      await this.refresh(true);
    } catch (error) {
      wx.showToast({
        title: error.message || 'Save failed',
        icon: 'none'
      });
    }
  },

  openAddSheet(event) {
    if (!requireLogin()) {
      return;
    }

    const scope = event.currentTarget.dataset.scope || this.data.currentTab;
    const defaultUnit = '';
    const defaultTarget = scope === 'goal' ? '60' : '1';
    const defaultStep = scope === 'goal' ? '15' : '1';

    this.setData({
      addSheetVisible: true,
      libraryEditorVisible: false,
      libraryEditorMode: 'template',
      editingTaskId: '',
      editingTaskKind: scope,
      addScope: scope,
      addSheetTab: 'library',
      selectedLibraryTemplateId: '',
      libraryForm: {
        title: '',
        subtitle: '',
        unit: defaultUnit,
        targetValue: defaultTarget,
        quickStep: defaultStep,
        level: 'L2',
        quickMode: 'increment',
        category: scope === 'goal' ? 'goal' : 'micro'
      },
      customForm: {
        title: '',
        subtitle: '',
        unit: defaultUnit,
        targetValue: defaultTarget,
        quickStep: defaultStep,
        level: 'L2',
        quickMode: 'increment'
      }
    });
  },

  closeAddSheet() {
    this.setData({
      addSheetVisible: false,
      libraryEditorVisible: false,
      libraryEditorMode: 'template',
      editingTaskId: ''
    });
  },

  switchAddSheetTab(event) {
    this.setData({
      addSheetTab: event.currentTarget.dataset.tab,
      libraryEditorVisible: false,
      libraryEditorMode: 'template',
      editingTaskId: ''
    });
  },

  pickLibraryTask(event) {
    const templateId = event.currentTarget.dataset.templateId;
    const source = this.data.addScope === 'goal' ? this.data.availableGoalLibrary : this.data.availableMicroLibrary;
    const template = (source || []).find((item) => item.id === templateId);

    if (!template) {
      return;
    }

    this.setData({
      selectedLibraryTemplateId: template.id,
      addSheetVisible: false,
      libraryEditorVisible: true,
      libraryEditorMode: 'template',
      editingTaskId: '',
      editingTaskKind: this.data.addScope,
      libraryForm: {
        title: template.title,
        subtitle: template.subtitle,
        unit: template.unit,
        targetValue: `${template.targetValue}`,
        quickStep: `${template.quickStep}`,
        level: template.level || 'L2',
        quickMode: template.quickMode || 'increment',
        category: template.category || (this.data.addScope === 'goal' ? 'goal' : 'micro')
      }
    });
  },

  closeLibraryEditor() {
    this.setData({
      libraryEditorVisible: false,
      libraryEditorMode: 'template',
      editingTaskId: ''
    });
  },

  handleLibraryInput(event) {
    const { field } = event.currentTarget.dataset;
    this.setData({
      [`libraryForm.${field}`]: event.detail.value
    });
  },

  pickLibraryLevel(event) {
    this.setData({
      'libraryForm.level': event.currentTarget.dataset.level
    });
  },

  pickLibraryMode(event) {
    this.setData({
      'libraryForm.quickMode': event.currentTarget.dataset.mode
    });
  },

  async submitLibraryTask() {
    if (this.data.libraryEditorMode === 'template' && !this.data.selectedLibraryTemplateId) {
      wx.showToast({ title: 'Pick template', icon: 'none' });
      return;
    }

    if (this.data.libraryEditorMode === 'task' && !this.data.editingTaskId) {
      wx.showToast({ title: 'Task missing', icon: 'none' });
      return;
    }

    if (this.data.libraryForm.quickMode === 'increment' && !this.data.libraryForm.unit.trim()) {
      wx.showToast({ title: '请填写单位', icon: 'none' });
      return;
    }

    try {
      const payload = {
        title: this.data.libraryForm.title,
        subtitle: this.data.libraryForm.subtitle,
        category: this.data.libraryForm.category,
        level_code: this.data.libraryForm.level,
        unit: this.data.libraryForm.unit,
        target_value: Number(this.data.libraryForm.targetValue || 0),
        quick_mode: this.data.libraryForm.quickMode,
        quick_step: Number(this.data.libraryForm.quickStep || 1),
        show_on_home: this.data.editingTaskKind === 'micro' || this.data.addScope === 'micro'
      };

      if (this.data.libraryEditorMode === 'task') {
        await updateUserTask(this.data.editingTaskId, payload);
      } else {
        await createTaskFromTemplate({
          template_id: this.data.selectedLibraryTemplateId,
          ...payload
        });
      }

      wx.showToast({
        title: this.data.libraryEditorMode === 'task' ? 'Updated' : 'Added',
        icon: 'none'
      });

      this.setData({
        addSheetVisible: false,
        libraryEditorVisible: false,
        libraryEditorMode: 'template',
        editingTaskId: ''
      });

      await this.refresh(true);
    } catch (error) {
      wx.showToast({
        title: error.message || 'Add failed',
        icon: 'none'
      });
    }
  },

  handleCustomInput(event) {
    const { field } = event.currentTarget.dataset;
    this.setData({
      [`customForm.${field}`]: event.detail.value
    });
  },

  pickCreatorLevel(event) {
    this.setData({
      'customForm.level': event.currentTarget.dataset.level
    });
  },

  pickCustomMode(event) {
    this.setData({
      'customForm.quickMode': event.currentTarget.dataset.mode
    });
  },

  async submitCustomTask() {
    if (!this.data.customForm.title.trim()) {
      wx.showToast({ title: 'Enter title', icon: 'none' });
      return;
    }

    if (this.data.customForm.quickMode === 'increment' && !this.data.customForm.unit.trim()) {
      wx.showToast({ title: '请填写单位', icon: 'none' });
      return;
    }

    try {
      await createUserTask({
        scope: this.data.addScope,
        title: this.data.customForm.title,
        subtitle: this.data.customForm.subtitle,
        category: this.data.addScope === 'goal' ? 'goal' : 'micro',
        level_code: this.data.customForm.level,
        unit: this.data.customForm.unit,
        target_value: Number(this.data.customForm.targetValue || 0),
        quick_mode: this.data.customForm.quickMode,
        quick_step: Number(this.data.customForm.quickStep || 1),
        show_on_home: this.data.addScope === 'micro'
      });

      wx.showToast({
        title: 'Created',
        icon: 'none'
      });

      this.setData({
        addSheetVisible: false
      });

      await this.refresh(true);
    } catch (error) {
      wx.showToast({
        title: error.message || 'Create failed',
        icon: 'none'
      });
    }
  },

  selectGoalFormTask(event) {
    const option = (this.data.goalTemplates || []).find((item) => item.id === event.currentTarget.dataset.taskId);

    if (!option) {
      return;
    }

    this.setData({
      goalForm: {
        taskId: option.id,
        actualValue: '',
        targetValue: `${option.targetValue}`,
        note: '',
        unit: option.unit
      }
    });
  },

  handleGoalInput(event) {
    const { field } = event.currentTarget.dataset;
    this.setData({
      [`goalForm.${field}`]: event.detail.value
    });
  },

  async submitGoalRecord() {
    if (!requireLogin()) {
      return;
    }

    if (!this.data.goalForm.taskId) {
      return;
    }

    if (!this.data.goalForm.actualValue) {
      wx.showToast({
        title: 'Enter value',
        icon: 'none'
      });
      return;
    }

    const task = (this.data.goalTasks || []).find((item) => item.id === this.data.goalForm.taskId);
    if (!task) {
      return;
    }

    const actualValue = Number(this.data.goalForm.actualValue || 0);
    const targetValue = Number(this.data.goalForm.targetValue || task.targetValue || 0);
    const status = actualValue >= targetValue ? 'done' : actualValue > 0 ? 'partial' : 'missed';

    try {
      await createRecord({
        user_task_id: this.data.goalForm.taskId,
        event_date: getTodayKey(),
        actual_value: actualValue,
        target_value: targetValue,
        status,
        note: this.data.goalForm.note || '',
        source_client: 'wx-miniapp'
      });

      wx.showToast({
        title: 'Saved',
        icon: 'none'
      });

      await this.refresh(true);
    } catch (error) {
      wx.showToast({
        title: error.message || 'Save failed',
        icon: 'none'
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
