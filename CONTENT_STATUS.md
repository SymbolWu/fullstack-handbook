# 第一阶段课程状态

<!-- courses:start -->
已发布 21 篇，规划 137 篇。未来独立 AI 专题未计入。

| 篇章 | 已发布 | 规划 |
| --- | --- | ---: |
| 01 计算机与操作系统基础 | [01.01 计算机、程序、操作系统与资源](./docs/01-computer/programs-and-resources.md)、[01.02 进程、线程、协程与事件循环](./docs/01-computer/execution-model.md) | 5 |
| 02 网络与 Web 基础 | [02.01 从输入 URL 到页面与 API 响应](./docs/02-network/url-to-response.md)、[02.03 DNS、域名、IP 与端口](./docs/02-network/dns-ip-ports.md) | 9 |
| 03 服务端开发与 API 设计 | [03.01 服务端、API 与请求生命周期](./docs/03-backend/request-lifecycle.md)、[03.04 REST、HTTP 方法与资源建模](./docs/03-backend/rest-and-http.md) | 12 |
| 04 数据库与数据建模 | [04.01 数据库、DBMS、关系模型与 SQL](./docs/04-database/relational-data.md)、[04.04 索引与查询执行计划](./docs/04-database/indexes-and-plans.md)、[04.06 事务与 ACID](./docs/04-database/transactions.md)、[04.11 数据库结构迁移与历史数据迁移](./docs/04-database/schema-migration.md)、[04.16 Alembic 与迁移版本管理](./docs/04-database/alembic.md)、[04.17 生产环境数据库迁移](./docs/04-database/safe-database-migration.md) | 11 |
| 05 并发控制与数据一致性 | [05.01 并发、并行、串行与竞态](./docs/05-concurrency/race-conditions.mdx)、[05.02 原子性、临界区与原子操作](./docs/05-concurrency/atomic-operations.md)、[05.04 幂等、业务标识与重复执行](./docs/05-concurrency/idempotency.mdx)、[05.05 悲观锁、乐观锁与条件更新](./docs/05-concurrency/locking-strategies.md) | 5 |
| 06 缓存与 Redis | — | 9 |
| 07 消息队列与异步处理 | — | 9 |
| 08 分布式系统与架构 | — | 12 |
| 09 安全、认证与授权 | — | 10 |
| 10 Linux、服务器与应用部署 | [10.01 服务器、Linux 与 SSH](./docs/10-linux-deploy/linux-and-ssh.md) | 11 |
| 11 Docker 与容器 | [11.01 容器、镜像、Docker 与虚拟机](./docs/11-docker/containers-and-images.mdx)、[11.02 Namespace、cgroups 与容器原理](./docs/11-docker/namespaces-and-cgroups.md)、[11.07 Volume、Bind Mount 与数据持久化](./docs/11-docker/storage-and-volumes.md) | 8 |
| 12 Kubernetes 与容器编排 | [12.01 Kubernetes 是什么，为什么需要它](./docs/12-kubernetes/orchestration.md) | 14 |
| 13 工程质量、性能与运维 | — | 12 |
| 14 系统设计与完整案例 | — | 10 |
<!-- courses:end -->

具体待写题目见 [CURRICULUM.md](./CURRICULUM.md)。课程正文中包含三个可运行的浏览器实验，分别位于 05.01、05.04、11.01。

## 首期验证

- 内容清单、TypeScript 检查、6 项实验状态测试、生产构建与站内链接检查通过。
- Chrome 检查覆盖全部 19 个内容页面、5 张 Mermaid 图、桌面和 390px 窄屏目录、主题切换、阅读进度与搜索。搜索覆盖「幂等」「Idempotence」「Docker」「事务」及正文中的「丢失更新」。
- 浏览器实验覆盖响应丢失后重试、同 Key 参数冲突、独立购买意图、库存为零、交错超卖、原子扣减、端口冲突和命名卷保留。实验中的数据库并发和 Docker 生命周期使用教学模型。
- PostgreSQL 16.14 的临时实例验证了关系查询、索引前后的执行计划和回滚。Node.js 24 验证了请求生命周期示例的 200、404、405，以及事件循环示例的输出顺序。
- GitHub Pages 已通过 Actions 发布。触屏回归覆盖 360px 手机、820px 平板竖屏及 1024px、1180px 平板横屏，检查了正文宽度、折叠目录、触控尺寸和实验操作。

## 已发布课程补充

本次增补的 16 节原有课程均有小例子、Agent 开发应用说明和 Mermaid 图示。01.01 加入 PDF 摘要的资源流转图与耗时排查表。本次增补通过内容、类型、实验模型和生产构建检查。Chrome 本地回归验证了 19 个内容页面、16 张图及手机和平板布局。

## 数据库迁移专题增补

新增 04.11、04.16、04.17；覆盖结构和数据迁移、Alembic 版本管理、生产兼容性、回填和恢复，附 PostgreSQL 临时表与 SQLite 本地练习。实验需由读者在测试环境运行。

## 下一批

优先补 04.02「约束」、04.07「事务隔离级别」和 04.09「数据库锁与死锁」，为库存和订单课程补齐先修。部署线可从 10.02「Linux 文件、用户与权限」继续。
