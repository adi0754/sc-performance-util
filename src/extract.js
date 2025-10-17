#!/usr/bin/env node

/**
 * 性能分析工具主执行脚本
 * 从HAR和Performance Timeline文件中提取关键性能问题
 */

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import chalk from "chalk";
import { AIPromptGenerator } from "./ai-prompt-generator.js";
// 导入提取器和生成器模块
import { HARExtractor } from "./extractors/har-extractor.js";
import { TimelineExtractor } from "./extractors/timeline-extractor.js";

/**
 * 性能提取器主类
 */
class PerformanceExtractor {
  constructor() {
    this.config = this.loadConfig();
    this.version = "1.0.0";

    // 初始化提取器和生成器
    this.harExtractor = new HARExtractor(this.config);
    this.timelineExtractor = new TimelineExtractor(this.config);
    this.promptGenerator = new AIPromptGenerator(this.config);

    // 输出选项
    this.outputOptions = {
      directory: "results",
      format: "both", // json, markdown, both
      includeTimestamp: true,
    };
  }

  /**
   * 加载配置文件
   */
  loadConfig() {
    try {
      // 尝试多个可能的配置文件路径
      const possiblePaths = [
        resolve("config/extraction-rules.json"), // 当前工作目录
        resolve(process.cwd(), "config/extraction-rules.json"), // 用户工作目录
        resolve(new URL(".", import.meta.url).pathname, "../config/extraction-rules.json"), // 脚本所在目录
      ];

      // Windows 路径修正
      const isWindows = process.platform === "win32";
      if (isWindows) {
        possiblePaths[2] = possiblePaths[2].replace(/^\/([A-Z]:)/, "$1");
      }

      for (const configPath of possiblePaths) {
        try {
          if (existsSync(configPath)) {
            const configContent = readFileSync(configPath, "utf-8");
            return JSON.parse(configContent);
          }
        } catch (_err) {}
      }

      throw new Error("在任何可能的位置都未找到配置文件");
    } catch (error) {
      console.error(chalk.red("❌ 配置文件加载失败:"), error.message);
      process.exit(1);
    }
  }

  /**
   * 显示帮助信息
   */
  showHelp() {
    console.log(chalk.blue.bold(`🚀 性能分析工具 v${this.version}`));
    console.log(chalk.gray("从HAR和Performance Timeline文件中提取关键性能问题"));
    console.log();
    console.log(chalk.yellow("使用方法:"));
    console.log("  node src/extract.js <文件路径> [选项]");
    console.log();
    console.log(chalk.yellow("选项:"));
    console.log("  -h, --help     显示帮助信息");
    console.log("  -v, --version  显示版本信息");
    console.log("  -o, --output   指定输出目录 (默认: results)");
    console.log("  --format       输出格式 (json|markdown|both) (默认: both)");
    console.log();
    console.log(chalk.yellow("示例:"));
    console.log("  node src/extract.js input/example.har");
    console.log("  node src/extract.js input/timeline.json -o results/");
  }

  /**
   * 显示版本信息
   */
  showVersion() {
    console.log(this.version);
  }

  /**
   * 解析命令行参数
   */
  parseArguments(args) {
    const options = {
      filePath: null,
      outputDir: this.outputOptions.directory,
      format: this.outputOptions.format,
      help: false,
      version: false,
    };

    for (let i = 0; i < args.length; i++) {
      const arg = args[i];

      if (arg === "-h" || arg === "--help") {
        options.help = true;
      } else if (arg === "-v" || arg === "--version") {
        options.version = true;
      } else if (arg === "-o" || arg === "--output") {
        options.outputDir = args[++i];
      } else if (arg === "--format") {
        options.format = args[++i];
      } else if (!options.filePath && !arg.startsWith("-")) {
        options.filePath = arg;
      }
    }

    return options;
  }

  /**
   * 验证文件类型
   */
  detectFileType(filePath) {
    try {
      const fileContent = readFileSync(filePath, "utf-8");
      const data = JSON.parse(fileContent);

      if (data.log?.entries) {
        return "HAR";
      } else if (data.traceEvents || Array.isArray(data)) {
        return "Timeline";
      } else {
        throw new Error("未识别的文件格式");
      }
    } catch (error) {
      throw new Error(`文件格式检测失败: ${error.message}`);
    }
  }

  /**
   * 处理文件分析
   */
  async processFile(filePath, outputDir, format) {
    // 检测文件类型
    const fileType = this.detectFileType(filePath);
    // console.log(chalk.gray("文件类型:"), fileType);

    let extractedData;
    let analysisTime = Date.now();

    // 根据文件类型选择提取器
    if (fileType === "HAR") {
      extractedData = await this.harExtractor.analyze(filePath);
    } else if (fileType === "Timeline") {
      extractedData = await this.timelineExtractor.analyze(filePath);
    }

    analysisTime = Date.now() - analysisTime;

    // 添加元数据
    extractedData.metadata = {
      fileName: basename(filePath),
      fileType,
      fileSize: statSync(filePath).size,
      analysisTime: new Date().toISOString(),
      processingTimeMs: analysisTime,
      toolVersion: this.version,
    };

    // 生成输出文件
    const outputFiles = await this.generateOutputFiles(extractedData, filePath, outputDir, format);

    // 返回结果信息供 CLI 使用
    return {
      generated: outputFiles.map((f) => f.path),
      extractedData,
      metadata: extractedData.metadata,
    };
  }

  /**
   * 主执行方法
   */
  async run(args) {
    const options = this.parseArguments(args);

    // 处理帮助和版本选项
    if (options.help) {
      this.showHelp();
      return;
    }

    if (options.version) {
      this.showVersion();
      return;
    }

    // 验证文件路径
    if (!options.filePath) {
      console.log(chalk.red("❌ 请指定要分析的文件路径"));
      console.log(chalk.gray("使用 --help 查看使用说明"));
      process.exit(1);
    }

    if (!existsSync(options.filePath)) {
      console.log(chalk.red("❌ 文件不存在:"), options.filePath);
      process.exit(1);
    }

    // 显示启动信息
    console.log(chalk.blue.bold(`🚀 性能分析工具 v${this.version}`));
    console.log(chalk.gray("配置版本:"), this.config.version);
    console.log();

    // 处理文件
    await this.processFile(options.filePath, options.outputDir, options.format);
  }

  /**
   * 生成输出文件
   */
  async generateOutputFiles(extractedData, originalFilePath, outputDir, format) {
    // 确保输出目录存在
    if (!existsSync(outputDir)) {
      mkdirSync(outputDir, { recursive: true });
    }

    // 生成文件名
    const baseName = basename(originalFilePath, extname(originalFilePath));
    const timestamp = this.outputOptions.includeTimestamp
      ? new Date().toISOString().slice(0, 19).replace(/[:.]/g, "-")
      : "";
    const filePrefix = timestamp ? `${baseName}-${timestamp}` : baseName;

    const outputFiles = [];

    // 生成JSON文件
    if (format === "json" || format === "both") {
      const jsonPath = join(outputDir, `${filePrefix}-extracted.json`);
      writeFileSync(jsonPath, JSON.stringify(extractedData, null, 2));
      outputFiles.push({ type: "JSON数据", path: jsonPath });
    }

    // 生成Markdown文件
    if (format === "markdown" || format === "both") {
      const aiPrompt = this.promptGenerator.generate(extractedData);
      const markdownPath = join(outputDir, `${filePrefix}-ai-prompt.md`);
      writeFileSync(markdownPath, aiPrompt);
      outputFiles.push({ type: "AI提示", path: markdownPath });
    }

    return outputFiles;
  }

  /**
   * 显示分析摘要
   */
  showAnalysisSummary(extractedData) {
    console.log(chalk.yellow("\n📊 分析摘要:"));

    const { metadata } = extractedData;
    console.log(
      chalk.gray(`   📁 文件: ${metadata.fileName} (${this.formatFileSize(metadata.fileSize)})`)
    );
    console.log(chalk.gray(`   ⏱️  处理时间: ${metadata.processingTimeMs}ms`));
    console.log(chalk.gray(`   📅 分析时间: ${new Date(metadata.analysisTime).toLocaleString()}`));

    // 显示问题统计
    if (extractedData.problems && extractedData.problems.length > 0) {
      const problems = extractedData.problems;
      const criticalCount = problems.filter((p) => p.severity === "critical").length;
      const highCount = problems.filter((p) => p.severity === "high").length;
      const mediumCount = problems.filter((p) => p.severity === "medium").length;

      console.log(chalk.yellow(`   🚨 发现问题: ${problems.length}个`));
      if (criticalCount > 0) console.log(chalk.red(`      🔴 严重: ${criticalCount}个`));
      if (highCount > 0) console.log(chalk.yellow(`      🟡 高: ${highCount}个`));
      if (mediumCount > 0) console.log(chalk.blue(`      🔵 中: ${mediumCount}个`));
    }

    // 显示优化机会
    if (
      extractedData.optimizationOpportunities &&
      extractedData.optimizationOpportunities.length > 0
    ) {
      console.log(
        chalk.green(`   💡 优化机会: ${extractedData.optimizationOpportunities.length}个`)
      );
    }

    // 显示核心指标（如果有）
    if (extractedData.coreMetrics) {
      const metrics = extractedData.coreMetrics;
      console.log(chalk.blue("\n📈 核心指标:"));
      if (metrics.pageLoadTime) {
        console.log(chalk.gray(`   ⏰ 页面加载时间: ${metrics.pageLoadTime}ms`));
      }
      if (metrics.domContentLoadedTime) {
        console.log(chalk.gray(`   🏗️  DOM加载时间: ${metrics.domContentLoadedTime}ms`));
      }
      if (metrics.totalRequests) {
        console.log(chalk.gray(`   📊 总请求数: ${metrics.totalRequests}`));
      }
    }

    // 显示Core Web Vitals（如果有）
    if (extractedData.coreWebVitals) {
      const vitals = extractedData.coreWebVitals;
      console.log(chalk.blue("\n🎯 Core Web Vitals:"));
      if (vitals.fcp && vitals.fcp.value !== null) {
        console.log(chalk.gray(`   🎨 FCP: ${vitals.fcp.value}ms (${vitals.fcp.rating})`));
      }
      if (vitals.lcp && vitals.lcp.value !== null) {
        console.log(chalk.gray(`   🖼️  LCP: ${vitals.lcp.value}ms (${vitals.lcp.rating})`));
      }
      if (vitals.cls && vitals.cls.value !== null) {
        console.log(chalk.gray(`   📐 CLS: ${vitals.cls.value} (${vitals.cls.rating})`));
      }
      if (vitals.fid && vitals.fid.value !== null) {
        console.log(chalk.gray(`   👆 FID: ${vitals.fid.value}ms (${vitals.fid.rating})`));
      }
    }

    console.log();
  }

  /**
   * 创建进度指示器
   */
  createProgressSpinner(message) {
    const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
    let i = 0;

    const interval = setInterval(() => {
      process.stdout.write(`\r${chalk.blue(frames[i])} ${message}`);
      i = (i + 1) % frames.length;
    }, 100);

    return {
      stop: () => {
        clearInterval(interval);
        process.stdout.write(`\r${chalk.green("✓")} ${message}\n`);
      },
    };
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
}

// 主程序入口
async function main() {
  const extractor = new PerformanceExtractor();
  const args = process.argv.slice(2);

  try {
    await extractor.run(args);
  } catch (error) {
    console.error(chalk.red("❌ 执行失败:"), error.message);
    process.exit(1);
  }
}

// 只有直接运行此文件时才执行主函数
if (process.argv[1]?.endsWith("extract.js")) {
  main();
}

export default PerformanceExtractor;
