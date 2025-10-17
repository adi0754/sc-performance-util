/**
 * HAR数据提取器
 * 从HAR文件中提取关键性能指标和问题
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * HAR数据提取器类
 */
export class HARExtractor {
  constructor(config = null) {
    this.config = config || this.loadDefaultConfig();
    this.harData = null;
    this.extractedData = {
      coreMetrics: {},
      problems: [],
      resources: [],
      optimizationOpportunities: [],
    };
  }

  /**
   * 加载默认配置
   */
  loadDefaultConfig() {
    try {
      const configPath = resolve("config/extraction-rules.json");
      const configContent = readFileSync(configPath, "utf-8");
      return JSON.parse(configContent);
    } catch (_error) {
      console.warn("⚠️  无法加载配置文件，使用默认配置");
      return this.getDefaultConfig();
    }
  }

  /**
   * 获取默认配置
   */
  getDefaultConfig() {
    return {
      thresholds: {
        performance: {
          slowResource: 500,
          blockingDelay: 50,
          largeResource: 1048576,
          slowDomContentLoaded: 2000,
          slowPageLoad: 3000,
        },
      },
      resourceTypes: {
        critical: ["document", "stylesheet", "script"],
        important: ["font", "image"],
        optional: ["media", "other"],
      },
    };
  }

  /**
   * 加载HAR文件
   * @param {string} filePath - HAR文件路径
   */
  loadHARFile(filePath) {
    try {
      const harContent = readFileSync(filePath, "utf-8");
      this.harData = JSON.parse(harContent);

      if (!this.harData.log || !this.harData.log.entries) {
        throw new Error("无效的HAR文件格式");
      }

      return true;
    } catch (error) {
      throw new Error(`HAR文件加载失败: ${error.message}`);
    }
  }

  /**
   * 提取核心性能指标
   */
  extractCoreMetrics() {
    if (!this.harData) {
      throw new Error("请先加载HAR文件");
    }

    const entries = this.harData.log.entries;
    const pages = this.harData.log.pages || [];

    // 获取主页面信息
    const mainPage = pages[0] || {};
    const pageTimings = mainPage.pageTimings || {};

    // 提取基础时间指标
    this.extractedData.coreMetrics = {
      domContentLoadedTime: pageTimings.onContentLoad || null,
      pageLoadTime: pageTimings.onLoad || null,
      totalRequests: entries.length,
      totalTransferSize: this.calculateTotalTransferSize(entries),
      totalUncompressedSize: this.calculateTotalUncompressedSize(entries),
      firstRequestTime: this.getFirstRequestTime(entries),
      lastRequestTime: this.getLastRequestTime(entries),
      totalLoadTime: this.calculateTotalLoadTime(entries),
    };

    return this.extractedData.coreMetrics;
  }

  /**
   * 计算总传输大小
   */
  calculateTotalTransferSize(entries) {
    return entries.reduce((total, entry) => {
      return total + (entry.response?.bodySize || 0);
    }, 0);
  }

  /**
   * 计算总未压缩大小
   */
  calculateTotalUncompressedSize(entries) {
    return entries.reduce((total, entry) => {
      return total + (entry.response?.content?.size || 0);
    }, 0);
  }

  /**
   * 获取第一个请求时间
   */
  getFirstRequestTime(entries) {
    if (entries.length === 0) return null;

    return Math.min(...entries.map((entry) => new Date(entry.startedDateTime).getTime()));
  }

  /**
   * 获取最后一个请求时间
   */
  getLastRequestTime(entries) {
    if (entries.length === 0) return null;

    return Math.max(
      ...entries.map((entry) => {
        const startTime = new Date(entry.startedDateTime).getTime();
        const duration = entry.time || 0;
        return startTime + duration;
      })
    );
  }

  /**
   * 计算总加载时间
   */
  calculateTotalLoadTime(entries) {
    const firstTime = this.getFirstRequestTime(entries);
    const lastTime = this.getLastRequestTime(entries);

    if (!firstTime || !lastTime) return null;

    return lastTime - firstTime;
  }

  /**
   * 检测串行加载问题
   */
  detectSerialLoadingIssues() {
    if (!this.harData) {
      throw new Error("请先加载HAR文件");
    }

    const entries = this.harData.log.entries;
    const serialIssues = [];
    const blockingDelay = this.config.thresholds.performance.blockingDelay;

    // 分析JavaScript阻塞渲染问题
    const scriptEntries = entries.filter(
      (entry) =>
        entry.response?.content?.mimeType?.includes("javascript") ||
        entry.request?.url?.endsWith(".js")
    );

    for (let i = 0; i < scriptEntries.length - 1; i++) {
      const current = scriptEntries[i];
      const next = scriptEntries[i + 1];

      const currentEndTime = new Date(current.startedDateTime).getTime() + (current.time || 0);
      const nextStartTime = new Date(next.startedDateTime).getTime();
      const delay = nextStartTime - currentEndTime;

      if (delay > blockingDelay) {
        serialIssues.push({
          type: "serial_script_loading",
          severity: "high",
          description: `JavaScript文件串行加载，延迟${delay}ms`,
          currentResource: current.request.url,
          nextResource: next.request.url,
          delay: delay,
          impact: this.calculateImpact(delay, "blocking"),
        });
      }
    }

    this.extractedData.problems.push(...serialIssues);
    return serialIssues;
  }

  /**
   * 检测大资源文件
   */
  detectLargeResources() {
    if (!this.harData) {
      throw new Error("请先加载HAR文件");
    }

    const entries = this.harData.log.entries;
    const largeResourceThreshold = this.config.thresholds.performance.largeResource;
    const largeResources = [];

    entries.forEach((entry) => {
      const size = entry.response?.content?.size || 0;
      const transferSize = entry.response?.bodySize || 0;

      if (size > largeResourceThreshold || transferSize > largeResourceThreshold) {
        largeResources.push({
          type: "large_resource",
          severity: this.calculateSeverity(Math.max(size, transferSize), largeResourceThreshold),
          description: `大文件资源: ${this.formatFileSize(size)} (传输: ${this.formatFileSize(transferSize)})`,
          url: entry.request.url,
          size: size,
          transferSize: transferSize,
          mimeType: entry.response?.content?.mimeType || "unknown",
          impact: this.calculateImpact(Math.max(size, transferSize), "resource_size"),
        });
      }
    });

    this.extractedData.problems.push(...largeResources);
    return largeResources;
  }

  /**
   * 检测慢加载资源
   */
  detectSlowResources() {
    if (!this.harData) {
      throw new Error("请先加载HAR文件");
    }

    const entries = this.harData.log.entries;
    const slowResourceThreshold = this.config.thresholds.performance.slowResource;
    const slowResources = [];

    entries.forEach((entry) => {
      const loadTime = entry.time || 0;

      if (loadTime > slowResourceThreshold) {
        slowResources.push({
          type: "slow_resource",
          severity: this.calculateSeverity(loadTime, slowResourceThreshold),
          description: `慢加载资源: ${loadTime}ms`,
          url: entry.request.url,
          loadTime: loadTime,
          mimeType: entry.response?.content?.mimeType || "unknown",
          status: entry.response?.status || 0,
          impact: this.calculateImpact(loadTime, "load_time"),
        });
      }
    });

    this.extractedData.problems.push(...slowResources);
    return slowResources;
  }

  /**
   * 计算问题严重程度
   */
  calculateSeverity(value, threshold) {
    const ratio = value / threshold;
    if (ratio >= 3) return "critical";
    if (ratio >= 2) return "high";
    if (ratio >= 1.5) return "medium";
    return "low";
  }

  /**
   * 计算问题影响
   */
  calculateImpact(value, type) {
    switch (type) {
      case "blocking":
        return Math.min(value * 2, 1000); // 阻塞问题影响加倍
      case "resource_size":
        return Math.min(value / 1024, 500); // 按KB计算影响
      case "load_time":
        return Math.min(value, 1000); // 直接使用时间作为影响
      default:
        return value;
    }
  }

  /**
   * 格式化文件大小
   */
  formatFileSize(bytes) {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`;
  }

  /**
   * 分析资源加载瀑布流
   */
  analyzeResourceWaterfall() {
    if (!this.harData) {
      throw new Error("请先加载HAR文件");
    }

    const entries = this.harData.log.entries;
    const waterfallIssues = [];

    // 按开始时间排序
    const sortedEntries = entries.sort(
      (a, b) => new Date(a.startedDateTime).getTime() - new Date(b.startedDateTime).getTime()
    );

    // 分析并行加载机会
    const parallelOpportunities = this.findParallelLoadingOpportunities(sortedEntries);
    waterfallIssues.push(...parallelOpportunities);

    // 分析关键资源路径
    const criticalPathIssues = this.analyzeCriticalResourcePath(sortedEntries);
    waterfallIssues.push(...criticalPathIssues);

    this.extractedData.problems.push(...waterfallIssues);
    return waterfallIssues;
  }

  /**
   * 查找并行加载优化机会
   */
  findParallelLoadingOpportunities(entries) {
    const opportunities = [];
    const criticalTypes = this.config.resourceTypes.critical;

    // 查找可以并行加载的关键资源
    for (let i = 0; i < entries.length - 1; i++) {
      const current = entries[i];
      const next = entries[i + 1];

      const currentType = this.getResourceType(current);
      const nextType = this.getResourceType(next);

      // 如果两个关键资源串行加载，建议并行
      if (criticalTypes.includes(currentType) && criticalTypes.includes(nextType)) {
        const currentEndTime = new Date(current.startedDateTime).getTime() + (current.time || 0);
        const nextStartTime = new Date(next.startedDateTime).getTime();

        if (nextStartTime >= currentEndTime) {
          opportunities.push({
            type: "parallel_loading_opportunity",
            severity: "medium",
            description: `${currentType}和${nextType}资源可以并行加载`,
            currentResource: current.request.url,
            nextResource: next.request.url,
            potentialSaving: next.time || 0,
            impact: this.calculateImpact(next.time || 0, "load_time"),
          });
        }
      }
    }

    return opportunities;
  }

  /**
   * 分析关键资源路径
   */
  analyzeCriticalResourcePath(entries) {
    const issues = [];
    const criticalResources = entries.filter((entry) =>
      this.config.resourceTypes.critical.includes(this.getResourceType(entry))
    );

    // 检查关键资源是否过晚加载
    criticalResources.forEach((entry, index) => {
      const startTime = new Date(entry.startedDateTime).getTime();
      const firstRequestTime = this.getFirstRequestTime(entries);
      const delay = startTime - firstRequestTime;

      if (delay > 1000 && index > 0) {
        // 关键资源延迟超过1秒
        issues.push({
          type: "critical_resource_delay",
          severity: "high",
          description: `关键资源延迟${delay}ms加载`,
          resource: entry.request.url,
          resourceType: this.getResourceType(entry),
          delay: delay,
          impact: this.calculateImpact(delay, "blocking"),
        });
      }
    });

    return issues;
  }

  /**
   * 识别优化机会
   */
  identifyOptimizationOpportunities() {
    if (!this.harData) {
      throw new Error("请先加载HAR文件");
    }

    const entries = this.harData.log.entries;
    const opportunities = [];

    // 预加载机会
    const preloadOpportunities = this.findPreloadOpportunities(entries);
    opportunities.push(...preloadOpportunities);

    // 资源合并机会
    const bundlingOpportunities = this.findBundlingOpportunities(entries);
    opportunities.push(...bundlingOpportunities);

    // 缓存优化机会
    const cachingOpportunities = this.findCachingOpportunities(entries);
    opportunities.push(...cachingOpportunities);

    // 压缩优化机会
    const compressionOpportunities = this.findCompressionOpportunities(entries);
    opportunities.push(...compressionOpportunities);

    this.extractedData.optimizationOpportunities.push(...opportunities);
    return opportunities;
  }

  /**
   * 查找预加载机会
   */
  findPreloadOpportunities(entries) {
    const opportunities = [];
    const criticalResources = entries.filter((entry) =>
      this.config.resourceTypes.critical.includes(this.getResourceType(entry))
    );

    criticalResources.forEach((entry) => {
      const startTime = new Date(entry.startedDateTime).getTime();
      const firstRequestTime = this.getFirstRequestTime(entries);
      const delay = startTime - firstRequestTime;

      if (delay > 500) {
        // 延迟超过500ms的关键资源可以预加载
        opportunities.push({
          type: "preload_opportunity",
          priority: "high",
          description: `建议预加载关键资源`,
          resource: entry.request.url,
          resourceType: this.getResourceType(entry),
          potentialSaving: Math.min(delay, entry.time || 0),
          implementation: `<link rel="preload" href="${entry.request.url}" as="${this.getPreloadAs(entry)}">`,
        });
      }
    });

    return opportunities;
  }

  /**
   * 查找资源合并机会
   */
  findBundlingOpportunities(entries) {
    const opportunities = [];
    const scriptEntries = entries.filter((entry) => this.getResourceType(entry) === "script");
    const styleEntries = entries.filter((entry) => this.getResourceType(entry) === "stylesheet");

    // 检查小的JS文件合并机会
    if (scriptEntries.length > 3) {
      const smallScripts = scriptEntries.filter(
        (entry) => (entry.response?.content?.size || 0) < 10240 // 小于10KB
      );

      if (smallScripts.length > 2) {
        opportunities.push({
          type: "script_bundling_opportunity",
          priority: "medium",
          description: `${smallScripts.length}个小JS文件可以合并`,
          resources: smallScripts.map((entry) => entry.request.url),
          potentialSaving: smallScripts.length * 50, // 估算每个请求节省50ms
          implementation: "使用webpack、rollup等工具合并小的JS文件",
        });
      }
    }

    // 检查CSS文件合并机会
    if (styleEntries.length > 2) {
      const smallStyles = styleEntries.filter(
        (entry) => (entry.response?.content?.size || 0) < 5120 // 小于5KB
      );

      if (smallStyles.length > 1) {
        opportunities.push({
          type: "css_bundling_opportunity",
          priority: "medium",
          description: `${smallStyles.length}个小CSS文件可以合并`,
          resources: smallStyles.map((entry) => entry.request.url),
          potentialSaving: smallStyles.length * 30,
          implementation: "合并小的CSS文件，减少HTTP请求数量",
        });
      }
    }

    return opportunities;
  }

  /**
   * 查找缓存优化机会
   */
  findCachingOpportunities(entries) {
    const opportunities = [];

    entries.forEach((entry) => {
      const cacheControl = entry.response?.headers?.find(
        (h) => h.name.toLowerCase() === "cache-control"
      );

      const expires = entry.response?.headers?.find((h) => h.name.toLowerCase() === "expires");

      // 检查静态资源是否缺少缓存头
      if (this.isStaticResource(entry) && !cacheControl && !expires) {
        opportunities.push({
          type: "caching_opportunity",
          priority: "medium",
          description: "静态资源缺少缓存头",
          resource: entry.request.url,
          resourceType: this.getResourceType(entry),
          implementation: "添加适当的Cache-Control头，如: Cache-Control: public, max-age=31536000",
        });
      }
    });

    return opportunities;
  }

  /**
   * 查找压缩优化机会
   */
  findCompressionOpportunities(entries) {
    const opportunities = [];

    entries.forEach((entry) => {
      const contentEncoding = entry.response?.headers?.find(
        (h) => h.name.toLowerCase() === "content-encoding"
      );

      const contentSize = entry.response?.content?.size || 0;
      const _transferSize = entry.response?.bodySize || 0;

      // 检查大文件是否未压缩
      if (contentSize > 1024 && !contentEncoding && this.isCompressibleResource(entry)) {
        const potentialSaving = Math.floor(contentSize * 0.7); // 估算70%压缩率

        opportunities.push({
          type: "compression_opportunity",
          priority: "high",
          description: `大文件未启用压缩，可节省${this.formatFileSize(potentialSaving)}`,
          resource: entry.request.url,
          resourceType: this.getResourceType(entry),
          currentSize: contentSize,
          potentialSaving: potentialSaving,
          implementation: "启用gzip或brotli压缩",
        });
      }
    });

    return opportunities;
  }

  /**
   * 执行完整的HAR分析
   */
  async analyze(filePath) {
    // 加载HAR文件
    this.loadHARFile(filePath);

    // 提取核心指标
    this.extractCoreMetrics();

    // 检测各种问题
    this.detectSerialLoadingIssues();
    this.detectLargeResources();
    this.detectSlowResources();
    this.analyzeResourceWaterfall();

    // 识别优化机会
    this.identifyOptimizationOpportunities();

    // 按影响排序问题
    this.extractedData.problems.sort((a, b) => b.impact - a.impact);

    return this.extractedData;
  }

  /**
   * 获取资源类型
   */
  getResourceType(entry) {
    const mimeType = entry.response?.content?.mimeType || "";
    const url = entry.request?.url || "";

    if (mimeType.includes("text/html") || url.includes(".html")) {
      return "document";
    }
    if (mimeType.includes("text/css") || url.includes(".css")) {
      return "stylesheet";
    }
    if (mimeType.includes("javascript") || url.includes(".js")) {
      return "script";
    }
    if (mimeType.includes("font") || url.match(/\.(woff|woff2|ttf|otf|eot)$/)) {
      return "font";
    }
    if (mimeType.includes("image") || url.match(/\.(jpg|jpeg|png|gif|svg|webp)$/)) {
      return "image";
    }
    if (mimeType.includes("video") || mimeType.includes("audio")) {
      return "media";
    }

    return "other";
  }

  /**
   * 获取预加载的as属性值
   */
  getPreloadAs(entry) {
    const resourceType = this.getResourceType(entry);
    const typeMap = {
      script: "script",
      stylesheet: "style",
      font: "font",
      image: "image",
      document: "document",
    };

    return typeMap[resourceType] || "fetch";
  }

  /**
   * 判断是否为静态资源
   */
  isStaticResource(entry) {
    const staticTypes = ["stylesheet", "script", "font", "image"];
    return staticTypes.includes(this.getResourceType(entry));
  }

  /**
   * 判断是否为可压缩资源
   */
  isCompressibleResource(entry) {
    const compressibleTypes = ["document", "stylesheet", "script"];
    const mimeType = entry.response?.content?.mimeType || "";

    return (
      compressibleTypes.includes(this.getResourceType(entry)) ||
      mimeType.includes("text/") ||
      mimeType.includes("application/json") ||
      mimeType.includes("application/xml")
    );
  }

  /**
   * 生成分析摘要
   */
  generateSummary() {
    const metrics = this.extractedData.coreMetrics;
    const problems = this.extractedData.problems;
    const opportunities = this.extractedData.optimizationOpportunities;

    return {
      overview: {
        totalRequests: metrics.totalRequests || 0,
        totalSize: this.formatFileSize(metrics.totalUncompressedSize || 0),
        totalTransferSize: this.formatFileSize(metrics.totalTransferSize || 0),
        loadTime: metrics.totalLoadTime || 0,
        domContentLoadedTime: metrics.domContentLoadedTime || 0,
        pageLoadTime: metrics.pageLoadTime || 0,
      },
      issues: {
        total: problems.length,
        critical: problems.filter((p) => p.severity === "critical").length,
        high: problems.filter((p) => p.severity === "high").length,
        medium: problems.filter((p) => p.severity === "medium").length,
        low: problems.filter((p) => p.severity === "low").length,
      },
      optimizations: {
        total: opportunities.length,
        highPriority: opportunities.filter((o) => o.priority === "high").length,
        mediumPriority: opportunities.filter((o) => o.priority === "medium").length,
        lowPriority: opportunities.filter((o) => o.priority === "low").length,
      },
      topIssues: problems.slice(0, 5),
      topOpportunities: opportunities.slice(0, 5),
    };
  }

  /**
   * 获取分析结果
   */
  getResults() {
    return this.extractedData;
  }

  /**
   * 获取分析摘要
   */
  getSummary() {
    return this.generateSummary();
  }
}

export default HARExtractor;
