function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getDecimalPlaces(value) {
  const text = `${value}`;
  const parts = text.split('.');
  return parts[1] ? parts[1].length : 0;
}

function formatAmount(value) {
  const normalized = Number(value.toFixed(6));
  return Number.isInteger(normalized) ? `${normalized}` : `${normalized}`.replace(/(\.\d*?[1-9])0+$/, '$1');
}

function buildCheckinConfirmationText(taskTitle) {
  return `我已经完成了${taskTitle}任务`;
}

function getInitialCheckinPrompt() {
  return {
    visible: false,
    mode: 'complete',
    title: '',
    subtitle: '',
    taskTitle: '',
    expectedText: '',
    placeholder: '',
    inputValue: '',
    targetValue: 0,
    unit: '',
    amountOptions: ['0'],
    pickerValue: [0],
    selectedAmount: '0',
    currentValue: 0
  };
}

function buildAmountOptions(maxValue, stepValue) {
  const max = Math.max(0, toNumber(maxValue));
  const fallbackStep = max >= 1 ? 1 : max || 1;
  let step = toNumber(stepValue) || fallbackStep;

  if (step <= 0) {
    step = fallbackStep;
  }

  if (max > 0 && step > max) {
    step = max;
  }

  const scale = Math.max(getDecimalPlaces(max), getDecimalPlaces(step));
  const multiplier = 10 ** scale;
  const scaledMax = Math.round(max * multiplier);
  const scaledStep = Math.max(1, Math.round(step * multiplier));
  const values = [];

  for (let current = 0; current <= scaledMax; current += scaledStep) {
    values.push(formatAmount(current / multiplier));
  }

  const maxText = formatAmount(max);
  if (values[values.length - 1] !== maxText) {
    values.push(maxText);
  }

  return values;
}

function findAmountIndex(amountOptions, desiredValue) {
  const desired = toNumber(desiredValue);

  for (let index = 0; index < amountOptions.length; index += 1) {
    if (toNumber(amountOptions[index]) >= desired) {
      return index;
    }
  }

  return Math.max(0, amountOptions.length - 1);
}

function buildCompletePrompt(task) {
  const expectedText = buildCheckinConfirmationText(task.title);

  return {
    ...getInitialCheckinPrompt(),
    visible: true,
    mode: 'complete',
    title: '确认一次性任务',
    subtitle: '请手动输入确认语后再提交',
    taskTitle: task.title,
    expectedText,
    placeholder: expectedText,
    targetValue: Math.max(1, toNumber(task.targetValue || 1))
  };
}

function buildIncrementPrompt(task) {
  const targetValue = Math.max(0, toNumber(task.targetValue));
  const currentValue = Math.max(0, toNumber(task.actualValue));
  const amountOptions = buildAmountOptions(targetValue, task.quickStep);
  const stepValue = Math.max(toNumber(task.quickStep) || 1, 0);
  const desiredValue = currentValue > 0 ? Math.min(targetValue, currentValue + stepValue) : Math.min(targetValue, stepValue || targetValue);
  const defaultIndex = findAmountIndex(amountOptions, desiredValue);
  const unit = task.unit || '数量';

  return {
    ...getInitialCheckinPrompt(),
    visible: true,
    mode: 'increment',
    title: '填写本次完成量',
    subtitle: `滑动选择今天累计完成到多少${unit}`,
    taskTitle: task.title,
    targetValue,
    unit,
    amountOptions,
    pickerValue: [defaultIndex],
    selectedAmount: amountOptions[defaultIndex] || '0',
    currentValue
  };
}

function buildCheckinPrompt(task) {
  return task.quickMode === 'complete' ? buildCompletePrompt(task) : buildIncrementPrompt(task);
}

module.exports = {
  buildCheckinConfirmationText,
  buildCheckinPrompt,
  getInitialCheckinPrompt
};
