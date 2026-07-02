const { LEVELS, EVIDENCE_LIBRARY, ACHIEVEMENTS } = require('./constants');
const { addDaysKey, getDayDiff } = require('./date');

function roundScore(value) {
  return Math.round(value * 10) / 10;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function toNumber(value) {
  if (value === '' || value === null || typeof value === 'undefined') {
    return 0;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getLevelMeta(level) {
  return LEVELS[level] || LEVELS.L1;
}

function computeCompletionRate(payload) {
  if (typeof payload.completionRate === 'number') {
    return clamp(payload.completionRate, 0, 1);
  }

  if (payload.targetValue) {
    const ratio = toNumber(payload.actualValue) / toNumber(payload.targetValue);
    return clamp(ratio, 0, 1);
  }

  if (payload.status === 'done') {
    return 1;
  }

  if (payload.status === 'partial') {
    return 0.6;
  }

  return 0;
}

function getDoneRecords(records, taskId) {
  return records
    .filter((item) => item.taskId === taskId && item.status === 'done')
    .sort((left, right) => left.dateKey.localeCompare(right.dateKey));
}

function countConsecutiveBefore(records, taskId, dateKey) {
  const successful = getDoneRecords(records, taskId)
    .filter((item) => item.dateKey < dateKey)
    .map((item) => item.dateKey);

  if (!successful.length) {
    return {
      streakCount: 1,
      streakBonus: 0,
      recoveryBonus: 0,
      isRecovery: false
    };
  }

  const previousDateKey = successful[successful.length - 1];
  const gap = getDayDiff(previousDateKey, dateKey);

  if (gap === 1) {
    let streakCount = 1;
    let cursor = previousDateKey;

    while (successful.includes(cursor)) {
      streakCount += 1;
      cursor = addDaysKey(cursor, -1);
    }

    return {
      streakCount,
      streakBonus: streakCount >= 3 ? Math.min(8, (streakCount - 2) * 2) : 0,
      recoveryBonus: 0,
      isRecovery: false
    };
  }

  return {
    streakCount: 1,
    streakBonus: 0,
    recoveryBonus: gap > 1 ? 3 : 0,
    isRecovery: gap > 1
  };
}

function buildScoreResult(task, payload, records) {
  const levelMeta = getLevelMeta(task.level || payload.level);
  const completionRate = computeCompletionRate(payload);

  if (completionRate <= 0) {
    return {
      baseScore: levelMeta.baseScore,
      completionRate: 0,
      streakBonus: 0,
      recoveryBonus: 0,
      totalScore: 0,
      streakCount: 0,
      isRecovery: false,
      status: 'missed'
    };
  }

  const status = completionRate >= 1 ? 'done' : 'partial';
  const streakInfo =
    status === 'done'
      ? countConsecutiveBefore(records, task.id || payload.taskId, payload.dateKey)
      : {
          streakCount: 0,
          streakBonus: 0,
          recoveryBonus: 0,
          isRecovery: false
        };

  const rawScore = levelMeta.baseScore * completionRate + streakInfo.streakBonus + streakInfo.recoveryBonus;

  return {
    baseScore: levelMeta.baseScore,
    completionRate,
    streakBonus: streakInfo.streakBonus,
    recoveryBonus: streakInfo.recoveryBonus,
    totalScore: roundScore(rawScore),
    streakCount: streakInfo.streakCount,
    isRecovery: streakInfo.isRecovery,
    status
  };
}

function buildFeedback(task, scoreResult) {
  const evidence = EVIDENCE_LIBRARY[task.evidenceKey] || EVIDENCE_LIBRARY.custom;
  const confirm =
    scoreResult.status === 'done'
      ? `你完成了「${task.title}」。`
      : `你推进了「${task.title}」，这一步已经被认真记下来了。`;

  const streakLine =
    scoreResult.streakCount >= 3
      ? `已经连续 ${scoreResult.streakCount} 天在为这件小事留位置。`
      : '保持低门槛，往往更容易让习惯留得住。';

  const reminder = scoreResult.isRecovery
    ? '中断之后还能回来，这本身就很有力量。'
    : evidence.reminder;

  return {
    title: `本次获得 ${scoreResult.totalScore} 分`,
    body: `${confirm}${evidence.explain}${streakLine}${reminder}`,
    short: `${confirm}${evidence.explain}`
  };
}

function getLongestStreak(records, taskId) {
  const successful = getDoneRecords(records, taskId).map((item) => item.dateKey);

  if (!successful.length) {
    return 0;
  }

  let longest = 1;
  let current = 1;

  for (let index = 1; index < successful.length; index += 1) {
    if (getDayDiff(successful[index - 1], successful[index]) === 1) {
      current += 1;
      longest = Math.max(longest, current);
    } else {
      current = 1;
    }
  }

  return longest;
}

function evaluateAchievements(state) {
  const records = state.records || [];
  const progressedRecords = records.filter((item) => item.completionRate > 0);
  const doneRecords = records.filter((item) => item.status === 'done');
  const scoreTotal = progressedRecords.reduce((sum, item) => sum + item.score.totalScore, 0);
  const recoveryCount = doneRecords.filter((item) => item.score.recoveryBonus > 0).length;

  return ACHIEVEMENTS.map((achievement) => {
    let progress = 0;

    if (achievement.metric === 'records') {
      progress = progressedRecords.length;
    }

    if (achievement.metric === 'taskStreak') {
      progress = getLongestStreak(records, achievement.taskId);
    }

    if (achievement.metric === 'taskCount') {
      progress = doneRecords.filter((item) => item.taskId === achievement.taskId).length;
    }

    if (achievement.metric === 'score') {
      progress = roundScore(scoreTotal);
    }

    if (achievement.metric === 'recoveryCount') {
      progress = recoveryCount;
    }

    return {
      ...achievement,
      progress,
      unlocked: progress >= achievement.target,
      progressPercent: achievement.target ? clamp(progress / achievement.target, 0, 1) : 0
    };
  });
}

module.exports = {
  toNumber,
  getLevelMeta,
  computeCompletionRate,
  buildScoreResult,
  buildFeedback,
  evaluateAchievements,
  getLongestStreak
};
