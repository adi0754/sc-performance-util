# Performance Util

一个专业的Web性能数据提取和分析工具，专门解决大型性能文件难以被AI直接分析的问题。

## 🎯 核心特点

### 解决AI分析难题

- **大文件处理**: 智能提取HAR文件和Performance Timeline中的关键信息，解决源文件过大导致AI无法有效分析的问题
- **结构化输出**: 将复杂的性能数据转换为AI友好的结构化格式，大幅提升分析准确性
- **精准问题定位**: 自动识别性能瓶颈和异常，生成针对性的分析报告

### AI增强功能

- **智能提示生成**: 自动生成优化的AI分析提示，帮助AI更准确地识别性能问题
- **上下文保留**: 保留关键性能指标和时序关系，确保AI分析的完整性
- **多维度分析**: 从网络、渲染、JavaScript执行等多个维度提取关键数据

## 🚀 快速上手

### 安装

```bash
# 克隆项目
git clone <repository-url>
cd performance-util

# 安装依赖
pnpm install
```

### 基本使用

```bash
# 分析HAR文件 - 自动生成AI分析友好的报告
pnpm extract input/your-file.har

# 分析Performance Timeline文件
pnpm extract input/timeline.json

# 批量处理多个文件
pnpm extract input/*.har
```

### 输出说明

工具会生成两个文件：

- `*-extracted.json`: 结构化的性能数据
- `*-ai-prompt.md`: **专为AI分析优化的Markdown报告**

将生成的 `*-ai-prompt.md` 文件直接提供给AI工具（如ChatGPT、Claude等），即可获得精准的性能分析和优化建议。

## � 使用场景

- **性能调试**: 当HAR文件太大无法直接分析时
- **AI辅助分析**: 需要AI帮助识别复杂性能问题时
- **自动化分析**: 批量处理多个性能文件时
- **团队协作**: 生成标准化的性能报告供团队讨论

## 📄 许可证

MIT License
