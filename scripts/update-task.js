#!/usr/bin/env node

/**
 * 任务完成情况更新脚本
 * 用于自动更新 TODO.md 中的任务状态和进度统计
 * 
 * 使用方法:
 * node scripts/update-task.js complete "1.1" "项目初始化" "已完成基础目录结构创建"
 * node scripts/update-task.js progress "1.2" "配置文件设置"
 */

const fs = require('fs');
const path = require('path');

const TODO_FILE = path.join(__dirname, '../TODO.md');

class TaskUpdater {
    constructor() {
        this.todoContent = '';
        this.loadTodoFile();
    }

    loadTodoFile() {
        try {
            this.todoContent = fs.readFileSync(TODO_FILE, 'utf8');
        } catch (error) {
            console.error('❌ 无法读取 TODO.md 文件:', error.message);
            process.exit(1);
        }
    }

    saveTodoFile() {
        try {
            fs.writeFileSync(TODO_FILE, this.todoContent, 'utf8');
            console.log('✅ TODO.md 文件已更新');
        } catch (error) {
            console.error('❌ 无法保存 TODO.md 文件:', error.message);
            process.exit(1);
        }
    }

    /**
     * 标记任务为完成状态
     * @param {string} taskId - 任务ID (如: "1.1")
     * @param {string} taskName - 任务名称
     * @param {string} note - 完成备注
     */
    completeTask(taskId, taskName, note = '') {
        // 1. 更新任务状态 [ ] -> [x]
        const taskPattern = new RegExp(`(### \\[ \\] ${taskId} [^\\n]+)`, 'g');
        this.todoContent = this.todoContent.replace(taskPattern, (match) => {
            return match.replace('[ ]', '[x]');
        });

        // 2. 更新子任务状态
        this.updateSubTasksStatus(taskId);

        // 3. 更新阶段进度统计
        this.updateStageProgress();

        // 4. 更新整体进度
        this.updateOverallProgress();

        // 5. 更新时间戳
        this.updateTimestamp();

        // 6. 添加完成日志
        this.addCompletionLog(taskId, taskName, note);

        // 7. 更新当前任务状态
        this.updateCurrentTaskStatus();

        console.log(`✅ 任务 ${taskId} "${taskName}" 已标记为完成`);
    }

    /**
     * 标记任务为进行中状态
     * @param {string} taskId - 任务ID
     * @param {string} taskName - 任务名称
     */
    startTask(taskId, taskName) {
        // 更新任务状态 [ ] -> [/]
        const taskPattern = new RegExp(`(### \\[ \\] ${taskId} [^\\n]+)`, 'g');
        this.todoContent = this.todoContent.replace(taskPattern, (match) => {
            return match.replace('[ ]', '[/]');
        });

        // 更新当前任务状态
        this.updateCurrentTaskStatus(taskId, taskName);

        console.log(`🚀 任务 ${taskId} "${taskName}" 已开始进行`);
    }

    updateSubTasksStatus(taskId) {
        // 查找该任务下的所有子任务，并标记为完成
        const lines = this.todoContent.split('\n');
        let inTaskSection = false;
        let updatedLines = [];

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            
            if (line.includes(`### [x] ${taskId}`)) {
                inTaskSection = true;
                updatedLines.push(line);
            } else if (line.startsWith('### ') && inTaskSection) {
                inTaskSection = false;
                updatedLines.push(line);
            } else if (inTaskSection && line.trim().startsWith('- [ ]')) {
                // 将子任务标记为完成
                updatedLines.push(line.replace('- [ ]', '- [x]'));
            } else {
                updatedLines.push(line);
            }
        }

        this.todoContent = updatedLines.join('\n');
    }

    updateStageProgress() {
        const stages = [
            { name: '第一阶段：项目基础设施', total: 3 },
            { name: '第二阶段：核心提取器开发', total: 3 },
            { name: '第三阶段：分析器模块开发', total: 3 },
            { name: '第四阶段：AI提示生成器开发', total: 2 },
            { name: '第五阶段：主执行脚本开发', total: 2 },
            { name: '第六阶段：测试和优化', total: 3 },
            { name: '第七阶段：功能增强', total: 3 },
            { name: '第八阶段：文档和发布', total: 2 }
        ];

        stages.forEach((stage, index) => {
            const stageNum = index + 1;
            const completed = this.countCompletedTasksInStage(stageNum);
            const pattern = new RegExp(`- \\[ \\] ${stage.name} \\(\\d+/\\d+ 完成\\)`, 'g');
            const replacement = `- [${completed === stage.total ? 'x' : ' '}] ${stage.name} (${completed}/${stage.total} 完成)`;
            this.todoContent = this.todoContent.replace(pattern, replacement);
        });
    }

    countCompletedTasksInStage(stageNum) {
        const stagePattern = new RegExp(`### \\[x\\] ${stageNum}\\.\\d+`, 'g');
        const matches = this.todoContent.match(stagePattern);
        return matches ? matches.length : 0;
    }

    updateOverallProgress() {
        const totalStages = 8;
        const completedStages = this.countCompletedStages();
        const percentage = Math.round((completedStages / totalStages) * 100);
        
        const pattern = /\*\*整体进度\*\*: \d+% \(\d+\/\d+ 阶段完成\)/;
        const replacement = `**整体进度**: ${percentage}% (${completedStages}/${totalStages} 阶段完成)`;
        this.todoContent = this.todoContent.replace(pattern, replacement);
    }

    countCompletedStages() {
        const completedStagePattern = /- \[x\] 第[一二三四五六七八]阶段/g;
        const matches = this.todoContent.match(completedStagePattern);
        return matches ? matches.length : 0;
    }

    updateTimestamp() {
        const today = new Date().toISOString().split('T')[0];
        const pattern = /\*\*最后更新\*\*: \d{4}-\d{2}-\d{2}/;
        const replacement = `**最后更新**: ${today}`;
        this.todoContent = this.todoContent.replace(pattern, replacement);
    }

    addCompletionLog(taskId, taskName, note) {
        const today = new Date().toISOString().split('T')[0];
        const logEntry = `[${today}] [${taskId}] ${taskName} - ${note || '已完成'}`;
        
        // 在示例后面添加新的日志条目
        const exampleEndPattern = /```\n\n### 🎯 当前任务状态/;
        const replacement = `\`\`\`\n\n**实际完成日志**:\n\`\`\`\n${logEntry}\n\`\`\`\n\n### 🎯 当前任务状态`;
        
        if (this.todoContent.includes('**实际完成日志**:')) {
            // 如果已存在日志区域，在其中添加新条目
            const logPattern = /(\*\*实际完成日志\*\*:\n```\n)([\s\S]*?)(```)/;
            this.todoContent = this.todoContent.replace(logPattern, (match, start, logs, end) => {
                return `${start}${logs}${logEntry}\n${end}`;
            });
        } else {
            // 如果不存在日志区域，创建新的
            this.todoContent = this.todoContent.replace(exampleEndPattern, replacement);
        }
    }

    updateCurrentTaskStatus(currentTaskId = null, currentTaskName = null) {
        let nextTask = this.findNextTask();
        let currentTaskText = currentTaskId ? `${currentTaskId} ${currentTaskName}` : '无';
        
        const statusPattern = /### 🎯 当前任务状态\n- \*\*进行中\*\*: [^\n]+\n- \*\*下一个任务\*\*: [^\n]+/;
        const replacement = `### 🎯 当前任务状态\n- **进行中**: ${currentTaskText}\n- **下一个任务**: ${nextTask}`;
        
        this.todoContent = this.todoContent.replace(statusPattern, replacement);
    }

    findNextTask() {
        const taskPattern = /### \[ \] (\d+\.\d+) ([^\n]+)/;
        const match = this.todoContent.match(taskPattern);
        return match ? `${match[1]} ${match[2]}` : '所有任务已完成';
    }
}

// 命令行接口
function main() {
    const args = process.argv.slice(2);
    
    if (args.length < 3) {
        console.log('使用方法:');
        console.log('  完成任务: node scripts/update-task.js complete "1.1" "项目初始化" "完成备注"');
        console.log('  开始任务: node scripts/update-task.js start "1.2" "配置文件设置"');
        process.exit(1);
    }

    const [action, taskId, taskName, note] = args;
    const updater = new TaskUpdater();

    switch (action) {
        case 'complete':
            updater.completeTask(taskId, taskName, note);
            break;
        case 'start':
            updater.startTask(taskId, taskName);
            break;
        default:
            console.error('❌ 未知操作:', action);
            process.exit(1);
    }

    updater.saveTodoFile();
}

if (require.main === module) {
    main();
}

module.exports = TaskUpdater;
