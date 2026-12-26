/**
 * ProductManager - 产品管理模块
 * 负责加载、管理和渲染产品信息
 */

class ProductManager {
  constructor() {
    this.products = [];
    this.dataLoaded = false;
    this.basePath = this._detectBasePath();
  }

  /**
   * 检测当前页面相对于项目根目录的路径层级
   * 返回适当的基础路径前缀
   */
  _detectBasePath() {
    const path = window.location.pathname;

    // 检查是否在版本页面 (如 /product-1/v1.0.0/index.html 或 /download.html)
    if (path.match(/\/[^\/]+\/v[\d\.]+/)) {
      return '../..';
    }

    // 检查是否在產品详情页 (如 /product-1/index.html 或 /product-1/)
    if (path.match(/\/product-[\d]+/)) {
      return '..';
    }

    // 其他情况（根目录页面）
    return '.';
  }

  /**
   * 加载产品数据
   * @returns {Promise<void>}
   */
  loadProducts() {
    if (this.dataLoaded) {
      return Promise.resolve();
    }

    // 复用进行中的请求，避免 main.js 与页面内联脚本重复发起相同 fetch
    if (!this.loadPromise) {
      this.loadPromise = this._fetchProducts().finally(() => {
        this.loadPromise = null;
      });
    }
    return this.loadPromise;
  }

  async _fetchProducts() {
    try {
      const response = await fetch(`${this.basePath}/assets/data/products.json`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      this.products = data.products;
      this.dataLoaded = true;
      console.log('ProductManager: 成功加载', this.products.length, '个产品');
    } catch (error) {
      console.error('ProductManager: 加载产品数据失败', error);
      // 降级方案：使用空数组，避免页面崩溃
      this.products = [];
      this.dataLoaded = true;
    }
  }

  /**
   * 根据ID获取单个产品
   * @param {string} id - 产品ID
   * @returns {Object|null} 产品对象或null
   */
  getProductById(id) {
    return this.products.find(p => p.id === id) || null;
  }

  /**
   * 获取招牌产品（featured: true）
   * @param {number} limit - 返回数量限制，默认2
   * @returns {Array} 招牌产品数组
   */
  getFeaturedProducts(limit = 2) {
    return this.products.filter(p => p.featured).slice(0, limit);
  }

  /**
   * 获取所有产品
   * @returns {Array} 所有产品数组
   */
  getAllProducts() {
    return this.products;
  }

  /**
   * 按分类获取产品
   * @param {string} category - 分类名称
   * @returns {Array} 该分类下的产品数组
   */
  getProductsByCategory(category) {
    return this.products.filter(p => p.categories.includes(category));
  }

  /**
   * 生成SEO meta标签HTML字符串
   * @param {Object} product - 产品对象
   * @returns {string} meta标签HTML
   */
  generateMetaTags(product) {
    const keywords = product.keywords.join(', ');
    return `
    <meta name="keywords" content="${keywords}">
    <meta name="description" content="${product.description}">
    <meta property="og:title" content="${product.name}">
    <meta property="og:description" content="${product.description}">
    <meta property="og:type" content="website">
    `;
  }

  /**
   * 渲染产品卡片HTML（用于产品列表页）
   * @param {Object} product - 产品对象
   * @param {number} delay - 动画延迟毫秒数
   * @returns {string} HTML字符串
   */
  renderProductCard(product, delay = 0) {
    const shortDesc = product.description.length > 60
      ? product.description.substring(0, 60) + '...'
      : product.description;

    return `
      <div class="stagger-item p-6 bg-gray-50 rounded-xl hover:bg-white hover:shadow-md transition-all duration-300" style="--delay: ${delay}ms;">
        <div class="icon-placeholder ${product.iconGradient} mb-4">${product.shortName.charAt(0)}</div>
        <h4 class="text-lg font-semibold text-gray-900 mb-2">${product.name}</h4>
        <p class="text-sm text-gray-600 mb-4">${shortDesc}</p>
        <a href="${this.basePath}/${product.id}/" class="text-blue-600 hover:text-blue-700 text-sm font-medium inline-flex items-center group">
          了解详情
          <svg class="w-4 h-4 ml-1 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
          </svg>
        </a>
      </div>
    `;
  }

  /**
   * 渲染招牌产品卡片HTML（用于主页）
   * @param {Object} product - 产品对象
   * @param {number} index - 索引位置
   * @returns {string} HTML字符串
   */
  renderFeaturedCard(product, index) {
    return `
      <div class="card p-8 stagger-item" style="--delay: ${index * 100}ms;">
        <div class="flex items-start gap-6">
          <div class="icon-placeholder ${product.iconGradient} w-16 h-16 rounded-xl flex-shrink-0 flex items-center justify-center text-white text-2xl font-bold">
            ${product.shortName.charAt(0)}
          </div>
          <div class="flex-1">
            <h3 class="text-2xl font-semibold text-gray-900 mb-2">${product.name}</h3>
            <p class="text-gray-600 mb-4">${product.featuredDescription}</p>
            <div class="flex gap-3">
              <a href="${this.basePath}/${product.id}/" class="btn btn-primary">了解详情</a>
              <a href="${this.basePath}/download.html#${product.id}" class="btn btn-outline">立即下载</a>
            </div>
          </div>
        </div>
      </div>
    `;
  }

}

// 创建全局实例
const productManager = new ProductManager();
