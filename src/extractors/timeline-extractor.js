/**
 * Timeline数据提取器
 * 从Performance Timeline文件中提取Core Web Vitals和性能问题
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Timeline数据提取器类
 */
export class TimelineExtractor {
  constructor(config = null) {
    this.config = config || this.loadDefaultConfig();
    this.timelineData = null;
    this.extractedData = {
      coreWebVitals: {},
      mainThreadBlocking: {},
      renderingIssues: [],
      layoutShifts: [],
      longTasks: [],
      problems: [],
      // 新增的数据结构
      networkTiming: {},
      javascriptExecution: {},
      renderingPipeline: {},
      resourceDependencies: [],
      memoryUsage: {},
      criticalRenderingPath: {},
      performanceMetrics: {},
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
          longTask: 50,
          blockingDelay: 50,
        },
        coreWebVitals: {
          fcp: { good: 1800, needsImprovement: 3000 },
          lcp: { good: 2500, needsImprovement: 4000 },
          cls: { good: 0.1, needsImprovement: 0.25 },
          fid: { good: 100, needsImprovement: 300 },
        },
      },
    };
  }

  /**
   * 加载Timeline文件
   * @param {string} filePath - Timeline文件路径
   */
  loadTimelineFile(filePath) {
    try {
      const timelineContent = readFileSync(filePath, "utf-8");
      this.timelineData = JSON.parse(timelineContent);

      if (!Array.isArray(this.timelineData) && !this.timelineData.traceEvents) {
        throw new Error("无效的Timeline文件格式");
      }

      // 标准化数据格式
      if (this.timelineData.traceEvents) {
        this.timelineData = this.timelineData.traceEvents;
      }

      return true;
    } catch (error) {
      throw new Error(`Timeline文件加载失败: ${error.message}`);
    }
  }

  /**
   * 提取Core Web Vitals指标
   */
  extractCoreWebVitals() {
    if (!this.timelineData) {
      throw new Error("请先加载Timeline文件");
    }

    const vitals = {
      fcp: this.extractFCP(),
      lcp: this.extractLCP(),
      cls: this.extractCLS(),
      fid: this.extractFID(),
    };

    // 评估每个指标的性能等级
    Object.keys(vitals).forEach((metric) => {
      if (vitals[metric] !== null) {
        vitals[metric].rating = this.rateMetric(metric, vitals[metric].value);
      }
    });

    this.extractedData.coreWebVitals = vitals;
    return vitals;
  }

  /**
   * 提取First Contentful Paint (FCP)
   */
  extractFCP() {
    const fcpEvents = this.timelineData.filter(
      (event) => event.name === "firstContentfulPaint" || event.name === "FirstContentfulPaint"
    );

    if (fcpEvents.length === 0) return null;

    const fcpEvent = fcpEvents[0];
    const value = fcpEvent.ts ? fcpEvent.ts / 1000 : fcpEvent.startTime || 0;

    return {
      value: Math.round(value),
      timestamp: fcpEvent.ts || fcpEvent.startTime || 0,
      event: fcpEvent,
    };
  }

  /**
   * 提取Largest Contentful Paint (LCP)
   */
  extractLCP() {
    const lcpEvents = this.timelineData.filter(
      (event) =>
        event.name === "largestContentfulPaint" ||
        event.name === "LargestContentfulPaint" ||
        event.name === "LCP"
    );

    if (lcpEvents.length === 0) return null;

    // 取最后一个LCP事件（最终的LCP值）
    const lcpEvent = lcpEvents[lcpEvents.length - 1];
    const value = lcpEvent.ts ? lcpEvent.ts / 1000 : lcpEvent.startTime || 0;

    return {
      value: Math.round(value),
      timestamp: lcpEvent.ts || lcpEvent.startTime || 0,
      element: lcpEvent.args?.data?.element || "unknown",
      event: lcpEvent,
    };
  }

  /**
   * 提取Cumulative Layout Shift (CLS)
   */
  extractCLS() {
    const layoutShiftEvents = this.timelineData.filter(
      (event) => event.name === "LayoutShift" && event.args?.data?.had_recent_input !== true
    );

    if (layoutShiftEvents.length === 0) return null;

    // 计算CLS分数
    let clsScore = 0;
    const shifts = [];

    layoutShiftEvents.forEach((event) => {
      const score = event.args?.data?.score || 0;
      clsScore += score;

      shifts.push({
        score: score,
        timestamp: event.ts || event.startTime || 0,
        impactedNodes: event.args?.data?.impacted_nodes || [],
      });
    });

    return {
      value: Math.round(clsScore * 1000) / 1000, // 保留3位小数
      shifts: shifts,
      totalShifts: shifts.length,
    };
  }

  /**
   * 提取First Input Delay (FID)
   */
  extractFID() {
    const inputEvents = this.timelineData.filter(
      (event) => event.name === "EventTiming" && event.args?.data?.type === "first-input"
    );

    if (inputEvents.length === 0) return null;

    const fidEvent = inputEvents[0];
    const processingStart = fidEvent.args?.data?.processingStart || 0;
    const startTime = fidEvent.args?.data?.startTime || 0;
    const delay = processingStart - startTime;

    return {
      value: Math.round(delay),
      timestamp: fidEvent.ts || fidEvent.startTime || 0,
      inputType: fidEvent.args?.data?.name || "unknown",
      event: fidEvent,
    };
  }

  /**
   * 评估指标性能等级
   */
  rateMetric(metric, value) {
    const thresholds = this.config.thresholds.coreWebVitals[metric];
    if (!thresholds) return "unknown";

    if (value <= thresholds.good) return "good";
    if (value <= thresholds.needsImprovement) return "needs-improvement";
    return "poor";
  }

  /**
   * 分析主线程阻塞问题
   */
  analyzeMainThreadBlocking() {
    if (!this.timelineData) {
      throw new Error("请先加载Timeline文件");
    }

    const longTaskThreshold = this.config.thresholds.performance.longTask;
    const longTasks = [];
    let totalBlockingTime = 0;

    // 查找长任务
    const taskEvents = this.timelineData.filter(
      (event) =>
        event.name === "Task" ||
        event.name === "RunTask" ||
        (event.ph === "X" && event.dur && event.dur > longTaskThreshold * 1000)
    );

    taskEvents.forEach((event) => {
      const duration = event.dur ? event.dur / 1000 : event.duration || 0;

      if (duration > longTaskThreshold) {
        const blockingTime = duration - longTaskThreshold;
        totalBlockingTime += blockingTime;

        longTasks.push({
          duration: Math.round(duration),
          blockingTime: Math.round(blockingTime),
          timestamp: event.ts || event.startTime || 0,
          category: event.cat || "unknown",
          name: event.name || "unknown",
        });
      }
    });

    // 按阻塞时间排序
    longTasks.sort((a, b) => b.blockingTime - a.blockingTime);

    const blockingData = {
      totalBlockingTime: Math.round(totalBlockingTime),
      longTaskCount: longTasks.length,
      longTasks: longTasks.slice(0, 10), // 只保留前10个最严重的
      averageTaskDuration:
        longTasks.length > 0
          ? Math.round(longTasks.reduce((sum, task) => sum + task.duration, 0) / longTasks.length)
          : 0,
    };

    this.extractedData.mainThreadBlocking = blockingData;
    this.extractedData.longTasks = longTasks;

    // 生成问题报告
    if (totalBlockingTime > 300) {
      // 总阻塞时间超过300ms
      this.extractedData.problems.push({
        type: "main_thread_blocking",
        severity: totalBlockingTime > 1000 ? "critical" : "high",
        description: `主线程阻塞${Math.round(totalBlockingTime)}ms，影响用户交互`,
        totalBlockingTime: Math.round(totalBlockingTime),
        longTaskCount: longTasks.length,
        impact: Math.min(totalBlockingTime, 1000),
      });
    }

    return blockingData;
  }

  /**
   * 检测渲染性能问题
   */
  detectRenderingIssues() {
    if (!this.timelineData) {
      throw new Error("请先加载Timeline文件");
    }

    const renderingIssues = [];

    // 检测强制同步布局
    const forcedLayoutEvents = this.timelineData.filter(
      (event) => event.name === "Layout" && event.args?.beginData?.dirtyObjects > 0
    );

    if (forcedLayoutEvents.length > 5) {
      renderingIssues.push({
        type: "forced_synchronous_layout",
        severity: "medium",
        description: `检测到${forcedLayoutEvents.length}次强制同步布局`,
        count: forcedLayoutEvents.length,
        impact: forcedLayoutEvents.length * 10,
      });
    }

    // 检测重复样式计算
    const styleEvents = this.timelineData.filter(
      (event) => event.name === "UpdateLayoutTree" || event.name === "RecalculateStyles"
    );

    const totalStyleTime = styleEvents.reduce(
      (sum, event) => sum + (event.dur ? event.dur / 1000 : 0),
      0
    );

    if (totalStyleTime > 100) {
      renderingIssues.push({
        type: "excessive_style_calculation",
        severity: "medium",
        description: `样式计算耗时${Math.round(totalStyleTime)}ms`,
        duration: Math.round(totalStyleTime),
        count: styleEvents.length,
        impact: Math.min(totalStyleTime, 500),
      });
    }

    this.extractedData.renderingIssues = renderingIssues;
    this.extractedData.problems.push(...renderingIssues);

    return renderingIssues;
  }

  /**
   * 分析网络时序
   */
  analyzeNetworkTiming() {
    if (!this.timelineData) {
      throw new Error("请先加载Timeline文件");
    }

    const networkEvents = this.timelineData.filter(
      (event) =>
        event.name === "ResourceSendRequest" ||
        event.name === "ResourceReceiveResponse" ||
        event.name === "ResourceFinish" ||
        event.cat === "netlog" ||
        event.cat === "loading"
    );

    const networkAnalysis = {
      totalRequests: 0,
      requestsByType: {},
      slowRequests: [],
      failedRequests: [],
      cachingOpportunities: [],
      compressionOpportunities: [],
      parallelLoadingIssues: [],
    };

    // 按URL分组网络事件
    const requestGroups = {};
    networkEvents.forEach((event) => {
      const url = event.args?.data?.url || event.args?.url;
      if (url) {
        if (!requestGroups[url]) {
          requestGroups[url] = [];
        }
        requestGroups[url].push(event);
      }
    });

    // 分析每个请求
    Object.entries(requestGroups).forEach(([url, events]) => {
      const analysis = this.analyzeRequestTiming(url, events);
      if (analysis) {
        networkAnalysis.totalRequests++;

        // 按类型分类
        const resourceType = this.getResourceType(url);
        networkAnalysis.requestsByType[resourceType] =
          (networkAnalysis.requestsByType[resourceType] || 0) + 1;

        // 检测慢请求
        if (analysis.totalTime > 1000) {
          networkAnalysis.slowRequests.push({
            url: url,
            totalTime: analysis.totalTime,
            phases: analysis.phases,
            size: analysis.size,
            type: resourceType,
          });
        }

        // 检测失败请求
        if (analysis.failed) {
          networkAnalysis.failedRequests.push({
            url: url,
            error: analysis.error,
            statusCode: analysis.statusCode,
          });
        }

        // 检测缓存机会
        if (analysis.cacheable && !analysis.cached) {
          networkAnalysis.cachingOpportunities.push({
            url: url,
            size: analysis.size,
            loadTime: analysis.totalTime,
            potentialSaving: analysis.totalTime * 0.9,
          });
        }

        // 检测压缩机会
        if (analysis.compressible && !analysis.compressed) {
          networkAnalysis.compressionOpportunities.push({
            url: url,
            currentSize: analysis.size,
            estimatedCompressedSize: analysis.size * 0.3,
            potentialSaving: analysis.size * 0.7,
          });
        }
      }
    });

    // 检测并行加载问题
    networkAnalysis.parallelLoadingIssues = this.detectParallelLoadingIssues(requestGroups);

    this.extractedData.networkTiming = networkAnalysis;

    // 生成网络相关问题
    this.generateNetworkProblems(networkAnalysis);

    return networkAnalysis;
  }

  /**
   * 分析单个请求的时序
   */
  analyzeRequestTiming(url, events) {
    const phases = {
      dns: 0,
      connect: 0,
      ssl: 0,
      send: 0,
      wait: 0,
      receive: 0,
    };

    let startTime = null;
    let endTime = null;
    let size = 0;
    let statusCode = null;
    let failed = false;
    let error = null;

    // 分析事件时序
    events.forEach((event) => {
      const timestamp = event.ts || event.startTime || 0;

      if (event.name === "ResourceSendRequest") {
        if (!startTime) startTime = timestamp;
      } else if (event.name === "ResourceReceiveResponse") {
        statusCode = event.args?.data?.statusCode;
        if (statusCode >= 400) {
          failed = true;
          error = `HTTP ${statusCode}`;
        }
      } else if (event.name === "ResourceFinish") {
        endTime = timestamp;
        size = event.args?.data?.encodedDataLength || 0;
      }
    });

    if (!startTime || !endTime) return null;

    const totalTime = (endTime - startTime) / 1000; // 转换为毫秒

    return {
      totalTime: Math.round(totalTime),
      phases: phases,
      size: size,
      statusCode: statusCode,
      failed: failed,
      error: error,
      cacheable: this.isResourceCacheable(url),
      cached: this.isResourceCached(events),
      compressible: this.isResourceCompressible(url),
      compressed: this.isResourceCompressed(events),
    };
  }

  /**
   * 检测并行加载问题
   */
  detectParallelLoadingIssues(requestGroups) {
    const issues = [];
    const criticalResources = [];

    // 识别关键资源
    Object.keys(requestGroups).forEach((url) => {
      if (this.isCriticalResource(url)) {
        criticalResources.push(url);
      }
    });

    // 检测串行加载的关键资源
    for (let i = 0; i < criticalResources.length - 1; i++) {
      const current = criticalResources[i];
      const next = criticalResources[i + 1];

      const currentEvents = requestGroups[current];
      const nextEvents = requestGroups[next];

      if (this.isSerialLoading(currentEvents, nextEvents)) {
        issues.push({
          type: "serial_critical_resource_loading",
          currentResource: current,
          nextResource: next,
          potentialSaving: this.calculateParallelSaving(currentEvents, nextEvents),
        });
      }
    }

    return issues;
  }

  /**
   * 计算综合性能指标
   */
  calculatePerformanceMetrics() {
    const metrics = {
      overallScore: 0,
      categoryScores: {
        coreWebVitals: 0,
        mainThread: 0,
        network: 0,
        javascript: 0,
        rendering: 0,
      },
      recommendations: [],
      priorityIssues: [],
      optimizationPotential: 0,
    };

    // 计算Core Web Vitals分数
    if (this.extractedData.coreWebVitals) {
      const vitals = this.extractedData.coreWebVitals;
      let vitalScore = 100;

      if (vitals.fcp && vitals.fcp.rating === "poor") vitalScore -= 25;
      else if (vitals.fcp && vitals.fcp.rating === "needs-improvement") vitalScore -= 10;

      if (vitals.lcp && vitals.lcp.rating === "poor") vitalScore -= 25;
      else if (vitals.lcp && vitals.lcp.rating === "needs-improvement") vitalScore -= 10;

      if (vitals.cls && vitals.cls.rating === "poor") vitalScore -= 25;
      else if (vitals.cls && vitals.cls.rating === "needs-improvement") vitalScore -= 10;

      if (vitals.fid && vitals.fid.rating === "poor") vitalScore -= 25;
      else if (vitals.fid && vitals.fid.rating === "needs-improvement") vitalScore -= 10;

      metrics.categoryScores.coreWebVitals = Math.max(0, vitalScore);
    }

    // 计算主线程分数
    if (this.extractedData.mainThreadBlocking) {
      const blocking = this.extractedData.mainThreadBlocking;
      let threadScore = 100;

      if (blocking.totalBlockingTime > 2000) threadScore -= 40;
      else if (blocking.totalBlockingTime > 1000) threadScore -= 25;
      else if (blocking.totalBlockingTime > 300) threadScore -= 10;

      if (blocking.longTaskCount > 20) threadScore -= 20;
      else if (blocking.longTaskCount > 10) threadScore -= 10;

      metrics.categoryScores.mainThread = Math.max(0, threadScore);
    }

    // 计算网络分数
    if (this.extractedData.networkTiming) {
      const network = this.extractedData.networkTiming;
      let networkScore = 100;

      if (network.slowRequests.length > 5) networkScore -= 30;
      else if (network.slowRequests.length > 2) networkScore -= 15;

      if (network.failedRequests.length > 0) networkScore -= 20;

      metrics.categoryScores.network = Math.max(0, networkScore);
    }

    // 计算JavaScript分数
    if (this.extractedData.javascriptExecution) {
      const jsExec = this.extractedData.javascriptExecution;
      let jsScore = 100;

      if (jsExec.totalExecutionTime > 2000) jsScore -= 30;
      else if (jsExec.totalExecutionTime > 1000) jsScore -= 15;

      if (jsExec.heavyScripts.length > 3) jsScore -= 20;
      else if (jsExec.heavyScripts.length > 1) jsScore -= 10;

      metrics.categoryScores.javascript = Math.max(0, jsScore);
    }

    // 计算渲染分数
    if (this.extractedData.renderingPipeline) {
      const pipeline = this.extractedData.renderingPipeline;
      let renderScore = 100;

      if (pipeline.totalRenderTime > 1000) renderScore -= 25;
      else if (pipeline.totalRenderTime > 500) renderScore -= 10;

      if (pipeline.expensiveOperations.length > 5) renderScore -= 20;
      else if (pipeline.expensiveOperations.length > 2) renderScore -= 10;

      metrics.categoryScores.rendering = Math.max(0, renderScore);
    }

    // 计算总分
    const scores = Object.values(metrics.categoryScores).filter((score) => score > 0);
    metrics.overallScore =
      scores.length > 0
        ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
        : 0;

    // 生成优先级问题
    metrics.priorityIssues = this.extractedData.problems
      .filter((problem) => problem.severity === "critical" || problem.severity === "high")
      .slice(0, 5)
      .map((problem) => ({
        type: problem.type,
        description: problem.description,
        impact: problem.impact,
        severity: problem.severity,
      }));

    // 计算优化潜力
    metrics.optimizationPotential = this.calculateOptimizationPotential();

    // 生成建议
    metrics.recommendations = this.generatePerformanceRecommendations(metrics);

    this.extractedData.performanceMetrics = metrics;
    return metrics;
  }

  /**
   * 计算优化潜力
   */
  calculateOptimizationPotential() {
    let potential = 0;

    // 从各种优化机会中计算潜力
    if (this.extractedData.networkTiming) {
      const network = this.extractedData.networkTiming;
      potential += network.cachingOpportunities.reduce((sum, opp) => sum + opp.potentialSaving, 0);
      potential += network.compressionOpportunities.reduce(
        (sum, opp) => sum + opp.potentialSaving / 1000,
        0
      ); // 转换为时间
    }

    if (this.extractedData.criticalRenderingPath) {
      const crp = this.extractedData.criticalRenderingPath;
      potential += crp.optimizationOpportunities.reduce((sum, opp) => sum + opp.potentialSaving, 0);
    }

    if (this.extractedData.mainThreadBlocking) {
      const blocking = this.extractedData.mainThreadBlocking;
      potential += Math.min(blocking.totalBlockingTime * 0.5, 1000); // 假设可以优化50%的阻塞时间
    }

    return Math.round(potential);
  }

  /**
   * 生成性能建议
   */
  generatePerformanceRecommendations(metrics) {
    const recommendations = [];

    // 基于分数生成建议
    if (metrics.categoryScores.coreWebVitals < 70) {
      recommendations.push({
        category: "Core Web Vitals",
        priority: "high",
        title: "优化Core Web Vitals指标",
        description: "FCP、LCP、CLS或FID指标需要改善",
        actions: ["优化关键渲染路径", "减少主线程阻塞时间", "优化图片和字体加载", "减少布局偏移"],
      });
    }

    if (metrics.categoryScores.mainThread < 70) {
      recommendations.push({
        category: "主线程性能",
        priority: "high",
        title: "减少主线程阻塞",
        description: "长任务过多，影响用户交互响应",
        actions: ["拆分长任务", "使用Web Workers", "优化JavaScript执行", "延迟非关键代码执行"],
      });
    }

    if (metrics.categoryScores.network < 70) {
      recommendations.push({
        category: "网络性能",
        priority: "medium",
        title: "优化网络加载",
        description: "网络请求存在性能问题",
        actions: ["启用资源缓存", "压缩静态资源", "使用CDN加速", "优化请求并发"],
      });
    }

    if (metrics.categoryScores.javascript < 70) {
      recommendations.push({
        category: "JavaScript性能",
        priority: "medium",
        title: "优化JavaScript执行",
        description: "JavaScript执行时间过长",
        actions: ["代码分割和懒加载", "移除未使用代码", "优化算法复杂度", "使用更高效的库"],
      });
    }

    if (metrics.categoryScores.rendering < 70) {
      recommendations.push({
        category: "渲染性能",
        priority: "medium",
        title: "优化渲染管道",
        description: "渲染操作耗时过长",
        actions: ["减少DOM操作", "优化CSS选择器", "使用CSS containment", "避免强制同步布局"],
      });
    }

    return recommendations;
  }

  /**
   * 执行完整的Timeline分析
   */
  async analyze(filePath) {
    // 加载Timeline文件
    this.loadTimelineFile(filePath);

    // 提取Core Web Vitals
    this.extractCoreWebVitals();

    // 分析主线程阻塞
    this.analyzeMainThreadBlocking();

    // 检测渲染问题
    this.detectRenderingIssues();

    // 新增的分析功能
    this.analyzeNetworkTiming();
    this.analyzeJavaScriptExecution();
    this.analyzeRenderingPipeline();
    this.analyzeCriticalRenderingPath();
    this.analyzeMemoryUsage();

    // 计算综合性能指标
    this.calculatePerformanceMetrics();

    // 按影响排序问题
    this.extractedData.problems.sort((a, b) => b.impact - a.impact);

    return this.extractedData;
  }

  /**
   * 分析JavaScript执行
   */
  analyzeJavaScriptExecution() {
    if (!this.timelineData) {
      throw new Error("请先加载Timeline文件");
    }

    const jsEvents = this.timelineData.filter(
      (event) =>
        event.name === "EvaluateScript" ||
        event.name === "v8.run" ||
        event.name === "v8.compile" ||
        event.name === "FunctionCall" ||
        event.name === "ParseHTML" ||
        event.cat === "v8" ||
        event.cat === "devtools.timeline"
    );

    const jsAnalysis = {
      totalExecutionTime: 0,
      compilationTime: 0,
      evaluationTime: 0,
      parseTime: 0,
      topFunctions: [],
      heavyScripts: [],
      compilationIssues: [],
      executionBottlenecks: [],
    };

    // 按脚本URL分组
    const scriptGroups = {};
    jsEvents.forEach((event) => {
      const url = event.args?.data?.url || event.args?.url || "unknown";
      if (!scriptGroups[url]) {
        scriptGroups[url] = [];
      }
      scriptGroups[url].push(event);
    });

    // 分析每个脚本
    Object.entries(scriptGroups).forEach(([url, events]) => {
      const scriptAnalysis = this.analyzeScriptExecution(url, events);
      if (scriptAnalysis) {
        jsAnalysis.totalExecutionTime += scriptAnalysis.totalTime;
        jsAnalysis.compilationTime += scriptAnalysis.compilationTime;
        jsAnalysis.evaluationTime += scriptAnalysis.evaluationTime;
        jsAnalysis.parseTime += scriptAnalysis.parseTime;

        // 识别重脚本
        if (scriptAnalysis.totalTime > 100) {
          jsAnalysis.heavyScripts.push({
            url: url,
            totalTime: scriptAnalysis.totalTime,
            compilationTime: scriptAnalysis.compilationTime,
            evaluationTime: scriptAnalysis.evaluationTime,
            parseTime: scriptAnalysis.parseTime,
            functionCount: scriptAnalysis.functionCount,
          });
        }

        // 识别编译问题
        if (scriptAnalysis.compilationTime > 50) {
          jsAnalysis.compilationIssues.push({
            url: url,
            compilationTime: scriptAnalysis.compilationTime,
            scriptSize: scriptAnalysis.scriptSize,
            issue: "slow_compilation",
          });
        }

        // 识别执行瓶颈
        if (scriptAnalysis.longestFunction > 50) {
          jsAnalysis.executionBottlenecks.push({
            url: url,
            functionName: scriptAnalysis.longestFunctionName,
            executionTime: scriptAnalysis.longestFunction,
            issue: "long_running_function",
          });
        }
      }
    });

    // 排序重脚本
    jsAnalysis.heavyScripts.sort((a, b) => b.totalTime - a.totalTime);
    jsAnalysis.compilationIssues.sort((a, b) => b.compilationTime - a.compilationTime);
    jsAnalysis.executionBottlenecks.sort((a, b) => b.executionTime - a.executionTime);

    this.extractedData.javascriptExecution = jsAnalysis;

    // 生成JavaScript相关问题
    this.generateJavaScriptProblems(jsAnalysis);

    return jsAnalysis;
  }

  /**
   * 分析单个脚本执行
   */
  analyzeScriptExecution(_url, events) {
    let totalTime = 0;
    let compilationTime = 0;
    let evaluationTime = 0;
    let parseTime = 0;
    let functionCount = 0;
    let longestFunction = 0;
    let longestFunctionName = "";
    let scriptSize = 0;

    events.forEach((event) => {
      const duration = event.dur ? event.dur / 1000 : 0;
      totalTime += duration;

      switch (event.name) {
        case "v8.compile":
          compilationTime += duration;
          scriptSize = event.args?.data?.scriptSize || 0;
          break;
        case "EvaluateScript":
          evaluationTime += duration;
          break;
        case "ParseHTML":
          parseTime += duration;
          break;
        case "FunctionCall":
          functionCount++;
          if (duration > longestFunction) {
            longestFunction = duration;
            longestFunctionName = event.args?.data?.functionName || "anonymous";
          }
          break;
      }
    });

    return {
      totalTime: Math.round(totalTime),
      compilationTime: Math.round(compilationTime),
      evaluationTime: Math.round(evaluationTime),
      parseTime: Math.round(parseTime),
      functionCount: functionCount,
      longestFunction: Math.round(longestFunction),
      longestFunctionName: longestFunctionName,
      scriptSize: scriptSize,
    };
  }

  /**
   * 分析渲染管道
   */
  analyzeRenderingPipeline() {
    if (!this.timelineData) {
      throw new Error("请先加载Timeline文件");
    }

    const renderEvents = this.timelineData.filter(
      (event) =>
        event.name === "Layout" ||
        event.name === "UpdateLayoutTree" ||
        event.name === "Paint" ||
        event.name === "CompositeLayers" ||
        event.name === "RasterTask" ||
        event.name === "RecalculateStyles"
    );

    const pipelineAnalysis = {
      totalRenderTime: 0,
      styleRecalcTime: 0,
      layoutTime: 0,
      paintTime: 0,
      compositeTime: 0,
      rasterTime: 0,
      renderingCycles: 0,
      expensiveOperations: [],
      renderingBottlenecks: [],
    };

    // 分析渲染事件
    renderEvents.forEach((event) => {
      const duration = event.dur ? event.dur / 1000 : 0;
      pipelineAnalysis.totalRenderTime += duration;

      switch (event.name) {
        case "RecalculateStyles":
          pipelineAnalysis.styleRecalcTime += duration;
          if (duration > 16) {
            // 超过一帧时间
            pipelineAnalysis.expensiveOperations.push({
              type: "style_recalculation",
              duration: Math.round(duration),
              timestamp: event.ts,
              elementsAffected: event.args?.data?.elementCount || 0,
            });
          }
          break;
        case "Layout":
          pipelineAnalysis.layoutTime += duration;
          pipelineAnalysis.renderingCycles++;
          if (duration > 16) {
            pipelineAnalysis.expensiveOperations.push({
              type: "layout",
              duration: Math.round(duration),
              timestamp: event.ts,
              dirtyObjects: event.args?.beginData?.dirtyObjects || 0,
            });
          }
          break;
        case "Paint":
          pipelineAnalysis.paintTime += duration;
          if (duration > 16) {
            pipelineAnalysis.expensiveOperations.push({
              type: "paint",
              duration: Math.round(duration),
              timestamp: event.ts,
              paintArea: event.args?.data?.clip || [],
            });
          }
          break;
        case "CompositeLayers":
          pipelineAnalysis.compositeTime += duration;
          break;
        case "RasterTask":
          pipelineAnalysis.rasterTime += duration;
          break;
      }
    });

    // 识别渲染瓶颈
    if (pipelineAnalysis.styleRecalcTime > 100) {
      pipelineAnalysis.renderingBottlenecks.push({
        type: "excessive_style_recalculation",
        time: Math.round(pipelineAnalysis.styleRecalcTime),
        impact: "high",
      });
    }

    if (pipelineAnalysis.layoutTime > 100) {
      pipelineAnalysis.renderingBottlenecks.push({
        type: "excessive_layout",
        time: Math.round(pipelineAnalysis.layoutTime),
        cycles: pipelineAnalysis.renderingCycles,
        impact: "high",
      });
    }

    if (pipelineAnalysis.paintTime > 100) {
      pipelineAnalysis.renderingBottlenecks.push({
        type: "excessive_paint",
        time: Math.round(pipelineAnalysis.paintTime),
        impact: "medium",
      });
    }

    this.extractedData.renderingPipeline = pipelineAnalysis;

    // 生成渲染管道相关问题
    this.generateRenderingPipelineProblems(pipelineAnalysis);

    return pipelineAnalysis;
  }

  /**
   * 分析关键渲染路径
   */
  analyzeCriticalRenderingPath() {
    const criticalPath = {
      criticalResources: [],
      criticalChain: [],
      totalCriticalTime: 0,
      blockingResources: [],
      optimizationOpportunities: [],
    };

    // 识别关键资源
    const criticalResourceTypes = ["document", "stylesheet", "script"];
    const allEvents = this.timelineData || [];

    allEvents.forEach((event) => {
      if (event.name === "ResourceFinish") {
        const url = event.args?.data?.url;
        const resourceType = this.getResourceType(url);

        if (criticalResourceTypes.includes(resourceType)) {
          const loadTime = event.dur ? event.dur / 1000 : 0;
          criticalPath.criticalResources.push({
            url: url,
            type: resourceType,
            loadTime: Math.round(loadTime),
            startTime: event.ts,
            blocking: this.isRenderBlocking(url, resourceType),
          });
        }
      }
    });

    // 计算关键路径总时间
    criticalPath.totalCriticalTime = criticalPath.criticalResources.reduce(
      (sum, resource) => sum + resource.loadTime,
      0
    );

    // 识别阻塞资源
    criticalPath.blockingResources = criticalPath.criticalResources.filter(
      (resource) => resource.blocking
    );

    // 生成优化机会
    criticalPath.optimizationOpportunities = this.generateCriticalPathOptimizations(criticalPath);

    this.extractedData.criticalRenderingPath = criticalPath;
    return criticalPath;
  }

  /**
   * 分析内存使用
   */
  analyzeMemoryUsage() {
    const memoryEvents = this.timelineData.filter(
      (event) =>
        event.name === "UpdateCounters" || event.name === "GCEvent" || event.cat === "v8.gc"
    );

    const memoryAnalysis = {
      peakMemoryUsage: 0,
      averageMemoryUsage: 0,
      gcEvents: [],
      memoryLeaks: [],
      memoryPressure: false,
    };

    let totalMemory = 0;
    let memoryReadings = 0;

    memoryEvents.forEach((event) => {
      if (event.name === "UpdateCounters") {
        const jsHeapSize = event.args?.data?.jsHeapSizeUsed || 0;
        if (jsHeapSize > 0) {
          totalMemory += jsHeapSize;
          memoryReadings++;
          if (jsHeapSize > memoryAnalysis.peakMemoryUsage) {
            memoryAnalysis.peakMemoryUsage = jsHeapSize;
          }
        }
      } else if (event.name === "GCEvent" || event.cat === "v8.gc") {
        const duration = event.dur ? event.dur / 1000 : 0;
        memoryAnalysis.gcEvents.push({
          timestamp: event.ts,
          duration: Math.round(duration),
          type: event.args?.data?.type || "unknown",
          freedMemory: event.args?.data?.freedMemory || 0,
        });
      }
    });

    if (memoryReadings > 0) {
      memoryAnalysis.averageMemoryUsage = Math.round(totalMemory / memoryReadings);
    }

    // 检测内存压力
    const longGCEvents = memoryAnalysis.gcEvents.filter((gc) => gc.duration > 50);
    if (longGCEvents.length > 5 || memoryAnalysis.peakMemoryUsage > 50 * 1024 * 1024) {
      memoryAnalysis.memoryPressure = true;
    }

    this.extractedData.memoryUsage = memoryAnalysis;
    return memoryAnalysis;
  }

  /**
   * 生成网络相关问题
   */
  generateNetworkProblems(networkAnalysis) {
    // 慢请求问题
    if (networkAnalysis.slowRequests.length > 0) {
      this.extractedData.problems.push({
        type: "slow_network_requests",
        severity: "high",
        description: `检测到${networkAnalysis.slowRequests.length}个慢请求`,
        count: networkAnalysis.slowRequests.length,
        impact:
          networkAnalysis.slowRequests.reduce((sum, req) => sum + req.totalTime, 0) /
          networkAnalysis.slowRequests.length,
        details: networkAnalysis.slowRequests.slice(0, 5),
      });
    }

    // 缓存机会
    if (networkAnalysis.cachingOpportunities.length > 0) {
      const totalSaving = networkAnalysis.cachingOpportunities.reduce(
        (sum, opp) => sum + opp.potentialSaving,
        0
      );

      this.extractedData.problems.push({
        type: "caching_opportunities",
        severity: "medium",
        description: `发现${networkAnalysis.cachingOpportunities.length}个缓存优化机会`,
        count: networkAnalysis.cachingOpportunities.length,
        impact: Math.round(totalSaving),
        potentialSaving: Math.round(totalSaving),
        details: networkAnalysis.cachingOpportunities.slice(0, 5),
      });
    }

    // 压缩机会
    if (networkAnalysis.compressionOpportunities.length > 0) {
      const totalSaving = networkAnalysis.compressionOpportunities.reduce(
        (sum, opp) => sum + opp.potentialSaving,
        0
      );

      this.extractedData.problems.push({
        type: "compression_opportunities",
        severity: "medium",
        description: `发现${networkAnalysis.compressionOpportunities.length}个压缩优化机会`,
        count: networkAnalysis.compressionOpportunities.length,
        impact: Math.round(totalSaving / 1024), // 转换为KB作为影响值
        potentialSaving: Math.round(totalSaving),
        details: networkAnalysis.compressionOpportunities.slice(0, 5),
      });
    }
  }

  /**
   * 生成JavaScript相关问题
   */
  generateJavaScriptProblems(jsAnalysis) {
    // 重脚本问题
    if (jsAnalysis.heavyScripts.length > 0) {
      this.extractedData.problems.push({
        type: "heavy_javascript_execution",
        severity: "high",
        description: `检测到${jsAnalysis.heavyScripts.length}个重JavaScript脚本`,
        count: jsAnalysis.heavyScripts.length,
        impact: jsAnalysis.heavyScripts.reduce((sum, script) => sum + script.totalTime, 0),
        details: jsAnalysis.heavyScripts.slice(0, 5),
      });
    }

    // 编译问题
    if (jsAnalysis.compilationIssues.length > 0) {
      this.extractedData.problems.push({
        type: "slow_javascript_compilation",
        severity: "medium",
        description: `检测到${jsAnalysis.compilationIssues.length}个JavaScript编译性能问题`,
        count: jsAnalysis.compilationIssues.length,
        impact: jsAnalysis.compilationIssues.reduce((sum, issue) => sum + issue.compilationTime, 0),
        details: jsAnalysis.compilationIssues.slice(0, 5),
      });
    }

    // 执行瓶颈
    if (jsAnalysis.executionBottlenecks.length > 0) {
      this.extractedData.problems.push({
        type: "javascript_execution_bottlenecks",
        severity: "high",
        description: `检测到${jsAnalysis.executionBottlenecks.length}个JavaScript执行瓶颈`,
        count: jsAnalysis.executionBottlenecks.length,
        impact: jsAnalysis.executionBottlenecks.reduce(
          (sum, bottleneck) => sum + bottleneck.executionTime,
          0
        ),
        details: jsAnalysis.executionBottlenecks.slice(0, 5),
      });
    }
  }

  /**
   * 生成渲染管道相关问题
   */
  generateRenderingPipelineProblems(pipelineAnalysis) {
    // 昂贵的渲染操作
    if (pipelineAnalysis.expensiveOperations.length > 0) {
      this.extractedData.problems.push({
        type: "expensive_rendering_operations",
        severity: "medium",
        description: `检测到${pipelineAnalysis.expensiveOperations.length}个昂贵的渲染操作`,
        count: pipelineAnalysis.expensiveOperations.length,
        impact: pipelineAnalysis.expensiveOperations.reduce((sum, op) => sum + op.duration, 0),
        details: pipelineAnalysis.expensiveOperations.slice(0, 5),
      });
    }

    // 渲染瓶颈
    pipelineAnalysis.renderingBottlenecks.forEach((bottleneck) => {
      this.extractedData.problems.push({
        type: bottleneck.type,
        severity: bottleneck.impact === "high" ? "high" : "medium",
        description: `${bottleneck.type.replace(/_/g, " ")}耗时${bottleneck.time}ms`,
        impact: bottleneck.time,
        time: bottleneck.time,
        cycles: bottleneck.cycles,
      });
    });
  }

  /**
   * 辅助方法：获取资源类型
   */
  getResourceType(url) {
    if (!url) return "unknown";

    if (url.includes(".css")) return "stylesheet";
    if (url.includes(".js")) return "script";
    if (url.includes(".html")) return "document";
    if (url.match(/\.(jpg|jpeg|png|gif|webp|svg)$/i)) return "image";
    if (url.match(/\.(woff|woff2|ttf|otf)$/i)) return "font";
    if (url.match(/\.(mp4|webm|ogg|mp3|wav)$/i)) return "media";

    return "other";
  }

  /**
   * 辅助方法：判断是否为关键资源
   */
  isCriticalResource(url) {
    const type = this.getResourceType(url);
    return ["document", "stylesheet", "script"].includes(type);
  }

  /**
   * 辅助方法：判断是否为渲染阻塞资源
   */
  isRenderBlocking(url, resourceType) {
    if (resourceType === "stylesheet") return true;
    if (resourceType === "script" && !url.includes("async") && !url.includes("defer")) return true;
    return false;
  }

  /**
   * 辅助方法：判断资源是否可缓存
   */
  isResourceCacheable(url) {
    const type = this.getResourceType(url);
    return ["stylesheet", "script", "font", "image"].includes(type);
  }

  /**
   * 辅助方法：判断资源是否已缓存
   */
  isResourceCached(events) {
    return events.some(
      (event) =>
        event.args?.data?.fromCache === true || event.args?.data?.fromServiceWorker === true
    );
  }

  /**
   * 辅助方法：判断资源是否可压缩
   */
  isResourceCompressible(url) {
    const type = this.getResourceType(url);
    return ["stylesheet", "script", "document"].includes(type);
  }

  /**
   * 辅助方法：判断资源是否已压缩
   */
  isResourceCompressed(events) {
    return events.some(
      (event) =>
        event.args?.data?.encodingType === "gzip" ||
        event.args?.data?.encodingType === "br" ||
        event.args?.data?.encodingType === "deflate"
    );
  }

  /**
   * 辅助方法：判断是否为串行加载
   */
  isSerialLoading(currentEvents, nextEvents) {
    if (!currentEvents.length || !nextEvents.length) return false;

    const currentEnd = Math.max(...currentEvents.map((e) => e.ts || 0));
    const nextStart = Math.min(...nextEvents.map((e) => e.ts || 0));

    return nextStart > currentEnd;
  }

  /**
   * 辅助方法：计算并行加载节省时间
   */
  calculateParallelSaving(currentEvents, nextEvents) {
    const currentDuration = this.getEventsDuration(currentEvents);
    const nextDuration = this.getEventsDuration(nextEvents);

    // 如果可以并行加载，节省时间为较短的那个资源的加载时间
    return Math.min(currentDuration, nextDuration);
  }

  /**
   * 辅助方法：获取事件持续时间
   */
  getEventsDuration(events) {
    if (!events.length) return 0;

    const startTime = Math.min(...events.map((e) => e.ts || 0));
    const endTime = Math.max(...events.map((e) => (e.ts || 0) + (e.dur || 0)));

    return (endTime - startTime) / 1000; // 转换为毫秒
  }

  /**
   * 辅助方法：生成关键路径优化建议
   */
  generateCriticalPathOptimizations(criticalPath) {
    const optimizations = [];

    // 内联关键CSS
    const criticalCSS = criticalPath.criticalResources.filter((r) => r.type === "stylesheet");
    if (criticalCSS.length > 0) {
      optimizations.push({
        type: "inline_critical_css",
        description: "内联关键CSS以减少渲染阻塞",
        resources: criticalCSS.map((css) => css.url),
        potentialSaving: criticalCSS.reduce((sum, css) => sum + css.loadTime, 0) * 0.8,
      });
    }

    // 预加载关键资源
    const slowCriticalResources = criticalPath.criticalResources.filter((r) => r.loadTime > 200);
    if (slowCriticalResources.length > 0) {
      optimizations.push({
        type: "preload_critical_resources",
        description: "预加载关键资源以提前开始下载",
        resources: slowCriticalResources.map((r) => r.url),
        potentialSaving: slowCriticalResources.reduce((sum, r) => sum + r.loadTime, 0) * 0.3,
      });
    }

    // 异步加载非关键脚本
    const blockingScripts = criticalPath.blockingResources.filter((r) => r.type === "script");
    if (blockingScripts.length > 0) {
      optimizations.push({
        type: "async_non_critical_scripts",
        description: "异步加载非关键JavaScript脚本",
        resources: blockingScripts.map((s) => s.url),
        potentialSaving: blockingScripts.reduce((sum, s) => sum + s.loadTime, 0) * 0.6,
      });
    }

    return optimizations;
  }

  /**
   * 获取分析结果
   */
  getResults() {
    return this.extractedData;
  }
}

export default TimelineExtractor;
