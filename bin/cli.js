#!/usr/bin/env node

/**
 * sc-performance-util CLI 入口
 * 支持通过 npx 一键使用
 */

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { resolve, dirname, basename, extname } from "node:path";
import { fileURLToPath } from "node:url";
import chalk from "chalk";
import ora from "ora";
import inquirer from "inquirer";
import PerformanceExtractor from "../src/extract.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 读取版本信息
function getVersion() {
	try {
		const packagePath = resolve(__dirname, "../package.json");
		const packageJson = JSON.parse(readFileSync(packagePath, "utf-8"));
		return packageJson.version;
	} catch (error) {
		return "unknown";
	}
}

/**
 * 获取文件类型
 */
function getFileType(filePath) {
	const ext = extname(filePath).toLowerCase();
	if (ext === ".har") return "HAR";
	if (ext === ".json") return "JSON";
	return "未知";
}

/**
 * 格式化文件大小
 */
function formatFileSize(bytes) {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * 显示帮助信息
 */
function showHelp() {
	const version = getVersion();
	console.log();
	console.log(chalk.cyan.bold("╔═══════════════════════════════════════════════════════════╗"));
	console.log(chalk.cyan.bold(`║  🚀 sc-performance-util v${version.padEnd(28, " ")}║`));
	console.log(chalk.cyan.bold("╚═══════════════════════════════════════════════════════════╝"));
	console.log();
	console.log(chalk.gray("  专业的Web性能数据提取和分析工具"));
	console.log();
	console.log(chalk.yellow.bold("📖 使用方法:"));
	console.log(chalk.white("  npx sc-performance-util") + chalk.gray("              # 交互式模式 (推荐)"));
	console.log(chalk.white("  npx sc-performance-util <命令> [选项]") + chalk.gray("  # 命令行模式"));
	console.log();
	console.log(chalk.yellow.bold("⚡ 命令:"));
	console.log(chalk.white("  analyze <文件路径>") + chalk.gray("  分析HAR或Performance Timeline文件"));
	console.log();
	console.log(chalk.yellow.bold("🔧 选项:"));
	console.log(chalk.white("  -o, --output <目录>   ") + chalk.gray("指定输出目录 (默认: ./results)"));
	console.log(chalk.white("  --format <格式>       ") + chalk.gray("输出格式: json|markdown|both (默认: both)"));
	console.log(chalk.white("  -h, --help           ") + chalk.gray("显示帮助信息"));
	console.log(chalk.white("  -v, --version        ") + chalk.gray("显示版本信息"));
	console.log();
	console.log(chalk.yellow.bold("📚 示例:"));
	console.log(chalk.green("  # 交互式模式 (推荐新手使用)"));
	console.log(chalk.white("  npx sc-performance-util"));
	console.log();
	console.log(chalk.green("  # 命令行模式 - 分析HAR文件"));
	console.log(chalk.white("  npx sc-performance-util analyze your-file.har"));
	console.log();
	console.log(chalk.green("  # 命令行模式 - 指定输出目录和格式"));
	console.log(chalk.white("  npx sc-performance-util analyze your-file.har -o ./reports --format both"));
	console.log();
	console.log(chalk.blue.bold("💡 提示:"));
	console.log(chalk.gray("  • 支持的文件格式: .har (HTTP Archive) 和 .json (Performance Timeline)"));
	console.log(chalk.gray("  • 生成的 *-ai-prompt.md 文件可直接提供给AI工具进行深度分析"));
	console.log(chalk.gray("  • 使用环境变量 DEBUG=1 可以查看详细的调试信息"));
	console.log();
}

/**
 * 显示版本信息
 */
function showVersion() {
	console.log(getVersion());
}

/**
 * 解析命令行参数
 */
function parseArguments(args) {
	const options = {
		command: null,
		filePath: null,
		outputDir: "results",
		format: "both",
		help: false,
		version: false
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
			const format = args[++i];
			if (!["json", "markdown", "both"].includes(format)) {
				console.error(chalk.red("❌ 无效的格式选项:"), format);
				console.error(chalk.gray("   支持的格式: json, markdown, both"));
				process.exit(1);
			}
			options.format = format;
		} else if (!options.command && !arg.startsWith("-")) {
			options.command = arg;
		} else if (!options.filePath && !arg.startsWith("-")) {
			options.filePath = arg;
		}
	}

	return options;
}

/**
 * 显示分析结果摘要
 */
function showAnalysisSummary(results, outputDir) {
	console.log();
	console.log(chalk.cyan.bold("╔═══════════════════════════════════════════════════════════╗"));
	console.log(chalk.cyan.bold("║              📊 分析结果摘要                              ║"));
	console.log(chalk.cyan.bold("╚═══════════════════════════════════════════════════════════╝"));
	console.log();
	
	if (results.generated && results.generated.length > 0) {
		console.log(chalk.green.bold("✅ 生成的文件:"));
		for (const file of results.generated) {
			const fileName = basename(file);
			console.log(chalk.white(`   • ${fileName}`));
		}
		console.log();
	}
	
	console.log(chalk.blue.bold("📁 输出目录:"), chalk.white(outputDir));
	console.log();
	console.log(chalk.yellow.bold("🎯 下一步:"));
	console.log(chalk.gray("  1. 查看生成的 *-ai-prompt.md 文件"));
	console.log(chalk.gray("  2. 将内容复制到 ChatGPT 或 Claude 进行深度分析"));
	console.log(chalk.gray("  3. 根据AI的建议优化网站性能"));
	console.log();
}

/**
 * 显示文件信息
 */
function showFileInfo(filePath) {
	const stats = statSync(filePath);
	const fileName = basename(filePath);
	const fileType = getFileType(filePath);
	const fileSize = formatFileSize(stats.size);
	
	console.log();
	console.log(chalk.cyan.bold("╔═══════════════════════════════════════════════════════════╗"));
	console.log(chalk.cyan.bold("║              📄 文件信息                                  ║"));
	console.log(chalk.cyan.bold("╚═══════════════════════════════════════════════════════════╝"));
	console.log();
	console.log(chalk.white("  文件名称: ") + chalk.yellow(fileName));
	console.log(chalk.white("  文件类型: ") + chalk.yellow(fileType));
	console.log(chalk.white("  文件大小: ") + chalk.yellow(fileSize));
	console.log();
}

/**
 * 扫描目录中的性能文件
 */
function scanPerformanceFiles(dir = process.cwd()) {
	try {
		if (!existsSync(dir)) {
			return [];
		}
		
		const files = readdirSync(dir);
		const performanceFiles = [];
		
		for (const file of files) {
			const filePath = resolve(dir, file);
			try {
				const stat = statSync(filePath);
				if (stat.isFile()) {
					const ext = extname(file).toLowerCase();
					if (ext === ".har" || ext === ".json") {
						performanceFiles.push({
							name: file,
							path: filePath,
							size: stat.size,
							type: ext === ".har" ? "HAR" : "JSON"
						});
					}
				}
			} catch (err) {
				// 忽略无法访问的文件
			}
		}
		
		return performanceFiles.sort((a, b) => a.name.localeCompare(b.name));
	} catch (error) {
		return [];
	}
}

/**
 * 交互式收集参数
 */
async function collectParameters() {
	console.log();
	console.log(chalk.cyan.bold("╔═══════════════════════════════════════════════════════════╗"));
	console.log(chalk.cyan.bold("║            🎯 性能分析工具 - 交互式配置                   ║"));
	console.log(chalk.cyan.bold("╚═══════════════════════════════════════════════════════════╝"));
	console.log();
	
	// 扫描当前目录的性能文件
	const currentDirFiles = scanPerformanceFiles();
	const inputDirFiles = scanPerformanceFiles(resolve(process.cwd(), "input"));
	const allFiles = [...currentDirFiles, ...inputDirFiles];
	
	const questions = [];
	
	// 第一步：选择文件来源
	if (allFiles.length > 0) {
		questions.push({
			type: "list",
			name: "fileSource",
			message: "📁 请选择文件来源:",
			choices: [
				{ name: "从检测到的文件中选择", value: "detected" },
				{ name: "手动输入文件路径", value: "manual" }
			]
		});
		
		// 如果选择了从检测的文件中选择
		questions.push({
			type: "list",
			name: "selectedFile",
			message: "📄 请选择要分析的文件:",
			choices: allFiles.map(file => ({
				name: `${file.name} (${formatFileSize(file.size)}, ${file.type})`,
				value: file.path
			})),
			when: (answers) => answers.fileSource === "detected"
		});
	}
	
	// 手动输入文件路径
	questions.push({
		type: "input",
		name: "manualFilePath",
		message: "📝 请输入文件路径 (支持相对路径和绝对路径):",
		validate: (input) => {
			if (!input || input.trim() === "") {
				return "❌ 文件路径不能为空";
			}
			const absolutePath = resolve(process.cwd(), input.trim());
			if (!existsSync(absolutePath)) {
				return "❌ 文件不存在，请检查路径是否正确";
			}
			return true;
		},
		when: (answers) => !answers.fileSource || answers.fileSource === "manual"
	});
	
	// 第二步：选择输出目录
	questions.push({
		type: "input",
		name: "outputDir",
		message: "📂 输出目录 (直接回车使用默认值):",
		default: "results",
		validate: (input) => {
			if (!input || input.trim() === "") {
				return "❌ 输出目录不能为空";
			}
			return true;
		}
	});
	
	// 第三步：选择输出格式
	questions.push({
		type: "list",
		name: "format",
		message: "📋 输出格式:",
		choices: [
			{ name: "JSON + Markdown (推荐)", value: "both" },
			{ name: "仅 JSON", value: "json" },
			{ name: "仅 Markdown", value: "markdown" }
		],
		default: "both"
	});
	
	// 第四步：确认
	questions.push({
		type: "confirm",
		name: "confirm",
		message: (answers) => {
			const filePath = answers.selectedFile || answers.manualFilePath;
			const fileName = basename(filePath);
			console.log();
			console.log(chalk.cyan("═".repeat(60)));
			console.log(chalk.yellow.bold("  📋 配置摘要"));
			console.log(chalk.cyan("═".repeat(60)));
			console.log(chalk.white("  待分析文件: ") + chalk.green(fileName));
			console.log(chalk.white("  输出目录:   ") + chalk.green(answers.outputDir));
			console.log(chalk.white("  输出格式:   ") + chalk.green(answers.format));
			console.log(chalk.cyan("═".repeat(60)));
			console.log();
			return "✅ 确认以上配置并开始分析?";
		},
		default: true
	});
	
	const answers = await inquirer.prompt(questions);
	
	if (!answers.confirm) {
		console.log(chalk.yellow("\n❌ 已取消分析"));
		process.exit(0);
	}
	
	return {
		filePath: answers.selectedFile || answers.manualFilePath,
		outputDir: answers.outputDir,
		format: answers.format
	};
}

/**
 * 执行分析
 */
async function performAnalysis(filePath, outputDir, format) {
	// 解析为绝对路径
	const absoluteFilePath = resolve(process.cwd(), filePath);
	
	// 检查文件类型
	const fileExt = extname(absoluteFilePath).toLowerCase();
	if (fileExt !== ".har" && fileExt !== ".json") {
		console.log();
		console.error(chalk.red.bold("⚠️  警告: ") + chalk.white("不支持的文件类型"));
		console.log();
		console.log(chalk.yellow("  当前文件:"), chalk.white(basename(absoluteFilePath)));
		console.log(chalk.yellow("  文件扩展名:"), chalk.white(fileExt || "(无扩展名)"));
		console.log();
		console.log(chalk.blue("💡 支持的文件类型:"));
		console.log(chalk.gray("  • .har  - HTTP Archive Format (Chrome DevTools导出)"));
		console.log(chalk.gray("  • .json - Performance Timeline (性能时间线数据)"));
		console.log();
		const { proceed } = await inquirer.prompt([
			{
				type: "confirm",
				name: "proceed",
				message: "是否仍要尝试分析此文件？",
				default: false
			}
		]);
		if (!proceed) {
			console.log(chalk.yellow("\n已取消分析"));
			process.exit(0);
		}
	}
	
	// 显示文件信息
	showFileInfo(absoluteFilePath);
	
	// 执行分析
	let spinner;
	try {
		spinner = ora({
			text: chalk.cyan("正在读取文件..."),
			color: "cyan"
		}).start();
		
		const extractor = new PerformanceExtractor();
		
		// 使用绝对路径，但输出目录使用相对路径
		const absoluteOutputDir = resolve(process.cwd(), outputDir);
		
		spinner.text = chalk.cyan("正在分析性能数据...");
		
		const results = await extractor.processFile(absoluteFilePath, absoluteOutputDir, format);
		
		spinner.text = chalk.cyan("正在生成报告...");
		
		// 模拟一点处理时间，让用户看到进度
		await new Promise(resolve => setTimeout(resolve, 500));
		
		spinner.succeed(chalk.green.bold("✨ 分析完成！"));
		
		// 显示结果摘要
		showAnalysisSummary(results || {}, outputDir);
		
	} catch (error) {
		if (spinner) {
			spinner.fail(chalk.red.bold("❌ 分析失败"));
		}
		console.log();
		console.error(chalk.red.bold("错误信息:"), chalk.white(error.message));
		
		if (process.env.DEBUG) {
			console.log();
			console.log(chalk.gray("详细堆栈信息:"));
			console.error(chalk.gray(error.stack));
		} else {
			console.log();
			console.log(chalk.yellow("💡 提示:"));
			console.log(chalk.gray("  • 请检查文件格式是否正确"));
			console.log(chalk.gray("  • 使用 DEBUG=1 环境变量可以查看详细错误信息"));
			console.log(chalk.gray("    例如: DEBUG=1 npx sc-performance-util analyze your-file.har"));
		}
		console.log();
		process.exit(1);
	}
}

/**
 * 主函数
 */
async function main() {
	const args = process.argv.slice(2);
	const options = parseArguments(args);

	// 处理帮助和版本选项
	if (options.help) {
		showHelp();
		return;
	}

	if (options.version) {
		showVersion();
		return;
	}

	// 如果没有参数，进入交互式模式
	if (args.length === 0) {
		const params = await collectParameters();
		await performAnalysis(params.filePath, params.outputDir, params.format);
		return;
	}

	// 兼容命令行参数模式
	// 验证命令
	if (options.command !== "analyze") {
		if (options.command) {
			console.log();
			console.error(chalk.red.bold("❌ 错误: ") + chalk.white(`未知命令 "${options.command}"`));
			console.log();
			console.log(chalk.yellow("💡 提示:"));
			console.log(chalk.gray("   目前仅支持 'analyze' 命令"));
			console.log(chalk.gray("   使用 --help 查看完整使用说明"));
			console.log(chalk.gray("   或直接运行 npx sc-performance-util 进入交互式模式"));
			console.log();
		} else {
			console.log();
			console.error(chalk.red.bold("❌ 错误: ") + chalk.white("请指定命令"));
			console.log();
			console.log(chalk.yellow("💡 提示:"));
			console.log(chalk.gray("   使用: npx sc-performance-util analyze <文件路径>"));
			console.log(chalk.gray("   或直接运行 npx sc-performance-util 进入交互式模式"));
			console.log();
		}
		process.exit(1);
	}

	// 验证文件路径
	if (!options.filePath) {
		console.log();
		console.error(chalk.red.bold("❌ 错误: ") + chalk.white("请指定要分析的文件路径"));
		console.log();
		console.log(chalk.yellow("💡 提示:"));
		console.log(chalk.white("   使用方式:"));
		console.log(chalk.gray("   npx sc-performance-util analyze <文件路径>"));
		console.log(chalk.gray("   或直接运行 npx sc-performance-util 进入交互式模式"));
		console.log();
		process.exit(1);
	}

	// 解析为绝对路径
	const absoluteFilePath = resolve(process.cwd(), options.filePath);

	if (!existsSync(absoluteFilePath)) {
		console.log();
		console.error(chalk.red.bold("❌ 错误: ") + chalk.white("文件不存在"));
		console.log();
		console.log(chalk.yellow("  指定的文件:"), chalk.white(options.filePath));
		console.log(chalk.yellow("  绝对路径:  "), chalk.gray(absoluteFilePath));
		console.log();
		console.log(chalk.blue("💡 提示:"));
		console.log(chalk.gray("  • 请检查文件路径是否正确"));
		console.log(chalk.gray("  • 支持相对路径和绝对路径"));
		console.log(chalk.gray("  • 确保文件具有读取权限"));
		console.log();
		process.exit(1);
	}

	await performAnalysis(absoluteFilePath, options.outputDir, options.format);
}

// 执行主函数
main().catch(error => {
	console.error(chalk.red("❌ 程序异常:"), error.message);
	if (process.env.DEBUG) {
		console.error(error.stack);
	}
	process.exit(1);
});

