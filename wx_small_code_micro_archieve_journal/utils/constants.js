const STORAGE_KEYS = {
  APP_STATE: 'micro-achievement-ledger.state.v3'
};

const LEVELS = {
  L1: {
    id: 'L1',
    name: '轻量激活',
    baseScore: 5,
    tone: 'mint'
  },
  L2: {
    id: 'L2',
    name: '日常保持',
    baseScore: 10,
    tone: 'sage'
  },
  L3: {
    id: 'L3',
    name: '进阶投入',
    baseScore: 20,
    tone: 'gold'
  },
  L4: {
    id: 'L4',
    name: '挑战突破',
    baseScore: 35,
    tone: 'orange'
  }
};

const MICRO_TASK_LIBRARY = [
  {
    id: 'water_daily',
    title: '喝一杯水',
    subtitle: '慢慢喝满今天的 3 杯水',
    level: 'L1',
    unit: '杯',
    targetValue: 3,
    quickMode: 'increment',
    quickStep: 1,
    evidenceKey: 'hydration',
    icon: '💧',
    accent: '#7ec8ff'
  },
  {
    id: 'reading_5',
    title: '阅读 5 分钟',
    subtitle: '给自己留一小段安静',
    level: 'L2',
    unit: '分钟',
    targetValue: 5,
    quickMode: 'complete',
    quickStep: 5,
    evidenceKey: 'reading',
    icon: '📖',
    accent: '#ffc75b'
  },
  {
    id: 'stretch_once',
    title: '站起来伸展 1 次',
    subtitle: '活动一下，身体会先谢谢你',
    level: 'L1',
    unit: '次',
    targetValue: 1,
    quickMode: 'complete',
    quickStep: 1,
    evidenceKey: 'movement',
    icon: '🧍',
    accent: '#9ed36a'
  },
  {
    id: 'tidy_desk',
    title: '整理桌面 2 分钟',
    subtitle: '先把视线里的杂乱收一收',
    level: 'L2',
    unit: '分钟',
    targetValue: 2,
    quickMode: 'complete',
    quickStep: 2,
    evidenceKey: 'tidy',
    icon: '🗂️',
    accent: '#d9b481'
  },
  {
    id: 'joy_note',
    title: '记录 1 件开心小事',
    subtitle: '把今天的小小发光留住',
    level: 'L2',
    unit: '件',
    targetValue: 1,
    quickMode: 'complete',
    quickStep: 1,
    evidenceKey: 'joy',
    icon: '💌',
    accent: '#ff9cad'
  },
  {
    id: 'focus_5',
    title: '专注 5 分钟',
    subtitle: '先专心一小会儿也很好',
    level: 'L2',
    unit: '分钟',
    targetValue: 5,
    quickMode: 'complete',
    quickStep: 5,
    evidenceKey: 'focus',
    icon: '🌱',
    accent: '#8fbd62'
  },
  {
    id: 'sleep_early',
    title: '23:30 前休息',
    subtitle: '给明天留一点更稳定的能量',
    level: 'L3',
    unit: '次',
    targetValue: 1,
    quickMode: 'complete',
    quickStep: 1,
    evidenceKey: 'sleep',
    icon: '🌙',
    accent: '#b9befb'
  },
  {
    id: 'mood_journal',
    title: '写 3 句心情手账',
    subtitle: '把今天的情绪轻轻放下来',
    level: 'L2',
    unit: '句',
    targetValue: 3,
    quickMode: 'increment',
    quickStep: 1,
    evidenceKey: 'joy',
    icon: '📝',
    accent: '#ffb286'
  },
  {
    id: 'walk_10',
    title: '散步 10 分钟',
    subtitle: '给脑袋和身体都换一口气',
    level: 'L2',
    unit: '分钟',
    targetValue: 10,
    quickMode: 'complete',
    quickStep: 10,
    evidenceKey: 'movement',
    icon: '🚶',
    accent: '#8ecf89'
  },
  {
    id: 'vocab_10',
    title: '背 10 个单词',
    subtitle: '让记忆一点点留下来',
    level: 'L2',
    unit: '个',
    targetValue: 10,
    quickMode: 'increment',
    quickStep: 5,
    evidenceKey: 'custom',
    icon: '🔤',
    accent: '#8dc4ff'
  },
  {
    id: 'fruit_once',
    title: '吃 1 份水果',
    subtitle: '也照顾一下身体的小需求',
    level: 'L1',
    unit: '份',
    targetValue: 1,
    quickMode: 'complete',
    quickStep: 1,
    evidenceKey: 'custom',
    icon: '🍎',
    accent: '#ffb286'
  },
  {
    id: 'sunlight_10',
    title: '晒太阳 10 分钟',
    subtitle: '出门接一点暖和的光',
    level: 'L1',
    unit: '分钟',
    targetValue: 10,
    quickMode: 'complete',
    quickStep: 10,
    evidenceKey: 'movement',
    icon: '🌤️',
    accent: '#ffd46c'
  },
  {
    id: 'plan_day',
    title: '整理今天待办',
    subtitle: '把脑子里的事先摆平一点',
    level: 'L2',
    unit: '项',
    targetValue: 3,
    quickMode: 'increment',
    quickStep: 1,
    evidenceKey: 'focus',
    icon: '🧩',
    accent: '#9bc6ff'
  },
  {
    id: 'breathe_2',
    title: '呼吸放松 2 分钟',
    subtitle: '给情绪一点缓冲的空间',
    level: 'L1',
    unit: '分钟',
    targetValue: 2,
    quickMode: 'complete',
    quickStep: 2,
    evidenceKey: 'joy',
    icon: '🍃',
    accent: '#8ecf89'
  },
  {
    id: 'bag_tidy',
    title: '收好书包 1 次',
    subtitle: '让明天出门的时候轻松一点',
    level: 'L1',
    unit: '次',
    targetValue: 1,
    quickMode: 'complete',
    quickStep: 1,
    evidenceKey: 'tidy',
    icon: '🎒',
    accent: '#d9b481'
  },
  {
    id: 'gratitude_1',
    title: '写 1 句感谢',
    subtitle: '把温柔的瞬间再接住一次',
    level: 'L2',
    unit: '句',
    targetValue: 1,
    quickMode: 'complete',
    quickStep: 1,
    evidenceKey: 'joy',
    icon: '💛',
    accent: '#ffc75b'
  },
  {
    id: 'wash_night',
    title: '按时洗漱',
    subtitle: '给一天一个更舒服的收尾',
    level: 'L1',
    unit: '次',
    targetValue: 1,
    quickMode: 'complete',
    quickStep: 1,
    evidenceKey: 'sleep',
    icon: '🫧',
    accent: '#b9befb'
  }
];

const DEFAULT_MICRO_TASK_IDS = [
  'water_daily',
  'reading_5',
  'stretch_once',
  'tidy_desk',
  'joy_note'
];

const GOAL_LIBRARY = [
  {
    id: 'goal-study',
    title: '学习时长',
    subtitle: '把长一点的投入也认真记下来',
    category: '学习',
    unit: '分钟',
    targetValue: 60,
    suggestedTarget: 60,
    quickMode: 'increment',
    quickStep: 15,
    level: 'L3',
    evidenceKey: 'study',
    icon: '📚',
    accent: '#97c466'
  },
  {
    id: 'goal-reading-pages',
    title: '阅读页数',
    subtitle: '看到页数慢慢长出来，也很有成就感',
    category: '阅读',
    unit: '页',
    targetValue: 20,
    suggestedTarget: 20,
    quickMode: 'increment',
    quickStep: 5,
    level: 'L2',
    evidenceKey: 'reading',
    icon: '📘',
    accent: '#ffc75b'
  },
  {
    id: 'goal-workout',
    title: '运动次数',
    subtitle: '每动一次，身体都会记得',
    category: '运动',
    unit: '次',
    targetValue: 3,
    suggestedTarget: 3,
    quickMode: 'increment',
    quickStep: 1,
    level: 'L2',
    evidenceKey: 'movement',
    icon: '🏃',
    accent: '#8dc4ff'
  },
  {
    id: 'goal-focus',
    title: '专注工作',
    subtitle: '把容易飘走的注意力慢慢收回来',
    category: '工作',
    unit: '分钟',
    targetValue: 50,
    suggestedTarget: 50,
    quickMode: 'increment',
    quickStep: 10,
    level: 'L3',
    evidenceKey: 'focus',
    icon: '💻',
    accent: '#8fbd62'
  },
  {
    id: 'goal-writing',
    title: '输出字数',
    subtitle: '让想法从脑袋里落到纸上',
    category: '表达',
    unit: '字',
    targetValue: 300,
    suggestedTarget: 300,
    quickMode: 'increment',
    quickStep: 100,
    level: 'L3',
    evidenceKey: 'custom',
    icon: '✍️',
    accent: '#ffb286'
  },
  {
    id: 'goal-code-practice',
    title: '代码练习',
    subtitle: '把抽象的知识变成手上的熟悉感',
    category: '专业',
    unit: '分钟',
    targetValue: 40,
    suggestedTarget: 40,
    quickMode: 'increment',
    quickStep: 20,
    level: 'L3',
    evidenceKey: 'focus',
    icon: '💻',
    accent: '#8dc4ff'
  },
  {
    id: 'goal-english-listen',
    title: '英语听力',
    subtitle: '每天磨一点，耳朵会慢慢跟上',
    category: '英语',
    unit: '分钟',
    targetValue: 20,
    suggestedTarget: 20,
    quickMode: 'increment',
    quickStep: 10,
    level: 'L2',
    evidenceKey: 'custom',
    icon: '🎧',
    accent: '#9bc6ff'
  },
  {
    id: 'goal-review-chapter',
    title: '复习章节',
    subtitle: '把学过的内容重新连接起来',
    category: '复习',
    unit: '章',
    targetValue: 2,
    suggestedTarget: 2,
    quickMode: 'increment',
    quickStep: 1,
    level: 'L2',
    evidenceKey: 'study',
    icon: '📗',
    accent: '#97c466'
  },
  {
    id: 'goal-project-step',
    title: '项目推进',
    subtitle: '把大项目拆成几步，今天先做一点',
    category: '项目',
    unit: '步',
    targetValue: 3,
    suggestedTarget: 3,
    quickMode: 'increment',
    quickStep: 1,
    level: 'L3',
    evidenceKey: 'focus',
    icon: '🛠️',
    accent: '#ffb286'
  },
  {
    id: 'goal-drawing',
    title: '练习画画',
    subtitle: '把喜欢的事也认真地留一点时间',
    category: '兴趣',
    unit: '分钟',
    targetValue: 30,
    suggestedTarget: 30,
    quickMode: 'increment',
    quickStep: 15,
    level: 'L2',
    evidenceKey: 'joy',
    icon: '🎨',
    accent: '#ff9cad'
  },
  {
    id: 'goal-sleep-hours',
    title: '睡眠时长',
    subtitle: '给第二天攒一点更稳的能量',
    category: '健康',
    unit: '小时',
    targetValue: 8,
    suggestedTarget: 8,
    quickMode: 'increment',
    quickStep: 1,
    level: 'L2',
    evidenceKey: 'sleep',
    icon: '🛌',
    accent: '#b9befb'
  }
];

const DEFAULT_GOAL_TASK_IDS = ['goal-study', 'goal-reading-pages', 'goal-workout'];

const EVIDENCE_LIBRARY = {
  hydration: {
    explain: '稳定补水通常比一次喝很多更容易坚持，也更温和。',
    reminder: '天气、运动量和身体状态都会影响饮水需求，按自己的节奏来。'
  },
  reading: {
    explain: '哪怕只是几分钟阅读，也是在把注意力慢慢带回内容本身。',
    reminder: '今天如果读得少一点，也已经在帮习惯继续发芽。'
  },
  movement: {
    explain: '站起来活动一下，往往就能把久坐带来的迟钝感松开一点。',
    reminder: '动作不用复杂，能重新动起来就已经很值得记一笔。'
  },
  tidy: {
    explain: '整理一个小范围环境，常常能让下一步变得更容易开始。',
    reminder: '先收拾一小块就够了，不必一次做到很满。'
  },
  joy: {
    explain: '把开心的小事写下来，会让那些本来容易被忽略的温柔时刻留下来。',
    reminder: '不需要写得很完整，能把感受接住就已经很好。'
  },
  focus: {
    explain: '专注的价值不只在长度，也在于你愿意一次次回来。',
    reminder: '今天只有一点点专注时间，也同样是往前走。'
  },
  sleep: {
    explain: '更早一点休息，往往能给第二天留出更稳定的精力底盘。',
    reminder: '作息调整需要过程，今天有靠近目标就已经很值得肯定。'
  },
  study: {
    explain: '把投入量化下来，会让看不见的积累慢慢变成看得见的曲线。',
    reminder: '学习节奏可以慢慢调，先保持连续比一次冲太猛更重要。'
  },
  custom: {
    explain: '把模糊的想法变成一次具体记录，本身就是很重要的一步。',
    reminder: '规则可以慢慢改，先让记录流动起来。'
  }
};

const ACHIEVEMENTS = [
  {
    id: 'welcome',
    title: '微光初现',
    description: '完成第 1 条记录',
    icon: '⭐',
    metric: 'records',
    target: 1,
    theme: 'gold'
  },
  {
    id: 'hydration_week',
    title: '滋润自己一周',
    description: '连续 7 天喝够 3 杯水',
    icon: '💧',
    metric: 'taskStreak',
    taskId: 'water_daily',
    target: 7,
    theme: 'blue'
  },
  {
    id: 'morning_reader',
    title: '晨光阅读家',
    description: '阅读任务累计完成 5 次',
    icon: '📖',
    metric: 'taskCount',
    taskId: 'reading_5',
    target: 5,
    theme: 'gold'
  },
  {
    id: 'sleep_guard',
    title: '早睡练习生',
    description: '早睡任务累计完成 3 次',
    icon: '🌙',
    metric: 'taskCount',
    taskId: 'sleep_early',
    target: 3,
    theme: 'purple'
  },
  {
    id: 'joy_keeper',
    title: '快乐收集员',
    description: '开心记录累计完成 7 次',
    icon: '💌',
    metric: 'taskCount',
    taskId: 'joy_note',
    target: 7,
    theme: 'pink'
  },
  {
    id: 'focus_seed',
    title: '专注小苗',
    description: '专注任务累计完成 4 次',
    icon: '🌱',
    metric: 'taskCount',
    taskId: 'focus_5',
    target: 4,
    theme: 'sage'
  },
  {
    id: 'desk_helper',
    title: '桌面清清员',
    description: '整理桌面累计完成 7 次',
    icon: '🗂️',
    metric: 'taskCount',
    taskId: 'tidy_desk',
    target: 7,
    theme: 'orange'
  },
  {
    id: 'gentle_return',
    title: '温柔回归者',
    description: '完成 1 次中断后的重新开始',
    icon: '🌼',
    metric: 'recoveryCount',
    target: 1,
    theme: 'sage'
  },
  {
    id: 'score_hundred',
    title: '稳稳发芽',
    description: '累计获得 100 分',
    icon: '🏆',
    metric: 'score',
    target: 100,
    theme: 'gold'
  }
];

const PROFILE_DEFAULTS = {
  nickname: '小芽',
  tagline: '把微小坚持，整理成看得见的成长',
  focusLine: '今天先把一件小事做完',
  syncEnabled: true
};

const FOCUS_LINES = [
  '今天先把一件小事做完',
  '轻一点也算前进',
  '允许慢，但别丢掉自己',
  '中断之后，也还能回来'
];

module.exports = {
  STORAGE_KEYS,
  LEVELS,
  MICRO_TASK_LIBRARY,
  DEFAULT_MICRO_TASK_IDS,
  GOAL_LIBRARY,
  DEFAULT_GOAL_TASK_IDS,
  EVIDENCE_LIBRARY,
  ACHIEVEMENTS,
  PROFILE_DEFAULTS,
  FOCUS_LINES
};
