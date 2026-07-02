const {
  STORAGE_KEYS,
  MICRO_TASK_LIBRARY,
  DEFAULT_MICRO_TASK_IDS,
  GOAL_LIBRARY,
  DEFAULT_GOAL_TASK_IDS,
  PROFILE_DEFAULTS,
  FOCUS_LINES
} = require('./constants');
const {
  addDaysKey,
  buildMonthGrid,
  createTimestamp,
  formatDateKey,
  formatDateLabel,
  formatMonthTitle,
  formatShortDate,
  formatTime,
  getMonthEnd,
  getMonthStart,
  getTodayKey,
  getWeekDates,
  getWeekEnd,
  getWeekStart,
  getWeekdayLabel,
  getYearEnd,
  getYearStart,
  parseDateKey
} = require('./date');
const {
  buildFeedback,
  buildScoreResult,
  evaluateAchievements,
  getLevelMeta,
  toNumber
} = require('./engine');

const APP_VERSION = 3;
const HOME_VISIBLE_LIMIT = 5;
const OVERVIEW_TASKS = [
  { id: 'water_daily', title: '喝水任务', icon: '💧', accent: 'blue' },
  { id: 'reading_5', title: '阅读 5 分钟', icon: '📖', accent: 'gold' },
  { id: 'joy_note', title: '开心记录', icon: '💌', accent: 'pink' }
];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function createId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function sortRecords(records) {
  return records.sort((left, right) => left.createdAt - right.createdAt);
}

function getStatusByValue(task, actualValue) {
  if (actualValue <= 0) {
    return 'missed';
  }

  if (actualValue >= task.targetValue) {
    return 'done';
  }

  return 'partial';
}

function findLibraryTask(library, id) {
  return library.find((item) => item.id === id);
}

function normalizeQuickStep(task) {
  return Math.max(1, toNumber(task.quickStep) || 1);
}

function normalizeTargetValue(task) {
  return Math.max(1, toNumber(task.targetValue || task.suggestedTarget) || 1);
}

function decorateTask(template, overrides, scope, order) {
  const source = template || {};
  const targetValue = normalizeTargetValue({
    targetValue: typeof overrides.targetValue === 'undefined' ? source.targetValue : overrides.targetValue,
    suggestedTarget: source.suggestedTarget
  });

  const task = {
    ...clone(source),
    ...overrides,
    id: overrides.id || source.id || createId(scope),
    sourceId: overrides.sourceId || source.id || overrides.id,
    title: overrides.title || source.title || '自定义项目',
    subtitle: overrides.subtitle || source.subtitle || '把这件小事认真记下来',
    level: overrides.level || source.level || 'L2',
    unit: overrides.unit || source.unit || '次',
    targetValue,
    suggestedTarget: targetValue,
    quickMode: overrides.quickMode || source.quickMode || 'increment',
    quickStep: Math.min(targetValue, normalizeQuickStep({ quickStep: overrides.quickStep || source.quickStep || 1 })),
    evidenceKey: overrides.evidenceKey || source.evidenceKey || 'custom',
    icon: overrides.icon || source.icon || '✨',
    accent: overrides.accent || source.accent || '#8fbd62',
    category: overrides.category || source.category || (scope === 'goal' ? '自定义' : '微任务')
  };

  if (scope === 'micro') {
    task.homeOrder = order;
    task.showOnHome =
      typeof overrides.showOnHome === 'boolean'
        ? overrides.showOnHome
        : order <= HOME_VISIBLE_LIMIT;
  } else {
    task.displayOrder = order;
  }

  return task;
}

function buildDefaultMicroTasks() {
  return DEFAULT_MICRO_TASK_IDS.map((id, index) =>
    decorateTask(findLibraryTask(MICRO_TASK_LIBRARY, id), {}, 'micro', index + 1)
  );
}

function buildDefaultGoalTasks() {
  return DEFAULT_GOAL_TASK_IDS.map((id, index) =>
    decorateTask(findLibraryTask(GOAL_LIBRARY, id), {}, 'goal', index + 1)
  );
}

function normalizeTaskList(rawList, library, scope, fallbackBuilder) {
  const source = Array.isArray(rawList) && rawList.length ? rawList : fallbackBuilder();

  return source.map((item, index) => {
    const libraryTask = findLibraryTask(library, item.sourceId || item.id);
    return decorateTask(libraryTask, item, scope, index + 1);
  });
}

function buildRecordEvent(task, payload, records, kind) {
  const dateKey = payload.dateKey || getTodayKey();
  const actualValue = Math.max(0, toNumber(payload.actualValue));
  const taskLike = {
    id: task.id,
    title: payload.customTitle || task.title,
    level: payload.level || task.level,
    targetValue: payload.targetValue || task.targetValue,
    evidenceKey: payload.evidenceKey || task.evidenceKey
  };
  const status = payload.status || getStatusByValue(taskLike, actualValue);

  const score = buildScoreResult(
    taskLike,
    {
      ...payload,
      taskId: task.id,
      dateKey,
      status,
      targetValue: payload.targetValue || task.targetValue,
      actualValue
    },
    records
  );
  const feedback = buildFeedback(taskLike, score);

  return {
    id: payload.id || createId('evt'),
    kind: kind || 'micro',
    taskId: task.id,
    taskTitle: payload.customTitle || task.title,
    icon: task.icon,
    dateKey,
    createdAt: payload.createdAt || Date.now(),
    status: score.status,
    completionRate: score.completionRate,
    actualValue,
    targetValue: payload.targetValue || task.targetValue,
    level: taskLike.level,
    unit: payload.unit || task.unit,
    note: payload.note || '',
    evidenceKey: taskLike.evidenceKey,
    score,
    feedback
  };
}

function getRecord(records, taskId, dateKey, kind) {
  return records.find(
    (item) =>
      item.taskId === taskId &&
      item.dateKey === dateKey &&
      (!kind || item.kind === kind)
  );
}

function removeRecord(records, taskId, dateKey, kind) {
  return records.filter(
    (item) =>
      !(item.taskId === taskId && item.dateKey === dateKey && (!kind || item.kind === kind))
  );
}

function pushSyncEvent(state, recordId, action) {
  state.syncQueue.push({
    id: createId('sync'),
    recordId,
    action,
    createdAt: Date.now()
  });
}

function getTaskCollectionKey(kind) {
  return kind === 'goal' ? 'goalTasks' : 'tasks';
}

function getLibraryByKind(kind) {
  return kind === 'goal' ? GOAL_LIBRARY : MICRO_TASK_LIBRARY;
}

function findTask(state, taskId, kind) {
  const collectionKey = getTaskCollectionKey(kind);
  const activeTask = (state[collectionKey] || []).find((item) => item.id === taskId);

  if (activeTask) {
    return activeTask;
  }

  const template = findLibraryTask(getLibraryByKind(kind), taskId);

  if (!template) {
    return null;
  }

  return decorateTask(template, {}, kind, 1);
}

function upsertQuickRecord(state, task, options, kind) {
  const dateKey = options.dateKey || getTodayKey();
  const existing = getRecord(state.records, task.id, dateKey, kind);
  const nextRecords = removeRecord(state.records, task.id, dateKey, kind);
  const actualValue = Math.max(0, toNumber(options.actualValue));

  if (actualValue <= 0) {
    state.records = nextRecords;

    if (existing) {
      pushSyncEvent(state, existing.id, 'remove-record');
    }

    return {
      state,
      record: null,
      removed: true,
      previous: existing
    };
  }

  const record = buildRecordEvent(
    task,
    {
      id: existing ? existing.id : undefined,
      actualValue,
      note:
        typeof options.note === 'undefined'
          ? existing
            ? existing.note
            : ''
          : options.note,
      dateKey
    },
    nextRecords,
    kind
  );

  nextRecords.push(record);
  sortRecords(nextRecords);
  state.records = nextRecords;
  state.lastFeedback = record.feedback;
  pushSyncEvent(state, record.id, 'upsert-record');

  return {
    state,
    record,
    removed: false,
    previous: existing
  };
}

function buildDemoRecords() {
  const records = [];
  const todayKey = getTodayKey();
  const taskMap = {};

  MICRO_TASK_LIBRARY.concat(GOAL_LIBRARY).forEach((item) => {
    taskMap[item.id] = item;
  });

  const seeds = [
    { kind: 'micro', offset: -15, taskId: 'water_daily', actualValue: 3, hour: 8, minute: 12 },
    { kind: 'micro', offset: -14, taskId: 'water_daily', actualValue: 3, hour: 8, minute: 10 },
    { kind: 'micro', offset: -13, taskId: 'water_daily', actualValue: 3, hour: 8, minute: 18 },
    { kind: 'micro', offset: -12, taskId: 'water_daily', actualValue: 3, hour: 8, minute: 16 },
    { kind: 'micro', offset: -11, taskId: 'water_daily', actualValue: 3, hour: 8, minute: 21 },
    { kind: 'micro', offset: -10, taskId: 'water_daily', actualValue: 3, hour: 8, minute: 26 },
    { kind: 'micro', offset: -9, taskId: 'water_daily', actualValue: 3, hour: 8, minute: 34 },
    { kind: 'micro', offset: -8, taskId: 'reading_5', actualValue: 5, hour: 7, minute: 50 },
    { kind: 'micro', offset: -7, taskId: 'reading_5', actualValue: 7, hour: 7, minute: 55 },
    { kind: 'micro', offset: -6, taskId: 'reading_5', actualValue: 6, hour: 8, minute: 4 },
    { kind: 'micro', offset: -5, taskId: 'reading_5', actualValue: 5, hour: 8, minute: 6 },
    { kind: 'micro', offset: -4, taskId: 'reading_5', actualValue: 8, hour: 8, minute: 2 },
    { kind: 'micro', offset: -9, taskId: 'sleep_early', actualValue: 1, hour: 23, minute: 0 },
    { kind: 'micro', offset: -7, taskId: 'sleep_early', actualValue: 1, hour: 22, minute: 56 },
    { kind: 'micro', offset: -5, taskId: 'sleep_early', actualValue: 1, hour: 22, minute: 58 },
    {
      kind: 'micro',
      offset: -8,
      taskId: 'joy_note',
      actualValue: 1,
      hour: 20,
      minute: 18,
      note: '傍晚的风很轻，回寝室的路上有点开心。'
    },
    {
      kind: 'micro',
      offset: -5,
      taskId: 'joy_note',
      actualValue: 1,
      hour: 20,
      minute: 30,
      note: '把今天的实验思路捋顺了一点。'
    },
    {
      kind: 'micro',
      offset: -2,
      taskId: 'joy_note',
      actualValue: 1,
      hour: 19,
      minute: 50,
      note: '晚饭后和朋友聊天，心情松下来不少。'
    },
    { kind: 'micro', offset: -6, taskId: 'tidy_desk', actualValue: 2, hour: 18, minute: 20 },
    { kind: 'micro', offset: -3, taskId: 'tidy_desk', actualValue: 2, hour: 18, minute: 25 },
    { kind: 'micro', offset: -2, taskId: 'focus_5', actualValue: 5, hour: 14, minute: 20 },
    {
      kind: 'goal',
      offset: -6,
      taskId: 'goal-study',
      actualValue: 45,
      targetValue: 60,
      hour: 21,
      minute: 0,
      note: '复习了接口设计和 ER 图。'
    },
    {
      kind: 'goal',
      offset: -3,
      taskId: 'goal-reading-pages',
      actualValue: 12,
      targetValue: 20,
      hour: 20,
      minute: 40,
      note: '晚上在图书馆看完了两章。'
    },
    {
      kind: 'goal',
      offset: -1,
      taskId: 'goal-workout',
      actualValue: 2,
      targetValue: 3,
      hour: 18,
      minute: 18,
      note: '做了两组拉伸和开合跳。'
    },
    { kind: 'micro', offset: -1, taskId: 'water_daily', actualValue: 3, hour: 8, minute: 35 },
    { kind: 'micro', offset: -1, taskId: 'reading_5', actualValue: 5, hour: 8, minute: 6 },
    { kind: 'micro', offset: -1, taskId: 'stretch_once', actualValue: 1, hour: 10, minute: 12 },
    { kind: 'micro', offset: -1, taskId: 'tidy_desk', actualValue: 2, hour: 18, minute: 30 },
    {
      kind: 'goal',
      offset: -1,
      taskId: 'goal-study',
      actualValue: 50,
      targetValue: 60,
      hour: 21,
      minute: 5,
      note: '把数据库实验又过了一遍。'
    },
    { kind: 'micro', offset: 0, taskId: 'water_daily', actualValue: 2, hour: 8, minute: 35 },
    { kind: 'micro', offset: 0, taskId: 'reading_5', actualValue: 5, hour: 8, minute: 10 },
    { kind: 'micro', offset: 0, taskId: 'stretch_once', actualValue: 1, hour: 10, minute: 20 },
    {
      kind: 'goal',
      offset: 0,
      taskId: 'goal-study',
      actualValue: 30,
      targetValue: 60,
      hour: 16,
      minute: 10,
      note: '下午先推进了一半。'
    },
    {
      kind: 'goal',
      offset: 0,
      taskId: 'goal-reading-pages',
      actualValue: 10,
      targetValue: 20,
      hour: 21,
      minute: 15,
      note: '今天读到第 10 页，状态还不错。'
    }
  ];

  seeds.forEach((seed, index) => {
    const dateKey = addDaysKey(todayKey, seed.offset);
    const source = taskMap[seed.taskId];
    const record = buildRecordEvent(
      source,
      {
        id: `seed_${index}_${seed.taskId}`,
        actualValue: seed.actualValue,
        targetValue: seed.targetValue || source.targetValue,
        note: seed.note || '',
        dateKey,
        createdAt: createTimestamp(dateKey, seed.hour, seed.minute)
      },
      records,
      seed.kind
    );

    records.push(record);
    sortRecords(records);
  });

  return records;
}

function buildDemoDiaries() {
  const todayKey = getTodayKey();
  const diaryMap = {};
  const seeds = [
    {
      offset: -4,
      hour: 22,
      minute: 10,
      content: '今天虽然有点慢，但终于把实验结构理顺了。晚饭后的那段阅读时间，也让我整个人安静下来一点。'
    },
    {
      offset: -1,
      hour: 21,
      minute: 40,
      content: '晚上的风很舒服，整理完桌面以后，心里也跟着松快了不少。原来把小事做完，真的会让一天收尾得更轻一点。'
    },
    {
      offset: 0,
      hour: 20,
      minute: 26,
      content: '今天已经喝到第二杯水了，也读了几页书。虽然事情没有一下子做很多，但状态是稳稳在往前走的。'
    }
  ];

  seeds.forEach((seed) => {
    const dateKey = addDaysKey(todayKey, seed.offset);
    diaryMap[dateKey] = {
      id: createId('diary'),
      dateKey,
      content: seed.content,
      updatedAt: createTimestamp(dateKey, seed.hour, seed.minute)
    };
  });

  return diaryMap;
}

function createInitialState() {
  const records = buildDemoRecords();
  const syncQueue = records.slice(-4).map((item) => ({
    id: createId('sync'),
    recordId: item.id,
    action: 'upsert-record',
    createdAt: item.createdAt
  }));

  return {
    version: APP_VERSION,
    profile: clone(PROFILE_DEFAULTS),
    tasks: buildDefaultMicroTasks(),
    goalTasks: buildDefaultGoalTasks(),
    records,
    diaries: buildDemoDiaries(),
    syncQueue,
    lastSyncAt: records.length ? records[Math.max(records.length - 5, 0)].createdAt : 0,
    lastFeedback: records.length ? records[records.length - 1].feedback : null
  };
}

function normalizeDiaries(rawDiaries, records, fallback) {
  if (rawDiaries && typeof rawDiaries === 'object' && !Array.isArray(rawDiaries)) {
    return clone(rawDiaries);
  }

  if (Array.isArray(rawDiaries)) {
    return rawDiaries.reduce((result, item) => {
      if (item && item.dateKey) {
        result[item.dateKey] = item;
      }
      return result;
    }, {});
  }

  const noteRecords = (records || []).filter((item) => item.note).slice(-3);

  if (noteRecords.length) {
    return noteRecords.reduce((result, item) => {
      result[item.dateKey] = {
        id: createId('diary'),
        dateKey: item.dateKey,
        content: item.note,
        updatedAt: item.createdAt
      };
      return result;
    }, {});
  }

  return fallback;
}

function ensureState(rawState) {
  if (!rawState) {
    return createInitialState();
  }

  const initial = createInitialState();

  return {
    version: APP_VERSION,
    profile: {
      ...initial.profile,
      ...(rawState.profile || {})
    },
    tasks: normalizeTaskList(rawState.tasks, MICRO_TASK_LIBRARY, 'micro', buildDefaultMicroTasks),
    goalTasks: normalizeTaskList(rawState.goalTasks, GOAL_LIBRARY, 'goal', buildDefaultGoalTasks),
    records: Array.isArray(rawState.records) && rawState.records.length ? rawState.records : initial.records,
    diaries: normalizeDiaries(rawState.diaries, rawState.records, initial.diaries),
    syncQueue: Array.isArray(rawState.syncQueue) ? rawState.syncQueue : initial.syncQueue,
    lastSyncAt: rawState.lastSyncAt || initial.lastSyncAt,
    lastFeedback: rawState.lastFeedback || initial.lastFeedback
  };
}

function saveState(state) {
  wx.setStorageSync(STORAGE_KEYS.APP_STATE, state);
  return state;
}

function getState() {
  const rawState = wx.getStorageSync(STORAGE_KEYS.APP_STATE);
  const state = ensureState(rawState);

  if (!rawState || rawState.version !== APP_VERSION) {
    saveState(state);
  }

  return state;
}

function initAppState() {
  getState();
}

function getRangeRecords(records, startKey, endKey) {
  return records.filter((item) => item.dateKey >= startKey && item.dateKey <= endKey);
}

function getProgressRecords(records) {
  return records.filter((item) => item.completionRate > 0);
}

function getDoneRecords(records) {
  return records.filter((item) => item.status === 'done');
}

function getDistinctActiveDays(records) {
  const map = {};
  getProgressRecords(records).forEach((item) => {
    map[item.dateKey] = true;
  });
  return Object.keys(map).sort();
}

function getCurrentStreak(records) {
  const activeDays = getDistinctActiveDays(records);

  if (!activeDays.length) {
    return 0;
  }

  let streak = 1;

  for (let index = activeDays.length - 1; index > 0; index -= 1) {
    if (addDaysKey(activeDays[index - 1], 1) === activeDays[index]) {
      streak += 1;
    } else {
      break;
    }
  }

  return streak;
}

function getScoreTotal(records) {
  return getProgressRecords(records).reduce((sum, item) => sum + item.score.totalScore, 0);
}

function getLatestJoyRecord(records) {
  return records
    .filter((item) => item.note)
    .sort((left, right) => right.createdAt - left.createdAt)[0] || null;
}

function getLatestDiaryEntry(diaries) {
  return Object.keys(diaries || {})
    .map((key) => diaries[key])
    .sort((left, right) => right.updatedAt - left.updatedAt)[0] || null;
}

function getMomentLabel(timestamp) {
  const hour = new Date(timestamp).getHours();

  if (hour < 11) {
    return '早上';
  }

  if (hour < 17) {
    return '下午';
  }

  return '晚上';
}

function getStrongestMoment(records) {
  const bucket = {
    早上: 0,
    下午: 0,
    晚上: 0
  };

  getProgressRecords(records).forEach((item) => {
    bucket[getMomentLabel(item.createdAt)] += 1;
  });

  return Object.keys(bucket).sort((left, right) => bucket[right] - bucket[left])[0] || '早上';
}

function getTaskDoneCount(records, taskId) {
  return getDoneRecords(records).filter((item) => item.taskId === taskId).length;
}

function buildOverviewCards(records) {
  return OVERVIEW_TASKS.map((item) => ({
    id: item.id,
    title: item.title,
    icon: item.icon,
    accent: item.accent,
    count: getTaskDoneCount(records, item.id)
  }));
}

function getTopTask(records) {
  const bucket = {};
  getDoneRecords(records).forEach((item) => {
    bucket[item.taskTitle] = (bucket[item.taskTitle] || 0) + 1;
  });

  const titles = Object.keys(bucket);

  if (!titles.length) {
    return '喝一杯水';
  }

  return titles.sort((left, right) => bucket[right] - bucket[left])[0];
}

function buildDayBars(records, dates) {
  const values = dates.map((date) => {
    const dateKey = formatDateKey(date);
    const count = getProgressRecords(records).filter((item) => item.dateKey === dateKey).length;

    return {
      id: dateKey,
      label: getWeekdayLabel(date.getDay() === 0 ? 6 : date.getDay() - 1),
      value: count
    };
  });
  const max = Math.max(...values.map((item) => item.value), 1);

  return values.map((item) => ({
    ...item,
    height: `${44 + Math.round((item.value / max) * 82)}rpx`
  }));
}

function buildYearBars(records, year) {
  const values = Array.from({ length: 12 }).map((_, index) => {
    const month = index + 1;
    const monthRecords = getProgressRecords(records).filter((item) => {
      const date = parseDateKey(item.dateKey);
      return date.getFullYear() === year && date.getMonth() + 1 === month;
    });

    return {
      id: `month_${month}`,
      label: `${month}`,
      value: monthRecords.length
    };
  });
  const max = Math.max(...values.map((item) => item.value), 1);

  return values.map((item) => ({
    ...item,
    height: `${40 + Math.round((item.value / max) * 92)}rpx`
  }));
}

function buildHighlightItems(records, fallbackDateKey, diaries) {
  const latestDiary = getLatestDiaryEntry(diaries);
  const latestNote = getLatestJoyRecord(records);
  const dateKey = latestDiary ? latestDiary.dateKey : latestNote ? latestNote.dateKey : fallbackDateKey;

  return [
    {
      icon: '💧',
      label: '最稳定习惯',
      value: getTopTask(records)
    },
    {
      icon: '☀️',
      label: '最常完成时段',
      value: getStrongestMoment(records)
    },
    {
      icon: '💗',
      label: '最温柔的一天',
      value: formatDateLabel(dateKey)
    }
  ];
}

function buildTimelineRecords(records, dateKey) {
  return records
    .filter((item) => item.dateKey === dateKey)
    .sort((left, right) => right.createdAt - left.createdAt)
    .map((item) => ({
      id: item.id,
      title: item.taskTitle,
      icon: item.icon,
      time: formatTime(item.createdAt),
      done: item.status === 'done',
      kindLabel: item.kind === 'goal' ? '目标记录' : '微任务',
      statusText: item.status === 'done' ? '已完成' : '进行中',
      amountText:
        item.targetValue > 1
          ? `${item.actualValue}/${item.targetValue}${item.unit}`
          : `${item.actualValue}${item.unit}`,
      note: item.note
    }));
}

function buildDiaryView(diaries, dateKey) {
  const entry = diaries[dateKey];

  if (!entry) {
    return null;
  }

  return {
    ...entry,
    label: formatDateLabel(entry.dateKey),
    time: formatTime(entry.updatedAt),
    preview: entry.content.length > 48 ? `${entry.content.slice(0, 48)}...` : entry.content
  };
}

function buildCalendarModel(state, anchorKey, selectedKey) {
  const todayKey = getTodayKey();
  const anchor = anchorKey || todayKey;
  const selected = selectedKey || todayKey;
  const grid = buildMonthGrid(anchor);

  const calendarDays = grid.map((item) => {
    const dayRecords = buildTimelineRecords(state.records, item.dateKey);
    const doneCount = dayRecords.filter((record) => record.statusText === '已完成').length;
    const diary = buildDiaryView(state.diaries, item.dateKey);

    return {
      ...item,
      active: dayRecords.length > 0 || !!diary,
      doneCount,
      markerText: doneCount ? `${doneCount}` : diary ? '记' : '',
      hasDiary: !!diary,
      isToday: item.dateKey === todayKey,
      isSelected: item.dateKey === selected
    };
  });

  return {
    anchorKey: anchor,
    selectedKey: selected,
    title: formatMonthTitle(anchor),
    days: calendarDays,
    selectedRecords: buildTimelineRecords(state.records, selected),
    selectedDiary: buildDiaryView(state.diaries, selected),
    selectedLabel: formatDateLabel(selected)
  };
}

function buildTaskView(task, record, kind) {
  const levelMeta = getLevelMeta(task.level);
  const currentValue = record ? toNumber(record.actualValue) : 0;
  const progressed = currentValue > 0;
  const completed = !!record && record.status === 'done';
  const isIncremental = task.quickMode === 'increment';
  const progressText = `${Math.min(currentValue, task.targetValue)}/${task.targetValue}${task.unit}`;
  const targetText = `目标 ${task.targetValue}${task.unit}`;
  const statusText = completed
    ? `已完成 · ${progressText}`
    : progressed
    ? `进行中 · ${progressText}`
    : targetText;

  return {
    ...task,
    kind,
    levelName: levelMeta.name,
    progressed,
    completed,
    isIncremental,
    currentValue,
    progressText: progressed ? progressText : targetText,
    targetText,
    progressPercent: Math.min(currentValue / task.targetValue, 1),
    statusText,
    buttonText: completed ? '反馈' : '打卡',
    canUndo: progressed,
    feedback: record ? record.feedback : null,
    note: record ? record.note : '',
    recordStatus: record ? record.status : 'missed',
    scoreText: record ? `+${record.score.totalScore} 分` : '',
    stepText: isIncremental ? `每次 +${task.quickStep}${task.unit}` : `一次完成 ${task.targetValue}${task.unit}`
  };
}

function buildFeedbackHistory(records) {
  return getProgressRecords(records)
    .sort((left, right) => right.createdAt - left.createdAt)
    .slice(0, 3)
    .map((item) => ({
      id: item.id,
      taskTitle: item.taskTitle,
      title: item.feedback.title,
      body: item.feedback.body,
      time: `${formatDateLabel(item.dateKey)} ${formatTime(item.createdAt)}`,
      scoreText: `+${item.score.totalScore} 分`
    }));
}

function buildLibraryCards(library, activeTasks) {
  const countMap = {};

  activeTasks.forEach((item) => {
    const key = item.sourceId || item.id;
    countMap[key] = (countMap[key] || 0) + 1;
  });

  return library.map((item) => {
    const addedCount = countMap[item.id] || 0;

    return {
      ...item,
      targetText: `${item.targetValue}${item.unit}`,
      levelName: getLevelMeta(item.level).name,
      stepText: item.quickMode === 'increment' ? `每次 +${item.quickStep}${item.unit}` : '一次打卡完成',
      alreadyAdded: addedCount > 0,
      addedCount,
      stateText: addedCount ? `已在列表 ${addedCount} 个` : '点开后可编辑再添加'
    };
  });
}

function buildGoalFormOptions(state) {
  const activeIds = {};

  state.goalTasks.forEach((item) => {
    activeIds[item.id] = true;
    activeIds[item.sourceId] = true;
  });

  return state.goalTasks
    .concat(
      GOAL_LIBRARY.filter((item) => !activeIds[item.id]).map((item, index) =>
        decorateTask(item, {}, 'goal', state.goalTasks.length + index + 1)
      )
    )
    .map((item) => ({
      id: item.id,
      title: item.title,
      subtitle: item.subtitle,
      unit: item.unit,
      targetValue: item.targetValue,
      quickStep: item.quickStep,
      icon: item.icon,
      category: item.category
    }));
}

function buildHomeModel(state) {
  const todayKey = getTodayKey();
  const todayRecords = getRangeRecords(state.records, todayKey, todayKey);
  const recordMap = {};

  todayRecords.forEach((item) => {
    if (item.kind === 'micro' && !recordMap[item.taskId]) {
      recordMap[item.taskId] = item;
    }
  });

  const todayTasks = state.tasks
    .filter((item) => item.showOnHome)
    .sort((left, right) => left.homeOrder - right.homeOrder)
    .map((item) => buildTaskView(item, recordMap[item.id], 'micro'));

  const completedCount = todayTasks.filter((item) => item.completed).length;
  const progressedCount = todayTasks.filter((item) => item.progressed).length;
  const achievements = evaluateAchievements(state);
  const todayDiary = buildDiaryView(state.diaries, todayKey);
  const latestDiary = getLatestDiaryEntry(state.diaries);
  const weekDates = getWeekDates(todayKey);
  const diaryForCard = todayDiary || (latestDiary ? buildDiaryView(state.diaries, latestDiary.dateKey) : null);
  const greeting = new Date().getHours() < 12 ? '早安' : new Date().getHours() < 18 ? '下午好' : '晚上好';

  return {
    statusBarHeight: getApp().globalData.statusBarHeight,
    greeting,
    heroSubtitle:
      completedCount > 0
        ? `${greeting}，今天已经完成 ${completedCount} 件小事啦`
        : progressedCount > 0
        ? `${greeting}，今天已经开始 ${progressedCount} 件小事啦`
        : `${greeting}，今天也先完成一件小事吧`,
    heroLine:
      completedCount > 0
        ? `今天已经完成 ${completedCount} 件小事啦`
        : progressedCount > 0
        ? `今天已经开始 ${progressedCount} 件小事啦`
        : '今天也先完成一件小事吧',
    todayTasks,
    completedCount,
    taskCount: todayTasks.length,
    todayScore: Math.round(getScoreTotal(todayRecords)),
    streakDays: getCurrentStreak(state.records),
    unlockedCount: achievements.filter((item) => item.unlocked).length,
    weekTrack: weekDates.map((date) => {
      const dateKey = formatDateKey(date);
      const dayRecords = buildTimelineRecords(state.records, dateKey);
      const doneCount = dayRecords.filter((item) => item.statusText === '已完成').length;

      return {
        id: dateKey,
        dateKey,
        date: date.getDate(),
        weekday: getWeekdayLabel(date.getDay() === 0 ? 6 : date.getDay() - 1),
        active: dayRecords.length > 0 || !!state.diaries[dateKey],
        doneCount,
        hasDiary: !!state.diaries[dateKey],
        isToday: dateKey === todayKey
      };
    }),
    diaryTitle: todayDiary ? '今日日记' : diaryForCard ? '最近的心情笔记' : '心情笔记',
    diaryBody: diaryForCard
      ? diaryForCard.preview
      : '点这里写一小段今天的感受，日后点开日历时，也能一起看到那天的心情。',
    diaryMeta: diaryForCard ? `${diaryForCard.label} · ${diaryForCard.time}` : '点这里开始写今日日记',
    diaryButtonText: todayDiary ? '继续写' : '写日记',
    noteCardDateKey: todayDiary ? todayDiary.dateKey : todayKey,
    focusLine: state.profile.focusLine,
    moodTitle: todayDiary ? '今天的我' : '现在的我',
    quote: '成长不是一下子变厉害，而是把一件小事，认真做很多次。'
  };
}

function buildCheckinModel(state) {
  const todayKey = getTodayKey();
  const todayRecords = getRangeRecords(state.records, todayKey, todayKey);
  const microRecordMap = {};
  const goalRecordMap = {};

  todayRecords.forEach((item) => {
    if (item.kind === 'micro' && !microRecordMap[item.taskId]) {
      microRecordMap[item.taskId] = item;
    }

    if (item.kind === 'goal' && !goalRecordMap[item.taskId]) {
      goalRecordMap[item.taskId] = item;
    }
  });

  return {
    statusBarHeight: getApp().globalData.statusBarHeight,
    microTasks: state.tasks
      .slice()
      .sort((left, right) => left.homeOrder - right.homeOrder)
      .map((item) => buildTaskView(item, microRecordMap[item.id], 'micro')),
    goalTasks: state.goalTasks
      .slice()
      .sort((left, right) => left.displayOrder - right.displayOrder)
      .map((item) => buildTaskView(item, goalRecordMap[item.id], 'goal')),
    goalTemplates: buildGoalFormOptions(state),
    availableMicroLibrary: buildLibraryCards(MICRO_TASK_LIBRARY, state.tasks),
    availableGoalLibrary: buildLibraryCards(GOAL_LIBRARY, state.goalTasks),
    todayScore: Math.round(getScoreTotal(todayRecords)),
    queueCount: state.syncQueue.length,
    completedCount: getDoneRecords(todayRecords).length,
    progressCount: getProgressRecords(todayRecords).length,
    feedbackHistory: buildFeedbackHistory(state.records)
  };
}

function buildReportData(state, period) {
  const todayKey = getTodayKey();
  let startKey = todayKey;
  let endKey = todayKey;
  let title = '';
  let subtitle = '';
  let bars = [];
  let chartCaption = '';

  if (period === 'week') {
    startKey = getWeekStart(todayKey);
    endKey = getWeekEnd(todayKey);
    title = '本周成长报告';
    subtitle = `${formatShortDate(startKey)} - ${formatShortDate(endKey)}`;
    bars = buildDayBars(getRangeRecords(state.records, startKey, endKey), getWeekDates(todayKey));
    chartCaption = '本周每天的完成节奏';
  }

  if (period === 'month') {
    startKey = getMonthStart(todayKey);
    endKey = getMonthEnd(todayKey);
    title = `${formatMonthTitle(todayKey)}报告`;
    subtitle = '把这个月的小事整理成看得见的成长';
    bars = buildDayBars(getRangeRecords(state.records, startKey, endKey), getWeekDates(todayKey));
    chartCaption = '本周节奏，正在累积成本月的稳定感';
  }

  if (period === 'year') {
    startKey = getYearStart(todayKey);
    endKey = getYearEnd(todayKey);
    title = `${parseDateKey(todayKey).getFullYear()} 年成长报告`;
    subtitle = '把这一年的认真，慢慢拼成自己的轨迹';
    bars = buildYearBars(
      getRangeRecords(state.records, startKey, endKey),
      parseDateKey(todayKey).getFullYear()
    );
    chartCaption = '这一年每个月留下的记录量';
  }

  const rangeRecords = getRangeRecords(state.records, startKey, endKey);
  const progressRecords = getProgressRecords(rangeRecords);
  const doneRecords = getDoneRecords(rangeRecords);

  return {
    id: period,
    title,
    subtitle,
    completed: doneRecords.length,
    activeDays: getDistinctActiveDays(rangeRecords).length,
    score: Math.round(getScoreTotal(rangeRecords)),
    overviewCards: buildOverviewCards(rangeRecords),
    highlights: buildHighlightItems(rangeRecords, todayKey, state.diaries),
    bars,
    chartCaption,
    footerNote:
      period === 'year'
        ? '成长不是一口气冲完，而是愿意一次次回来。'
        : '你正在把那些微小但真实的努力，慢慢变成稳定的力量。'
  };
}

function buildFootprintModel(state) {
  const achievements = evaluateAchievements(state);

  return {
    statusBarHeight: getApp().globalData.statusBarHeight,
    reports: {
      week: buildReportData(state, 'week'),
      month: buildReportData(state, 'month'),
      year: buildReportData(state, 'year')
    },
    achievements,
    achievementStats: {
      unlocked: achievements.filter((item) => item.unlocked).length,
      ongoing: achievements.filter((item) => !item.unlocked).length
    }
  };
}

function buildProfileModel(state) {
  const customTasks = state.tasks
    .concat(state.goalTasks)
    .filter((item) => item.id.indexOf('custom_') === 0);
  const progressed = getProgressRecords(state.records);
  const unlocked = evaluateAchievements(state).filter((item) => item.unlocked).length;

  return {
    statusBarHeight: getApp().globalData.statusBarHeight,
    profile: state.profile,
    stats: {
      totalScore: Math.round(getScoreTotal(state.records)),
      totalRecords: progressed.length,
      currentStreak: getCurrentStreak(state.records),
      unlocked
    },
    syncText: state.syncQueue.length
      ? `待同步 ${state.syncQueue.length} 条`
      : `最近同步 ${state.lastSyncAt ? formatTime(state.lastSyncAt) : '未同步'}`,
    syncEnabled: state.profile.syncEnabled,
    customTasks,
    focusLines: FOCUS_LINES
  };
}

function punchTask(taskId, options) {
  const state = clone(getState());
  const task = findTask(state, taskId, 'micro');
  const dateKey = (options && options.dateKey) || getTodayKey();
  const existing = getRecord(state.records, taskId, dateKey, 'micro');
  let nextValue = 0;

  if (task.quickMode === 'increment') {
    nextValue = Math.min(task.targetValue, toNumber(existing ? existing.actualValue : 0) + task.quickStep);
  } else {
    nextValue = task.targetValue;
  }

  const result = upsertQuickRecord(state, task, {
    actualValue: nextValue,
    dateKey
  }, 'micro');

  saveState(state);
  return {
    ...result,
    task
  };
}

function undoTask(taskId, options) {
  const state = clone(getState());
  const task = findTask(state, taskId, 'micro');
  const dateKey = (options && options.dateKey) || getTodayKey();
  const existing = getRecord(state.records, taskId, dateKey, 'micro');

  if (!existing) {
    return {
      state,
      record: null,
      removed: false,
      task
    };
  }

  const nextValue =
    task.quickMode === 'increment'
      ? Math.max(0, toNumber(existing.actualValue) - task.quickStep)
      : 0;

  const result = upsertQuickRecord(
    state,
    task,
    {
      actualValue: nextValue,
      note: existing.note,
      dateKey
    },
    'micro'
  );

  saveState(state);
  return {
    ...result,
    task
  };
}

function saveTaskRecord(taskId, payload) {
  const state = clone(getState());
  const task = findTask(state, taskId, 'micro');
  const dateKey = payload.dateKey || getTodayKey();
  let actualValue = toNumber(payload.actualValue);

  if (!actualValue) {
    if (payload.status === 'done') {
      actualValue = task.targetValue;
    } else if (payload.status === 'partial') {
      actualValue =
        task.quickMode === 'increment'
          ? task.quickStep
          : Math.max(1, Math.floor(task.targetValue / 2));
    }
  }

  if (payload.status === 'missed') {
    actualValue = 0;
  }

  const result = upsertQuickRecord(
    state,
    task,
    {
      actualValue,
      note: payload.note || '',
      dateKey
    },
    'micro'
  );

  saveState(state);
  return {
    ...result,
    task
  };
}

function punchGoalTask(taskId, options) {
  const state = clone(getState());
  const task = findTask(state, taskId, 'goal');
  const dateKey = (options && options.dateKey) || getTodayKey();
  const existing = getRecord(state.records, taskId, dateKey, 'goal');
  let nextValue = 0;

  if (task.quickMode === 'increment') {
    nextValue = Math.min(task.targetValue, toNumber(existing ? existing.actualValue : 0) + task.quickStep);
  } else {
    nextValue = task.targetValue;
  }

  const result = upsertQuickRecord(
    state,
    task,
    {
      actualValue: nextValue,
      dateKey
    },
    'goal'
  );

  saveState(state);
  return {
    ...result,
    task
  };
}

function undoGoalTask(taskId, options) {
  const state = clone(getState());
  const task = findTask(state, taskId, 'goal');
  const dateKey = (options && options.dateKey) || getTodayKey();
  const existing = getRecord(state.records, taskId, dateKey, 'goal');

  if (!existing) {
    return {
      state,
      record: null,
      removed: false,
      task
    };
  }

  const nextValue =
    task.quickMode === 'increment'
      ? Math.max(0, toNumber(existing.actualValue) - task.quickStep)
      : 0;

  const result = upsertQuickRecord(
    state,
    task,
    {
      actualValue: nextValue,
      note: existing.note,
      dateKey
    },
    'goal'
  );

  saveState(state);
  return {
    ...result,
    task
  };
}

function saveGoalTaskRecord(taskId, payload) {
  const state = clone(getState());
  const task = findTask(state, taskId, 'goal');
  const dateKey = payload.dateKey || getTodayKey();
  let actualValue = toNumber(payload.actualValue);

  if (!actualValue) {
    if (payload.status === 'done') {
      actualValue = task.targetValue;
    } else if (payload.status === 'partial') {
      actualValue =
        task.quickMode === 'increment'
          ? task.quickStep
          : Math.max(1, Math.floor(task.targetValue / 2));
    }
  }

  if (payload.status === 'missed') {
    actualValue = 0;
  }

  const result = upsertQuickRecord(
    state,
    task,
    {
      actualValue,
      note: payload.note || '',
      dateKey
    },
    'goal'
  );

  saveState(state);
  return {
    ...result,
    task
  };
}

function saveGoalRecord(payload) {
  const state = clone(getState());
  const task = findTask(state, payload.taskId || payload.templateId, 'goal');
  const dateKey = payload.dateKey || getTodayKey();
  const actualValue = Math.max(0, toNumber(payload.actualValue));
  const targetValue = Math.max(1, toNumber(payload.targetValue) || task.targetValue);
  const existing = getRecord(state.records, task.id, dateKey, 'goal');
  const nextRecords = removeRecord(state.records, task.id, dateKey, 'goal');

  if (actualValue <= 0) {
    state.records = nextRecords;

    if (existing) {
      pushSyncEvent(state, existing.id, 'remove-record');
    }

    saveState(state);
    return {
      state,
      record: null,
      removed: true,
      task
    };
  }

  const record = buildRecordEvent(
    task,
    {
      id: existing ? existing.id : undefined,
      customTitle: payload.customTitle || task.title,
      actualValue,
      targetValue,
      note: payload.note || '',
      unit: payload.unit || task.unit,
      level: payload.level || task.level,
      evidenceKey: payload.evidenceKey || task.evidenceKey,
      dateKey
    },
    nextRecords,
    'goal'
  );

  nextRecords.push(record);
  sortRecords(nextRecords);
  state.records = nextRecords;
  state.lastFeedback = record.feedback;
  pushSyncEvent(state, record.id, 'upsert-record');
  saveState(state);

  return {
    state,
    record,
    removed: false,
    task
  };
}

function addTaskFromLibrary(payload) {
  const state = clone(getState());
  const kind = payload.kind === 'goal' ? 'goal' : 'micro';
  const collectionKey = getTaskCollectionKey(kind);
  const library = getLibraryByKind(kind);
  const source = findLibraryTask(library, payload.templateId);

  if (!source) {
    return {
      state,
      task: null
    };
  }

  const order = state[collectionKey].length + 1;
  const templateInUse = state[collectionKey].some(
    (item) => item.id === source.id || item.sourceId === source.id
  );
  const task = decorateTask(
    source,
    {
      id: templateInUse ? createId('library') : source.id,
      sourceId: source.id,
      title: payload.title || source.title,
      subtitle: payload.subtitle || source.subtitle,
      unit: payload.unit || source.unit,
      targetValue: Math.max(1, toNumber(payload.targetValue) || source.targetValue),
      quickStep: Math.max(1, toNumber(payload.quickStep) || source.quickStep),
      level: payload.level || source.level,
      quickMode: payload.quickMode || source.quickMode,
      category: payload.category || source.category
    },
    kind,
    order
  );

  if (kind === 'micro') {
    task.showOnHome = state.tasks.filter((item) => item.showOnHome).length < HOME_VISIBLE_LIMIT;
  }

  state[collectionKey].push(task);
  saveState(state);

  return {
    state,
    task
  };
}

function addCustomTask(payload) {
  const state = clone(getState());
  const kind = payload.scope === 'goal' ? 'goal' : 'micro';
  const collectionKey = getTaskCollectionKey(kind);
  const order = state[collectionKey].length + 1;
  const task = decorateTask(
    null,
    {
      id: createId('custom'),
      sourceId: createId('template'),
      title: payload.title,
      subtitle: payload.subtitle || (kind === 'goal' ? '把这个目标拆成看得见的进度' : '你自己定义的一件小事'),
      level: payload.level || 'L2',
      unit: payload.unit || (kind === 'goal' ? '分钟' : '次'),
      targetValue: Math.max(1, toNumber(payload.targetValue) || 1),
      quickMode: payload.quickMode || 'increment',
      quickStep: Math.max(1, toNumber(payload.quickStep) || 1),
      evidenceKey: payload.evidenceKey || 'custom',
      icon: payload.icon || (kind === 'goal' ? '🎯' : '✨'),
      accent: kind === 'goal' ? '#ffb286' : '#8fbd62',
      category: kind === 'goal' ? '自定义' : '微任务'
    },
    kind,
    order
  );

  if (kind === 'micro') {
    task.showOnHome = state.tasks.filter((item) => item.showOnHome).length < HOME_VISIBLE_LIMIT;
  }

  state[collectionKey].push(task);
  saveState(state);

  return {
    state,
    task
  };
}

function saveDiary(payload) {
  const state = clone(getState());
  const dateKey = payload.dateKey || getTodayKey();
  const content = (payload.content || '').trim();
  const existing = state.diaries[dateKey];

  if (!content) {
    if (existing) {
      delete state.diaries[dateKey];
      pushSyncEvent(state, existing.id, 'remove-diary');
      saveState(state);
    }

    return {
      state,
      entry: null,
      removed: !!existing
    };
  }

  const entry = {
    id: existing ? existing.id : createId('diary'),
    dateKey,
    content,
    updatedAt: Date.now()
  };

  state.diaries[dateKey] = entry;
  pushSyncEvent(state, entry.id, 'upsert-diary');
  saveState(state);

  return {
    state,
    entry,
    removed: false
  };
}

function updateProfile(payload) {
  const state = clone(getState());
  state.profile = {
    ...state.profile,
    ...payload
  };
  saveState(state);
  return state;
}

function syncNow() {
  const state = clone(getState());
  state.syncQueue = [];
  state.lastSyncAt = Date.now();
  saveState(state);
  return state;
}

function resetDemoState() {
  const state = createInitialState();
  saveState(state);
  return state;
}

module.exports = {
  initAppState,
  getState,
  buildHomeModel,
  buildCheckinModel,
  buildFootprintModel,
  buildProfileModel,
  buildCalendarModel,
  buildTimelineRecords,
  punchTask,
  undoTask,
  saveTaskRecord,
  punchGoalTask,
  undoGoalTask,
  saveGoalTaskRecord,
  saveGoalRecord,
  addTaskFromLibrary,
  addCustomTask,
  saveDiary,
  updateProfile,
  syncNow,
  resetDemoState
};
