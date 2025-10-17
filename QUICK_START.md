# 快速开始指南

## 📦 安装方式

### 方式一：NPX 直接使用（推荐）

无需安装，直接运行：

```bash
npx sc-performance-util analyze your-file.har
```

### 方式二：全局安装

```bash
npm install -g sc-performance-util

# 使用
sc-performance-util analyze your-file.har
```

### 方式三：项目依赖

```bash
npm install sc-performance-util

# 在 package.json 中添加脚本
{
  "scripts": {
    "analyze": "sc-performance-util",
    "analyze:cli": "sc-performance-util analyze"
  }
}

# 使用交互式模式
npm run analyze

# 使用命令行模式
npm run analyze:cli -- your-file.har
```

## 🎯 基本使用

### 方式一：交互式模式（推荐 ⭐）

直接运行，无需记忆命令参数：

```bash
npx sc-performance-util
```

工具会自动引导你：

1. 📁 选择要分析的文件（自动扫描当前目录和 `input/` 目录）
2. 📂 设置输出目录（默认：`results`）
3. 📋 选择输出格式（JSON、Markdown 或两者）
4. ✅ 确认配置并开始分析

**优点：**

- ✨ 友好的交互式界面
- 🔍 自动发现可分析的文件
- 📝 实时验证输入
- 👀 配置预览确认

### 方式二：命令行模式

适合脚本和自动化场景：

```bash
# 最简单的用法
npx sc-performance-util analyze network-log.har

# 指定输出目录
npx sc-performance-util analyze network-log.har -o ./reports

# 只输出 JSON
npx sc-performance-util analyze network-log.har --format json

# 只输出 Markdown
npx sc-performance-util analyze network-log.har --format markdown

# 分析 Performance Timeline
npx sc-performance-util analyze timeline.json
```

### 查看帮助

```bash
npx sc-performance-util --help
```

## 📝 如何获取 HAR 文件

### Chrome DevTools

1. 打开 Chrome DevTools（F12）
2. 切换到 **Network** 标签
3. 刷新页面加载网站
4. 右键点击网络请求列表
5. 选择 **Save all as HAR with content**

### Firefox DevTools

1. 打开 Firefox DevTools（F12）
2. 切换到 **Network** 标签
3. 刷新页面
4. 右键点击网络列表
5. 选择 **Save All As HAR**

### Edge DevTools

与 Chrome 类似，步骤相同。

## 📊 理解输出结果

工具会生成两个文件：

### 1. `*-extracted.json`

结构化的性能数据，包含：

- 核心性能指标（页面加载时间、DOM 加载时间等）
- Core Web Vitals（FCP, LCP, CLS, FID）
- 资源加载详情
- 性能问题列表
- 优化建议

### 2. `*-ai-prompt.md`

专为 AI 分析优化的 Markdown 报告，可以直接复制内容到：

- ChatGPT
- Claude
- 其他 AI 工具

AI 会根据报告给出：

- 性能问题分析
- 优化建议
- 最佳实践建议

## 💡 使用技巧

### 1. 批量分析

使用脚本批量处理多个文件：

```bash
# Bash/Linux/macOS
for file in *.har; do
  npx sc-performance-util analyze "$file" -o ./reports
done

# PowerShell/Windows
Get-ChildItem *.har | ForEach-Object {
  npx sc-performance-util analyze $_.FullName -o ./reports
}
```

### 2. 集成到 CI/CD

在 package.json 中添加：

```json
{
  "scripts": {
    "perf-test": "npx sc-performance-util analyze ./performance-logs/*.har -o ./test-results"
  }
}
```

在 CI 中运行：

```bash
npm run perf-test
```

### 3. 自动化性能监控

```bash
# 1. 录制 HAR 文件（使用 puppeteer 或其他工具）
# 2. 分析 HAR 文件
npx sc-performance-util analyze latest.har -o ./reports

# 3. 将报告发送给 AI 进行分析
# 4. 根据 AI 建议采取行动
```

## 🔍 常见问题

### Q: 文件太大怎么办？

A: 本工具专门设计用于处理大文件。它会智能提取关键信息，生成精简的分析报告。

### Q: 支持哪些文件格式？

A:

- HAR (HTTP Archive) 文件
- Performance Timeline JSON 文件

### Q: 输出在哪里？

A: 默认在当前目录的 `results/` 文件夹中，可以通过 `-o` 选项指定其他位置。

### Q: 如何解读结果？

A:

1. 查看终端输出的摘要信息
2. 阅读生成的 `*-ai-prompt.md` 文件
3. 将 Markdown 内容提供给 AI 工具进行深度分析

### Q: 可以在 Node.js 代码中使用吗？

A: 可以！

```javascript
import PerformanceExtractor from 'sc-performance-util';

const extractor = new PerformanceExtractor();
await extractor.processFile('your-file.har', './output', 'both');
```

## 🎓 进阶使用

### 自定义配置

工具使用 `config/extraction-rules.json` 作为规则配置。如果需要自定义规则，可以：

1. Fork 项目
2. 修改 `config/extraction-rules.json`
3. 使用本地版本

### 扩展功能

项目采用模块化设计，可以轻松扩展：

- `src/extractors/` - 数据提取器
- `src/analyzers/` - 数据分析器
- `src/generators/` - 报告生成器

## 📚 更多资源

- [完整 README](./README.md)
- [项目仓库](https://github.com/adi0754/sc-performance-util)

## 💬 获取帮助

如果遇到问题：

1. 查看 `--help` 输出
2. 检查文件格式是否正确
3. 查看 GitHub Issues
4. 提交新的 Issue

---

Happy Performance Analyzing! 🚀
