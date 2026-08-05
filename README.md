# CI/CD 自动化测试调度与流水线编排平台 (CI/CD Test Task Scheduler & Orchestrator)

[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18.0+-61DAFB.svg)](https://reactjs.org/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-3.4+-38B2AC.svg)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-5.0+-646CFF.svg)](https://vitejs.dev/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

一个高并发、分布式、类似 Jenkins / GitLab CI 的轻量级自动化测试任务调度与流水线编排系统。基于 **React 18 + TypeScript + Tailwind CSS** 构建，提供了极佳的响应速度与现代化的操作体验。

---

## 🌟 核心功能亮点 (Key Features)

- **服务组件与单任务规约 (Component-Task Hierarchies)**：支持按微服务划分服务组件命名空间，自定义测试类型（单元测试、接口测试、E2E、性能测试）、Shell 执行指令与运行节点约束。
- **组合任务集与 DAG 编排 (Task Groups & Dependency Graphs)**：轻松组装跨组件测试用例，支持无环有向图 (DAG) 依赖链配置，实现阶段化递进构建。
- **JSON 配置一键导入/导出 (Config Backup & Migration)**：支持将全部任务规约与组合集中拉取导出为标准 JSON 模板，或一键导入迁移。
- **执行节点池管理 (Node Pool Management)**：实时监控 Worker 物理机/容器节点的 CPU/Memory 负载、心跳连接，支持上线、下线与上锁维护 (Maintenance Mode)。
- **实时并发控制台 (Pipeline Runner & Real-time Logs)**：高仿真多节点并发执行终端，支持 WebSocket/流式控制台日志查看、实时构建中止与重试。
- **测试分析与报告 (Analytics & Reporting)**：提供按组件、测试类型与环境划分的多维度成功率图表、构建耗时分布及历史报告归档导出。
- **细粒度 RBAC 权限与防矛盾诊断器 (Advanced RBAC & Self-Healing Engine)**：
  - 支持创建自定义业务角色。
  - 支持组件级别的 `create` / `edit` / `delete` / `run` 细粒度控制。
  - **用户特权独立覆盖 (User-Specific Overrides)**：无需修改全局岗位即可为特定用户指定专属特权。
  - **互斥防矛盾诊断算法**：自动识别“有创建权但无编辑权”等逻辑闭环漏洞，支持一键自动修复纠错。
- **强制初始密码修改 (Force Password Reset)**：符合企业级安全合规要求的初始密码更替机制。

---

## 📂 项目目录结构 (Directory Structure)

```text
.
├── docs/
│   ├── FUNCTIONAL_SPEC.md   # 系统功能规格与技术说明文档
│   └── USER_GUIDE.md        # 详细的用户操作指南手册
├── src/
│   ├── components/          # 业务功能组件
│   │   ├── AccessControl.tsx       # 细粒度 RBAC 权限与矛盾诊断
│   │   ├── AnalyticsReports.tsx    # 测试分析与报告中心
│   │   ├── ConfirmModal.tsx        # 通用二次确认模态框
│   │   ├── Dashboard.tsx           # 全局工作区仪表盘
│   │   ├── EnvironmentManagement.tsx# 测试环境与变量配置
│   │   ├── ForcePasswordReset.tsx  # 首次登录强制改密
│   │   ├── Login.tsx               # 系统登录与身份鉴权
│   │   ├── NodeManagement.tsx      # 执行节点池状态与控制
│   │   ├── PipelineRunner.tsx      # 实时流水线并发日志控制台
│   │   ├── TaskManagement.tsx      # 组件任务规约与组合集编排
│   │   └── UserManagement.tsx      # 系统账号与用户管理
│   ├── App.tsx              # 顶层状态与路由挂载入口
│   ├── types.ts             # 核心 TypeScript 类型定义
│   └── main.tsx             # 应用渲染入口
├── metadata.json            # 应用配置元数据
├── package.json             # 项目依赖与运行脚本
└── README.md                # 项目主文档
```

---

## 🚀 快速本地开发指南 (Quick Start)

### 1. 环境准备
确保您的本地环境已安装 [Node.js](https://nodejs.org/) (建议 v18 及以上) 与 npm/bun。

### 2. 安装依赖
```bash
npm install
```

### 3. 启动本地开发服务器
```bash
npm run dev
```
启动后访问 `http://localhost:3000` 即可在浏览器中体验完整应用。

### 4. 代码质量校验与构建
```bash
# 运行 TypeScript 类型与代码检查
npm run lint

# 编译打包生产环境静态文件
npm run build
```

---

## 📤 推送代码至 GitHub (Pushing to GitHub)

如果您需要将本地仓库与 GitHub 远程仓库同步，请在终端执行以下指令：

```bash
# 1. 初始化 git 仓库（若尚未初始化）
git init
git branch -M main

# 2. 提交当前全部代码与新生成的文档
git add .
git commit -m "docs: add functional specification and user guide documentation"

# 3. 关联您的 GitHub 远程仓库
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git

# 4. 推送到远程主分支
git push -u origin main
```

*提示：您也可以直接在 AI Studio 的 Settings -> Workspace 菜单中使用 **Export to GitHub** 按钮进行可视化一键同步。*

---

## 📖 延伸阅读文档 (Documentation)

- 📘 **[详细用户使用指南 (User Guide)](./docs/USER_GUIDE.md)**：包含各模块详细操作步骤、截图与使用场景说明。
- 📙 **[功能规格与技术说明文档 (Functional Spec)](./docs/FUNCTIONAL_SPEC.md)**：包含数据模型设计、RBAC 细粒度权限矩阵与互斥防矛盾算法说明。

---

## 📄 开源许可证 (License)

本项目采用 [MIT License](./LICENSE) 授权开源。
