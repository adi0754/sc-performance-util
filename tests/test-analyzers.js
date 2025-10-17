#!/usr/bin/env node

/**
 * 分析器测试脚本
 * 测试阻塞问题分析器、资源问题分析器和时序问题分析器的功能
 */

import chalk from "chalk";
import { BlockingAnalyzer } from "../src/analyzers/blocking-analyzer.js";
import { ResourceAnalyzer } from "../src/analyzers/resource-analyzer.js";
import { TimingAnalyzer } from "../src/analyzers/timing-analyzer.js";

/**
 * 创建模拟HAR数据
 */
function createMockHAREntries() {
  return [
    {
      request: { url: "https://example.com/index.html" },
      response: {
        content: { mimeType: "text/html", size: 15000 },
        bodySize: 12000,
        status: 200,
        headers: [{ name: "cache-control", value: "no-cache" }],
      },
      startedDateTime: "2025-09-16T10:00:00.000Z",
      time: 200,
    },
    {
      request: { url: "https://example.com/app.js" },
      response: {
        content: { mimeType: "application/javascript", size: 500000 },
        bodySize: 450000,
        status: 200,
        headers: [{ name: "content-encoding", value: "gzip" }],
      },
      startedDateTime: "2025-09-16T10:00:00.300Z",
      time: 800,
    },
    {
      request: { url: "https://cdn.example.com/large-image.jpg" },
      response: {
        content: { mimeType: "image/jpeg", size: 2500000 },
        bodySize: 2500000,
        status: 200,
        headers: [],
      },
      startedDateTime: "2025-09-16T10:00:01.200Z",
      time: 1200,
    },
    {
      request: { url: "https://analytics.google.com/analytics.js" },
      response: {
        content: { mimeType: "application/javascript", size: 80000 },
        bodySize: 75000,
        status: 200,
        headers: [],
      },
      startedDateTime: "2025-09-16T10:00:02.000Z",
      time: 600,
    },
  ];
}

/**
 * 创建模拟Timeline事件
 */
function createMockTimelineEvents() {
  return [
    {
      name: "Task",
      ph: "X",
      ts: 2000000,
      dur: 150000, // 150ms长任务
      cat: "devtools.timeline",
    },
    {
      name: "EventTiming",
      args: {
        data: {
          type: "click",
          startTime: 3000,
          processingStart: 3080, // 80ms延迟
          duration: 120,
        },
      },
    },
  ];
}

/**
 * 测试阻塞问题分析器
 */
async function testBlockingAnalyzer() {
  console.log(chalk.blue("🧪 测试阻塞问题分析器..."));

  try {
    const analyzer = new BlockingAnalyzer();
    const harEntries = createMockHAREntries();
    const timelineEvents = createMockTimelineEvents();

    console.log(chalk.green("✅ BlockingAnalyzer实例创建成功"));

    // 测试JavaScript阻塞分析
    const jsBlocking = analyzer.analyzeJavaScriptBlocking(harEntries, timelineEvents);
    console.log(chalk.gray("JavaScript阻塞问题:"), jsBlocking.length);

    // 测试CSS阻塞分析
    const cssBlocking = analyzer.analyzeCSSBlocking(harEntries);
    console.log(chalk.gray("CSS阻塞问题:"), cssBlocking.length);

    // 测试第三方脚本影响
    const thirdPartyImpact = analyzer.analyzeThirdPartyImpact(harEntries);
    console.log(chalk.gray("第三方脚本影响:"), thirdPartyImpact.length);

    // 测试完整分析
    const results = await analyzer.analyze(harEntries, timelineEvents);
    console.log(chalk.gray("总建议数量:"), results.recommendations.length);

    console.log(chalk.green("✅ 阻塞问题分析器测试通过"));
    return true;
  } catch (error) {
    console.error(chalk.red("❌ 阻塞问题分析器测试失败:"), error.message);
    return false;
  }
}

/**
 * 测试资源问题分析器
 */
async function testResourceAnalyzer() {
  console.log(chalk.blue("🧪 测试资源问题分析器..."));

  try {
    const analyzer = new ResourceAnalyzer();
    const harEntries = createMockHAREntries();

    console.log(chalk.green("✅ ResourceAnalyzer实例创建成功"));

    // 测试资源大小问题分析
    const sizeIssues = analyzer.analyzeResourceSizeIssues(harEntries);
    console.log(chalk.gray("资源大小问题:"), sizeIssues.length);

    // 测试加载时间问题分析
    const loadTimeIssues = analyzer.analyzeLoadTimeIssues(harEntries);
    console.log(chalk.gray("加载时间问题:"), loadTimeIssues.length);

    // 测试缓存策略分析
    const cachingIssues = analyzer.analyzeCachingIssues(harEntries);
    console.log(chalk.gray("缓存策略问题:"), cachingIssues.length);

    // 测试压缩优化机会
    const compressionOpportunities = analyzer.analyzeCompressionOpportunities(harEntries);
    console.log(chalk.gray("压缩优化机会:"), compressionOpportunities.length);

    // 测试重复资源检测
    const duplicates = analyzer.detectDuplicateResources(harEntries);
    console.log(chalk.gray("重复资源:"), duplicates.length);

    // 测试完整分析
    try {
      const results = await analyzer.analyze(harEntries);
      console.log(chalk.gray("总建议数量:"), results.recommendations.length);
    } catch (error) {
      console.error(chalk.red("完整分析失败:"), error.message);
      throw error;
    }

    console.log(chalk.green("✅ 资源问题分析器测试通过"));
    return true;
  } catch (error) {
    console.error(chalk.red("❌ 资源问题分析器测试失败:"), error.message);
    return false;
  }
}

/**
 * 测试时序问题分析器
 */
async function testTimingAnalyzer() {
  console.log(chalk.blue("🧪 测试时序问题分析器..."));

  try {
    const analyzer = new TimingAnalyzer();
    const harEntries = createMockHAREntries();
    const timelineEvents = createMockTimelineEvents();
    const pageTimings = { onContentLoad: 2500, onLoad: 4000 };
    const coreWebVitals = { fid: { value: 150, inputType: "click" } };

    console.log(chalk.green("✅ TimingAnalyzer实例创建成功"));

    // 测试关键路径时序分析
    const criticalPathTiming = analyzer.analyzeCriticalPathTiming(harEntries, pageTimings);
    console.log(chalk.gray("关键路径时序问题:"), criticalPathTiming.length);

    // 测试资源加载时序分析
    const resourceLoadTiming = analyzer.analyzeResourceLoadTiming(harEntries);
    console.log(chalk.gray("资源加载时序问题:"), resourceLoadTiming.length);

    // 测试交互时序分析
    const interactionTiming = analyzer.analyzeInteractionTiming(timelineEvents, coreWebVitals);
    console.log(chalk.gray("交互时序问题:"), interactionTiming.length);

    // 测试并行化机会识别
    const parallelizationOpportunities = analyzer.identifyParallelizationOpportunities(harEntries);
    console.log(chalk.gray("并行化机会:"), parallelizationOpportunities.length);

    // 测试完整分析
    const results = await analyzer.analyze(harEntries, pageTimings, timelineEvents, coreWebVitals);
    console.log(chalk.gray("总建议数量:"), results.recommendations.length);

    console.log(chalk.green("✅ 时序问题分析器测试通过"));
    return true;
  } catch (error) {
    console.error(chalk.red("❌ 时序问题分析器测试失败:"), error.message);
    return false;
  }
}

/**
 * 主测试函数
 */
async function runTests() {
  console.log(chalk.blue.bold("🚀 开始分析器功能测试"));
  console.log();

  const results = [];

  // 运行所有测试
  results.push(await testBlockingAnalyzer());
  console.log();

  results.push(await testResourceAnalyzer());
  console.log();

  results.push(await testTimingAnalyzer());
  console.log();

  // 汇总结果
  const passed = results.filter((r) => r).length;
  const total = results.length;

  console.log(chalk.blue.bold("📊 测试结果汇总"));
  console.log(chalk.gray("通过:"), chalk.green(`${passed}/${total}`));

  if (passed === total) {
    console.log(chalk.green.bold("🎉 所有测试通过！第三阶段分析器模块开发完成"));
    console.log();
    console.log(chalk.yellow("📋 已完成功能:"));
    console.log(chalk.gray("  • 阻塞问题分析器 - JavaScript/CSS阻塞、第三方脚本影响分析"));
    console.log(chalk.gray("  • 资源问题分析器 - 大小、加载时间、缓存、压缩优化分析"));
    console.log(chalk.gray("  • 时序问题分析器 - 关键路径、交互响应、并行化机会分析"));
    console.log();
    console.log(chalk.cyan("🔜 下一步: 开始第四阶段 - AI提示生成器开发"));
  } else {
    console.log(chalk.red.bold("❌ 部分测试失败，需要修复问题"));
    process.exit(1);
  }
}

// 运行测试
if (process.argv[1]?.endsWith("test-analyzers.js")) {
  runTests().catch((error) => {
    console.error(chalk.red("测试执行失败:"), error);
    process.exit(1);
  });
}
