/**
 * 时序问题分析器
 * 专门分析关键渲染路径时序、资源加载时序优化、用户交互响应时间
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * 时序问题分析器类
 */
export class TimingAnalyzer {
  constructor(config = null) {
    this.config = config || this.loadDefaultConfig();
    this.analysisResults = {
      criticalPathTiming: [],
      resourceLoadTiming: [],
      interactionTiming: [],
      parallelizationOpportunities: [],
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
          slowDomContentLoaded: 2000,
          slowPageLoad: 3000,
          slowInteraction: 100,
        },
        coreWebVitals: {
          fcp: { good: 1800, needsImprovement: 3000 },
          lcp: { good: 2500, needsImprovement: 4000 },
          fid: { good: 100, needsImprovement: 300 },
        },
      },
      resourceTypes: {
        critical: ["document", "stylesheet", "script"],
      },
    };
  }

  /**
   * 分析关键渲染路径时序
   * @param {Array} harEntries - HAR文件条目
   * @param {Object} pageTimings - 页面时序数据
   */
  analyzeCriticalPathTiming(harEntries, pageTimings = {}) {
    const criticalPathIssues = [];
    const domContentLoadedTime = pageTimings.onContentLoad || 0;
    const pageLoadTime = pageTimings.onLoad || 0;

    // 分析DOM加载时序
    if (domContentLoadedTime > this.config.thresholds.performance.slowDomContentLoaded) {
      criticalPathIssues.push({
        type: "slow_dom_content_loaded",
        severity: this.calculateTimingSeverity(
          domContentLoadedTime,
          this.config.thresholds.performance.slowDomContentLoaded
        ),
        timing: domContentLoadedTime,
        threshold: this.config.thresholds.performance.slowDomContentLoaded,
        impact: this.calculateTimingImpact(domContentLoadedTime),
        recommendation: this.generateDOMTimingRecommendation(domContentLoadedTime),
      });
    }

    // 分析页面加载时序
    if (pageLoadTime > this.config.thresholds.performance.slowPageLoad) {
      criticalPathIssues.push({
        type: "slow_page_load",
        severity: this.calculateTimingSeverity(
          pageLoadTime,
          this.config.thresholds.performance.slowPageLoad
        ),
        timing: pageLoadTime,
        threshold: this.config.thresholds.performance.slowPageLoad,
        impact: this.calculateTimingImpact(pageLoadTime),
        recommendation: this.generatePageLoadRecommendation(pageLoadTime),
      });
    }

    // 分析关键资源加载时序
    const criticalResources = this.getCriticalResources(harEntries);
    const criticalPathAnalysis = this.analyzeCriticalResourcePath(criticalResources);
    criticalPathIssues.push(...criticalPathAnalysis);

    this.analysisResults.criticalPathTiming = criticalPathIssues;
    return criticalPathIssues;
  }

  /**
   * 分析资源加载时序优化
   * @param {Array} harEntries - HAR文件条目
   */
  analyzeResourceLoadTiming(harEntries) {
    const timingIssues = [];

    // 按时间排序资源
    const sortedEntries = harEntries.sort(
      (a, b) => new Date(a.startedDateTime).getTime() - new Date(b.startedDateTime).getTime()
    );

    // 分析资源加载瀑布流
    const waterfallAnalysis = this.analyzeLoadingWaterfall(sortedEntries);
    timingIssues.push(...waterfallAnalysis);

    // 分析资源依赖关系
    const dependencyAnalysis = this.analyzeResourceDependencies(sortedEntries);
    timingIssues.push(...dependencyAnalysis);

    // 分析加载阶段分布
    const phaseAnalysis = this.analyzeLoadingPhases(sortedEntries);
    timingIssues.push(...phaseAnalysis);

    this.analysisResults.resourceLoadTiming = timingIssues;
    return timingIssues;
  }

  /**
   * 分析用户交互响应时间
   * @param {Array} timelineEvents - Timeline事件
   * @param {Object} coreWebVitals - Core Web Vitals数据
   */
  analyzeInteractionTiming(timelineEvents = [], coreWebVitals = {}) {
    const interactionIssues = [];

    // 分析First Input Delay
    if (
      coreWebVitals.fid &&
      coreWebVitals.fid.value > this.config.thresholds.coreWebVitals.fid.good
    ) {
      interactionIssues.push({
        type: "high_first_input_delay",
        severity: this.calculateFIDSeverity(coreWebVitals.fid.value),
        timing: coreWebVitals.fid.value,
        threshold: this.config.thresholds.coreWebVitals.fid.good,
        inputType: coreWebVitals.fid.inputType || "unknown",
        impact: this.calculateInteractionImpact(coreWebVitals.fid.value),
        recommendation: this.generateFIDRecommendation(coreWebVitals.fid.value),
      });
    }

    // 分析长任务对交互的影响
    const longTasks = this.extractLongTasks(timelineEvents);
    longTasks.forEach((task) => {
      if (task.duration > 50) {
        // 长任务阈值
        interactionIssues.push({
          type: "interaction_blocking_task",
          severity: this.calculateTaskSeverity(task.duration),
          taskName: task.name,
          duration: task.duration,
          blockingTime: Math.max(0, task.duration - 50),
          timestamp: task.timestamp,
          impact: this.calculateTaskImpact(task.duration),
          recommendation: this.generateTaskRecommendation(task),
        });
      }
    });

    // 分析事件处理延迟
    const eventAnalysis = this.analyzeEventHandlingDelays(timelineEvents);
    interactionIssues.push(...eventAnalysis);

    this.analysisResults.interactionTiming = interactionIssues;
    return interactionIssues;
  }

  /**
   * 识别并行化优化机会
   * @param {Array} harEntries - HAR文件条目
   */
  identifyParallelizationOpportunities(harEntries) {
    const opportunities = [];

    // 分析串行加载的独立资源
    const serialOpportunities = this.findSerialLoadingOpportunities(harEntries);
    opportunities.push(...serialOpportunities);

    // 分析预加载机会
    const preloadOpportunities = this.findPreloadOpportunities(harEntries);
    opportunities.push(...preloadOpportunities);

    // 分析资源提示机会
    const hintOpportunities = this.findResourceHintOpportunities(harEntries);
    opportunities.push(...hintOpportunities);

    this.analysisResults.parallelizationOpportunities = opportunities;
    return opportunities;
  }

  /**
   * 分析加载瀑布流
   */
  analyzeLoadingWaterfall(sortedEntries) {
    const issues = [];
    const timeSlots = this.createTimeSlots(sortedEntries);

    // 检测空闲时间段
    const idleSlots = timeSlots.filter((slot) => slot.concurrency === 0 && slot.duration > 100);
    idleSlots.forEach((slot) => {
      issues.push({
        type: "idle_time_gap",
        severity: "medium",
        startTime: slot.startTime,
        duration: slot.duration,
        impact: this.calculateIdleImpact(slot.duration),
        recommendation: {
          priority: "medium",
          action: "填补空闲时间",
          description: `检测到${slot.duration}ms的空闲时间`,
          implementation: ["预加载后续需要的资源", "并行加载独立资源", "优化资源依赖关系"],
        },
      });
    });

    // 检测过度并发
    const highConcurrencySlots = timeSlots.filter((slot) => slot.concurrency > 6);
    if (highConcurrencySlots.length > 0) {
      issues.push({
        type: "excessive_concurrency",
        severity: "low",
        maxConcurrency: Math.max(...highConcurrencySlots.map((s) => s.concurrency)),
        affectedDuration: highConcurrencySlots.reduce((sum, s) => sum + s.duration, 0),
        impact: this.calculateConcurrencyImpact(highConcurrencySlots.length),
        recommendation: {
          priority: "low",
          action: "控制并发数量",
          description: "过多的并发请求可能导致带宽竞争",
          implementation: ["实施请求队列管理", "优先加载关键资源", "分批加载非关键资源"],
        },
      });
    }

    return issues;
  }

  /**
   * 分析资源依赖关系
   */
  analyzeResourceDependencies(sortedEntries) {
    const issues = [];
    const dependencies = this.buildDependencyGraph(sortedEntries);

    // 检测依赖链过长
    const longChains = dependencies.filter((dep) => dep.chainLength > 3);
    longChains.forEach((chain) => {
      issues.push({
        type: "long_dependency_chain",
        severity: "medium",
        chainLength: chain.chainLength,
        totalDelay: chain.totalDelay,
        resources: chain.resources,
        impact: this.calculateDependencyImpact(chain.totalDelay),
        recommendation: {
          priority: "medium",
          action: "优化依赖链",
          description: `依赖链长度${chain.chainLength}，总延迟${chain.totalDelay}ms`,
          implementation: ["减少资源依赖层级", "合并相关资源", "使用资源预加载", "重构代码结构"],
        },
      });
    });

    return issues;
  }

  /**
   * 分析加载阶段分布
   */
  analyzeLoadingPhases(sortedEntries) {
    const issues = [];
    const phases = this.categorizeLoadingPhases(sortedEntries);

    // 检查各阶段的时间分布
    const totalTime = phases.total;
    const criticalPhaseRatio = phases.critical / totalTime;
    const nonCriticalPhaseRatio = phases.nonCritical / totalTime;

    if (criticalPhaseRatio < 0.3) {
      // 关键资源占比过低
      issues.push({
        type: "insufficient_critical_priority",
        severity: "medium",
        criticalRatio: criticalPhaseRatio,
        criticalTime: phases.critical,
        totalTime: totalTime,
        impact: this.calculatePhaseImpact(phases.critical),
        recommendation: {
          priority: "medium",
          action: "优先加载关键资源",
          description: `关键资源仅占总加载时间的${Math.round(criticalPhaseRatio * 100)}%`,
          implementation: [
            "提高关键资源加载优先级",
            "延迟非关键资源加载",
            "使用资源提示预加载关键资源",
          ],
        },
      });
    }

    if (nonCriticalPhaseRatio > 0.7) {
      // 非关键资源占比过高
      issues.push({
        type: "excessive_non_critical_load",
        severity: "low",
        nonCriticalRatio: nonCriticalPhaseRatio,
        nonCriticalTime: phases.nonCritical,
        totalTime: totalTime,
        impact: this.calculatePhaseImpact(phases.nonCritical * 0.5),
        recommendation: {
          priority: "low",
          action: "优化非关键资源加载",
          description: `非关键资源占总加载时间的${Math.round(nonCriticalPhaseRatio * 100)}%`,
          implementation: [
            "延迟加载非关键资源",
            "使用懒加载技术",
            "分批加载资源",
            "移除不必要的资源",
          ],
        },
      });
    }

    return issues;
  }

  /**
   * 生成时序优化建议
   */
  generateTimingRecommendations() {
    const recommendations = [];

    // 关键路径时序建议
    if (this.analysisResults.criticalPathTiming.length > 0) {
      recommendations.push({
        category: "critical_path_optimization",
        priority: "high",
        title: "优化关键渲染路径时序",
        issues: this.analysisResults.criticalPathTiming.length,
        totalImpact: this.analysisResults.criticalPathTiming.reduce(
          (sum, issue) => sum + issue.impact,
          0
        ),
        actions: [
          "优化关键资源加载顺序",
          "内联关键CSS和JavaScript",
          "使用资源预加载",
          "减少关键资源数量",
        ],
        examples: this.analysisResults.criticalPathTiming.slice(0, 3),
      });
    }

    // 资源加载时序建议
    if (this.analysisResults.resourceLoadTiming.length > 0) {
      recommendations.push({
        category: "resource_timing_optimization",
        priority: "medium",
        title: "优化资源加载时序",
        issues: this.analysisResults.resourceLoadTiming.length,
        totalImpact: this.analysisResults.resourceLoadTiming.reduce(
          (sum, issue) => sum + issue.impact,
          0
        ),
        actions: ["并行加载独立资源", "优化资源依赖关系", "使用资源提示", "实施智能预加载"],
        examples: this.analysisResults.resourceLoadTiming.slice(0, 3),
      });
    }

    // 交互响应时序建议
    if (this.analysisResults.interactionTiming.length > 0) {
      recommendations.push({
        category: "interaction_timing_optimization",
        priority: "high",
        title: "优化用户交互响应时间",
        issues: this.analysisResults.interactionTiming.length,
        totalImpact: this.analysisResults.interactionTiming.reduce(
          (sum, issue) => sum + issue.impact,
          0
        ),
        actions: ["拆分长任务", "优化事件处理器", "使用时间切片技术", "减少主线程阻塞"],
        examples: this.analysisResults.interactionTiming.slice(0, 3),
      });
    }

    // 并行化优化建议
    if (this.analysisResults.parallelizationOpportunities.length > 0) {
      recommendations.push({
        category: "parallelization_optimization",
        priority: "medium",
        title: "提升资源加载并行度",
        opportunities: this.analysisResults.parallelizationOpportunities.length,
        totalSaving: this.analysisResults.parallelizationOpportunities.reduce(
          (sum, opp) => sum + (opp.potentialSaving || 0),
          0
        ),
        actions: ["识别并行加载机会", "使用资源预加载", "优化资源依赖", "实施智能调度"],
        examples: this.analysisResults.parallelizationOpportunities.slice(0, 3),
      });
    }

    this.analysisResults.recommendations = recommendations;
    return recommendations;
  }

  /**
   * 执行完整的时序分析
   * @param {Array} harEntries - HAR文件条目
   * @param {Object} pageTimings - 页面时序数据
   * @param {Array} timelineEvents - Timeline事件
   * @param {Object} coreWebVitals - Core Web Vitals数据
   */
  async analyze(harEntries, pageTimings = {}, timelineEvents = [], coreWebVitals = {}) {
    // 执行各项分析
    this.analyzeCriticalPathTiming(harEntries, pageTimings);
    this.analyzeResourceLoadTiming(harEntries);
    this.analyzeInteractionTiming(timelineEvents, coreWebVitals);
    this.identifyParallelizationOpportunities(harEntries);

    // 生成建议
    this.generateTimingRecommendations();

    return this.analysisResults;
  }

  /**
   * 获取分析结果
   */
  getResults() {
    return this.analysisResults;
  }

  /**
   * 获取关键资源
   */
  getCriticalResources(harEntries) {
    return harEntries.filter((entry) => {
      const resourceType = this.getResourceType(entry);
      return this.config.resourceTypes.critical.includes(resourceType);
    });
  }

  /**
   * 分析关键资源路径
   */
  analyzeCriticalResourcePath(criticalResources) {
    const issues = [];

    for (let i = 0; i < criticalResources.length - 1; i++) {
      const current = criticalResources[i];
      const next = criticalResources[i + 1];

      const currentEndTime = new Date(current.startedDateTime).getTime() + (current.time || 0);
      const nextStartTime = new Date(next.startedDateTime).getTime();
      const gap = nextStartTime - currentEndTime;

      if (gap > 100) {
        // 关键资源间隔超过100ms
        issues.push({
          type: "critical_resource_gap",
          severity: this.calculateTimingSeverity(gap, 100),
          currentResource: current.request.url,
          nextResource: next.request.url,
          gap: gap,
          impact: this.calculateTimingImpact(gap),
          recommendation: {
            priority: gap > 300 ? "high" : "medium",
            action: "减少关键资源间隔",
            description: `关键资源间隔${gap}ms`,
            implementation: ["预加载后续关键资源", "并行加载独立资源", "优化资源依赖关系"],
          },
        });
      }
    }

    return issues;
  }

  /**
   * 提取长任务
   */
  extractLongTasks(timelineEvents) {
    return timelineEvents
      .filter(
        (event) =>
          (event.name === "Task" || event.name === "RunTask") && event.dur && event.dur / 1000 > 50
      )
      .map((event) => ({
        name: event.name,
        duration: event.dur / 1000,
        timestamp: event.ts || event.startTime || 0,
        category: event.cat || "unknown",
      }));
  }

  /**
   * 分析事件处理延迟
   */
  analyzeEventHandlingDelays(timelineEvents) {
    const issues = [];

    const eventTimingEvents = timelineEvents.filter((event) => event.name === "EventTiming");

    eventTimingEvents.forEach((event) => {
      const processingStart = event.args?.data?.processingStart || 0;
      const startTime = event.args?.data?.startTime || 0;
      const duration = event.args?.data?.duration || 0;
      const delay = processingStart - startTime;

      if (delay > 16) {
        // 超过一帧的延迟
        issues.push({
          type: "event_handling_delay",
          severity: this.calculateTimingSeverity(delay, 16),
          eventType: event.args?.data?.type || "unknown",
          delay: delay,
          duration: duration,
          impact: this.calculateInteractionImpact(delay),
          recommendation: {
            priority: delay > 50 ? "high" : "medium",
            action: "优化事件处理",
            description: `事件处理延迟${delay}ms`,
            implementation: ["优化事件处理器性能", "使用事件委托", "避免在事件处理器中执行重计算"],
          },
        });
      }
    });

    return issues;
  }

  /**
   * 查找串行加载机会
   */
  findSerialLoadingOpportunities(harEntries) {
    const opportunities = [];
    const independentResources = this.findIndependentResources(harEntries);

    for (let i = 0; i < independentResources.length - 1; i++) {
      const current = independentResources[i];
      const next = independentResources[i + 1];

      const currentEndTime = new Date(current.startedDateTime).getTime() + (current.time || 0);
      const nextStartTime = new Date(next.startedDateTime).getTime();

      if (nextStartTime >= currentEndTime) {
        // 串行加载
        opportunities.push({
          type: "serial_loading_opportunity",
          severity: "medium",
          currentResource: current.request.url,
          nextResource: next.request.url,
          potentialSaving: next.time || 0,
          impact: this.calculateTimingImpact(next.time || 0),
          recommendation: {
            priority: "medium",
            action: "并行加载独立资源",
            description: "检测到可以并行加载的独立资源",
            implementation: ["移除资源间的依赖关系", "使用异步加载", "优化资源加载顺序"],
          },
        });
      }
    }

    return opportunities;
  }

  /**
   * 查找预加载机会
   */
  findPreloadOpportunities(harEntries) {
    const opportunities = [];
    const criticalResources = this.getCriticalResources(harEntries);
    const firstRequestTime = Math.min(
      ...harEntries.map((entry) => new Date(entry.startedDateTime).getTime())
    );

    criticalResources.forEach((entry) => {
      const startTime = new Date(entry.startedDateTime).getTime();
      const delay = startTime - firstRequestTime;

      if (delay > 200) {
        // 延迟超过200ms的关键资源
        opportunities.push({
          type: "preload_opportunity",
          severity: "medium",
          resource: entry.request.url,
          resourceType: this.getResourceType(entry),
          delay: delay,
          potentialSaving: Math.min(delay, entry.time || 0),
          impact: this.calculateTimingImpact(delay),
          recommendation: {
            priority: "medium",
            action: "预加载关键资源",
            description: `关键资源延迟${delay}ms加载`,
            implementation: [
              `<link rel="preload" href="${entry.request.url}" as="${this.getPreloadAs(entry)}">`,
              "在HTML头部添加预加载提示",
              "使用JavaScript预加载API",
            ],
          },
        });
      }
    });

    return opportunities;
  }

  /**
   * 查找资源提示机会
   */
  findResourceHintOpportunities(harEntries) {
    const opportunities = [];
    const domains = new Set();

    // 收集所有外部域名
    harEntries.forEach((entry) => {
      try {
        const url = new URL(entry.request.url);
        if (!this.isSameDomain(url.hostname)) {
          domains.add(url.hostname);
        }
      } catch (_e) {
        // 忽略无效URL
      }
    });

    // 为每个外部域名建议DNS预解析
    domains.forEach((domain) => {
      const domainEntries = harEntries.filter((entry) => {
        try {
          return new URL(entry.request.url).hostname === domain;
        } catch (_e) {
          return false;
        }
      });

      if (domainEntries.length > 0) {
        const totalLoadTime = domainEntries.reduce((sum, entry) => sum + (entry.time || 0), 0);

        opportunities.push({
          type: "dns_prefetch_opportunity",
          severity: "low",
          domain: domain,
          resourceCount: domainEntries.length,
          totalLoadTime: totalLoadTime,
          potentialSaving: Math.min(totalLoadTime * 0.1, 100), // 估算10%的DNS解析时间节省
          impact: this.calculateTimingImpact(totalLoadTime * 0.1),
          recommendation: {
            priority: "low",
            action: "添加DNS预解析",
            description: `为外部域名${domain}添加DNS预解析`,
            implementation: [
              `<link rel="dns-prefetch" href="//${domain}">`,
              "在HTML头部添加DNS预解析提示",
              "考虑使用preconnect进行完整连接预热",
            ],
          },
        });
      }
    });

    return opportunities;
  }

  /**
   * 创建时间槽
   */
  createTimeSlots(sortedEntries) {
    const slots = [];
    const slotDuration = 100; // 100ms时间槽

    if (sortedEntries.length === 0) return slots;

    const startTime = new Date(sortedEntries[0].startedDateTime).getTime();
    const endTime = Math.max(
      ...sortedEntries.map((entry) => new Date(entry.startedDateTime).getTime() + (entry.time || 0))
    );

    for (let time = startTime; time < endTime; time += slotDuration) {
      const concurrentRequests = sortedEntries.filter((entry) => {
        const entryStart = new Date(entry.startedDateTime).getTime();
        const entryEnd = entryStart + (entry.time || 0);
        return entryStart < time + slotDuration && entryEnd > time;
      });

      slots.push({
        startTime: time,
        duration: slotDuration,
        concurrency: concurrentRequests.length,
      });
    }

    return slots;
  }

  /**
   * 构建依赖图
   */
  buildDependencyGraph(sortedEntries) {
    const dependencies = [];
    // 简化实现：基于加载顺序推断依赖关系

    const criticalResources = this.getCriticalResources(sortedEntries);
    let currentChain = [];
    let chainDelay = 0;

    for (let i = 0; i < criticalResources.length; i++) {
      const current = criticalResources[i];
      currentChain.push(current.request.url);
      chainDelay += current.time || 0;

      // 检查是否为链的结束
      if (
        i === criticalResources.length - 1 ||
        new Date(criticalResources[i + 1].startedDateTime).getTime() >
          new Date(current.startedDateTime).getTime() + (current.time || 0) + 100
      ) {
        if (currentChain.length > 1) {
          dependencies.push({
            chainLength: currentChain.length,
            totalDelay: chainDelay,
            resources: [...currentChain],
          });
        }

        currentChain = [];
        chainDelay = 0;
      }
    }

    return dependencies;
  }

  /**
   * 分类加载阶段
   */
  categorizeLoadingPhases(sortedEntries) {
    const critical = this.getCriticalResources(sortedEntries);
    const nonCritical = sortedEntries.filter((entry) => !critical.includes(entry));

    const criticalTime = critical.reduce((sum, entry) => sum + (entry.time || 0), 0);
    const nonCriticalTime = nonCritical.reduce((sum, entry) => sum + (entry.time || 0), 0);
    const totalTime = criticalTime + nonCriticalTime;

    return {
      critical: criticalTime,
      nonCritical: nonCriticalTime,
      total: totalTime,
    };
  }

  /**
   * 查找独立资源
   */
  findIndependentResources(harEntries) {
    // 简化实现：假设同类型的资源是独立的
    const resourcesByType = {};

    harEntries.forEach((entry) => {
      const type = this.getResourceType(entry);
      if (!resourcesByType[type]) {
        resourcesByType[type] = [];
      }
      resourcesByType[type].push(entry);
    });

    // 返回每种类型中的多个资源（可能独立）
    const independent = [];
    Object.values(resourcesByType).forEach((resources) => {
      if (resources.length > 1) {
        independent.push(...resources);
      }
    });

    return independent;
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
   * 获取预加载as属性
   */
  getPreloadAs(entry) {
    const type = this.getResourceType(entry);
    const typeMap = {
      script: "script",
      stylesheet: "style",
      font: "font",
      image: "image",
      document: "document",
    };
    return typeMap[type] || "fetch";
  }

  /**
   * 判断是否为同域名
   */
  isSameDomain(hostname) {
    return (
      hostname.includes("localhost") ||
      hostname.includes("127.0.0.1") ||
      hostname === window?.location?.hostname
    );
  }

  /**
   * 计算时序严重程度
   */
  calculateTimingSeverity(value, threshold) {
    const ratio = value / threshold;
    if (ratio >= 4) return "critical";
    if (ratio >= 2.5) return "high";
    if (ratio >= 1.5) return "medium";
    return "low";
  }

  /**
   * 计算FID严重程度
   */
  calculateFIDSeverity(fidValue) {
    if (fidValue >= this.config.thresholds.coreWebVitals.fid.needsImprovement) return "high";
    if (fidValue >= this.config.thresholds.coreWebVitals.fid.good) return "medium";
    return "low";
  }

  /**
   * 计算任务严重程度
   */
  calculateTaskSeverity(duration) {
    if (duration >= 200) return "high";
    if (duration >= 100) return "medium";
    return "low";
  }

  /**
   * 计算时序影响
   */
  calculateTimingImpact(timing) {
    return Math.min(timing * 0.8, 1500);
  }

  /**
   * 计算交互影响
   */
  calculateInteractionImpact(delay) {
    // 交互延迟的影响更严重
    return Math.min(delay * 2, 2000);
  }

  /**
   * 计算任务影响
   */
  calculateTaskImpact(duration) {
    return Math.min(duration * 1.2, 1800);
  }

  /**
   * 计算空闲影响
   */
  calculateIdleImpact(duration) {
    return Math.min(duration * 0.5, 800);
  }

  /**
   * 计算并发影响
   */
  calculateConcurrencyImpact(slotCount) {
    return Math.min(slotCount * 20, 400);
  }

  /**
   * 计算依赖影响
   */
  calculateDependencyImpact(totalDelay) {
    return Math.min(totalDelay * 0.6, 1200);
  }

  /**
   * 计算阶段影响
   */
  calculatePhaseImpact(phaseTime) {
    return Math.min(phaseTime * 0.3, 600);
  }

  /**
   * 生成DOM时序建议
   */
  generateDOMTimingRecommendation(timing) {
    return {
      priority: timing > 3000 ? "high" : "medium",
      action: "优化DOM加载时间",
      description: `DOM内容加载时间${timing}ms`,
      implementation: ["减少关键资源数量", "内联关键CSS", "延迟非关键JavaScript", "优化HTML结构"],
    };
  }

  /**
   * 生成页面加载建议
   */
  generatePageLoadRecommendation(timing) {
    return {
      priority: timing > 5000 ? "high" : "medium",
      action: "优化页面加载时间",
      description: `页面完全加载时间${timing}ms`,
      implementation: [
        "延迟加载非关键资源",
        "使用懒加载技术",
        "优化图片和媒体文件",
        "实施资源优先级策略",
      ],
    };
  }

  /**
   * 生成FID建议
   */
  generateFIDRecommendation(fidValue) {
    return {
      priority: fidValue > 300 ? "high" : "medium",
      action: "优化首次输入延迟",
      description: `首次输入延迟${fidValue}ms`,
      implementation: ["拆分长任务", "优化第三方脚本", "使用时间切片技术", "减少主线程工作量"],
    };
  }

  /**
   * 生成任务建议
   */
  generateTaskRecommendation(task) {
    return {
      priority: task.duration > 200 ? "high" : "medium",
      action: "优化长任务",
      description: `任务${task.name}执行时间${task.duration}ms`,
      implementation: [
        "使用requestIdleCallback分割任务",
        "将计算移到Web Worker",
        "优化算法复杂度",
        "使用时间切片技术",
      ],
    };
  }
}

export default TimingAnalyzer;
