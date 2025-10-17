/**
 * 问题检测器
 * 统一的问题检测、分类和优先级评估
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * 问题检测器类
 */
export class ProblemDetector {
  constructor(config = null) {
    this.config = config || this.loadDefaultConfig();
    this.problemCategories = this.initializeProblemCategories();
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
      problemCategories: {
        blocking: { enabled: true, priority: "high", description: "阻塞渲染的问题" },
        resource: { enabled: true, priority: "medium", description: "资源加载问题" },
        timing: { enabled: true, priority: "medium", description: "时序相关问题" },
        layout: { enabled: true, priority: "low", description: "布局偏移问题" },
      },
      analysisOptions: {
        maxProblemsPerCategory: 10,
        minImpactThreshold: 100,
      },
    };
  }

  /**
   * 初始化问题分类
   */
  initializeProblemCategories() {
    return {
      blocking: {
        types: ["serial_script_loading", "main_thread_blocking", "critical_resource_delay"],
        weight: 3.0,
        description: "阻塞渲染和用户交互的问题",
      },
      resource: {
        types: ["large_resource", "slow_resource", "compression_opportunity"],
        weight: 2.0,
        description: "资源加载和优化问题",
      },
      timing: {
        types: ["parallel_loading_opportunity", "preload_opportunity", "caching_opportunity"],
        weight: 1.5,
        description: "时序和缓存优化问题",
      },
      layout: {
        types: ["forced_synchronous_layout", "excessive_style_calculation", "layout_shift"],
        weight: 1.0,
        description: "布局和样式问题",
      },
    };
  }

  /**
   * 分析问题列表
   * @param {Array} problems - 问题列表
   * @returns {Object} 分析结果
   */
  analyzeProblems(problems) {
    const analysis = {
      summary: this.generateProblemSummary(problems),
      categorized: this.categorizeProblems(problems),
      prioritized: this.prioritizeProblems(problems),
      recommendations: this.generateRecommendations(problems),
    };

    return analysis;
  }

  /**
   * 生成问题摘要
   */
  generateProblemSummary(problems) {
    const summary = {
      total: problems.length,
      bySeverity: {
        critical: problems.filter((p) => p.severity === "critical").length,
        high: problems.filter((p) => p.severity === "high").length,
        medium: problems.filter((p) => p.severity === "medium").length,
        low: problems.filter((p) => p.severity === "low").length,
      },
      byCategory: {},
      totalImpact: problems.reduce((sum, p) => sum + (p.impact || 0), 0),
      averageImpact: 0,
    };

    // 按类别统计
    Object.keys(this.problemCategories).forEach((category) => {
      const categoryProblems = problems.filter((p) =>
        this.problemCategories[category].types.includes(p.type)
      );
      summary.byCategory[category] = {
        count: categoryProblems.length,
        totalImpact: categoryProblems.reduce((sum, p) => sum + (p.impact || 0), 0),
      };
    });

    summary.averageImpact =
      problems.length > 0 ? Math.round(summary.totalImpact / problems.length) : 0;

    return summary;
  }

  /**
   * 问题分类
   */
  categorizeProblems(problems) {
    const categorized = {};

    Object.keys(this.problemCategories).forEach((category) => {
      categorized[category] = {
        problems: problems.filter((p) => this.problemCategories[category].types.includes(p.type)),
        weight: this.problemCategories[category].weight,
        description: this.problemCategories[category].description,
      };
    });

    // 未分类的问题
    const uncategorized = problems.filter((p) => {
      return !Object.values(this.problemCategories).some((category) =>
        category.types.includes(p.type)
      );
    });

    if (uncategorized.length > 0) {
      categorized.uncategorized = {
        problems: uncategorized,
        weight: 1.0,
        description: "未分类的问题",
      };
    }

    return categorized;
  }

  /**
   * 问题优先级排序
   */
  prioritizeProblems(problems) {
    // 计算每个问题的优先级分数
    const scoredProblems = problems.map((problem) => {
      const score = this.calculatePriorityScore(problem);
      return { ...problem, priorityScore: score };
    });

    // 按优先级分数排序
    scoredProblems.sort((a, b) => b.priorityScore - a.priorityScore);

    return {
      highPriority: scoredProblems.filter((p) => p.priorityScore >= 80),
      mediumPriority: scoredProblems.filter((p) => p.priorityScore >= 50 && p.priorityScore < 80),
      lowPriority: scoredProblems.filter((p) => p.priorityScore < 50),
      all: scoredProblems,
    };
  }

  /**
   * 计算问题优先级分数
   */
  calculatePriorityScore(problem) {
    let score = 0;

    // 基础分数（基于严重程度）
    const severityScores = {
      critical: 40,
      high: 30,
      medium: 20,
      low: 10,
    };
    score += severityScores[problem.severity] || 10;

    // 影响分数（基于影响值）
    const impact = problem.impact || 0;
    score += Math.min(impact / 10, 30); // 最多30分

    // 类别权重分数
    const category = this.getProblemCategory(problem.type);
    if (category) {
      score += this.problemCategories[category].weight * 10;
    }

    // 特殊问题类型加分
    if (problem.type === "main_thread_blocking" && problem.totalBlockingTime > 500) {
      score += 20; // 严重的主线程阻塞额外加分
    }

    if (problem.type === "critical_resource_delay" && problem.delay > 1000) {
      score += 15; // 关键资源严重延迟加分
    }

    return Math.min(Math.round(score), 100); // 最高100分
  }

  /**
   * 获取问题所属类别
   */
  getProblemCategory(problemType) {
    for (const [category, config] of Object.entries(this.problemCategories)) {
      if (config.types.includes(problemType)) {
        return category;
      }
    }
    return null;
  }

  /**
   * 生成优化建议
   */
  generateRecommendations(problems) {
    const recommendations = [];
    const problemsByType = this.groupProblemsByType(problems);

    // 为每种问题类型生成建议
    Object.entries(problemsByType).forEach(([type, typeProblems]) => {
      const recommendation = this.generateTypeRecommendation(type, typeProblems);
      if (recommendation) {
        recommendations.push(recommendation);
      }
    });

    // 按优先级排序建议
    recommendations.sort((a, b) => b.priority - a.priority);

    return recommendations;
  }

  /**
   * 按类型分组问题
   */
  groupProblemsByType(problems) {
    const grouped = {};
    problems.forEach((problem) => {
      if (!grouped[problem.type]) {
        grouped[problem.type] = [];
      }
      grouped[problem.type].push(problem);
    });
    return grouped;
  }

  /**
   * 为特定类型生成建议
   */
  generateTypeRecommendation(type, problems) {
    const recommendationMap = {
      serial_script_loading: {
        title: "优化JavaScript加载顺序",
        description: "将非关键JavaScript设置为异步加载，避免阻塞渲染",
        actions: [
          "使用async或defer属性加载非关键脚本",
          "将关键脚本内联到HTML中",
          "考虑使用模块化加载（ES modules）",
        ],
        priority: 90,
      },
      main_thread_blocking: {
        title: "减少主线程阻塞时间",
        description: "优化长任务，提升页面响应性",
        actions: [
          "将长任务拆分为较小的任务",
          "使用Web Workers处理计算密集型任务",
          "优化JavaScript执行效率",
        ],
        priority: 95,
      },
      large_resource: {
        title: "优化大文件资源",
        description: "减少资源文件大小，提升加载速度",
        actions: ["启用资源压缩（gzip/brotli）", "优化图片格式和大小", "代码分割和懒加载"],
        priority: 70,
      },
      slow_resource: {
        title: "优化慢加载资源",
        description: "提升资源加载速度",
        actions: ["使用CDN加速资源加载", "优化服务器响应时间", "启用HTTP/2推送"],
        priority: 60,
      },
    };

    const template = recommendationMap[type];
    if (!template) return null;

    return {
      ...template,
      affectedCount: problems.length,
      totalImpact: problems.reduce((sum, p) => sum + (p.impact || 0), 0),
      examples: problems.slice(0, 3).map((p) => ({
        description: p.description,
        impact: p.impact,
      })),
    };
  }

  /**
   * 评估问题严重程度
   * @param {number} value - 问题值
   * @param {number} threshold - 阈值
   * @param {string} type - 问题类型
   */
  assessSeverity(value, threshold, type = "default") {
    const ratio = value / threshold;

    // 根据问题类型调整严重程度判断
    const typeMultipliers = {
      blocking: 1.5, // 阻塞问题更严重
      resource: 1.0,
      timing: 0.8,
      layout: 0.7,
    };

    const category = this.getProblemCategory(type);
    const multiplier = typeMultipliers[category] || 1.0;
    const adjustedRatio = ratio * multiplier;

    if (adjustedRatio >= 3) return "critical";
    if (adjustedRatio >= 2) return "high";
    if (adjustedRatio >= 1.5) return "medium";
    return "low";
  }

  /**
   * 估算问题影响时间
   * @param {Object} problem - 问题对象
   */
  estimateImpactTime(problem) {
    const baseImpact = problem.impact || 0;
    const category = this.getProblemCategory(problem.type);
    const weight = category ? this.problemCategories[category].weight : 1.0;

    return Math.round(baseImpact * weight);
  }

  /**
   * 过滤问题
   * @param {Array} problems - 问题列表
   * @param {Object} filters - 过滤条件
   */
  filterProblems(problems, filters = {}) {
    let filtered = [...problems];

    // 按严重程度过滤
    if (filters.severity) {
      filtered = filtered.filter((p) => p.severity === filters.severity);
    }

    // 按类别过滤
    if (filters.category) {
      const categoryTypes = this.problemCategories[filters.category]?.types || [];
      filtered = filtered.filter((p) => categoryTypes.includes(p.type));
    }

    // 按最小影响过滤
    if (filters.minImpact) {
      filtered = filtered.filter((p) => (p.impact || 0) >= filters.minImpact);
    }

    // 限制数量
    if (filters.limit) {
      filtered = filtered.slice(0, filters.limit);
    }

    return filtered;
  }
}

export default ProblemDetector;
