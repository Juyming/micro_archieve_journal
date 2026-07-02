const { request, setToken } = require('./request');

function wxLogin(payload) {
  return request({
    url: '/auth/wx-login',
    method: 'POST',
    data: payload,
    auth: false
  }).then((data) => {
    if (data && data.token) {
      setToken(data.token);
    }
    return data;
  });
}

function getCurrentUser() {
  return request({
    url: '/users/me'
  });
}

function updateProfile(data) {
  return request({
    url: '/users/me/profile',
    method: 'PUT',
    data
  });
}

function getHomeOverview(date) {
  return request({
    url: `/home/overview${date ? `?date=${date}` : ''}`
  });
}

function getHomeCalendar(month, selectedDate) {
  const query = [`month=${month}`];
  if (selectedDate) {
    query.push(`selected_date=${selectedDate}`);
  }

  return request({
    url: `/home/calendar?${query.join('&')}`
  });
}

function getTaskTemplates(scope) {
  return request({
    url: `/task-templates${scope ? `?scope=${scope}` : ''}`
  });
}

function getUserTasks(scope, archived) {
  const query = [];
  if (scope) {
    query.push(`scope=${scope}`);
  }
  if (typeof archived !== 'undefined') {
    query.push(`archived=${archived ? 'true' : 'false'}`);
  }

  return request({
    url: `/user-tasks${query.length ? `?${query.join('&')}` : ''}`
  });
}

function createTaskFromTemplate(data) {
  return request({
    url: '/user-tasks/from-template',
    method: 'POST',
    data
  });
}

function createUserTask(data) {
  return request({
    url: '/user-tasks',
    method: 'POST',
    data
  });
}

function updateUserTask(taskId, data) {
  return request({
    url: `/user-tasks/${taskId}`,
    method: 'PUT',
    data
  });
}

function deleteUserTask(taskId) {
  return request({
    url: `/user-tasks/${taskId}`,
    method: 'DELETE'
  });
}

function archiveUserTask(taskId, isArchived) {
  return request({
    url: `/user-tasks/${taskId}/archive`,
    method: 'PATCH',
    data: {
      is_archived: !!isArchived
    }
  });
}

function getRecords(date, scope) {
  const query = [];
  if (date) {
    query.push(`date=${date}`);
  }
  if (scope) {
    query.push(`scope=${scope}`);
  }

  return request({
    url: `/records${query.length ? `?${query.join('&')}` : ''}`
  });
}

function createRecord(data) {
  return request({
    url: '/records',
    method: 'POST',
    data
  });
}

function updateRecord(recordId, data) {
  return request({
    url: `/records/${recordId}`,
    method: 'PUT',
    data
  });
}

function deleteRecord(recordId) {
  return request({
    url: `/records/${recordId}`,
    method: 'DELETE'
  });
}

function getDiary(date) {
  return request({
    url: `/diaries/${date}`
  });
}

function saveDiary(data) {
  return request({
    url: '/diaries',
    method: 'POST',
    data
  });
}

function deleteDiary(date) {
  return request({
    url: `/diaries/${date}`,
    method: 'DELETE'
  });
}

function getReport(periodType, date) {
  const query = [`period_type=${periodType}`];
  if (date) {
    query.push(`date=${date}`);
  }

  return request({
    url: `/reports?${query.join('&')}`
  });
}

function getAchievements(filter) {
  return request({
    url: `/achievements${filter ? `?filter=${filter}` : ''}`
  });
}

function getAchievementDetail(achievementId) {
  return request({
    url: `/achievements/${achievementId}`
  });
}

function syncBatch(data) {
  return request({
    url: '/sync/batch',
    method: 'POST',
    data
  });
}

module.exports = {
  wxLogin,
  getCurrentUser,
  updateProfile,
  getHomeOverview,
  getHomeCalendar,
  getTaskTemplates,
  getUserTasks,
  createTaskFromTemplate,
  createUserTask,
  updateUserTask,
  deleteUserTask,
  archiveUserTask,
  getRecords,
  createRecord,
  updateRecord,
  deleteRecord,
  getDiary,
  saveDiary,
  deleteDiary,
  getReport,
  getAchievements,
  getAchievementDetail,
  syncBatch
};
