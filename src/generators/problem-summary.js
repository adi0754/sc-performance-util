/**
 * 问题摘要生成器
 * 生成性能问题的摘要和优先级排序
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * 问题摘要生成器类
 */
export class ProblemSummaryGenerator {
  constructor(config = null) {
    this.config = config || this.loadDefaultConfig();
    this.summaryTemplates = this.initializeSummaryTemplates();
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
      summaryOptions: {
        maxProblemsInSummary: 10,
        maxOpportunitiesInSummary: 5,
        includeImpactEstimation: true,
        includePriorityRanking: true,
        includeActionableRecommendations: true,
      },
      severityWeights: {
        critical: 10,
        high: 7,
        medium: 4,
        low: 1,
      },
      impactCategories: {
        performance: { weight: 1.0, description: "性能影响" },
        user_experience: { weight: 0.8, description: "用户体验影响" },
        seo: { weight: 0.6, description: "SEO影响" },
        maintenance: { weight: 0.4, description: "维护成本影响" },
      },
    };
  }

  /**
   * 初始化摘要模板
   */
  initializeSummaryTemplates() {
    return {
      executive_summary: {
        title: "执行摘要",
        sections: ["overview", "key_findings", "priority_actions", "expected_impact"],
      },
      technical_summary: {
        title: "技术摘要",
        sections: [
          "problem_breakdown",
          "root_causes",
          "technical_recommendations",
          "implementation_roadmap",
        ],
      },
      action_plan: {
        title: "行动计划",
        sections: [
          "immediate_actions",
          "short_term_goals",
          "long_term_improvements",
          "success_metrics",
        ],
      },
    };
  }

  /**
   * 生成问题摘要
   * @param {Object} analysisResults - 分析结果
   * @param {Object} options - 生成选项
   */
  generateProblemSummary(analysisResults, options = {}) {
    const _mergedOptions = { ...this.config.summaryOptions, ...options };

    // 整理和排序问题
    const prioritizedProblems = this.prioritizeProblems(analysisResults.problems || []);
    const topOpportunities = this.rankOptimizationOpportunities(
      analysisResults.optimizationOpportunities || []
    );

    // 生成不同类型的摘要
    const summary = {
      executiveSummary: this.generateExecutiveSummary(
        prioritizedProblems,
        topOpportunities,
        analysisResults
      ),
      technicalSummary: this.generateTechnicalSummary(
        prioritizedProblems,
        topOpportunities,
        analysisResults
      ),
      actionPlan: this.generateActionPlan(prioritizedProblems, topOpportunities, analysisResults),
      impactAssessment: this.generateImpactAssessment(prioritizedProblems, topOpportunities),
      metadata: {
        generatedAt: new Date().toISOString(),
        totalProblems: prioritizedProblems.length,
        totalOpportunities: topOpportunities.length,
        estimatedTotalImpact: this.calculateTotalImpact(prioritizedProblems),
      },
    };

    return summary;
  }

  /**
   * 问题优先级排序
   */
  prioritizeProblems(problems) {
    return problems
      .map((problem) => ({
        ...problem,
        priorityScore: this.calculatePriorityScore(problem),
      }))
      .sort((a, b) => b.priorityScore - a.priorityScore);
  }

  /**
   * 计算问题优先级分数
   */
  calculatePriorityScore(problem) {
    const severityWeight = this.config.severityWeights[problem.severity] || 1;
    const impactWeight = (problem.impact || 0) / 1000; // 转换为秒
    const urgencyWeight = this.calculateUrgencyWeight(problem);

    return severityWeight * 10 + impactWeight * 5 + urgencyWeight * 3;
  }

  /**
   * 计算紧急程度权重
   */
  calculateUrgencyWeight(problem) {
    // 基于问题类型确定紧急程度
    const urgencyMap = {
      blocking_resource: 10,
      critical_path_delay: 9,
      large_resource: 7,
      slow_resource: 6,
      serial_loading: 5,
      cache_miss: 4,
      compression_opportunity: 3,
      preload_opportunity: 2,
    };

    return urgencyMap[problem.type] || 1;
  }

  /**
   * 优化机会排序
   */
  rankOptimizationOpportunities(opportunities) {
    return opportunities
      .map((opportunity) => ({
        ...opportunity,
        roi: this.calculateROI(opportunity),
      }))
      .sort((a, b) => b.roi - a.roi)
      .slice(0, this.config.summaryOptions.maxOpportunitiesInSummary);
  }

  /**
   * 计算投资回报率
   */
  calculateROI(opportunity) {
    const potentialSaving = opportunity.potentialSaving || 0;
    const implementationEffort = this.estimateImplementationEffort(opportunity);

    return implementationEffort > 0 ? potentialSaving / implementationEffort : 0;
  }

  /**
   * 估算实施工作量
   */
  estimateImplementationEffort(opportunity) {
    const effortMap = {
      preload_opportunity: 1,
      compression_opportunity: 2,
      cache_optimization: 3,
      resource_bundling: 5,
      code_splitting: 7,
      lazy_loading: 4,
      cdn_optimization: 6,
    };

    return effortMap[opportunity.type] || 3;
  }

  /**
   * 生成执行摘要
   */
  generateExecutiveSummary(problems, opportunities, analysisResults) {
    const topProblems = problems.slice(0, 5);
    const totalImpact = this.calculateTotalImpact(topProblems);

    return {
      overview: this.generateOverview(analysisResults, totalImpact),
      keyFindings: this.generateKeyFindings(topProblems),
      priorityActions: this.generatePriorityActions(topProblems, opportunities),
      expectedImpact: this.generateExpectedImpact(opportunities),
    };
  }

  /**
   * 生成技术摘要
   */
  generateTechnicalSummary(problems, opportunities, _analysisResults) {
    return {
      problemBreakdown: this.categorizeProblemsByType(problems),
      rootCauses: this.identifyRootCauses(problems),
      technicalRecommendations: this.generateTechnicalRecommendations(problems, opportunities),
      implementationRoadmap: this.generateImplementationRoadmap(opportunities),
    };
  }

  /**
   * 生成行动计划
   */
  generateActionPlan(_problems, opportunities, analysisResults) {
    const immediateActions = opportunities.filter((o) => o.roi > 5).slice(0, 3);
    const shortTermGoals = opportunities.filter((o) => o.roi >= 2 && o.roi <= 5).slice(0, 4);
    const longTermImprovements = opportunities.filter((o) => o.roi < 2).slice(0, 3);

    return {
      immediateActions: immediateActions.map((action) =>
        this.formatActionItem(action, "immediate")
      ),
      shortTermGoals: shortTermGoals.map((goal) => this.formatActionItem(goal, "short_term")),
      longTermImprovements: longTermImprovements.map((improvement) =>
        this.formatActionItem(improvement, "long_term")
      ),
      successMetrics: this.defineSuccessMetrics(analysisResults),
    };
  }

  /**
   * 生成影响评估
   */
  generateImpactAssessment(problems, opportunities) {
    return {
      currentPerformanceIssues: {
        totalImpact: this.calculateTotalImpact(problems),
        severityDistribution: this.calculateSeverityDistribution(problems),
        categoryBreakdown: this.categorizeProblemsByType(problems),
      },
      optimizationPotential: {
        totalPotentialSaving: opportunities.reduce(
          (sum, opp) => sum + (opp.potentialSaving || 0),
          0
        ),
        highImpactOpportunities: opportunities.filter((o) => (o.potentialSaving || 0) > 500).length,
        quickWins: opportunities.filter((o) => o.roi > 5).length,
      },
      businessImpact: this.estimateBusinessImpact(problems, opportunities),
    };
  }

  /**
   * 计算总影响
   */
  calculateTotalImpact(problems) {
    return problems.reduce((total, problem) => total + (problem.impact || 0), 0);
  }

  /**
   * 计算严重程度分布
   */
  calculateSeverityDistribution(problems) {
    const distribution = { critical: 0, high: 0, medium: 0, low: 0 };
    problems.forEach((problem) => {
      if (Object.hasOwn(distribution, problem.severity)) {
        distribution[problem.severity]++;
      }
    });
    return distribution;
  }

  /**
   * 按类型分类问题
   */
  categorizeProblemsByType(problems) {
    const categories = {};
    problems.forEach((problem) => {
      const category = problem.type || "unknown";
      if (!categories[category]) {
        categories[category] = [];
      }
      categories[category].push(problem);
    });
    return categories;
  }

  /**
   * 识别根本原因
   */
  identifyRootCauses(problems) {
    const rootCauses = new Set();

    problems.forEach((problem) => {
      switch (problem.type) {
        case "slow_resource":
          rootCauses.add("服务器响应时间慢");
          rootCauses.add("网络延迟高");
          break;
        case "large_resource":
          rootCauses.add("资源文件过大");
          rootCauses.add("缺乏压缩优化");
          break;
        case "serial_loading":
          rootCauses.add("资源加载顺序不当");
          rootCauses.add("缺乏并行加载优化");
          break;
        case "blocking_resource":
          rootCauses.add("阻塞性资源影响渲染");
          break;
      }
    });

    return Array.from(rootCauses);
  }

  /**
   * 生成技术建议
   */
  generateTechnicalRecommendations(_problems, opportunities) {
    const recommendations = [];

    opportunities.slice(0, 8).forEach((opportunity) => {
      recommendations.push({
        type: opportunity.type,
        description: opportunity.description,
        technicalDetails: this.getTechnicalDetails(opportunity),
        estimatedEffort: this.estimateImplementationEffort(opportunity),
        expectedBenefit: opportunity.potentialSaving || 0,
      });
    });

    return recommendations;
  }

  /**
   * 获取技术细节
   */
  getTechnicalDetails(opportunity) {
    const detailsMap = {
      preload_opportunity: '使用 <link rel="preload"> 预加载关键资源',
      compression_opportunity: "启用 Gzip/Brotli 压缩",
      cache_optimization: "优化缓存策略和 Cache-Control 头",
      resource_bundling: "合并小文件减少 HTTP 请求",
      code_splitting: "实施代码分割和懒加载",
      lazy_loading: "对非关键资源实施懒加载",
    };

    return detailsMap[opportunity.type] || "具体实施方案需要进一步分析";
  }

  /**
   * 生成实施路线图
   */
  generateImplementationRoadmap(opportunities) {
    const roadmap = {
      phase1: { title: "立即执行 (1-2周)", items: [] },
      phase2: { title: "短期目标 (1-2月)", items: [] },
      phase3: { title: "长期改进 (3-6月)", items: [] },
    };

    opportunities.forEach((opportunity) => {
      const effort = this.estimateImplementationEffort(opportunity);
      if (effort <= 2) {
        roadmap.phase1.items.push(opportunity);
      } else if (effort <= 5) {
        roadmap.phase2.items.push(opportunity);
      } else {
        roadmap.phase3.items.push(opportunity);
      }
    });

    return roadmap;
  }

  /**
   * 格式化行动项
   */
  formatActionItem(item, timeframe) {
    return {
      title: item.description || item.type,
      priority: this.mapTimeframeToPriority(timeframe),
      estimatedEffort: this.estimateImplementationEffort(item),
      expectedBenefit: item.potentialSaving || 0,
      technicalDetails: this.getTechnicalDetails(item),
      successCriteria: this.defineSuccessCriteria(item),
    };
  }

  /**
   * 映射时间框架到优先级
   */
  mapTimeframeToPriority(timeframe) {
    const priorityMap = {
      immediate: "高",
      short_term: "中",
      long_term: "低",
    };
    return priorityMap[timeframe] || "中";
  }

  /**
   * 定义成功标准
   */
  defineSuccessCriteria(item) {
    if (item.potentialSaving) {
      return `减少加载时间 ${item.potentialSaving}ms`;
    }
    return "性能指标改善";
  }

  /**
   * 定义成功指标
   */
  defineSuccessMetrics(analysisResults) {
    const metrics = [];

    if (analysisResults.coreMetrics) {
      const { pageLoadTime, domContentLoadedTime } = analysisResults.coreMetrics;
      if (pageLoadTime) {
        metrics.push(`页面加载时间从 ${pageLoadTime}ms 减少到 ${Math.round(pageLoadTime * 0.7)}ms`);
      }
      if (domContentLoadedTime) {
        metrics.push(
          `DOM加载时间从 ${domContentLoadedTime}ms 减少到 ${Math.round(domContentLoadedTime * 0.8)}ms`
        );
      }
    }

    metrics.push("Core Web Vitals 指标达到 'Good' 级别");
    metrics.push("用户体验评分提升 20%");

    return metrics;
  }

  /**
   * 估算业务影响
   */
  estimateBusinessImpact(_problems, opportunities) {
    const totalPotentialSaving = opportunities.reduce(
      (sum, opp) => sum + (opp.potentialSaving || 0),
      0
    );

    return {
      performanceImprovement: `预计性能提升 ${Math.round((totalPotentialSaving / 1000) * 100) / 100} 秒`,
      userExperienceImpact: "用户体验显著改善",
      seoImpact: "搜索引擎排名可能提升",
      conversionImpact: "转化率预计提升 5-15%",
      maintenanceImpact: "代码维护成本降低",
    };
  }

  /**
   * 生成概览
   */
  generateOverview(analysisResults, totalImpact) {
    const problemCount = (analysisResults.problems || []).length;
    const opportunityCount = (analysisResults.optimizationOpportunities || []).length;

    return `发现 ${problemCount} 个性能问题和 ${opportunityCount} 个优化机会，总影响时间约 ${Math.round(totalImpact)}ms。通过实施推荐的优化措施，预计可以显著改善网站性能和用户体验。`;
  }

  /**
   * 生成关键发现
   */
  generateKeyFindings(topProblems) {
    return topProblems.slice(0, 3).map((problem) => ({
      issue: problem.description || problem.type,
      severity: problem.severity,
      impact: `${problem.impact || 0}ms`,
      recommendation: this.getQuickRecommendation(problem),
    }));
  }

  /**
   * 获取快速建议
   */
  getQuickRecommendation(problem) {
    const recommendationMap = {
      slow_resource: "优化服务器响应时间或使用CDN",
      large_resource: "压缩文件或实施代码分割",
      serial_loading: "实现资源并行加载",
      blocking_resource: "异步加载非关键资源",
    };

    return recommendationMap[problem.type] || "需要进一步分析";
  }

  /**
   * 生成优先行动
   */
  generatePriorityActions(_problems, opportunities) {
    return opportunities.slice(0, 3).map((opportunity) => ({
      action: opportunity.description || opportunity.type,
      expectedBenefit: `${opportunity.potentialSaving || 0}ms`,
      effort: this.mapEffortToDescription(this.estimateImplementationEffort(opportunity)),
      priority: opportunity.roi > 5 ? "高" : opportunity.roi > 2 ? "中" : "低",
    }));
  }

  /**
   * 映射工作量到描述
   */
  mapEffortToDescription(effort) {
    if (effort <= 2) return "低";
    if (effort <= 5) return "中";
    return "高";
  }

  /**
   * 生成预期影响
   */
  generateExpectedImpact(opportunities) {
    const totalSaving = opportunities.reduce((sum, opp) => sum + (opp.potentialSaving || 0), 0);
    const quickWins = opportunities.filter((o) => o.roi > 5).length;

    return {
      totalPotentialSaving: `${Math.round(totalSaving)}ms`,
      quickWinOpportunities: quickWins,
      estimatedImprovementPercentage: `${Math.min(Math.round(totalSaving / 100), 80)}%`,
    };
  }
}

export default ProblemSummaryGenerator;
