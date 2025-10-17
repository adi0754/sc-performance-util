/**
 * AI提示生成器
 * 将性能分析结果转换为结构化的AI提示，用于生成优化建议和解决方案
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * AI提示生成器类
 */
export class AIPromptGenerator {
  constructor(config = null) {
    this.config = config || this.loadDefaultConfig();
    this.promptTemplates = this.initializePromptTemplates();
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
      promptOptions: {
        includeContext: true,
        includeMetrics: true,
        includeRecommendations: true,
        maxProblemsPerPrompt: 5,
        detailLevel: "detailed", // basic, detailed, expert
      },
      outputFormats: {
        markdown: true,
        json: true,
        structured: true,
      },
    };
  }

  /**
   * 初始化提示模板
   */
  initializePromptTemplates() {
    return {
      performance_analysis: {
        system: `你是一位专业的前端性能优化专家。请基于提供的性能分析数据，生成详细的优化建议和实施方案。

你的回答应该包括：
1. 问题分析和影响评估
2. 具体的优化建议
3. 实施步骤和代码示例
4. 预期的性能提升效果
5. 潜在的风险和注意事项

请确保建议具有可操作性和实用性。`,

        user_template: `请分析以下网站性能数据并提供优化建议：

## 网站基本信息
- URL: {url}
- 分析时间: {timestamp}
- 页面类型: {pageType}

## 性能指标
{metrics}

## 发现的问题
{problems}

## 当前分析结果
{analysisResults}

请提供详细的优化建议和实施方案。`,
      },

      blocking_issues: {
        system: `你是一位专业的前端性能优化专家，专门解决JavaScript和CSS阻塞问题。请基于提供的阻塞分析数据，生成具体的解决方案。

重点关注：
1. 关键渲染路径优化
2. JavaScript执行优化
3. CSS加载优化
4. 第三方脚本管理`,

        user_template: `请分析以下阻塞问题并提供解决方案：

## 阻塞问题分析
{blockingAnalysis}

## JavaScript阻塞问题
{jsBlockingIssues}

## CSS阻塞问题
{cssBlockingIssues}

## 第三方脚本影响
{thirdPartyImpact}

请提供具体的代码优化建议和实施步骤。`,
      },

      resource_optimization: {
        system: `你是一位专业的前端资源优化专家。请基于提供的资源分析数据，生成详细的资源优化策略。

重点关注：
1. 资源大小优化
2. 加载时间优化
3. 缓存策略优化
4. 压缩和传输优化`,

        user_template: `请分析以下资源问题并提供优化策略：

## 资源分析结果
{resourceAnalysis}

## 大小问题
{sizeIssues}

## 加载时间问题
{loadTimeIssues}

## 缓存策略问题
{cachingIssues}

## 压缩优化机会
{compressionOpportunities}

请提供详细的资源优化建议和实施方案。`,
      },

      timing_optimization: {
        system: `你是一位专业的前端时序优化专家。请基于提供的时序分析数据，生成详细的时序优化策略。

重点关注：
1. 关键渲染路径时序
2. 资源加载时序
3. 用户交互响应时间
4. 并行化优化机会`,

        user_template: `请分析以下时序问题并提供优化策略：

## 时序分析结果
{timingAnalysis}

## 关键路径时序问题
{criticalPathTiming}

## 资源加载时序问题
{resourceLoadTiming}

## 交互响应时序问题
{interactionTiming}

## 并行化优化机会
{parallelizationOpportunities}

请提供详细的时序优化建议和实施方案。`,
      },

      comprehensive_audit: {
        system: `你是一位资深的前端性能审计专家。请基于提供的综合性能分析数据，生成完整的性能审计报告和优化路线图。

你的报告应该包括：
1. 执行摘要和关键发现
2. 性能指标分析
3. 问题优先级排序
4. 详细的优化建议
5. 实施路线图和时间规划
6. 预期收益评估`,

        user_template: `请基于以下综合性能分析数据生成完整的性能审计报告：

## 网站概况
- URL: {url}
- 分析时间: {timestamp}
- 页面类型: {pageType}

## Core Web Vitals
{coreWebVitals}

## 阻塞问题分析
{blockingAnalysis}

## 资源问题分析
{resourceAnalysis}

## 时序问题分析
{timingAnalysis}

## 问题汇总
{problemSummary}

## 优化机会
{optimizationOpportunities}

请生成完整的性能审计报告和优化路线图。`,
      },
    };
  }

  /**
   * 生成性能分析提示
   * @param {Object} analysisResults - 分析结果
   * @param {Object} options - 生成选项
   */
  generatePerformanceAnalysisPrompt(analysisResults, options = {}) {
    const template = this.promptTemplates.performance_analysis;
    const context = this.buildAnalysisContext(analysisResults, options);

    return {
      system: template.system,
      user: this.fillTemplate(template.user_template, context),
      metadata: {
        type: "performance_analysis",
        timestamp: new Date().toISOString(),
        problemCount: this.countProblems(analysisResults),
        severity: this.assessOverallSeverity(analysisResults),
      },
    };
  }

  /**
   * 生成阻塞问题提示
   * @param {Object} blockingResults - 阻塞分析结果
   * @param {Object} options - 生成选项
   */
  generateBlockingIssuesPrompt(blockingResults, options = {}) {
    const template = this.promptTemplates.blocking_issues;
    const context = this.buildBlockingContext(blockingResults, options);

    return {
      system: template.system,
      user: this.fillTemplate(template.user_template, context),
      metadata: {
        type: "blocking_issues",
        timestamp: new Date().toISOString(),
        jsIssues: blockingResults.javascriptBlocking?.length || 0,
        cssIssues: blockingResults.cssBlocking?.length || 0,
        thirdPartyIssues: blockingResults.thirdPartyImpact?.length || 0,
      },
    };
  }

  /**
   * 生成资源优化提示
   * @param {Object} resourceResults - 资源分析结果
   * @param {Object} options - 生成选项
   */
  generateResourceOptimizationPrompt(resourceResults, options = {}) {
    const template = this.promptTemplates.resource_optimization;
    const context = this.buildResourceContext(resourceResults, options);

    return {
      system: template.system,
      user: this.fillTemplate(template.user_template, context),
      metadata: {
        type: "resource_optimization",
        timestamp: new Date().toISOString(),
        sizeIssues: resourceResults.sizeIssues?.length || 0,
        loadTimeIssues: resourceResults.loadTimeIssues?.length || 0,
        cachingIssues: resourceResults.cachingIssues?.length || 0,
        compressionOpportunities: resourceResults.compressionOpportunities?.length || 0,
      },
    };
  }

  /**
   * 生成时序优化提示
   * @param {Object} timingResults - 时序分析结果
   * @param {Object} options - 生成选项
   */
  generateTimingOptimizationPrompt(timingResults, options = {}) {
    const template = this.promptTemplates.timing_optimization;
    const context = this.buildTimingContext(timingResults, options);

    return {
      system: template.system,
      user: this.fillTemplate(template.user_template, context),
      metadata: {
        type: "timing_optimization",
        timestamp: new Date().toISOString(),
        criticalPathIssues: timingResults.criticalPathTiming?.length || 0,
        resourceTimingIssues: timingResults.resourceLoadTiming?.length || 0,
        interactionIssues: timingResults.interactionTiming?.length || 0,
        parallelizationOpportunities: timingResults.parallelizationOpportunities?.length || 0,
      },
    };
  }

  /**
   * 生成综合审计提示
   * @param {Object} allResults - 所有分析结果
   * @param {Object} options - 生成选项
   */
  generateComprehensiveAuditPrompt(allResults, options = {}) {
    const template = this.promptTemplates.comprehensive_audit;
    const context = this.buildComprehensiveContext(allResults, options);

    return {
      system: template.system,
      user: this.fillTemplate(template.user_template, context),
      metadata: {
        type: "comprehensive_audit",
        timestamp: new Date().toISOString(),
        totalProblems: this.countAllProblems(allResults),
        overallSeverity: this.assessComprehensiveSeverity(allResults),
        analysisScope: Object.keys(allResults).length,
      },
    };
  }

  /**
   * 通用生成方法 - 生成Markdown格式的AI提示
   * @param {Object} extractedData - 提取的数据
   * @param {Object} options - 生成选项
   */
  generate(extractedData, options = {}) {
    // 生成综合性能分析提示
    const prompt = this.generatePerformanceAnalysisPrompt(extractedData, options);

    // 转换为Markdown格式
    return this.formatAsMarkdown(prompt, extractedData);
  }

  /**
   * 将提示格式化为Markdown
   */
  formatAsMarkdown(prompt, extractedData) {
    const { metadata } = extractedData;
    const timestamp = new Date().toLocaleString();

    let markdown = `# 性能分析报告\n\n`;
    markdown += `**文件**: ${metadata?.fileName || "未知"}\n`;
    markdown += `**类型**: ${metadata?.fileType || "未知"}\n`;
    markdown += `**文件大小**: ${this.formatFileSize(metadata?.fileSize || 0)}\n`;
    markdown += `**分析时间**: ${timestamp}\n`;
    markdown += `**处理时间**: ${metadata?.processingTimeMs || 0}ms\n`;
    markdown += `**工具版本**: ${metadata?.toolVersion || "1.0.0"}\n\n`;

    markdown += `## 系统提示\n\n${prompt.system}\n\n`;

    // 构建详细的用户提示
    markdown += `## 用户提示\n\n`;
    markdown += `请分析以下网站性能数据并提供优化建议：\n\n`;

    // 网站基本信息
    markdown += `## 网站基本信息\n`;
    markdown += `- 文件类型: ${metadata?.fileType || "未知"}\n`;
    markdown += `- 文件大小: ${this.formatFileSize(metadata?.fileSize || 0)}\n`;
    markdown += `- 分析时间: ${metadata?.analysisTime || new Date().toISOString()}\n`;
    markdown += `- 处理耗时: ${metadata?.processingTimeMs || 0}ms\n\n`;

    // 核心性能指标
    markdown += `## 核心性能指标\n\n`;

    // 综合性能评分
    if (extractedData.performanceMetrics) {
      const perfMetrics = extractedData.performanceMetrics;
      markdown += `### 综合性能评分\n`;
      markdown += `- **总体评分**: ${perfMetrics.overallScore}/100\n`;
      markdown += `- **Core Web Vitals**: ${perfMetrics.categoryScores.coreWebVitals}/100\n`;
      markdown += `- **主线程性能**: ${perfMetrics.categoryScores.mainThread}/100\n`;
      markdown += `- **网络性能**: ${perfMetrics.categoryScores.network}/100\n`;
      markdown += `- **JavaScript性能**: ${perfMetrics.categoryScores.javascript}/100\n`;
      markdown += `- **渲染性能**: ${perfMetrics.categoryScores.rendering}/100\n`;
      if (perfMetrics.optimizationPotential > 0) {
        markdown += `- **优化潜力**: ${Math.round(perfMetrics.optimizationPotential)}ms\n`;
      }
      markdown += `\n`;
    }

    if (extractedData.coreMetrics) {
      const metrics = extractedData.coreMetrics;
      markdown += `### 页面加载指标\n`;
      if (metrics.pageLoadTime)
        markdown += `- **页面加载时间**: ${Math.round(metrics.pageLoadTime)}ms\n`;
      if (metrics.domContentLoadedTime)
        markdown += `- **DOM加载时间**: ${Math.round(metrics.domContentLoadedTime)}ms\n`;
      if (metrics.totalRequests) markdown += `- **总请求数**: ${metrics.totalRequests}\n`;
      if (metrics.totalTransferSize)
        markdown += `- **传输大小**: ${this.formatFileSize(metrics.totalTransferSize)}\n`;
      if (metrics.totalUncompressedSize)
        markdown += `- **解压大小**: ${this.formatFileSize(metrics.totalUncompressedSize)}\n`;
      markdown += `\n`;
    }

    // Core Web Vitals (Timeline文件)
    if (extractedData.coreWebVitals) {
      const vitals = extractedData.coreWebVitals;
      markdown += `### Core Web Vitals\n`;
      if (vitals.fcp && vitals.fcp.value !== null) {
        markdown += `- **FCP (首次内容绘制)**: ${Math.round(vitals.fcp.value)}ms (${vitals.fcp.rating})\n`;
      }
      if (vitals.lcp && vitals.lcp.value !== null) {
        markdown += `- **LCP (最大内容绘制)**: ${Math.round(vitals.lcp.value)}ms (${vitals.lcp.rating})\n`;
      }
      if (vitals.cls && vitals.cls.value !== null) {
        markdown += `- **CLS (累积布局偏移)**: ${vitals.cls.value} (${vitals.cls.rating})\n`;
      }
      if (vitals.fid && vitals.fid.value !== null) {
        markdown += `- **FID (首次输入延迟)**: ${Math.round(vitals.fid.value)}ms (${vitals.fid.rating})\n`;
      }
      markdown += `\n`;
    }

    // 主线程分析 (Timeline文件)
    if (extractedData.mainThreadBlocking) {
      const blocking = extractedData.mainThreadBlocking;
      markdown += `### 主线程分析\n`;
      markdown += `- **总阻塞时间**: ${Math.round(blocking.totalBlockingTime)}ms\n`;
      markdown += `- **长任务数量**: ${blocking.longTaskCount}\n`;
      if (blocking.longTasks && blocking.longTasks.length > 0) {
        markdown += `- **最长任务**: ${Math.round(blocking.longTasks[0].duration)}ms\n`;

        // 详细的长任务信息
        markdown += `\n#### 主要长任务详情\n`;
        blocking.longTasks.slice(0, 5).forEach((task, index) => {
          markdown += `**任务 ${index + 1}**:\n`;
          markdown += `- 持续时间: ${Math.round(task.duration)}ms\n`;
          markdown += `- 阻塞时间: ${Math.round(task.blockingTime)}ms\n`;
          markdown += `- 任务类型: ${task.name || "未知"}\n`;
          markdown += `- 时间戳: ${task.timestamp}\n`;
          if (task.category) markdown += `- 分类: ${task.category}\n`;
          markdown += `\n`;
        });
      }
      markdown += `\n`;
    }

    // JavaScript执行分析
    if (extractedData.javascriptExecution) {
      const jsExec = extractedData.javascriptExecution;
      markdown += `### JavaScript执行分析\n`;
      markdown += `- **总执行时间**: ${Math.round(jsExec.totalExecutionTime)}ms\n`;
      markdown += `- **编译时间**: ${Math.round(jsExec.compilationTime)}ms\n`;
      markdown += `- **评估时间**: ${Math.round(jsExec.evaluationTime)}ms\n`;

      if (jsExec.heavyScripts && jsExec.heavyScripts.length > 0) {
        markdown += `- **重脚本数量**: ${jsExec.heavyScripts.length}\n`;
        markdown += `\n#### 重JavaScript脚本详情\n`;
        jsExec.heavyScripts.slice(0, 3).forEach((script, index) => {
          markdown += `**脚本 ${index + 1}**:\n`;
          markdown += `- URL: ${script.url}\n`;
          markdown += `- 总执行时间: ${Math.round(script.totalTime)}ms\n`;
          markdown += `- 编译时间: ${Math.round(script.compilationTime)}ms\n`;
          markdown += `- 评估时间: ${Math.round(script.evaluationTime)}ms\n`;
          markdown += `\n`;
        });
      }
      markdown += `\n`;
    }

    // 网络时序分析
    if (extractedData.networkTiming) {
      const network = extractedData.networkTiming;
      markdown += `### 网络时序分析\n`;
      markdown += `- **总请求数**: ${network.totalRequests}\n`;

      if (network.slowRequests && network.slowRequests.length > 0) {
        markdown += `- **慢请求数量**: ${network.slowRequests.length}\n`;
        markdown += `\n#### 慢请求详情\n`;
        network.slowRequests.slice(0, 3).forEach((request, index) => {
          markdown += `**请求 ${index + 1}**:\n`;
          markdown += `- URL: ${request.url}\n`;
          markdown += `- 加载时间: ${Math.round(request.totalTime)}ms\n`;
          markdown += `- 资源类型: ${request.type}\n`;
          if (request.size) markdown += `- 文件大小: ${this.formatFileSize(request.size)}\n`;
          markdown += `\n`;
        });
      }
      markdown += `\n`;
    }

    // 渲染管道分析
    if (extractedData.renderingPipeline) {
      const pipeline = extractedData.renderingPipeline;
      markdown += `### 渲染管道分析\n`;
      markdown += `- **总渲染时间**: ${Math.round(pipeline.totalRenderTime)}ms\n`;
      markdown += `- **样式重计算时间**: ${Math.round(pipeline.styleRecalcTime)}ms\n`;
      markdown += `- **布局时间**: ${Math.round(pipeline.layoutTime)}ms\n`;
      markdown += `- **绘制时间**: ${Math.round(pipeline.paintTime)}ms\n`;
      markdown += `- **渲染周期数**: ${pipeline.renderingCycles}\n`;

      if (pipeline.expensiveOperations && pipeline.expensiveOperations.length > 0) {
        markdown += `\n#### 昂贵的渲染操作\n`;
        pipeline.expensiveOperations.slice(0, 3).forEach((operation, index) => {
          markdown += `**操作 ${index + 1}**:\n`;
          markdown += `- 类型: ${operation.type}\n`;
          markdown += `- 持续时间: ${Math.round(operation.duration)}ms\n`;
          markdown += `- 时间戳: ${operation.timestamp}\n`;
          if (operation.elementsAffected)
            markdown += `- 影响元素: ${operation.elementsAffected}个\n`;
          markdown += `\n`;
        });
      }
      markdown += `\n`;
    }

    // 布局偏移详情 (Timeline文件)
    if (extractedData.coreWebVitals?.cls?.shifts) {
      const cls = extractedData.coreWebVitals.cls;
      markdown += `### 布局偏移分析\n`;
      markdown += `- **CLS总分**: ${cls.value}\n`;
      markdown += `- **偏移次数**: ${cls.totalShifts || cls.shifts.length}\n`;

      if (cls.shifts && cls.shifts.length > 0) {
        markdown += `\n#### 主要布局偏移详情\n`;
        cls.shifts.slice(0, 3).forEach((shift, index) => {
          markdown += `**偏移 ${index + 1}**:\n`;
          markdown += `- 偏移分数: ${shift.score}\n`;
          markdown += `- 发生时间: ${shift.timestamp}\n`;
          if (shift.impactedNodes && shift.impactedNodes.length > 0) {
            markdown += `- 影响元素: ${shift.impactedNodes.length}个\n`;
          }
          markdown += `\n`;
        });
      }
      markdown += `\n`;
    }

    // 发现的问题详情
    if (extractedData.problems && extractedData.problems.length > 0) {
      markdown += `## 发现的问题 (${extractedData.problems.length}个)\n\n`;

      // 按严重程度分组
      const problemsBySeverity = this.groupProblemsBySeverity(extractedData.problems);

      Object.entries(problemsBySeverity).forEach(([severity, problems]) => {
        if (problems.length > 0) {
          const severityLabel = this.getSeverityLabel(severity);
          markdown += `### ${severityLabel} (${problems.length}个)\n\n`;

          problems.slice(0, 5).forEach((problem, index) => {
            markdown += `#### ${index + 1}. ${problem.description || problem.type}\n`;

            // 基本信息
            if (problem.url || problem.resource) {
              markdown += `- **资源**: ${problem.url || problem.resource}\n`;
            }
            if (problem.impact) markdown += `- **性能影响**: ${Math.round(problem.impact)}ms\n`;
            if (problem.loadTime) markdown += `- **加载时间**: ${Math.round(problem.loadTime)}ms\n`;
            if (problem.size) markdown += `- **文件大小**: ${this.formatFileSize(problem.size)}\n`;
            if (problem.mimeType) markdown += `- **文件类型**: ${problem.mimeType}\n`;

            // 详细技术信息
            if (problem.delay) markdown += `- **延迟时间**: ${Math.round(problem.delay)}ms\n`;
            if (problem.transferSize)
              markdown += `- **传输大小**: ${this.formatFileSize(problem.transferSize)}\n`;
            if (problem.status) markdown += `- **HTTP状态**: ${problem.status}\n`;
            if (problem.resourceType) markdown += `- **资源类型**: ${problem.resourceType}\n`;

            // 串行加载问题的详细信息
            if (problem.type === "serial_script_loading") {
              if (problem.currentResource)
                markdown += `- **当前脚本**: ${problem.currentResource}\n`;
              if (problem.nextResource) markdown += `- **下一脚本**: ${problem.nextResource}\n`;
              if (problem.scriptChain && problem.scriptChain.length > 0) {
                markdown += `- **脚本链**: ${problem.scriptChain.length}个文件\n`;
                problem.scriptChain.slice(0, 5).forEach((script, i) => {
                  markdown += `  ${i + 1}. ${script.url || script.name} (${Math.round(script.loadTime || script.time || 0)}ms)\n`;
                });
              } else {
                // 如果没有scriptChain，显示当前和下一个资源
                markdown += `- **加载顺序**: \n`;
                markdown += `  1. ${problem.currentResource}\n`;
                markdown += `  2. ${problem.nextResource}\n`;
              }
            }

            // 并行加载机会的详细信息
            if (problem.type === "parallel_loading_opportunity") {
              if (problem.currentResource)
                markdown += `- **当前资源**: ${problem.currentResource}\n`;
              if (problem.nextResource) markdown += `- **下一资源**: ${problem.nextResource}\n`;
              if (problem.potentialSaving)
                markdown += `- **可节省时间**: ${Math.round(problem.potentialSaving)}ms\n`;
            }

            // 主线程阻塞的详细信息
            if (problem.type === "main_thread_blocking") {
              if (problem.blockingTime)
                markdown += `- **实际阻塞时间**: ${Math.round(problem.blockingTime)}ms\n`;
              if (problem.taskCount) markdown += `- **长任务数量**: ${problem.taskCount}个\n`;
              if (problem.longestTask)
                markdown += `- **最长单个任务**: ${Math.round(problem.longestTask)}ms\n`;
            }

            // 强制同步布局的详细信息
            if (problem.type === "forced_synchronous_layout") {
              if (problem.occurrences) markdown += `- **发生次数**: ${problem.occurrences}次\n`;
              if (problem.totalTime)
                markdown += `- **总耗时**: ${Math.round(problem.totalTime)}ms\n`;
              if (problem.averageTime)
                markdown += `- **平均耗时**: ${Math.round(problem.averageTime)}ms\n`;
            }

            // 网络相关问题的详细信息
            if (problem.type === "slow_network_requests") {
              if (problem.count) markdown += `- **慢请求数量**: ${problem.count}个\n`;
              if (problem.details && problem.details.length > 0) {
                markdown += `- **主要慢请求**: \n`;
                problem.details.slice(0, 3).forEach((detail, i) => {
                  markdown += `  ${i + 1}. ${detail.url?.split("/").pop() || detail.url} (${Math.round(detail.totalTime)}ms)\n`;
                });
              }
            }

            // JavaScript执行问题的详细信息
            if (problem.type === "heavy_javascript_execution") {
              if (problem.count) markdown += `- **重脚本数量**: ${problem.count}个\n`;
              if (problem.details && problem.details.length > 0) {
                markdown += `- **主要重脚本**: \n`;
                problem.details.slice(0, 3).forEach((detail, i) => {
                  markdown += `  ${i + 1}. ${detail.url?.split("/").pop() || detail.url} (${Math.round(detail.totalTime)}ms)\n`;
                });
              }
            }

            // 渲染管道问题的详细信息
            if (problem.type === "expensive_rendering_operations") {
              if (problem.count) markdown += `- **昂贵操作数量**: ${problem.count}个\n`;
              if (problem.details && problem.details.length > 0) {
                markdown += `- **主要昂贵操作**: \n`;
                problem.details.slice(0, 3).forEach((detail, i) => {
                  markdown += `  ${i + 1}. ${detail.type} (${Math.round(detail.duration)}ms)\n`;
                });
              }
            }

            // 缓存机会的详细信息
            if (problem.type === "caching_opportunities") {
              if (problem.count) markdown += `- **可缓存资源**: ${problem.count}个\n`;
              if (problem.potentialSaving)
                markdown += `- **潜在节省**: ${Math.round(problem.potentialSaving)}ms\n`;
              if (problem.details && problem.details.length > 0) {
                markdown += `- **主要资源**: \n`;
                problem.details.slice(0, 3).forEach((detail, i) => {
                  markdown += `  ${i + 1}. ${detail.url?.split("/").pop() || detail.url} (节省${Math.round(detail.potentialSaving)}ms)\n`;
                });
              }
            }

            // 压缩机会的详细信息
            if (problem.type === "compression_opportunities") {
              if (problem.count) markdown += `- **可压缩资源**: ${problem.count}个\n`;
              if (problem.potentialSaving)
                markdown += `- **潜在节省**: ${this.formatFileSize(problem.potentialSaving)}\n`;
              if (problem.details && problem.details.length > 0) {
                markdown += `- **主要资源**: \n`;
                problem.details.slice(0, 3).forEach((detail, i) => {
                  markdown += `  ${i + 1}. ${detail.url?.split("/").pop() || detail.url} (节省${this.formatFileSize(detail.potentialSaving)})\n`;
                });
              }
            }

            // 编译问题的详细信息
            if (problem.type === "slow_javascript_compilation") {
              if (problem.count) markdown += `- **编译慢脚本**: ${problem.count}个\n`;
              if (problem.details && problem.details.length > 0) {
                markdown += `- **主要问题脚本**: \n`;
                problem.details.slice(0, 3).forEach((detail, i) => {
                  markdown += `  ${i + 1}. ${detail.url?.split("/").pop() || detail.url} (编译${Math.round(detail.compilationTime)}ms)\n`;
                });
              }
            }

            // 执行瓶颈的详细信息
            if (problem.type === "javascript_execution_bottlenecks") {
              if (problem.count) markdown += `- **执行瓶颈**: ${problem.count}个\n`;
              if (problem.details && problem.details.length > 0) {
                markdown += `- **主要瓶颈**: \n`;
                problem.details.slice(0, 3).forEach((detail, i) => {
                  markdown += `  ${i + 1}. ${detail.functionName || "anonymous"} in ${detail.url?.split("/").pop() || detail.url} (${Math.round(detail.executionTime)}ms)\n`;
                });
              }
            }

            markdown += `\n`;
          });
        }
      });
    }

    // 性能建议
    if (extractedData.performanceMetrics?.recommendations) {
      const recommendations = extractedData.performanceMetrics.recommendations;
      if (recommendations.length > 0) {
        markdown += `## 性能优化建议 (${recommendations.length}个)\n\n`;

        recommendations.forEach((rec, index) => {
          const priorityIcon =
            rec.priority === "high" ? "🔴" : rec.priority === "medium" ? "🟡" : "🟢";
          markdown += `### ${priorityIcon} ${index + 1}. ${rec.title}\n`;
          markdown += `- **类别**: ${rec.category}\n`;
          markdown += `- **优先级**: ${rec.priority}\n`;
          markdown += `- **问题描述**: ${rec.description}\n`;
          markdown += `- **建议措施**:\n`;
          rec.actions.forEach((action) => {
            markdown += `  - ${action}\n`;
          });
          markdown += `\n`;
        });
      }
    }

    // 优化机会
    if (
      extractedData.optimizationOpportunities &&
      extractedData.optimizationOpportunities.length > 0
    ) {
      markdown += `## 具体优化机会 (${extractedData.optimizationOpportunities.length}个)\n\n`;

      // 按优先级排序
      const sortedOpportunities = extractedData.optimizationOpportunities.sort(
        (a, b) => (b.potentialSaving || 0) - (a.potentialSaving || 0)
      );

      sortedOpportunities.slice(0, 8).forEach((opportunity, index) => {
        markdown += `### ${index + 1}. ${opportunity.description || opportunity.type}\n`;
        markdown += `- **优先级**: ${opportunity.priority || "中"}\n`;
        if (opportunity.potentialSaving) {
          markdown += `- **潜在节省**: ${Math.round(opportunity.potentialSaving)}ms\n`;
        }

        // 详细的资源信息
        if (opportunity.resources && opportunity.resources.length > 0) {
          markdown += `- **涉及资源**: ${opportunity.resources.length}个文件\n`;
          opportunity.resources.slice(0, 5).forEach((resource, i) => {
            // 处理字符串类型的资源（URL）
            if (typeof resource === "string") {
              markdown += `  ${i + 1}. ${resource}\n`;
            } else {
              // 处理对象类型的资源
              markdown += `  ${i + 1}. ${resource.url || resource.name || resource}\n`;
              if (resource.size) markdown += `     大小: ${this.formatFileSize(resource.size)}\n`;
              if (resource.loadTime)
                markdown += `     加载时间: ${Math.round(resource.loadTime)}ms\n`;
            }
          });
        } else if (opportunity.resource) {
          // 单个资源的情况
          markdown += `- **目标资源**: ${opportunity.resource}\n`;
        }

        // 具体的技术建议
        if (opportunity.recommendation) {
          markdown += `- **实施建议**: ${opportunity.recommendation}\n`;
        }

        // 根据类型添加具体的技术细节
        if (opportunity.type === "resource_bundling") {
          if (opportunity.bundleSize)
            markdown += `- **合并后大小**: ${this.formatFileSize(opportunity.bundleSize)}\n`;
          if (opportunity.requestReduction)
            markdown += `- **减少请求数**: ${opportunity.requestReduction}个\n`;
        }

        if (opportunity.type === "preload_opportunity") {
          if (opportunity.criticalResource)
            markdown += `- **关键资源**: ${opportunity.criticalResource}\n`;
          if (opportunity.resource) markdown += `- **目标资源**: ${opportunity.resource}\n`;
          if (opportunity.preloadType) markdown += `- **预加载类型**: ${opportunity.preloadType}\n`;
          if (opportunity.implementation) {
            markdown += `- **实施代码**: \n`;
            markdown += `  \`\`\`html\n  ${opportunity.implementation}\n  \`\`\`\n`;
          }
        }

        if (opportunity.type === "compression_opportunity") {
          if (opportunity.currentSize)
            markdown += `- **当前大小**: ${this.formatFileSize(opportunity.currentSize)}\n`;
          if (opportunity.compressedSize)
            markdown += `- **压缩后大小**: ${this.formatFileSize(opportunity.compressedSize)}\n`;
          if (opportunity.compressionRatio)
            markdown += `- **压缩比**: ${Math.round(opportunity.compressionRatio * 100)}%\n`;
        }

        markdown += `\n`;
      });
    }

    // 添加原始数据摘要供AI参考
    if (
      extractedData.coreWebVitals ||
      extractedData.mainThreadBlocking ||
      extractedData.coreMetrics ||
      extractedData.javascriptExecution ||
      extractedData.networkTiming ||
      extractedData.renderingPipeline
    ) {
      markdown += `## 原始数据摘要\n\n`;
      markdown += `以下是关键的原始数据，供深度分析使用：\n\n`;

      // Core Web Vitals原始数据
      if (extractedData.coreWebVitals) {
        markdown += `### Core Web Vitals原始数据\n`;
        const vitals = extractedData.coreWebVitals;
        if (vitals.fcp) {
          markdown += `- **FCP事件**: 时间戳 ${vitals.fcp.timestamp}, 值 ${vitals.fcp.value}ms\n`;
        }
        if (vitals.lcp) {
          markdown += `- **LCP事件**: 时间戳 ${vitals.lcp.timestamp}, 值 ${vitals.lcp.value}ms\n`;
          if (vitals.lcp.element) markdown += `  - 元素类型: ${vitals.lcp.element.type}\n`;
          if (vitals.lcp.size) markdown += `  - 元素大小: ${vitals.lcp.size}px²\n`;
        }
        if (vitals.cls?.shifts) {
          markdown += `- **CLS详情**: 总分 ${vitals.cls.value}, ${vitals.cls.shifts.length}次偏移\n`;
        }
        if (vitals.fid) {
          markdown += `- **FID事件**: 延迟 ${vitals.fid.value}ms, 输入类型 ${vitals.fid.inputType}\n`;
        }
        markdown += `\n`;
      }

      // 主线程详细数据
      if (extractedData.mainThreadBlocking?.longTasks) {
        markdown += `### 主线程详细数据\n`;
        const blocking = extractedData.mainThreadBlocking;
        markdown += `- **总阻塞时间**: ${blocking.totalBlockingTime}ms\n`;
        markdown += `- **长任务分布**: \n`;
        const tasksByDuration = blocking.longTasks.reduce((acc, task) => {
          const bucket = Math.floor(task.duration / 100) * 100;
          acc[bucket] = (acc[bucket] || 0) + 1;
          return acc;
        }, {});
        Object.entries(tasksByDuration).forEach(([duration, count]) => {
          markdown += `  - ${duration}-${parseInt(duration, 10) + 99}ms: ${count}个任务\n`;
        });
        markdown += `\n`;
      }

      // JavaScript执行详细数据
      if (extractedData.javascriptExecution) {
        markdown += `### JavaScript执行详细数据\n`;
        const jsExec = extractedData.javascriptExecution;
        markdown += `- **执行时间分布**: \n`;
        markdown += `  - 总执行时间: ${Math.round(jsExec.totalExecutionTime)}ms\n`;
        markdown += `  - 编译时间: ${Math.round(jsExec.compilationTime)}ms (${Math.round((jsExec.compilationTime / jsExec.totalExecutionTime) * 100)}%)\n`;
        markdown += `  - 评估时间: ${Math.round(jsExec.evaluationTime)}ms (${Math.round((jsExec.evaluationTime / jsExec.totalExecutionTime) * 100)}%)\n`;

        if (jsExec.heavyScripts && jsExec.heavyScripts.length > 0) {
          markdown += `- **重脚本分析**: \n`;
          jsExec.heavyScripts.slice(0, 3).forEach((script, index) => {
            markdown += `  ${index + 1}. ${script.url.split("/").pop()} - ${Math.round(script.totalTime)}ms\n`;
          });
        }
        markdown += `\n`;
      }

      // 网络时序详细数据
      if (extractedData.networkTiming) {
        markdown += `### 网络时序详细数据\n`;
        const network = extractedData.networkTiming;
        markdown += `- **请求统计**: \n`;
        markdown += `  - 总请求数: ${network.totalRequests}\n`;

        if (Object.keys(network.requestsByType).length > 0) {
          markdown += `  - 请求类型分布: \n`;
          Object.entries(network.requestsByType).forEach(([type, count]) => {
            markdown += `    - ${type}: ${count}个\n`;
          });
        }

        if (network.slowRequests && network.slowRequests.length > 0) {
          markdown += `- **慢请求分析**: \n`;
          const avgSlowTime =
            network.slowRequests.reduce((sum, req) => sum + req.totalTime, 0) /
            network.slowRequests.length;
          markdown += `  - 平均慢请求时间: ${Math.round(avgSlowTime)}ms\n`;
          markdown += `  - 最慢请求: ${Math.round(Math.max(...network.slowRequests.map((r) => r.totalTime)))}ms\n`;
        }
        markdown += `\n`;
      }

      // 渲染管道详细数据
      if (extractedData.renderingPipeline) {
        markdown += `### 渲染管道详细数据\n`;
        const pipeline = extractedData.renderingPipeline;
        markdown += `- **渲染时间分布**: \n`;
        markdown += `  - 样式重计算: ${Math.round(pipeline.styleRecalcTime)}ms (${Math.round((pipeline.styleRecalcTime / pipeline.totalRenderTime) * 100)}%)\n`;
        markdown += `  - 布局计算: ${Math.round(pipeline.layoutTime)}ms (${Math.round((pipeline.layoutTime / pipeline.totalRenderTime) * 100)}%)\n`;
        markdown += `  - 绘制操作: ${Math.round(pipeline.paintTime)}ms (${Math.round((pipeline.paintTime / pipeline.totalRenderTime) * 100)}%)\n`;
        markdown += `  - 合成操作: ${Math.round(pipeline.compositeTime)}ms (${Math.round((pipeline.compositeTime / pipeline.totalRenderTime) * 100)}%)\n`;
        markdown += `- **渲染效率**: \n`;
        markdown += `  - 渲染周期数: ${pipeline.renderingCycles}\n`;
        markdown += `  - 平均每周期时间: ${Math.round(pipeline.totalRenderTime / pipeline.renderingCycles)}ms\n`;
        markdown += `\n`;
      }

      // 关键渲染路径数据
      if (extractedData.criticalRenderingPath) {
        markdown += `### 关键渲染路径数据\n`;
        const crp = extractedData.criticalRenderingPath;
        markdown += `- **关键资源**: ${crp.criticalResources?.length || 0}个\n`;
        markdown += `- **阻塞资源**: ${crp.blockingResources?.length || 0}个\n`;
        markdown += `- **关键路径总时间**: ${Math.round(crp.totalCriticalTime || 0)}ms\n`;

        if (crp.optimizationOpportunities && crp.optimizationOpportunities.length > 0) {
          const totalSaving = crp.optimizationOpportunities.reduce(
            (sum, opp) => sum + (opp.potentialSaving || 0),
            0
          );
          markdown += `- **优化潜力**: ${Math.round(totalSaving)}ms\n`;
        }
        markdown += `\n`;
      }

      // 内存使用数据
      if (extractedData.memoryUsage) {
        markdown += `### 内存使用数据\n`;
        const memory = extractedData.memoryUsage;
        markdown += `- **内存峰值**: ${this.formatFileSize(memory.peakMemoryUsage || 0)}\n`;
        markdown += `- **平均内存**: ${this.formatFileSize(memory.averageMemoryUsage || 0)}\n`;
        markdown += `- **GC事件**: ${memory.gcEvents?.length || 0}次\n`;
        if (memory.memoryPressure) {
          markdown += `- **内存压力**: 检测到内存压力问题\n`;
        }
        markdown += `\n`;
      }

      // 资源加载详细数据
      if (extractedData.coreMetrics) {
        markdown += `### 资源加载详细数据\n`;
        const metrics = extractedData.coreMetrics;
        markdown += `- **加载时间线**: \n`;
        if (metrics.firstRequestTime && metrics.lastRequestTime) {
          const totalTime = metrics.lastRequestTime - metrics.firstRequestTime;
          markdown += `  - 首个请求: ${new Date(metrics.firstRequestTime).toISOString()}\n`;
          markdown += `  - 最后请求: ${new Date(metrics.lastRequestTime).toISOString()}\n`;
          markdown += `  - 总加载时间: ${Math.round(totalTime)}ms\n`;
        }
        markdown += `- **数据传输效率**: \n`;
        if (metrics.totalTransferSize && metrics.totalUncompressedSize) {
          const compressionRatio =
            (1 - metrics.totalTransferSize / metrics.totalUncompressedSize) * 100;
          markdown += `  - 压缩比: ${Math.round(compressionRatio)}%\n`;
          markdown += `  - 传输效率: ${Math.round((metrics.totalUncompressedSize / metrics.totalTransferSize) * 100) / 100}x\n`;
        }
        markdown += `\n`;
      }
    }

    // 技术建议
    markdown += `## 技术分析要求\n\n`;
    markdown += `基于以上详细数据，请提供专业的性能优化分析：\n\n`;
    markdown += `### 1. 深度问题诊断\n`;
    markdown += `- 分析每个性能问题的根本原因\n`;
    markdown += `- 识别问题之间的关联性和依赖关系\n`;
    markdown += `- 评估问题对用户体验的具体影响\n\n`;
    markdown += `### 2. 优化策略制定\n`;
    markdown += `- 按ROI（投入产出比）排序优化建议\n`;
    markdown += `- 区分短期快速修复和长期架构优化\n`;
    markdown += `- 考虑技术实施的复杂度和风险\n\n`;
    markdown += `### 3. 具体实施方案\n`;
    markdown += `- 提供详细的代码示例和配置\n`;
    markdown += `- 说明实施步骤和验证方法\n`;
    markdown += `- 给出性能监控和测试建议\n\n`;
    markdown += `### 4. 效果预估\n`;
    markdown += `- 量化每项优化的预期性能提升\n`;
    markdown += `- 评估对Core Web Vitals的改善效果\n`;
    markdown += `- 预测用户体验和业务指标的改善\n\n`;
    markdown += `### 5. 风险控制\n`;
    markdown += `- 识别实施过程中的潜在风险\n`;
    markdown += `- 提供回滚方案和应急措施\n`;
    markdown += `- 建议渐进式部署策略\n\n`;

    return markdown;
  }

  /**
   * 批量生成提示
   * @param {Object} analysisResults - 分析结果
   * @param {Array} promptTypes - 要生成的提示类型
   * @param {Object} options - 生成选项
   */
  generateBatchPrompts(analysisResults, promptTypes = [], options = {}) {
    const prompts = {};

    if (promptTypes.includes("performance") || promptTypes.length === 0) {
      prompts.performance = this.generatePerformanceAnalysisPrompt(analysisResults, options);
    }

    if (promptTypes.includes("blocking") || promptTypes.length === 0) {
      if (analysisResults.blocking) {
        prompts.blocking = this.generateBlockingIssuesPrompt(analysisResults.blocking, options);
      }
    }

    if (promptTypes.includes("resource") || promptTypes.length === 0) {
      if (analysisResults.resource) {
        prompts.resource = this.generateResourceOptimizationPrompt(
          analysisResults.resource,
          options
        );
      }
    }

    if (promptTypes.includes("timing") || promptTypes.length === 0) {
      if (analysisResults.timing) {
        prompts.timing = this.generateTimingOptimizationPrompt(analysisResults.timing, options);
      }
    }

    if (promptTypes.includes("comprehensive") || promptTypes.length === 0) {
      prompts.comprehensive = this.generateComprehensiveAuditPrompt(analysisResults, options);
    }

    return prompts;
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
   * 按严重程度分组问题
   */
  groupProblemsBySeverity(problems) {
    const groups = {
      critical: [],
      high: [],
      medium: [],
      low: [],
    };

    problems.forEach((problem) => {
      const severity = problem.severity || "medium";
      if (groups[severity]) {
        groups[severity].push(problem);
      }
    });

    return groups;
  }

  /**
   * 获取严重程度标签
   */
  getSeverityLabel(severity) {
    const labels = {
      critical: "🔴 严重问题",
      high: "🟡 高优先级问题",
      medium: "🔵 中等问题",
      low: "⚪ 低优先级问题",
    };
    return labels[severity] || "🔵 中等问题";
  }

  /**
   * 构建分析上下文
   */
  buildAnalysisContext(analysisResults, options = {}) {
    const context = {
      url: options.url || "未指定",
      timestamp: new Date().toISOString(),
      pageType: options.pageType || "网页",
      metrics: this.formatMetrics(analysisResults.metrics || {}),
      problems: this.formatProblems(analysisResults.problems || []),
      analysisResults: this.formatAnalysisResults(analysisResults),
    };

    return context;
  }

  /**
   * 构建阻塞问题上下文
   */
  buildBlockingContext(blockingResults, _options = {}) {
    return {
      blockingAnalysis: this.formatBlockingAnalysis(blockingResults),
      jsBlockingIssues: this.formatIssues(blockingResults.javascriptBlocking || []),
      cssBlockingIssues: this.formatIssues(blockingResults.cssBlocking || []),
      thirdPartyImpact: this.formatIssues(blockingResults.thirdPartyImpact || []),
    };
  }

  /**
   * 构建资源问题上下文
   */
  buildResourceContext(resourceResults, _options = {}) {
    return {
      resourceAnalysis: this.formatResourceAnalysis(resourceResults),
      sizeIssues: this.formatIssues(resourceResults.sizeIssues || []),
      loadTimeIssues: this.formatIssues(resourceResults.loadTimeIssues || []),
      cachingIssues: this.formatIssues(resourceResults.cachingIssues || []),
      compressionOpportunities: this.formatIssues(resourceResults.compressionOpportunities || []),
    };
  }

  /**
   * 构建时序问题上下文
   */
  buildTimingContext(timingResults, _options = {}) {
    return {
      timingAnalysis: this.formatTimingAnalysis(timingResults),
      criticalPathTiming: this.formatIssues(timingResults.criticalPathTiming || []),
      resourceLoadTiming: this.formatIssues(timingResults.resourceLoadTiming || []),
      interactionTiming: this.formatIssues(timingResults.interactionTiming || []),
      parallelizationOpportunities: this.formatIssues(
        timingResults.parallelizationOpportunities || []
      ),
    };
  }

  /**
   * 构建综合上下文
   */
  buildComprehensiveContext(allResults, options = {}) {
    return {
      url: options.url || "未指定",
      timestamp: new Date().toISOString(),
      pageType: options.pageType || "网页",
      coreWebVitals: this.formatCoreWebVitals(allResults.coreWebVitals || {}),
      blockingAnalysis: this.formatBlockingAnalysis(allResults.blocking || {}),
      resourceAnalysis: this.formatResourceAnalysis(allResults.resource || {}),
      timingAnalysis: this.formatTimingAnalysis(allResults.timing || {}),
      problemSummary: this.formatProblemSummary(allResults),
      optimizationOpportunities: this.formatOptimizationOpportunities(allResults),
    };
  }

  /**
   * 填充模板
   */
  fillTemplate(template, context) {
    let result = template;

    for (const [key, value] of Object.entries(context)) {
      const placeholder = `{${key}}`;
      result = result.replace(new RegExp(placeholder, "g"), value || "暂无数据");
    }

    return result;
  }

  /**
   * 格式化指标
   */
  formatMetrics(metrics) {
    if (!metrics || Object.keys(metrics).length === 0) {
      return "暂无性能指标数据";
    }

    const lines = [];

    if (metrics.domContentLoaded) {
      lines.push(`- DOM内容加载时间: ${metrics.domContentLoaded}ms`);
    }

    if (metrics.pageLoad) {
      lines.push(`- 页面完全加载时间: ${metrics.pageLoad}ms`);
    }

    if (metrics.resourceCount) {
      lines.push(`- 资源总数: ${metrics.resourceCount}个`);
    }

    if (metrics.totalSize) {
      lines.push(`- 总传输大小: ${this.formatBytes(metrics.totalSize)}`);
    }

    return lines.length > 0 ? lines.join("\n") : "暂无性能指标数据";
  }

  /**
   * 格式化问题列表
   */
  formatProblems(problems) {
    if (!Array.isArray(problems) || problems.length === 0) {
      return "未发现明显的性能问题";
    }

    const lines = problems
      .slice(0, this.config.promptOptions?.maxProblemsPerPrompt || 5)
      .map((problem, index) => {
        const severity = problem.severity || "未知";
        const type = problem.type || "未分类";
        const description = problem.description || problem.message || "无描述";
        const impact = problem.impact ? ` (影响: ${problem.impact}ms)` : "";

        return `${index + 1}. [${severity.toUpperCase()}] ${type}: ${description}${impact}`;
      });

    return lines.join("\n");
  }

  /**
   * 格式化分析结果
   */
  formatAnalysisResults(analysisResults) {
    const sections = [];

    if (analysisResults.blocking) {
      const blocking = analysisResults.blocking;
      sections.push(`### 阻塞问题分析
- JavaScript阻塞问题: ${blocking.javascriptBlocking?.length || 0}个
- CSS阻塞问题: ${blocking.cssBlocking?.length || 0}个
- 第三方脚本影响: ${blocking.thirdPartyImpact?.length || 0}个`);
    }

    if (analysisResults.resource) {
      const resource = analysisResults.resource;
      sections.push(`### 资源问题分析
- 大小问题: ${resource.sizeIssues?.length || 0}个
- 加载时间问题: ${resource.loadTimeIssues?.length || 0}个
- 缓存策略问题: ${resource.cachingIssues?.length || 0}个
- 压缩优化机会: ${resource.compressionOpportunities?.length || 0}个`);
    }

    if (analysisResults.timing) {
      const timing = analysisResults.timing;
      sections.push(`### 时序问题分析
- 关键路径时序问题: ${timing.criticalPathTiming?.length || 0}个
- 资源加载时序问题: ${timing.resourceLoadTiming?.length || 0}个
- 交互响应问题: ${timing.interactionTiming?.length || 0}个
- 并行化机会: ${timing.parallelizationOpportunities?.length || 0}个`);
    }

    return sections.length > 0 ? sections.join("\n\n") : "暂无详细分析结果";
  }

  /**
   * 格式化阻塞分析
   */
  formatBlockingAnalysis(blockingResults) {
    if (!blockingResults || Object.keys(blockingResults).length === 0) {
      return "暂无阻塞问题分析数据";
    }

    const summary = [];

    if (blockingResults.javascriptBlocking?.length > 0) {
      summary.push(`发现 ${blockingResults.javascriptBlocking.length} 个JavaScript阻塞问题`);
    }

    if (blockingResults.cssBlocking?.length > 0) {
      summary.push(`发现 ${blockingResults.cssBlocking.length} 个CSS阻塞问题`);
    }

    if (blockingResults.thirdPartyImpact?.length > 0) {
      summary.push(`发现 ${blockingResults.thirdPartyImpact.length} 个第三方脚本影响问题`);
    }

    const totalRecommendations = blockingResults.recommendations?.length || 0;
    if (totalRecommendations > 0) {
      summary.push(`生成了 ${totalRecommendations} 条优化建议`);
    }

    return summary.length > 0 ? summary.join("，") : "暂无阻塞问题";
  }

  /**
   * 格式化资源分析
   */
  formatResourceAnalysis(resourceResults) {
    if (!resourceResults || Object.keys(resourceResults).length === 0) {
      return "暂无资源问题分析数据";
    }

    const summary = [];

    if (resourceResults.sizeIssues?.length > 0) {
      summary.push(`发现 ${resourceResults.sizeIssues.length} 个资源大小问题`);
    }

    if (resourceResults.loadTimeIssues?.length > 0) {
      summary.push(`发现 ${resourceResults.loadTimeIssues.length} 个加载时间问题`);
    }

    if (resourceResults.cachingIssues?.length > 0) {
      summary.push(`发现 ${resourceResults.cachingIssues.length} 个缓存策略问题`);
    }

    if (resourceResults.compressionOpportunities?.length > 0) {
      summary.push(`发现 ${resourceResults.compressionOpportunities.length} 个压缩优化机会`);
    }

    const totalRecommendations = resourceResults.recommendations?.length || 0;
    if (totalRecommendations > 0) {
      summary.push(`生成了 ${totalRecommendations} 条优化建议`);
    }

    return summary.length > 0 ? summary.join("，") : "暂无资源问题";
  }

  /**
   * 格式化时序分析
   */
  formatTimingAnalysis(timingResults) {
    if (!timingResults || Object.keys(timingResults).length === 0) {
      return "暂无时序问题分析数据";
    }

    const summary = [];

    if (timingResults.criticalPathTiming?.length > 0) {
      summary.push(`发现 ${timingResults.criticalPathTiming.length} 个关键路径时序问题`);
    }

    if (timingResults.resourceLoadTiming?.length > 0) {
      summary.push(`发现 ${timingResults.resourceLoadTiming.length} 个资源加载时序问题`);
    }

    if (timingResults.interactionTiming?.length > 0) {
      summary.push(`发现 ${timingResults.interactionTiming.length} 个交互响应问题`);
    }

    if (timingResults.parallelizationOpportunities?.length > 0) {
      summary.push(`发现 ${timingResults.parallelizationOpportunities.length} 个并行化优化机会`);
    }

    const totalRecommendations = timingResults.recommendations?.length || 0;
    if (totalRecommendations > 0) {
      summary.push(`生成了 ${totalRecommendations} 条优化建议`);
    }

    return summary.length > 0 ? summary.join("，") : "暂无时序问题";
  }

  /**
   * 格式化Core Web Vitals
   */
  formatCoreWebVitals(coreWebVitals) {
    if (!coreWebVitals || Object.keys(coreWebVitals).length === 0) {
      return "暂无Core Web Vitals数据";
    }

    const lines = [];

    if (coreWebVitals.fcp) {
      lines.push(
        `- First Contentful Paint (FCP): ${coreWebVitals.fcp.value}ms (${this.getVitalRating(coreWebVitals.fcp.value, "fcp")})`
      );
    }

    if (coreWebVitals.lcp) {
      lines.push(
        `- Largest Contentful Paint (LCP): ${coreWebVitals.lcp.value}ms (${this.getVitalRating(coreWebVitals.lcp.value, "lcp")})`
      );
    }

    if (coreWebVitals.cls) {
      lines.push(
        `- Cumulative Layout Shift (CLS): ${coreWebVitals.cls.value} (${this.getVitalRating(coreWebVitals.cls.value, "cls")})`
      );
    }

    if (coreWebVitals.fid) {
      lines.push(
        `- First Input Delay (FID): ${coreWebVitals.fid.value}ms (${this.getVitalRating(coreWebVitals.fid.value, "fid")})`
      );
    }

    return lines.length > 0 ? lines.join("\n") : "暂无Core Web Vitals数据";
  }

  /**
   * 格式化问题汇总
   */
  formatProblemSummary(allResults) {
    const problems = [];

    // 收集所有问题
    if (allResults.blocking) {
      problems.push(...(allResults.blocking.javascriptBlocking || []));
      problems.push(...(allResults.blocking.cssBlocking || []));
      problems.push(...(allResults.blocking.thirdPartyImpact || []));
    }

    if (allResults.resource) {
      problems.push(...(allResults.resource.sizeIssues || []));
      problems.push(...(allResults.resource.loadTimeIssues || []));
      problems.push(...(allResults.resource.cachingIssues || []));
      problems.push(...(allResults.resource.compressionOpportunities || []));
    }

    if (allResults.timing) {
      problems.push(...(allResults.timing.criticalPathTiming || []));
      problems.push(...(allResults.timing.resourceLoadTiming || []));
      problems.push(...(allResults.timing.interactionTiming || []));
    }

    // 按严重程度分组
    const severityGroups = {
      critical: problems.filter((p) => p.severity === "critical"),
      high: problems.filter((p) => p.severity === "high"),
      medium: problems.filter((p) => p.severity === "medium"),
      low: problems.filter((p) => p.severity === "low"),
    };

    const lines = [];
    lines.push(`总问题数: ${problems.length}个`);

    if (severityGroups.critical.length > 0) {
      lines.push(`- 严重问题: ${severityGroups.critical.length}个`);
    }
    if (severityGroups.high.length > 0) {
      lines.push(`- 高优先级问题: ${severityGroups.high.length}个`);
    }
    if (severityGroups.medium.length > 0) {
      lines.push(`- 中优先级问题: ${severityGroups.medium.length}个`);
    }
    if (severityGroups.low.length > 0) {
      lines.push(`- 低优先级问题: ${severityGroups.low.length}个`);
    }

    return lines.join("\n");
  }

  /**
   * 格式化优化机会
   */
  formatOptimizationOpportunities(allResults) {
    const opportunities = [];

    // 收集所有建议
    if (allResults.blocking?.recommendations) {
      opportunities.push(...allResults.blocking.recommendations);
    }

    if (allResults.resource?.recommendations) {
      opportunities.push(...allResults.resource.recommendations);
    }

    if (allResults.timing?.recommendations) {
      opportunities.push(...allResults.timing.recommendations);
    }

    if (opportunities.length === 0) {
      return "暂无优化机会数据";
    }

    // 按优先级排序
    opportunities.sort((a, b) => {
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      return (priorityOrder[b.priority] || 0) - (priorityOrder[a.priority] || 0);
    });

    const lines = opportunities.slice(0, 10).map((opp, index) => {
      const priority = opp.priority || "未知";
      const title = opp.title || opp.category || "优化建议";
      const impact = opp.totalImpact ? ` (预期收益: ${opp.totalImpact}ms)` : "";

      return `${index + 1}. [${priority.toUpperCase()}] ${title}${impact}`;
    });

    return lines.join("\n");
  }

  /**
   * 格式化问题详情
   */
  formatIssues(issues) {
    if (!Array.isArray(issues) || issues.length === 0) {
      return "暂无相关问题";
    }

    const lines = issues.slice(0, 5).map((issue, index) => {
      const type = issue.type || "未分类";
      const severity = issue.severity || "未知";
      const description = issue.description || issue.message || "无描述";
      const impact = issue.impact ? ` (影响: ${issue.impact}ms)` : "";
      const url = issue.url ? `\n  资源: ${issue.url}` : "";

      return `${index + 1}. [${severity.toUpperCase()}] ${type}: ${description}${impact}${url}`;
    });

    if (issues.length > 5) {
      lines.push(`... 还有 ${issues.length - 5} 个类似问题`);
    }

    return lines.join("\n");
  }

  /**
   * 获取Core Web Vitals评级
   */
  getVitalRating(value, metric) {
    const thresholds = this.config.thresholds?.coreWebVitals?.[metric];
    if (!thresholds) return "未知";

    if (value <= thresholds.good) return "良好";
    if (value <= thresholds.needsImprovement) return "需要改进";
    return "较差";
  }

  /**
   * 格式化字节大小
   */
  formatBytes(bytes) {
    if (bytes === 0) return "0 Bytes";

    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return `${parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`;
  }

  /**
   * 统计问题数量
   */
  countProblems(analysisResults) {
    let count = 0;

    if (analysisResults.problems) {
      count += analysisResults.problems.length;
    }

    if (analysisResults.blocking) {
      count += analysisResults.blocking.javascriptBlocking?.length || 0;
      count += analysisResults.blocking.cssBlocking?.length || 0;
      count += analysisResults.blocking.thirdPartyImpact?.length || 0;
    }

    if (analysisResults.resource) {
      count += analysisResults.resource.sizeIssues?.length || 0;
      count += analysisResults.resource.loadTimeIssues?.length || 0;
      count += analysisResults.resource.cachingIssues?.length || 0;
      count += analysisResults.resource.compressionOpportunities?.length || 0;
    }

    if (analysisResults.timing) {
      count += analysisResults.timing.criticalPathTiming?.length || 0;
      count += analysisResults.timing.resourceLoadTiming?.length || 0;
      count += analysisResults.timing.interactionTiming?.length || 0;
    }

    return count;
  }

  /**
   * 统计所有问题数量
   */
  countAllProblems(allResults) {
    return this.countProblems(allResults);
  }

  /**
   * 评估整体严重程度
   */
  assessOverallSeverity(analysisResults) {
    const problems = [];

    // 收集所有问题的严重程度
    if (analysisResults.problems) {
      problems.push(...analysisResults.problems.map((p) => p.severity));
    }

    // 简化评估逻辑
    if (problems.some((s) => s === "critical")) return "critical";
    if (problems.some((s) => s === "high")) return "high";
    if (problems.some((s) => s === "medium")) return "medium";
    if (problems.some((s) => s === "low")) return "low";

    return "unknown";
  }

  /**
   * 评估综合严重程度
   */
  assessComprehensiveSeverity(allResults) {
    return this.assessOverallSeverity(allResults);
  }
}

export default AIPromptGenerator;
