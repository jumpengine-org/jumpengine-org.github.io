/**
 * VisitorCounter - 首页 Hero 访客序号与「数据记录」区统计
 * 数据源（方案 A，见 StatsApi.js）：
 * - Hero「您是第 N 位访客」与数据区「第 N 位访客」：不蒜子全站 UV（真实数据）
 * - 「共下载了 N 次」：GitHub 官方 Release 下载量汇总（真实数据）
 * - 「开源项目数」等其余 .counter：暂按各自 data-target 播放动画（未接数据源）
 * 任一数据源失败时：Hero 计数行隐藏、对应数字显示「—」，不影响页面其他功能。
 */

/** 在元素上播放数字递增动画（Counter 不存在时直接显示数值） */
function animateCounter(el, value, duration = 1200) {
  if (!el) return;
  if (typeof Counter !== 'undefined') {
    new Counter(el, value, duration, { useLocaleString: true }).start();
  } else {
    el.textContent = value.toLocaleString('zh-CN');
  }
}

async function initVisitorCounter() {
  const heroCount = document.getElementById('visitor-count');
  const heroWrapper = document.getElementById('visitor-counter');
  const statVisitors = document.getElementById('stat-visitors');
  const statDownloads = document.getElementById('stat-downloads');

  // 页面没有相关元素（非首页）时直接退出
  if (!heroCount && !statVisitors && !statDownloads) return;

  // 1) 访客数：不蒜子 UV
  let visitors = null;
  if (typeof fetchBusuanzi === 'function') {
    try {
      const data = await fetchBusuanzi();
      visitors = data.visitors;
    } catch (err) {
      console.warn('不蒜子访客数获取失败', err);
    }
  }
  if (visitors !== null) {
    animateCounter(heroCount, visitors);
    animateCounter(statVisitors, visitors);
  } else {
    if (heroWrapper) heroWrapper.hidden = true; // Hero 计数行隐藏
    if (statVisitors) statVisitors.textContent = '—';
  }

  // 2) 下载数：GitHub 官方统计汇总
  let downloads = null;
  if (typeof fetchGitHubDownloads === 'function') {
    try {
      downloads = await fetchGitHubDownloads();
    } catch (err) {
      console.warn('下载数获取失败', err);
    }
  }
  if (downloads !== null) {
    animateCounter(statDownloads, downloads);
  } else if (statDownloads) {
    statDownloads.textContent = '—';
  }

  // 3) 其余 .counter（如「开源项目数」）按 data-target 播放动画
  if (typeof Counter !== 'undefined') {
    document.querySelectorAll('.counter').forEach((el) => {
      if (el.id === 'stat-visitors' || el.id === 'stat-downloads') return;
      const target = parseInt(el.dataset.target, 10);
      if (!Number.isNaN(target)) {
        animateCounter(el, target, parseInt(el.dataset.duration, 10) || 1500);
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', initVisitorCounter);
