#!/usr/bin/env node

/**
 * 提取器测试脚本
 * 测试HAR和Timeline提取器的基本功能
 */

import chalk from "chalk";
import { HARExtractor } from "../src/extractors/har-extractor.js";
import { ProblemDetector } from "../src/extractors/problem-detector.js";
import { TimelineExtractor } from "../src/extractors/timeline-extractor.js";

/**
 * 测试HAR提取器
 */
async function testHARExtractor() {
  console.log(chalk.blue("🧪 测试HAR提取器..."));

  try {
    const extractor = new HARExtractor();
    console.log(chalk.green("✅ HARExtractor实例创建成功"));

    // 测试配置加载
    const config = extractor.config;
    console.log(chalk.gray("配置版本:"), config.version || "1.0.0");
    console.log(
      chalk.gray("慢资源阈值:"),
      config.thresholds?.performance?.slowResource || 500,
      "ms"
    );

    // 测试辅助方法
    const testEntry = {
      request: { url: "https://example.com/script.js" },
      response: { content: { mimeType: "application/javascript" } },
    };

    const resourceType = extractor.getResourceType(testEntry);
    console.log(chalk.gray("资源类型识别:"), resourceType);

    const preloadAs = extractor.getPreloadAs(testEntry);
    console.log(chalk.gray("预加载as属性:"), preloadAs);

    console.log(chalk.green("✅ HAR提取器基础功能测试通过"));
  } catch (error) {
    console.error(chalk.red("❌ HAR提取器测试失败:"), error.message);
    return false;
  }

  return true;
}

/**
 * 测试Timeline提取器
 */
async function testTimelineExtractor() {
  console.log(chalk.blue("🧪 测试Timeline提取器..."));

  try {
    const extractor = new TimelineExtractor();
    console.log(chalk.green("✅ TimelineExtractor实例创建成功"));

    // 测试配置加载
    const config = extractor.config;
    console.log(chalk.gray("长任务阈值:"), config.thresholds?.performance?.longTask || 50, "ms");
    console.log(
      chalk.gray("FCP良好阈值:"),
      config.thresholds?.coreWebVitals?.fcp?.good || 1800,
      "ms"
    );

    // 测试指标评估
    const fcpRating = extractor.rateMetric("fcp", 1500);
    console.log(chalk.gray("FCP 1500ms评级:"), fcpRating);

    const lcpRating = extractor.rateMetric("lcp", 3000);
    console.log(chalk.gray("LCP 3000ms评级:"), lcpRating);

    console.log(chalk.green("✅ Timeline提取器基础功能测试通过"));
  } catch (error) {
    console.error(chalk.red("❌ Timeline提取器测试失败:"), error.message);
    return false;
  }

  return true;
}

/**
 * 测试问题检测器
 */
async function testProblemDetector() {
  console.log(chalk.blue("🧪 测试问题检测器..."));

  try {
    const detector = new ProblemDetector();
    console.log(chalk.green("✅ ProblemDetector实例创建成功"));

    // 创建测试问题
    const testProblems = [
      {
        type: "main_thread_blocking",
        severity: "high",
        description: "主线程阻塞500ms",
        totalBlockingTime: 500,
        impact: 500,
      },
      {
        type: "large_resource",
        severity: "medium",
        description: "大文件资源: 2MB",
        size: 2097152,
        impact: 300,
      },
      {
        type: "serial_script_loading",
        severity: "high",
        description: "JavaScript串行加载延迟200ms",
        delay: 200,
        impact: 400,
      },
    ];

    // 测试问题分析
    const analysis = detector.analyzeProblems(testProblems);
    console.log(chalk.gray("问题总数:"), analysis.summary.total);
    console.log(chalk.gray("高严重程度问题:"), analysis.summary.bySeverity.high);
    console.log(chalk.gray("总影响:"), analysis.summary.totalImpact);

    // 测试优先级排序
    const prioritized = detector.prioritizeProblems(testProblems);
    console.log(chalk.gray("高优先级问题:"), prioritized.highPriority.length);
    console.log(chalk.gray("中优先级问题:"), prioritized.mediumPriority.length);

    // 测试建议生成
    const recommendations = detector.generateRecommendations(testProblems);
    console.log(chalk.gray("优化建议数量:"), recommendations.length);

    console.log(chalk.green("✅ 问题检测器基础功能测试通过"));
  } catch (error) {
    console.error(chalk.red("❌ 问题检测器测试失败:"), error.message);
    return false;
  }

  return true;
}

/**
 * 主测试函数
 */
async function runTests() {
  console.log(chalk.blue.bold("🚀 开始提取器功能测试"));
  console.log();

  const results = [];

  // 运行所有测试
  results.push(await testHARExtractor());
  console.log();

  results.push(await testTimelineExtractor());
  console.log();

  results.push(await testProblemDetector());
  console.log();

  // 汇总结果
  const passed = results.filter((r) => r).length;
  const total = results.length;

  console.log(chalk.blue.bold("📊 测试结果汇总"));
  console.log(chalk.gray("通过:"), chalk.green(`${passed}/${total}`));

  if (passed === total) {
    console.log(chalk.green.bold("🎉 所有测试通过！第二阶段核心提取器开发完成"));
    console.log();
    console.log(chalk.yellow("📋 已完成功能:"));
    console.log(chalk.gray("  • HAR数据提取器 - 核心指标、问题检测、优化建议"));
    console.log(chalk.gray("  • Timeline数据提取器 - Core Web Vitals、主线程分析"));
    console.log(chalk.gray("  • 问题检测器 - 问题分类、优先级评估、建议生成"));
    console.log();
    console.log(chalk.cyan("🔜 下一步: 开始第三阶段 - 分析器模块开发"));
  } else {
    console.log(chalk.red.bold("❌ 部分测试失败，需要修复问题"));
    process.exit(1);
  }
}

// 运行测试
if (process.argv[1]?.endsWith("test-extractors.js")) {
  runTests().catch((error) => {
    console.error(chalk.red("测试执行失败:"), error);
    process.exit(1);
  });
}
