/**
 * JumpEngine Website - Main JavaScript
 * 主入口文件，负责初始化和协调各模块
 */

// ========================================
// 页面加载完成后初始化
// ========================================
document.addEventListener('DOMContentLoaded', async () => {
  // 初始化导航栏控制器
  initNavController();

  // 初始化滚动观察器
  initScrollObserver();

  // 高亮当前页面导航链接
  highlightCurrentPage();

  // 初始化移动端菜单（如果存在）
  initMobileMenu();

  // 初始化产品管理并渲染内容
  await initProductManager();
});

// ========================================
// 导航栏控制器初始化
// ========================================
function initNavController() {
  const navbar = document.getElementById('navbar');

  if (navbar && typeof NavController !== 'undefined') {
    // 创建导航栏控制器实例
    window.navController = new NavController(navbar, {
      scrollThreshold: 100,
      enableHideShow: true
    });
  }
}

// ========================================
// 滚动观察器初始化
// ========================================
function initScrollObserver() {
  if (typeof ScrollObserver !== 'undefined') {
    // 使用自动初始化方法，观察所有带有动画类的元素
    window.scrollObserver = ScrollObserver.initAuto({
      threshold: 0.1
    });
  } else {
    // 如果模块未加载，使用简化的回退方案
    fallbackScrollAnimation();
  }
}

/**
 * 回退方案：简单的滚动动画
 * 当ScrollObserver模块不可用时使用
 */
function fallbackScrollAnimation() {
  const animatedElements = document.querySelectorAll('.fade-in, .stagger-item');

  if (animatedElements.length === 0) return;

  const observer = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );

  animatedElements.forEach(el => observer.observe(el));
}

// ========================================
// 高亮当前页面导航链接
// ========================================
function highlightCurrentPage() {
  const currentPath = window.location.pathname.split('/').pop() || 'index.html';
  const navLinks = document.querySelectorAll('.nav-link');

  navLinks.forEach(link => {
    // 只比较文件名，兼容子目录页面中的 ../index.html 相对链接
    const hrefBase = (link.getAttribute('href') || '').split('/').pop();

    if (hrefBase === currentPath) {
      link.classList.add('text-blue-600', 'font-semibold');
      link.classList.remove('text-gray-600');

      // 添加下划线指示器
      const indicator = link.querySelector('span');
      if (indicator) {
        indicator.classList.add('w-full');
        indicator.classList.remove('w-0');
      }
    }
  });
}

// ========================================
// 移动端菜单初始化
// ========================================
let mobileMenuInitialized = false;

function initMobileMenu() {
  // 防止产品详情页内联脚本重复调用导致移动端菜单开关失效
  if (mobileMenuInitialized) return;
  mobileMenuInitialized = true;

  const menuToggle = document.getElementById('mobile-menu-toggle');
  const mobileMenu = document.getElementById('mobile-menu');

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener('click', () => {
      mobileMenu.classList.toggle('hidden');
    });

    // 点击菜单外部关闭菜单
    document.addEventListener('click', event => {
      if (
        !mobileMenu.contains(event.target) &&
        !menuToggle.contains(event.target) &&
        !mobileMenu.classList.contains('hidden')
      ) {
        mobileMenu.classList.add('hidden');
      }
    });
  }
}

// ========================================
// 产品管理初始化
// ========================================
async function initProductManager() {
  // 检查 ProductManager 是否可用
  // 未加载 ProductManager 的页面（如关于/源码/下载页）直接跳过
  if (typeof productManager === 'undefined') {
    return;
  }

  // 加载产品数据
  await productManager.loadProducts();

  // 根据当前页面类型渲染相应内容
  const path = window.location.pathname;

  // 主页：渲染招牌产品
  if (path.match(/index\.html$/) || path === '/') {
    renderFeaturedProductsOnHomepage();
  }

  // 产品列表页：渲染所有产品
  if (path.match(/products\.html$/)) {
    renderAllProductsOnListPage();
  }
}

/**
 * 在主页渲染招牌产品
 */
function renderFeaturedProductsOnHomepage() {
  const container = document.getElementById('featured-products');
  if (!container) return;

  const featuredProducts = productManager.getFeaturedProducts(2);

  if (featuredProducts.length === 0) {
    container.innerHTML = '<p class="text-gray-600 text-center">暂无产品展示</p>';
    return;
  }

  container.innerHTML = featuredProducts.map((product, index) =>
    productManager.renderFeaturedCard(product, index)
  ).join('');

  // 重新初始化滚动观察器
  if (typeof scrollObserver !== 'undefined' && scrollObserver.observeAll) {
    scrollObserver.observeAll(container.querySelectorAll('.stagger-item'));
  }
}

/**
 * 在产品列表页渲染所有产品
 */
function renderAllProductsOnListPage() {
  const container = document.getElementById('products-container');
  if (!container) return;

  const allProducts = productManager.getAllProducts();

  if (allProducts.length === 0) {
    container.innerHTML = '<p class="text-gray-600 text-center">暂无产品</p>';
    return;
  }

  // 分类元信息：标题与描述（未配置的分类将回退为分类ID作为标题）
  const categoryMeta = {
    'category-1': { title: '第一类', description: '这里是第一类产品的占位描述文案' },
    'category-2': { title: '第二类', description: '这里是第二类产品的占位描述文案' },
    'category-3': { title: '第三类', description: '这里是第三类产品的占位描述文案' }
  };

  // 动态按分类组织产品：新增未知分类不会再被静默丢弃
  const categories = {};
  allProducts.forEach(product => {
    (product.categories || []).forEach(cat => {
      if (!categories[cat]) {
        categories[cat] = {
          title: (categoryMeta[cat] && categoryMeta[cat].title) || cat,
          description: (categoryMeta[cat] && categoryMeta[cat].description) || '',
          products: []
        };
      }
      categories[cat].products.push(product);
    });
  });

  // 渲染每个分类
  let html = '';
  let categoryIndex = 0;

  Object.entries(categories).forEach(([, category]) => {
    html += `
      <div class="fade-in" style="--delay: ${categoryIndex * 150}ms;">
        <div class="mb-8">
          <h2 class="text-2xl font-bold text-gray-900 mb-2">${category.title}</h2>
          <p class="text-gray-600">${category.description}</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          ${category.products.map((product, index) =>
            productManager.renderProductCard(product, (index + 1) * 100)
          ).join('')}
        </div>
      </div>
    `;

    categoryIndex++;
  });

  container.innerHTML = html;

  // 重新初始化滚动观察器
  if (typeof scrollObserver !== 'undefined' && scrollObserver.observeAll) {
    scrollObserver.observeAll(container.querySelectorAll('.stagger-item, .fade-in'));
  }
}

