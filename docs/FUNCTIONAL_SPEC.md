# CI/CD 自动化测试调度与流水线编排平台 — 功能规格与技术说明文档 (Functional Specification)

## 1. 文档概述 (Overview)

本文档详细描述了 **CI/CD 自动化测试调度与流水线编排平台 (CI/CD Test Task Scheduler & Orchestrator)** 的整体架构设计、核心功能规格、数据结构定义、RBAC 细粒度安全机制以及矛盾冲突防护算法。

---

## 2. 系统核心功能架构 (System Architecture)

系统采用纯前端高仿真分布式调度引擎架构，结合 React 18 + TypeScript + Tailwind CSS，为用户提供响应迅速、交互流畅的类 Jenkins / GitLab CI 调度体验。整体功能架构划分如下图所示：

```
+-----------------------------------------------------------------------------------+
|                        CI/CD Test Task Scheduler & Orchestrator                   |
+-----------------------------------------------------------------------------------+
                                          |
    +-------------------+-----------------+-------------------+-------------------+
    |                   |                   |                   |                   |
+-------+           +-------+           +-------+           +-------+           +-------+
|Dashboard|         | Tasks |           | Nodes |           |Runner |           |  RBAC |
+-------+           +-------+           +-------+           +-------+           +-------+
| 全局概览 |         |组件&规约|          |执行节点池|         |实时日志流|          |细粒度矩阵|
| KPI指标 |         |组合任务集|          |负载与标签|         |DAG依赖网 |          |特权独立覆盖|
| 快捷构建 |         |导入导出  |          |上线维护  |         |并发干预  |          |矛盾诊断器 |
+---------+         +-------+           +-------+           +-------+           +-------+
```

---

## 3. 功能模块详细规格 (Module Specifications)

### 3.1 仪表盘与全局监控 (Dashboard Module)
- **实时指标统计**：自动计算全局构建总数、成功/失败/中止比例、平均执行时长以及节点空闲率。
- **构建趋势分析**：基于 Recharts 图表展示近 7/14/30 天的每日构建成功与失败走势图。
- **快速触发面板**：支持点击卡片一键触发预置组件或常用组合任务集。

### 3.2 任务编排与组件规约 (Task Management Specification)
- **服务组件划分 (Components Hierarchy)**：按微服务架构将测试用例隔离在不同的组件命名空间下（如 `Auth Service`, `Payment Core`, `Search Engine`）。
- **任务规约 (Test Task Spec)**：
  - `id` / `name` / `type`: 单元测试, 接口测试, UI 自动化测试, 性能测试等。
  - `command`: 命令行指令字符串。
  - `timeout`: 单次构建最大容忍秒数。
  - `allowedNodeIds`: 允许调度运行的目标执行节点白名单。
- **组合任务集 (Task Groups & DAG Execution)**：
  - 支持将分散在不同组件中的测试任务任意组装。
  - 支持设置节点间执行顺序（DAG 依赖线），实现“构建代码 -> 部署测试环境 -> 执行接口测试 -> 运行 E2E 自动化”链条。
- **JSON 规约配置导入导出**：
  - 提供全量任务与组合集规范 JSON 格式的单键导出与校验导入。

### 3.3 执行节点池管理 (Node Management Specification)
- **节点状态机**：`online` (在线), `offline` (离线), `maintenance` (锁定维护)。
- **节点标签 (Labels & Affinity)**：每个节点支持配置若干标签（如 `linux`, `x86_64`, `docker`, `gpu`），实现任务与节点的亲和性调度匹配。
- **实时负载**：监控每个节点的 CPU 占用、内存消耗以及当前并发构建任务数。

### 3.4 实时流水线运行控制台 (Pipeline Runner Specification)
- **并发终端输出**：模拟高并发下多个执行节点的 ANSI 颜色终端日志流。
- **实时交互操控**：支持运行中任务的“强行终止 (Abort)”与“一键重新构建 (Re-run)”。
- **DAG 依赖可视化**：以图形化卡片形式展示组内任务的依赖走向与状态（等待中/运行中/已通过/已失败/已跳过）。

### 3.5 访问安全与细粒度 RBAC 控制 (Access Control & RBAC)
- **角色三级架构**：
  - `admin`: 最高通配符权限 (`*`)。
  - `developer`: 研发与测试角色。
  - `guest`: 只读观察员。
  - **自定义角色 (Custom Roles)**: 管理员可自由创建如 `qa_lead`, `operator` 等新角色。
- **细粒度权限节点定义**：
  - `component:manage`: 组件分类创建/修改/删除。
  - `node:manage`: 节点在线状态与锁定维护。
  - `task:create:<componentId>`: 指定组件下的任务创建。
  - `task:edit:<componentId>`: 指定组件下的任务编辑。
  - `task:delete:<componentId>`: 指定组件下的任务删除。
  - `task:run:<componentId>`: 指定组件下的流水线触发。
- **用户特权独立覆盖 (User-Specific Overrides)**：
  - 允许不改变用户基准岗位角色的前提下，为特定用户账号追加针对特定组件的细粒度特权 (`customPermissions`)。
- **互斥防矛盾系统 (Contradiction Self-Healing Engine)**：
  - **逻辑规则**：拥有 `task:create:<compId>` 必须同时拥有 `task:edit:<compId>`。若允许创建却禁止编辑，会导致新创建的任务无法完成配置更新或陷入持久化死锁。
  - **自动勾选联动**：在权限勾选界面，勾选“创建”时自动勾选“编辑”；取消“编辑”时自动取消“创建”。
  - **诊断与自动修复算法**：全量遍历角色矩阵与用户覆盖矩阵，实时扫描矛盾点，并提供【一键自动修复矛盾权限】按钮自动配齐依赖权限。

---

## 4. 核心数据模型 (Data Models)

```typescript
// 用户与权限
export type UserRole = 'admin' | 'developer' | 'guest' | string;

export interface Role {
  id: string;
  name: string;
  description: string;
  permissions: string[]; // e.g. ['component:manage', 'task:create:comp-1', 'task:edit:comp-1']
  isSystem?: boolean;
}

export interface UserAccount {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  customPermissions?: string[]; // 独立特权覆盖
  forcePasswordReset?: boolean;
}

// 任务与组件
export interface Component {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface TestTask {
  id: string;
  componentId: string;
  name: string;
  type: 'unit' | 'api' | 'ui' | 'performance' | 'security';
  command: string;
  timeout: number;
  allowedNodeIds?: string[];
  status: 'idle' | 'running' | 'passed' | 'failed';
}

export interface TaskGroup {
  id: string;
  name: string;
  description: string;
  taskIds: string[];
  dependencies?: Record<string, string[]>; // taskId -> dependsOnTaskIds
}
```

---

## 5. 安全与质量设计 (Security & Reliability)

1. **强类型约束**：全站基于 TypeScript 编写，并使用 `tsc --noEmit` 进行全量无死角类型校验。
2. **防矛盾隔离**：RBAC 控制模块通过自动纠错逻辑杜绝孤立权限配置。
3. **隔离边界**：不同组件间的构建任务隔离，不支持未授权组件跨界篡改。

---
*文档更新时间：2026年8月*
