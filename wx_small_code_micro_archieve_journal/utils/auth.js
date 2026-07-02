const TAB_PAGES = [
  '/pages/home/index',
  '/pages/checkin/index',
  '/pages/footprint/index',
  '/pages/profile/index'
];

function hasLogin() {
  try {
    const app = getApp();
    if (app && typeof app.hasLogin === 'function') {
      return app.hasLogin();
    }
  } catch (error) {
    // Ignore getApp failures outside app lifecycle.
  }

  return false;
}

function getCurrentPageUrl() {
  const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
  const currentPage = pages[pages.length - 1];

  if (!currentPage) {
    return '/pages/home/index';
  }

  const route = currentPage.route ? `/${currentPage.route}` : '/pages/home/index';
  const options = currentPage.options || {};
  const query = Object.keys(options)
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(options[key])}`)
    .join('&');

  return query ? `${route}?${query}` : route;
}

function isTabPage(url) {
  const path = (url || '').split('?')[0];
  return TAB_PAGES.indexOf(path) >= 0;
}

function openLoginPage(redirectUrl) {
  const currentUrl = getCurrentPageUrl();
  if (currentUrl.indexOf('/pages/login/index') === 0) {
    return;
  }

  const targetUrl = redirectUrl || currentUrl;
  wx.navigateTo({
    url: `/pages/login/index?redirect=${encodeURIComponent(targetUrl)}`
  });
}

function requireLogin(redirectUrl) {
  if (hasLogin()) {
    return true;
  }

  openLoginPage(redirectUrl);
  return false;
}

function ensureAuthenticatedPage(page, guestData = {}) {
  const loggedIn = hasLogin();
  page.setData(
    loggedIn
      ? {
          guestMode: false
        }
      : {
          guestMode: true,
          ...guestData
        }
  );
  return loggedIn;
}

function handleUnauthorized(page, error, guestData = {}) {
  if (!error || (error.code !== 'NEED_LOGIN' && error.statusCode !== 401)) {
    return false;
  }

  try {
    const app = getApp();
    if (app && typeof app.clearSession === 'function') {
      app.clearSession();
    }
  } catch (innerError) {
    // Ignore getApp failures outside app lifecycle.
  }

  page.setData({
    guestMode: true,
    ...guestData
  });
  return true;
}

module.exports = {
  TAB_PAGES,
  ensureAuthenticatedPage,
  getCurrentPageUrl,
  handleUnauthorized,
  hasLogin,
  isTabPage,
  openLoginPage,
  requireLogin
};
