#!/usr/bin/env node

/**
 * AI提示生成器测试脚本
 * 测试AI提示生成器的各种功能
 */

import chalk from "chalk";
import { AIPromptGenerator } from "../src/ai-prompt-generator.js";

/**
 * 创建模拟分析结果
 */
function createMockAnalysisResults() {
  return {
    metrics: {
      domContentLoaded: 2500,
      pageLoad: 4000,
      resourceCount: 30,
      totalSize: 1500000,
    },

    problems: [
      {
        type: "large_resource",
        severity: "high",
        description: "图片文件过大",
        impact: 800,
      },
      {
        type: "render_blocking",
        severity: "medium",
        description: "CSS阻塞渲染",
        impact: 300,
      },
    ],

    blocking: {
      javascriptBlocking: [
        {
          type: "render_blocking_script",
          severity: "high",
          url: "https://example.com/app.js",
          impact: 600,
        },
      ],
      cssBlocking: [
        {
          type: "render_blocking_css",
          severity: "medium",
          url: "https://example.com/styles.css",
          impact: 200,
        },
      ],
      thirdPartyImpact: [
        {
          type: "third_party_blocking",
          severity: "medium",
          domain: "analytics.google.com",
          impact: 400,
        },
      ],
      recommendations: [
        {
          category: "javascript_optimization",
          priority: "high",
          title: "优化JavaScript加载",
          totalImpact: 600,
        },
      ],
    },

    resource: {
      sizeIssues: [
        {
          type: "large_resource",
          severity: "high",
          url: "https://example.com/image.jpg",
          size: 2000000,
          impact: 800,
        },
      ],
      loadTimeIssues: [
        {
          type: "slow_resource",
          severity: "medium",
          url: "https://example.com/font.woff2",
          loadTime: 1000,
          impact: 500,
        },
      ],
      cachingIssues: [
        {
          type: "missing_cache_headers",
          severity: "low",
          url: "https://example.com/api/data.json",
          impact: 200,
        },
      ],
      compressionOpportunities: [
        {
          type: "compression_opportunity",
          severity: "medium",
          url: "https://example.com/script.js",
          currentSize: 300000,
          estimatedSaving: 100000,
          impact: 300,
        },
      ],
      recommendations: [
        {
          category: "image_optimization",
          priority: "high",
          title: "优化图片资源",
          totalImpact: 800,
        },
      ],
    },

    timing: {
      criticalPathTiming: [
        {
          type: "slow_dom_content_loaded",
          severity: "medium",
          timing: 2500,
          impact: 500,
        },
      ],
      resourceLoadTiming: [],
      interactionTiming: [
        {
          type: "high_first_input_delay",
          severity: "medium",
          timing: 150,
          impact: 150,
        },
      ],
      parallelizationOpportunities: [
        {
          type: "preload_opportunity",
          severity: "low",
          resource: "https://example.com/critical.css",
          potentialSaving: 200,
          impact: 200,
        },
      ],
      recommendations: [
        {
          category: "timing_optimization",
          priority: "medium",
          title: "优化时序问题",
          totalImpact: 650,
        },
      ],
    },

    coreWebVitals: {
      fcp: { value: 2000 },
      lcp: { value: 3500 },
      cls: { value: 0.12 },
      fid: { value: 150 },
    },
  };
}

/**
 * 测试AI提示生成器
 */
async function testAIPromptGenerator() {
  console.log(chalk.blue("🧪 测试AI提示生成器..."));

  try {
    const generator = new AIPromptGenerator();
    const analysisResults = createMockAnalysisResults();

    console.log(chalk.green("✅ AIPromptGenerator实例创建成功"));

    // 测试性能分析提示生成
    const performancePrompt = generator.generatePerformanceAnalysisPrompt(analysisResults, {
      url: "https://example.com",
      pageType: "测试页面",
    });

    console.log(chalk.gray("性能分析提示:"));
    console.log(chalk.gray("- 系统提示长度:"), performancePrompt.system.length);
    console.log(chalk.gray("- 用户提示长度:"), performancePrompt.user.length);
    console.log(chalk.gray("- 问题数量:"), performancePrompt.metadata.problemCount);
    console.log(chalk.gray("- 严重程度:"), performancePrompt.metadata.severity);

    // 测试阻塞问题提示生成
    const blockingPrompt = generator.generateBlockingIssuesPrompt(analysisResults.blocking);

    console.log(chalk.gray("阻塞问题提示:"));
    console.log(chalk.gray("- 系统提示长度:"), blockingPrompt.system.length);
    console.log(chalk.gray("- 用户提示长度:"), blockingPrompt.user.length);
    console.log(chalk.gray("- JS问题:"), blockingPrompt.metadata.jsIssues);
    console.log(chalk.gray("- CSS问题:"), blockingPrompt.metadata.cssIssues);
    console.log(chalk.gray("- 第三方问题:"), blockingPrompt.metadata.thirdPartyIssues);

    // 测试资源优化提示生成
    const resourcePrompt = generator.generateResourceOptimizationPrompt(analysisResults.resource);

    console.log(chalk.gray("资源优化提示:"));
    console.log(chalk.gray("- 系统提示长度:"), resourcePrompt.system.length);
    console.log(chalk.gray("- 用户提示长度:"), resourcePrompt.user.length);
    console.log(chalk.gray("- 大小问题:"), resourcePrompt.metadata.sizeIssues);
    console.log(chalk.gray("- 加载时间问题:"), resourcePrompt.metadata.loadTimeIssues);
    console.log(chalk.gray("- 缓存问题:"), resourcePrompt.metadata.cachingIssues);
    console.log(chalk.gray("- 压缩机会:"), resourcePrompt.metadata.compressionOpportunities);

    // 测试时序优化提示生成
    const timingPrompt = generator.generateTimingOptimizationPrompt(analysisResults.timing);

    console.log(chalk.gray("时序优化提示:"));
    console.log(chalk.gray("- 系统提示长度:"), timingPrompt.system.length);
    console.log(chalk.gray("- 用户提示长度:"), timingPrompt.user.length);
    console.log(chalk.gray("- 关键路径问题:"), timingPrompt.metadata.criticalPathIssues);
    console.log(chalk.gray("- 资源时序问题:"), timingPrompt.metadata.resourceTimingIssues);
    console.log(chalk.gray("- 交互问题:"), timingPrompt.metadata.interactionIssues);
    console.log(chalk.gray("- 并行化机会:"), timingPrompt.metadata.parallelizationOpportunities);

    // 测试综合审计提示生成
    const comprehensivePrompt = generator.generateComprehensiveAuditPrompt(analysisResults, {
      url: "https://example.com",
      pageType: "测试页面",
    });

    console.log(chalk.gray("综合审计提示:"));
    console.log(chalk.gray("- 系统提示长度:"), comprehensivePrompt.system.length);
    console.log(chalk.gray("- 用户提示长度:"), comprehensivePrompt.user.length);
    console.log(chalk.gray("- 总问题数:"), comprehensivePrompt.metadata.totalProblems);
    console.log(chalk.gray("- 整体严重程度:"), comprehensivePrompt.metadata.overallSeverity);
    console.log(chalk.gray("- 分析范围:"), comprehensivePrompt.metadata.analysisScope);

    // 测试批量生成
    const batchPrompts = generator.generateBatchPrompts(analysisResults, [], {
      url: "https://example.com",
      pageType: "测试页面",
    });

    console.log(chalk.gray("批量生成:"));
    console.log(chalk.gray("- 生成的提示类型:"), Object.keys(batchPrompts).join(", "));
    console.log(chalk.gray("- 总提示数量:"), Object.keys(batchPrompts).length);

    // 验证提示内容质量
    const hasValidContent =
      performancePrompt.system.length > 50 &&
      performancePrompt.user.length > 100 &&
      performancePrompt.metadata.problemCount > 0;

    if (!hasValidContent) {
      throw new Error("生成的提示内容质量不符合要求");
    }

    console.log(chalk.green("✅ AI提示生成器测试通过"));
    return true;
  } catch (error) {
    console.error(chalk.red("❌ AI提示生成器测试失败:"), error.message);
    return false;
  }
}

/**
 * 主测试函数
 */
async function runTests() {
  console.log(chalk.blue.bold("🚀 开始AI提示生成器功能测试"));
  console.log();

  const result = await testAIPromptGenerator();
  console.log();

  // 汇总结果
  console.log(chalk.blue.bold("📊 测试结果汇总"));
  console.log(chalk.gray("通过:"), result ? chalk.green("1/1") : chalk.red("0/1"));

  if (result) {
    console.log(chalk.green.bold("🎉 所有测试通过！第四阶段AI提示生成器开发完成"));
    console.log();
    console.log(chalk.yellow("📋 已完成功能:"));
    console.log(chalk.gray("  • 性能分析提示生成 - 将分析结果转换为结构化AI提示"));
    console.log(chalk.gray("  • 阻塞问题提示生成 - 专门针对阻塞问题的AI提示"));
    console.log(chalk.gray("  • 资源优化提示生成 - 资源问题的专业AI提示"));
    console.log(chalk.gray("  • 时序优化提示生成 - 时序问题的详细AI提示"));
    console.log(chalk.gray("  • 综合审计提示生成 - 完整的性能审计AI提示"));
    console.log(chalk.gray("  • 批量提示生成 - 一次性生成多种类型提示"));
    console.log(chalk.gray("  • 结构化模板系统 - 可扩展的提示模板架构"));
    console.log();
    console.log(chalk.cyan("🔜 下一步: 开始第五阶段 - 报告生成器开发"));
  } else {
    console.log(chalk.red.bold("❌ 测试失败，需要修复问题"));
    process.exit(1);
  }
}

// 运行测试
if (process.argv[1]?.endsWith("test-ai-prompt-generator.js")) {
  runTests().catch((error) => {
    console.error(chalk.red("测试执行失败:"), error);
    process.exit(1);
  });
}
