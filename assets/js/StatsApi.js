/**
 * StatsApi - 站点统计数据源（方案 A：零后端混合）
 *   - 访客数：不蒜子 busuanzi（全站累计 UV，JSONP 接口，需正常 Referer）
 *   - 下载数：GitHub 官方 Release 资产下载量汇总（真实数据、免费、无需后端）
 * 说明：此前部署的 Cloudflare Worker（cloudflare/visitor-counter/）保留备用，
 * 若未来改用自建后端，只需替换本文件中的两个取数函数。
 */

// ============ 一、不蒜子访客数（JSONP） ============

const BUSUANZI_CB_NAME = '__jeBusuanziCb';

/**
 * 拉取不蒜子全站 UV。
 * 注意：不蒜子接口只支持 JSONP 且校验 Referer，所以这里注入 <script> 标签；
 * 在正式域名（jumpengine.org）下工作，本地 localhost 会失败（属预期）。
 * @returns {Promise<{visitors:number, sitePv:number, pagePv:number}>}
 */
function fetchBusuanzi(timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let timer = null;

    function cleanup() {
      clearTimeout(timer);
      delete window[BUSUANZI_CB_NAME];
      const s = document.getElementById('je-busuanzi-jsonp');
      if (s) s.remove();
    }

    function fail(err) {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    }

    window[BUSUANZI_CB_NAME] = (data) => {
      if (settled) return;
      settled = true;
      cleanup();
      const uv = parseInt(data && data.site_uv, 10);
      if (Number.isNaN(uv)) {
        reject(new Error('busuanzi invalid data'));
      } else {
        resolve({
          visitors: uv,
          sitePv: parseInt(data.site_pv, 10) || 0,
          pagePv: parseInt(data.page_pv, 10) || 0
        });
      }
    };

    timer = setTimeout(() => fail(new Error('busuanzi timeout')), timeoutMs);
    const s = document.createElement('script');
    s.id = 'je-busuanzi-jsonp';
    s.src = `https://busuanzi.ibruce.info/busuanzi?jsonpCallback=${BUSUANZI_CB_NAME}`;
    s.onerror = () => fail(new Error('busuanzi load error'));
    document.head.appendChild(s);
  });
}

// ============ 二、GitHub 官方下载数汇总 ============

const GH_CACHE_KEY = 'je_gh_downloads_v1';
const GH_CACHE_TTL = 30 * 60 * 1000; // 30 分钟缓存，避免触发 GitHub 60次/时/IP 限额

/** 从 products.json 提取各产品的 GitHub 仓库路径（如 jumpengine-org/product-1） */
async function fetchProductRepos() {
  const res = await fetch('assets/data/products.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`products.json HTTP ${res.status}`);
  const data = await res.json();
  const repos = [];
  (data.products || []).forEach((p) => {
    const url = p.repo && p.repo.github;
    if (typeof url === 'string') {
      const m = url.match(/github\.com\/([^/]+\/[^/]+?)(?:\.git)?\/?$/);
      if (m) repos.push(m[1]);
    }
  });
  return [...new Set(repos)];
}

/** 单个仓库全部 release 资产下载量之和 */
async function repoDownloadCount(repo) {
  const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'jumpengine-site' }
  });
  if (res.status === 404) return 0; // 仓库尚未创建：该产品暂无下载，按 0 计
  if (res.status === 403 || res.status === 429) throw new Error('GitHub API 限流');
  if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
  const releases = await res.json();
  let total = 0;
  (releases || []).forEach((rel) => {
    (rel.assets || []).forEach((a) => { total += a.download_count || 0; });
  });
  return total;
}

function loadDownloadCache() {
  try {
    const raw = localStorage.getItem(GH_CACHE_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw);
    if (typeof c.value !== 'number') return null;
    return c;
  } catch (err) {
    return null;
  }
}

function saveDownloadCache(value) {
  try {
    localStorage.setItem(GH_CACHE_KEY, JSON.stringify({ value, time: Date.now() }));
  } catch (err) {
    // 隐私模式等场景下写入失败，忽略
  }
}

/**
 * 汇总全站产品下载总数。
 * 失败时降级返回最近一次成功缓存；无缓存则抛错由调用方兜底。
 */
async function fetchGitHubDownloads() {
  const cached = loadDownloadCache();

  // 缓存未过期时直接返回，避免频繁触发 GitHub API 限流（60次/时/IP）
  if (cached && Date.now() - cached.time < GH_CACHE_TTL) {
    return cached.value;
  }

  try {
    const repos = await fetchProductRepos();
    if (repos.length === 0) throw new Error('products.json 中没有配置 GitHub 仓库');
    const parts = await Promise.all(repos.map(repoDownloadCount));
    const total = parts.reduce((a, b) => a + b, 0);
    saveDownloadCache(total);
    return total;
  } catch (err) {
    console.warn('GitHub 下载数获取失败', err);
    if (cached) return cached.value;
    throw err;
  }
}

// 暴露给 VisitorCounter 使用
window.fetchBusuanzi = fetchBusuanzi;
window.fetchGitHubDownloads = fetchGitHubDownloads;
