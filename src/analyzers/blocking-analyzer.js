/**
 * 阻塞问题分析器
 * 专门分析JavaScript执行阻塞、CSS渲染阻塞和第三方脚本影响
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * 阻塞问题分析器类
 */
export class BlockingAnalyzer {
  constructor(config = null) {
    this.config = config || this.loadDefaultConfig();
    this.analysisResults = {
      javascriptBlocking: [],
      cssBlocking: [],
      thirdPartyImpact: [],
      criticalPathBlocking: [],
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
          blockingDelay: 50,
          longTask: 50,
          criticalResourceDelay: 100,
        },
      },
      resourceTypes: {
        critical: ["document", "stylesheet", "script"],
      },
    };
  }

  /**
   * 分析JavaScript执行阻塞
   * @param {Array} harEntries - HAR文件条目
   * @param {Array} timelineEvents - Timeline事件
   */
  analyzeJavaScriptBlocking(harEntries, timelineEvents = []) {
    const jsBlocking = [];
    const blockingThreshold = this.config.thresholds.performance.blockingDelay;

    // 分析HAR中的JavaScript资源
    const scriptEntries = harEntries.filter((entry) => this.isJavaScriptResource(entry));

    // 检测同步脚本阻塞
    scriptEntries.forEach((entry, _index) => {
      const loadTime = entry.time || 0;
      const isAsync = this.hasAsyncAttribute(entry);
      const isDefer = this.hasDeferAttribute(entry);

      if (!isAsync && !isDefer && loadTime > blockingThreshold) {
        jsBlocking.push({
          type: "synchronous_script_blocking",
          severity: this.calculateSeverity(loadTime, blockingThreshold),
          url: entry.request.url,
          loadTime: loadTime,
          blockingTime: loadTime,
          position: this.getScriptPosition(entry),
          impact: this.calculateBlockingImpact(loadTime),
          recommendation: this.generateJSBlockingRecommendation(entry, loadTime),
        });
      }
    });

    // 分析Timeline中的长任务
    if (timelineEvents.length > 0) {
      const longTasks = this.extractLongTasks(timelineEvents);
      longTasks.forEach((task) => {
        if (task.category === "script" || task.name.includes("Script")) {
          jsBlocking.push({
            type: "long_javascript_task",
            severity: this.calculateSeverity(
              task.duration,
              this.config.thresholds.performance.longTask
            ),
            duration: task.duration,
            blockingTime: Math.max(0, task.duration - this.config.thresholds.performance.longTask),
            taskName: task.name,
            timestamp: task.timestamp,
            impact: this.calculateBlockingImpact(task.duration),
            recommendation: this.generateLongTaskRecommendation(task),
          });
        }
      });
    }

    // 检测脚本依赖链阻塞
    const dependencyBlocking = this.analyzeDependencyChainBlocking(scriptEntries);
    jsBlocking.push(...dependencyBlocking);

    this.analysisResults.javascriptBlocking = jsBlocking;
    return jsBlocking;
  }

  /**
   * 分析CSS渲染阻塞
   * @param {Array} harEntries - HAR文件条目
   */
  analyzeCSSBlocking(harEntries) {
    const cssBlocking = [];
    const blockingThreshold = this.config.thresholds.performance.blockingDelay;

    // 获取CSS资源
    const cssEntries = harEntries.filter((entry) => this.isCSSResource(entry));

    cssEntries.forEach((entry) => {
      const loadTime = entry.time || 0;
      const size = entry.response?.content?.size || 0;
      const isInline = entry.request.url.startsWith("data:");

      // 检测CSS阻塞渲染
      if (loadTime > blockingThreshold && !isInline) {
        cssBlocking.push({
          type: "css_render_blocking",
          severity: this.calculateSeverity(loadTime, blockingThreshold),
          url: entry.request.url,
          loadTime: loadTime,
          size: size,
          blockingTime: loadTime,
          isExternal: !this.isSameDomain(entry.request.url),
          impact: this.calculateBlockingImpact(loadTime),
          recommendation: this.generateCSSBlockingRecommendation(entry, loadTime, size),
        });
      }

      // 检测大CSS文件
      if (size > 100000) {
        // 100KB
        cssBlocking.push({
          type: "large_css_file",
          severity: this.calculateSeverity(size, 100000),
          url: entry.request.url,
          size: size,
          loadTime: loadTime,
          impact: this.calculateSizeImpact(size),
          recommendation: {
            priority: "medium",
            action: "拆分CSS文件",
            description: `CSS文件过大(${this.formatFileSize(size)})，建议拆分为多个文件或移除未使用的样式`,
            implementation: ["使用CSS代码分割工具", "移除未使用的CSS规则", "将非关键CSS延迟加载"],
          },
        });
      }
    });

    // 检测CSS导入链
    const importChainBlocking = this.analyzeCSSImportChain(cssEntries);
    cssBlocking.push(...importChainBlocking);

    this.analysisResults.cssBlocking = cssBlocking;
    return cssBlocking;
  }

  /**
   * 分析第三方脚本影响
   * @param {Array} harEntries - HAR文件条目
   */
  analyzeThirdPartyImpact(harEntries) {
    const thirdPartyImpact = [];

    // 识别第三方资源
    const thirdPartyEntries = harEntries.filter((entry) => this.isThirdPartyResource(entry));

    // 按域名分组分析
    const domainGroups = this.groupByDomain(thirdPartyEntries);

    Object.entries(domainGroups).forEach(([domain, entries]) => {
      const totalLoadTime = entries.reduce((sum, entry) => sum + (entry.time || 0), 0);
      const totalSize = entries.reduce(
        (sum, entry) => sum + (entry.response?.content?.size || 0),
        0
      );
      const scriptEntries = entries.filter((entry) => this.isJavaScriptResource(entry));

      if (totalLoadTime > 500 || scriptEntries.length > 0) {
        // 第三方域名总加载时间超过500ms或包含脚本
        thirdPartyImpact.push({
          type: "third_party_blocking",
          severity: this.calculateSeverity(totalLoadTime, 500),
          domain: domain,
          resourceCount: entries.length,
          scriptCount: scriptEntries.length,
          totalLoadTime: totalLoadTime,
          totalSize: totalSize,
          impact: this.calculateBlockingImpact(totalLoadTime),
          resources: entries.map((entry) => ({
            url: entry.request.url,
            type: this.getResourceType(entry),
            loadTime: entry.time || 0,
            size: entry.response?.content?.size || 0,
          })),
          recommendation: this.generateThirdPartyRecommendation(domain, entries, totalLoadTime),
        });
      }
    });

    this.analysisResults.thirdPartyImpact = thirdPartyImpact;
    return thirdPartyImpact;
  }

  /**
   * 分析关键路径阻塞
   * @param {Array} harEntries - HAR文件条目
   */
  analyzeCriticalPathBlocking(harEntries) {
    const criticalBlocking = [];
    const criticalThreshold = this.config.thresholds.performance.criticalResourceDelay;

    // 获取关键资源
    const criticalEntries = harEntries.filter((entry) =>
      this.config.resourceTypes.critical.includes(this.getResourceType(entry))
    );

    // 分析关键资源加载顺序
    const sortedCritical = criticalEntries.sort(
      (a, b) => new Date(a.startedDateTime).getTime() - new Date(b.startedDateTime).getTime()
    );

    for (let i = 0; i < sortedCritical.length - 1; i++) {
      const current = sortedCritical[i];
      const next = sortedCritical[i + 1];

      const currentEndTime = new Date(current.startedDateTime).getTime() + (current.time || 0);
      const nextStartTime = new Date(next.startedDateTime).getTime();
      const gap = nextStartTime - currentEndTime;

      if (gap > criticalThreshold) {
        criticalBlocking.push({
          type: "critical_path_delay",
          severity: this.calculateSeverity(gap, criticalThreshold),
          currentResource: current.request.url,
          nextResource: next.request.url,
          delay: gap,
          impact: this.calculateBlockingImpact(gap),
          recommendation: this.generateCriticalPathRecommendation(current, next, gap),
        });
      }
    }

    this.analysisResults.criticalPathBlocking = criticalBlocking;
    return criticalBlocking;
  }

  /**
   * 生成阻塞问题解决建议
   */
  generateBlockingRecommendations() {
    const recommendations = [];

    // JavaScript阻塞建议
    if (this.analysisResults.javascriptBlocking.length > 0) {
      recommendations.push({
        category: "javascript_optimization",
        priority: "high",
        title: "优化JavaScript加载和执行",
        issues: this.analysisResults.javascriptBlocking.length,
        totalImpact: this.analysisResults.javascriptBlocking.reduce(
          (sum, item) => sum + item.impact,
          0
        ),
        actions: [
          "将非关键JavaScript设置为async或defer",
          "拆分大的JavaScript文件",
          "使用代码分割和懒加载",
          "优化长任务，使用时间切片技术",
        ],
        examples: this.analysisResults.javascriptBlocking.slice(0, 3),
      });
    }

    // CSS阻塞建议
    if (this.analysisResults.cssBlocking.length > 0) {
      recommendations.push({
        category: "css_optimization",
        priority: "high",
        title: "优化CSS渲染阻塞",
        issues: this.analysisResults.cssBlocking.length,
        totalImpact: this.analysisResults.cssBlocking.reduce((sum, item) => sum + item.impact, 0),
        actions: [
          "内联关键CSS到HTML头部",
          "延迟加载非关键CSS",
          "拆分大的CSS文件",
          "移除未使用的CSS规则",
        ],
        examples: this.analysisResults.cssBlocking.slice(0, 3),
      });
    }

    // 第三方脚本建议
    if (this.analysisResults.thirdPartyImpact.length > 0) {
      recommendations.push({
        category: "third_party_optimization",
        priority: "medium",
        title: "优化第三方脚本影响",
        issues: this.analysisResults.thirdPartyImpact.length,
        totalImpact: this.analysisResults.thirdPartyImpact.reduce(
          (sum, item) => sum + item.impact,
          0
        ),
        actions: [
          "延迟加载非关键第三方脚本",
          "使用资源提示(dns-prefetch, preconnect)",
          "考虑自托管关键第三方资源",
          "定期审查第三方脚本的必要性",
        ],
        examples: this.analysisResults.thirdPartyImpact.slice(0, 3),
      });
    }

    this.analysisResults.recommendations = recommendations;
    return recommendations;
  }

  /**
   * 执行完整的阻塞分析
   * @param {Array} harEntries - HAR文件条目
   * @param {Array} timelineEvents - Timeline事件（可选）
   */
  async analyze(harEntries, timelineEvents = []) {
    // 执行各项分析
    this.analyzeJavaScriptBlocking(harEntries, timelineEvents);
    this.analyzeCSSBlocking(harEntries);
    this.analyzeThirdPartyImpact(harEntries);
    this.analyzeCriticalPathBlocking(harEntries);

    // 生成建议
    this.generateBlockingRecommendations();

    return this.analysisResults;
  }

  /**
   * 获取分析结果
   */
  getResults() {
    return this.analysisResults;
  }

  /**
   * 判断是否为JavaScript资源
   */
  isJavaScriptResource(entry) {
    const mimeType = entry.response?.content?.mimeType || "";
    const url = entry.request?.url || "";
    return mimeType.includes("javascript") || url.includes(".js");
  }

  /**
   * 判断是否为CSS资源
   */
  isCSSResource(entry) {
    const mimeType = entry.response?.content?.mimeType || "";
    const url = entry.request?.url || "";
    return mimeType.includes("text/css") || url.includes(".css");
  }

  /**
   * 判断是否为第三方资源
   */
  isThirdPartyResource(entry) {
    const url = entry.request?.url || "";
    const hostname = new URL(url).hostname;
    // 简单判断：不是当前域名的资源
    return !hostname.includes("localhost") && !hostname.includes("127.0.0.1");
  }

  /**
   * 检查脚本是否有async属性
   */
  hasAsyncAttribute(entry) {
    // 从URL或其他信息推断，实际实现可能需要更多上下文
    return entry.request?.url?.includes("async=true") || false;
  }

  /**
   * 检查脚本是否有defer属性
   */
  hasDeferAttribute(entry) {
    // 从URL或其他信息推断，实际实现可能需要更多上下文
    return entry.request?.url?.includes("defer=true") || false;
  }

  /**
   * 获取脚本在页面中的位置
   */
  getScriptPosition(entry) {
    // 根据加载时间推断位置
    const startTime = new Date(entry.startedDateTime).getTime();
    if (startTime < 1000) return "head";
    return "body";
  }

  /**
   * 提取长任务
   */
  extractLongTasks(timelineEvents) {
    const longTaskThreshold = this.config.thresholds.performance.longTask;
    return timelineEvents
      .filter(
        (event) =>
          (event.name === "Task" || event.name === "RunTask") &&
          event.dur &&
          event.dur / 1000 > longTaskThreshold
      )
      .map((event) => ({
        name: event.name,
        duration: event.dur / 1000,
        timestamp: event.ts || event.startTime || 0,
        category: event.cat || "unknown",
      }));
  }

  /**
   * 分析依赖链阻塞
   */
  analyzeDependencyChainBlocking(scriptEntries) {
    const blocking = [];
    // 简化实现：检测连续的同步脚本
    for (let i = 0; i < scriptEntries.length - 1; i++) {
      const current = scriptEntries[i];
      const next = scriptEntries[i + 1];

      if (!this.hasAsyncAttribute(current) && !this.hasAsyncAttribute(next)) {
        const delay =
          new Date(next.startedDateTime).getTime() -
          (new Date(current.startedDateTime).getTime() + (current.time || 0));

        if (delay < 100) {
          // 依赖关系紧密
          blocking.push({
            type: "script_dependency_blocking",
            severity: "medium",
            currentScript: current.request.url,
            nextScript: next.request.url,
            impact: (current.time || 0) + (next.time || 0),
            recommendation: {
              priority: "medium",
              action: "优化脚本依赖",
              description: "检测到脚本依赖链，考虑合并或异步加载",
              implementation: ["合并相关脚本", "使用模块化加载", "添加async/defer属性"],
            },
          });
        }
      }
    }
    return blocking;
  }

  /**
   * 分析CSS导入链
   */
  analyzeCSSImportChain(cssEntries) {
    const blocking = [];
    // 检测可能的@import导致的阻塞
    cssEntries.forEach((entry) => {
      if (entry.time > 200) {
        // 加载时间较长的CSS可能包含@import
        blocking.push({
          type: "css_import_chain",
          severity: "low",
          url: entry.request.url,
          loadTime: entry.time,
          impact: entry.time * 0.5, // 估算影响
          recommendation: {
            priority: "low",
            action: "避免CSS @import",
            description: "CSS文件可能包含@import，建议直接链接所有CSS文件",
            implementation: ["将@import改为<link>标签", "合并CSS文件"],
          },
        });
      }
    });
    return blocking;
  }

  /**
   * 按域名分组
   */
  groupByDomain(entries) {
    const groups = {};
    entries.forEach((entry) => {
      const hostname = new URL(entry.request.url).hostname;
      if (!groups[hostname]) {
        groups[hostname] = [];
      }
      groups[hostname].push(entry);
    });
    return groups;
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
    return "other";
  }

  /**
   * 计算严重程度
   */
  calculateSeverity(value, threshold) {
    const ratio = value / threshold;
    if (ratio >= 5) return "critical";
    if (ratio >= 3) return "high";
    if (ratio >= 2) return "medium";
    return "low";
  }

  /**
   * 计算阻塞影响
   */
  calculateBlockingImpact(blockingTime) {
    // 阻塞问题的影响通常比普通延迟更严重
    return Math.min(blockingTime * 1.5, 2000);
  }

  /**
   * 计算大小影响
   */
  calculateSizeImpact(size) {
    return Math.min(size / 1024, 1000); // 按KB计算，最大1000
  }

  /**
   * 判断是否为同域名
   */
  isSameDomain(url) {
    try {
      const hostname = new URL(url).hostname;
      return hostname.includes("localhost") || hostname.includes("127.0.0.1");
    } catch {
      return false;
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
   * 生成JavaScript阻塞建议
   */
  generateJSBlockingRecommendation(_entry, loadTime) {
    return {
      priority: loadTime > 500 ? "high" : "medium",
      action: "优化JavaScript加载",
      description: `脚本阻塞渲染${loadTime}ms，建议异步加载`,
      implementation: ["添加async或defer属性", "将非关键脚本移到页面底部", "考虑代码分割和懒加载"],
    };
  }

  /**
   * 生成长任务建议
   */
  generateLongTaskRecommendation(task) {
    return {
      priority: task.duration > 200 ? "high" : "medium",
      action: "优化长任务",
      description: `任务执行时间${task.duration}ms，建议拆分`,
      implementation: ["使用时间切片技术", "将计算密集型任务移到Web Worker", "优化算法复杂度"],
    };
  }

  /**
   * 生成CSS阻塞建议
   */
  generateCSSBlockingRecommendation(_entry, loadTime, size) {
    return {
      priority: loadTime > 300 ? "high" : "medium",
      action: "优化CSS渲染阻塞",
      description: `CSS阻塞渲染${loadTime}ms，文件大小${this.formatFileSize(size)}`,
      implementation: ["内联关键CSS", "延迟加载非关键CSS", "压缩CSS文件", "移除未使用的样式"],
    };
  }

  /**
   * 生成第三方脚本建议
   */
  generateThirdPartyRecommendation(domain, _entries, totalLoadTime) {
    return {
      priority: totalLoadTime > 1000 ? "high" : "medium",
      action: "优化第三方资源",
      description: `第三方域名${domain}总加载时间${totalLoadTime}ms`,
      implementation: [
        "延迟加载非关键第三方脚本",
        "使用dns-prefetch预解析域名",
        "考虑自托管关键资源",
        "定期审查第三方脚本必要性",
      ],
    };
  }

  /**
   * 生成关键路径建议
   */
  generateCriticalPathRecommendation(_current, _next, gap) {
    return {
      priority: gap > 200 ? "high" : "medium",
      action: "优化关键资源加载顺序",
      description: `关键资源间隔${gap}ms，可能存在依赖阻塞`,
      implementation: [
        "并行加载独立资源",
        "使用资源提示预加载",
        "优化资源依赖关系",
        "考虑内联关键资源",
      ],
    };
  }
}

export default BlockingAnalyzer;
