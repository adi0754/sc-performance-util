/**
 * 资源问题分析器
 * 专门分析资源大小问题、加载时间、缓存策略和压缩优化机会
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * 资源问题分析器类
 */
export class ResourceAnalyzer {
  constructor(config = null) {
    this.config = config || this.loadDefaultConfig();
    this.analysisResults = {
      sizeIssues: [],
      loadTimeIssues: [],
      cachingIssues: [],
      compressionOpportunities: [],
      duplicateResources: [],
      recommendations: [],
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
          largeResource: 1048576, // 1MB
          hugeResource: 5242880, // 5MB
        },
      },
      resourceTypes: {
        compressible: ["text/html", "text/css", "application/javascript", "application/json"],
        cacheable: ["image", "font", "stylesheet", "script"],
      },
    };
  }

  /**
   * 分析资源大小问题
   * @param {Array} harEntries - HAR文件条目
   */
  analyzeResourceSizeIssues(harEntries) {
    const sizeIssues = [];
    const largeThreshold = this.config.thresholds.performance.largeResource;
    const hugeThreshold = this.config.thresholds.performance.hugeResource;

    harEntries.forEach((entry) => {
      const contentSize = entry.response?.content?.size || 0;
      const transferSize = entry.response?.bodySize || 0;
      const compressionRatio = contentSize > 0 ? transferSize / contentSize : 1;

      // 检测大文件
      if (contentSize > largeThreshold) {
        const severity = contentSize > hugeThreshold ? "critical" : "high";

        sizeIssues.push({
          type: "large_resource",
          severity: severity,
          url: entry.request.url,
          resourceType: this.getResourceType(entry),
          contentSize: contentSize,
          transferSize: transferSize,
          compressionRatio: compressionRatio,
          impact: this.calculateSizeImpact(contentSize),
          recommendation: this.generateSizeRecommendation(entry, contentSize, transferSize),
        });
      }

      // 检测压缩效率低的资源
      if (contentSize > 10240 && compressionRatio > 0.8) {
        // 大于10KB且压缩率低于20%
        sizeIssues.push({
          type: "poor_compression",
          severity: "medium",
          url: entry.request.url,
          resourceType: this.getResourceType(entry),
          contentSize: contentSize,
          transferSize: transferSize,
          compressionRatio: compressionRatio,
          potentialSaving: Math.floor(contentSize * 0.3), // 估算30%压缩潜力
          impact: this.calculateCompressionImpact(contentSize, compressionRatio),
          recommendation: this.generateCompressionRecommendation(entry, compressionRatio),
        });
      }
    });

    this.analysisResults.sizeIssues = sizeIssues;
    return sizeIssues;
  }

  /**
   * 分析资源加载时间问题
   * @param {Array} harEntries - HAR文件条目
   */
  analyzeLoadTimeIssues(harEntries) {
    const loadTimeIssues = [];
    const slowThreshold = this.config.thresholds.performance.slowResource;

    harEntries.forEach((entry) => {
      const loadTime = entry.time || 0;
      const size = entry.response?.content?.size || 0;
      const status = entry.response?.status || 0;

      // 检测慢加载资源
      if (loadTime > slowThreshold) {
        const expectedTime = this.calculateExpectedLoadTime(size);
        const efficiency = expectedTime > 0 ? expectedTime / loadTime : 1;

        loadTimeIssues.push({
          type: "slow_loading_resource",
          severity: this.calculateLoadTimeSeverity(loadTime, slowThreshold),
          url: entry.request.url,
          resourceType: this.getResourceType(entry),
          loadTime: loadTime,
          expectedTime: expectedTime,
          efficiency: efficiency,
          size: size,
          status: status,
          impact: this.calculateLoadTimeImpact(loadTime),
          recommendation: this.generateLoadTimeRecommendation(entry, loadTime, efficiency),
        });
      }

      // 检测失败的资源请求
      if (status >= 400) {
        loadTimeIssues.push({
          type: "failed_resource",
          severity: status >= 500 ? "high" : "medium",
          url: entry.request.url,
          resourceType: this.getResourceType(entry),
          status: status,
          loadTime: loadTime,
          impact: this.calculateFailureImpact(this.getResourceType(entry)),
          recommendation: this.generateFailureRecommendation(entry, status),
        });
      }
    });

    this.analysisResults.loadTimeIssues = loadTimeIssues;
    return loadTimeIssues;
  }

  /**
   * 分析缓存策略问题
   * @param {Array} harEntries - HAR文件条目
   */
  analyzeCachingIssues(harEntries) {
    const cachingIssues = [];

    harEntries.forEach((entry) => {
      const headers = entry.response?.headers || [];
      const cacheControl = this.getHeader(headers, "cache-control");
      const expires = this.getHeader(headers, "expires");
      const etag = this.getHeader(headers, "etag");
      const lastModified = this.getHeader(headers, "last-modified");

      const resourceType = this.getResourceType(entry);
      const isCacheable = this.config.resourceTypes.cacheable.includes(resourceType);

      // 检测缺少缓存头的可缓存资源
      if (isCacheable && !cacheControl && !expires) {
        cachingIssues.push({
          type: "missing_cache_headers",
          severity: "medium",
          url: entry.request.url,
          resourceType: resourceType,
          impact: this.calculateCacheImpact(entry),
          recommendation: this.generateCacheHeaderRecommendation(entry, resourceType),
        });
      }

      // 检测缓存策略不当
      if (cacheControl) {
        const cacheAnalysis = this.analyzeCacheControl(cacheControl, resourceType);
        if (cacheAnalysis.issues.length > 0) {
          cachingIssues.push({
            type: "suboptimal_cache_strategy",
            severity: "low",
            url: entry.request.url,
            resourceType: resourceType,
            cacheControl: cacheControl,
            issues: cacheAnalysis.issues,
            impact: this.calculateCacheImpact(entry) * 0.5,
            recommendation: cacheAnalysis.recommendation,
          });
        }
      }

      // 检测缺少验证头
      if (isCacheable && !etag && !lastModified) {
        cachingIssues.push({
          type: "missing_validation_headers",
          severity: "low",
          url: entry.request.url,
          resourceType: resourceType,
          impact: this.calculateCacheImpact(entry) * 0.3,
          recommendation: {
            priority: "low",
            action: "添加缓存验证头",
            description: "添加ETag或Last-Modified头以支持条件请求",
            implementation: ["配置服务器生成ETag", "设置Last-Modified头", "启用条件请求支持"],
          },
        });
      }
    });

    this.analysisResults.cachingIssues = cachingIssues;
    return cachingIssues;
  }

  /**
   * 分析压缩优化机会
   * @param {Array} harEntries - HAR文件条目
   */
  analyzeCompressionOpportunities(harEntries) {
    const opportunities = [];

    harEntries.forEach((entry) => {
      const headers = entry.response?.headers || [];
      const contentEncoding = this.getHeader(headers, "content-encoding");
      const contentType =
        this.getHeader(headers, "content-type") || entry.response?.content?.mimeType || "";
      const contentSize = entry.response?.content?.size || 0;

      const isCompressible = this.isCompressibleContent(contentType);
      const isCompressed =
        contentEncoding &&
        (contentEncoding.includes("gzip") ||
          contentEncoding.includes("br") ||
          contentEncoding.includes("deflate"));

      // 检测未压缩的可压缩资源
      if (isCompressible && !isCompressed && contentSize > 1024) {
        const estimatedSaving = this.estimateCompressionSaving(contentType, contentSize);

        opportunities.push({
          type: "compression_opportunity",
          severity: contentSize > 50000 ? "high" : "medium",
          url: entry.request.url,
          resourceType: this.getResourceType(entry),
          contentType: contentType,
          currentSize: contentSize,
          estimatedCompressedSize: contentSize - estimatedSaving,
          potentialSaving: estimatedSaving,
          savingPercentage: Math.round((estimatedSaving / contentSize) * 100),
          impact: this.calculateCompressionImpact(contentSize, 1),
          recommendation: this.generateCompressionOpportunityRecommendation(
            contentType,
            estimatedSaving
          ),
        });
      }

      // 检测可以使用更好压缩算法的资源
      if (isCompressed && contentEncoding === "gzip" && contentSize > 10240) {
        opportunities.push({
          type: "better_compression_available",
          severity: "low",
          url: entry.request.url,
          resourceType: this.getResourceType(entry),
          currentCompression: "gzip",
          recommendedCompression: "brotli",
          currentSize: entry.response?.bodySize || contentSize,
          estimatedImprovement: Math.floor(contentSize * 0.15), // Brotli通常比gzip好15%
          impact: this.calculateCompressionImpact(contentSize, 0.85) * 0.15,
          recommendation: {
            priority: "low",
            action: "升级到Brotli压缩",
            description: "Brotli压缩通常比gzip提供更好的压缩率",
            implementation: [
              "在服务器启用Brotli压缩",
              "配置内容协商支持",
              "为现代浏览器优先使用Brotli",
            ],
          },
        });
      }
    });

    this.analysisResults.compressionOpportunities = opportunities;
    return opportunities;
  }

  /**
   * 检测重复资源
   * @param {Array} harEntries - HAR文件条目
   */
  detectDuplicateResources(harEntries) {
    const duplicates = [];
    const resourceMap = new Map();

    // 按URL分组
    harEntries.forEach((entry) => {
      const url = entry.request.url;
      if (!resourceMap.has(url)) {
        resourceMap.set(url, []);
      }
      resourceMap.get(url).push(entry);
    });

    // 查找重复请求
    resourceMap.forEach((entries, url) => {
      if (entries.length > 1) {
        const totalSize = entries.reduce(
          (sum, entry) => sum + (entry.response?.content?.size || 0),
          0
        );
        const totalTime = entries.reduce((sum, entry) => sum + (entry.time || 0), 0);

        duplicates.push({
          type: "duplicate_resource",
          severity: entries.length > 3 ? "high" : "medium",
          url: url,
          resourceType: this.getResourceType(entries[0]),
          requestCount: entries.length,
          wastedSize: totalSize - (entries[0].response?.content?.size || 0),
          wastedTime: totalTime - (entries[0].time || 0),
          impact: this.calculateDuplicateImpact(entries.length, totalTime),
          recommendation: this.generateDuplicateRecommendation(url, entries.length),
        });
      }
    });

    this.analysisResults.duplicateResources = duplicates;
    return duplicates;
  }

  /**
   * 生成资源优化建议
   */
  generateResourceRecommendations() {
    const recommendations = [];

    // 大小问题建议
    if (this.analysisResults.sizeIssues.length > 0) {
      const totalSizeImpact = this.analysisResults.sizeIssues.reduce(
        (sum, issue) => sum + issue.impact,
        0
      );
      recommendations.push({
        category: "resource_size_optimization",
        priority: "high",
        title: "优化资源文件大小",
        issues: this.analysisResults.sizeIssues.length,
        totalImpact: totalSizeImpact,
        actions: ["压缩大文件资源", "优化图片格式和质量", "移除未使用的代码", "实施代码分割"],
        examples: this.analysisResults.sizeIssues.slice(0, 3),
      });
    }

    // 加载时间建议
    if (this.analysisResults.loadTimeIssues.length > 0) {
      const totalLoadImpact = this.analysisResults.loadTimeIssues.reduce(
        (sum, issue) => sum + issue.impact,
        0
      );
      recommendations.push({
        category: "load_time_optimization",
        priority: "high",
        title: "优化资源加载时间",
        issues: this.analysisResults.loadTimeIssues.length,
        totalImpact: totalLoadImpact,
        actions: [
          "使用CDN加速资源加载",
          "优化服务器响应时间",
          "启用HTTP/2推送",
          "修复失败的资源请求",
        ],
        examples: this.analysisResults.loadTimeIssues.slice(0, 3),
      });
    }

    // 缓存策略建议
    if (this.analysisResults.cachingIssues.length > 0) {
      recommendations.push({
        category: "caching_optimization",
        priority: "medium",
        title: "优化资源缓存策略",
        issues: this.analysisResults.cachingIssues.length,
        totalImpact: this.analysisResults.cachingIssues.reduce(
          (sum, issue) => sum + issue.impact,
          0
        ),
        actions: [
          "为静态资源添加长期缓存",
          "配置适当的Cache-Control头",
          "添加ETag和Last-Modified头",
          "实施缓存版本控制",
        ],
        examples: this.analysisResults.cachingIssues.slice(0, 3),
      });
    }

    // 压缩优化建议
    if (this.analysisResults.compressionOpportunities.length > 0) {
      const totalSaving = this.analysisResults.compressionOpportunities.reduce(
        (sum, opp) => sum + opp.potentialSaving,
        0
      );
      recommendations.push({
        category: "compression_optimization",
        priority: "medium",
        title: "启用资源压缩",
        issues: this.analysisResults.compressionOpportunities.length,
        totalSaving: totalSaving,
        actions: [
          "启用gzip/brotli压缩",
          "配置压缩算法优先级",
          "优化压缩级别设置",
          "为不同资源类型配置压缩策略",
        ],
        examples: this.analysisResults.compressionOpportunities.slice(0, 3),
      });
    }

    this.analysisResults.recommendations = recommendations;
    return recommendations;
  }

  /**
   * 执行完整的资源分析
   * @param {Array} harEntries - HAR文件条目
   */
  async analyze(harEntries) {
    // 执行各项分析
    this.analyzeResourceSizeIssues(harEntries);
    this.analyzeLoadTimeIssues(harEntries);
    this.analyzeCachingIssues(harEntries);
    this.analyzeCompressionOpportunities(harEntries);
    this.detectDuplicateResources(harEntries);

    // 生成建议
    this.generateResourceRecommendations();

    return this.analysisResults;
  }

  /**
   * 获取分析结果
   */
  getResults() {
    return this.analysisResults;
  }

  /**
   * 获取资源类型
   */
  getResourceType(entry) {
    const mimeType = entry.response?.content?.mimeType || "";
    const url = entry.request?.url || "";

    if (mimeType.includes("text/html") || url.includes(".html")) return "document";
    if (mimeType.includes("text/css") || url.includes(".css")) return "stylesheet";
    if (mimeType.includes("javascript") || url.includes(".js")) return "script";
    if (mimeType.includes("font")) return "font";
    if (mimeType.includes("image")) return "image";
    if (mimeType.includes("video") || mimeType.includes("audio")) return "media";
    return "other";
  }

  /**
   * 获取HTTP头
   */
  getHeader(headers, name) {
    if (!Array.isArray(headers) || !name) {
      return null;
    }

    const header = headers.find(
      (h) => h?.name && typeof h.name === "string" && h.name.toLowerCase() === name.toLowerCase()
    );
    return header ? header.value : null;
  }

  /**
   * 判断内容是否可压缩
   */
  isCompressibleContent(contentType) {
    if (!contentType || typeof contentType !== "string") {
      return false;
    }

    const compressibleTypes = [
      "text/html",
      "text/css",
      "text/javascript",
      "application/javascript",
      "application/json",
      "application/xml",
      "text/xml",
      "text/plain",
      "application/x-javascript",
      "text/x-javascript",
    ];

    return (
      compressibleTypes.some((type) => contentType.includes(type)) ||
      contentType.startsWith("text/")
    );
  }

  /**
   * 计算预期加载时间（基于文件大小的简单估算）
   */
  calculateExpectedLoadTime(size) {
    // 假设平均网速为1MB/s
    const avgSpeedBytesPerMs = 1024; // 1KB/ms
    return Math.max(size / avgSpeedBytesPerMs, 50); // 最少50ms
  }

  /**
   * 计算加载时间严重程度
   */
  calculateLoadTimeSeverity(loadTime, threshold) {
    const ratio = loadTime / threshold;
    if (ratio >= 5) return "critical";
    if (ratio >= 3) return "high";
    if (ratio >= 2) return "medium";
    return "low";
  }

  /**
   * 分析Cache-Control头
   */
  analyzeCacheControl(cacheControl, resourceType) {
    const issues = [];
    const recommendation = {
      priority: "low",
      action: "优化缓存策略",
      description: "调整Cache-Control设置以获得更好的缓存效果",
      implementation: [],
    };

    if (!cacheControl || typeof cacheControl !== "string") {
      return { issues, recommendation };
    }

    // 检查是否禁用了缓存
    if (cacheControl.includes("no-cache") || cacheControl.includes("no-store")) {
      if (["stylesheet", "script", "font", "image"].includes(resourceType)) {
        issues.push("静态资源不应禁用缓存");
        recommendation.implementation.push("为静态资源启用长期缓存");
      }
    }

    // 检查max-age设置
    const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
    if (maxAgeMatch) {
      const maxAge = parseInt(maxAgeMatch[1], 10);
      if (["stylesheet", "script", "font"].includes(resourceType) && maxAge < 86400) {
        issues.push("静态资源缓存时间过短");
        recommendation.implementation.push("为静态资源设置更长的缓存时间");
      }
    }

    return { issues, recommendation };
  }

  /**
   * 估算压缩节省空间
   */
  estimateCompressionSaving(contentType, size) {
    // 不同类型的估算压缩率
    const compressionRates = {
      "text/html": 0.7,
      "text/css": 0.6,
      "application/javascript": 0.65,
      "application/json": 0.75,
      "text/plain": 0.6,
    };

    let rate = 0.6; // 默认压缩率
    for (const [type, compressionRate] of Object.entries(compressionRates)) {
      if (contentType.includes(type)) {
        rate = compressionRate;
        break;
      }
    }

    return Math.floor(size * rate);
  }

  /**
   * 计算大小影响
   */
  calculateSizeImpact(size) {
    // 大文件的影响与大小成正比，但有上限
    return Math.min(size / 1024, 2000); // 按KB计算，最大2000
  }

  /**
   * 计算压缩影响
   */
  calculateCompressionImpact(size, compressionRatio) {
    // 压缩影响基于文件大小和压缩效率
    const wastedBytes = size * (compressionRatio - 0.3); // 假设理想压缩率为30%
    return Math.max(0, Math.min(wastedBytes / 1024, 1000));
  }

  /**
   * 计算加载时间影响
   */
  calculateLoadTimeImpact(loadTime) {
    return Math.min(loadTime * 0.8, 1500); // 加载时间影响有衰减
  }

  /**
   * 计算失败影响
   */
  calculateFailureImpact(resourceType) {
    // 不同资源类型失败的影响不同
    const impactMap = {
      document: 1000,
      stylesheet: 800,
      script: 700,
      font: 400,
      image: 200,
      other: 100,
    };
    return impactMap[resourceType] || 100;
  }

  /**
   * 计算缓存影响
   */
  calculateCacheImpact(entry) {
    const size = entry.response?.content?.size || 0;
    const loadTime = entry.time || 0;
    // 缓存影响基于资源大小和加载时间
    return Math.min(size / 1024 + loadTime * 0.5, 500);
  }

  /**
   * 计算重复资源影响
   */
  calculateDuplicateImpact(count, totalTime) {
    // 重复请求的影响与次数和总时间相关
    return Math.min((count - 1) * totalTime * 0.8, 1000);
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
   * 生成大小优化建议
   */
  generateSizeRecommendation(entry, contentSize, transferSize) {
    const resourceType = this.getResourceType(entry);
    const compressionRatio = contentSize > 0 ? transferSize / contentSize : 1;

    return {
      priority: contentSize > 5242880 ? "critical" : "high", // 5MB
      action: "优化资源大小",
      description: `${resourceType}文件过大: ${this.formatFileSize(contentSize)}`,
      implementation: this.getSizeOptimizationMethods(resourceType, compressionRatio),
    };
  }

  /**
   * 获取大小优化方法
   */
  getSizeOptimizationMethods(resourceType, compressionRatio) {
    const methods = [];

    switch (resourceType) {
      case "image":
        methods.push("优化图片格式(WebP, AVIF)", "压缩图片质量", "使用响应式图片");
        break;
      case "script":
        methods.push("代码分割和懒加载", "移除未使用的代码", "压缩和混淆");
        break;
      case "stylesheet":
        methods.push("移除未使用的CSS", "CSS压缩", "拆分关键和非关键CSS");
        break;
      default:
        methods.push("启用压缩", "优化内容结构", "移除冗余数据");
    }

    if (compressionRatio > 0.8) {
      methods.unshift("启用gzip/brotli压缩");
    }

    return methods;
  }

  /**
   * 生成压缩建议
   */
  generateCompressionRecommendation(_entry, compressionRatio) {
    return {
      priority: "medium",
      action: "改善压缩效果",
      description: `压缩率仅${Math.round((1 - compressionRatio) * 100)}%，可以进一步优化`,
      implementation: [
        "检查压缩配置",
        "升级到更好的压缩算法",
        "调整压缩级别",
        "预处理内容以提高压缩率",
      ],
    };
  }

  /**
   * 生成加载时间建议
   */
  generateLoadTimeRecommendation(_entry, loadTime, efficiency) {
    const methods = ["使用CDN加速", "优化服务器性能"];

    if (efficiency < 0.5) {
      methods.unshift("检查网络连接质量");
    }

    return {
      priority: loadTime > 2000 ? "high" : "medium",
      action: "优化加载时间",
      description: `资源加载时间${loadTime}ms，效率${Math.round(efficiency * 100)}%`,
      implementation: methods,
    };
  }

  /**
   * 生成失败处理建议
   */
  generateFailureRecommendation(_entry, status) {
    return {
      priority: status >= 500 ? "high" : "medium",
      action: "修复资源加载失败",
      description: `资源返回${status}状态码`,
      implementation: [
        "检查资源URL是否正确",
        "验证服务器配置",
        "添加错误处理和降级方案",
        "监控资源可用性",
      ],
    };
  }

  /**
   * 生成缓存头建议
   */
  generateCacheHeaderRecommendation(_entry, resourceType) {
    const cacheSettings = this.getRecommendedCacheSettings(resourceType);

    return {
      priority: "medium",
      action: "添加缓存头",
      description: `${resourceType}资源缺少缓存配置`,
      implementation: [
        `设置Cache-Control: ${cacheSettings.cacheControl}`,
        "添加ETag头支持条件请求",
        "配置Last-Modified头",
        "实施缓存版本控制策略",
      ],
    };
  }

  /**
   * 获取推荐的缓存设置
   */
  getRecommendedCacheSettings(resourceType) {
    const settings = {
      stylesheet: { cacheControl: "public, max-age=31536000" }, // 1年
      script: { cacheControl: "public, max-age=31536000" }, // 1年
      font: { cacheControl: "public, max-age=31536000" }, // 1年
      image: { cacheControl: "public, max-age=2592000" }, // 30天
      document: { cacheControl: "public, max-age=3600" }, // 1小时
      other: { cacheControl: "public, max-age=86400" }, // 1天
    };

    return settings[resourceType] || settings.other;
  }

  /**
   * 生成压缩机会建议
   */
  generateCompressionOpportunityRecommendation(_contentType, saving) {
    return {
      priority: saving > 50000 ? "high" : "medium",
      action: "启用压缩",
      description: `可节省${this.formatFileSize(saving)}传输量`,
      implementation: [
        "在服务器启用gzip压缩",
        "配置brotli压缩支持",
        "为不同内容类型优化压缩设置",
        "监控压缩效果",
      ],
    };
  }

  /**
   * 生成重复资源建议
   */
  generateDuplicateRecommendation(_url, count) {
    return {
      priority: count > 3 ? "high" : "medium",
      action: "消除重复请求",
      description: `资源被请求${count}次`,
      implementation: [
        "检查代码中的重复引用",
        "实施资源去重机制",
        "优化模块加载逻辑",
        "使用缓存避免重复请求",
      ],
    };
  }
}

export default ResourceAnalyzer;
