---
title: "悲观锁、乐观锁与条件更新"
slug: "/concurrency/locking-strategies"
description: "用库存与审批示例比较提前加行锁、版本检查和业务条件更新。"
sidebar_position: 5
tags: ["Pessimistic Locking","Optimistic Locking","CAS","SELECT FOR UPDATE","Version Column"]
course: "05.05"
difficulty: "进阶"
minutes: 13
prerequisites: ["05.02","04.06"]
---

悲观锁（Pessimistic Locking）在读取并作出决定前先取得锁以限制竞争者；乐观锁（Optimistic Locking）先读取和计算，写入时验证依赖的数据是否仍有效。条件更新（Conditional Update）可以把需要成立的规则写在 UPDATE 的 WHERE 中。

## 审批页不能在等待人时拿着锁

两个评审人打开同一条待审批记录，都看到版本 7。有人先撤回了审批，版本变成 8。另一个人几分钟后点同意，服务端需要拒绝基于旧页面提交的决定。此时可把版本号和待审状态一起写进条件。

~~~sql
UPDATE approvals
SET status = 'approved', version = version + 1
WHERE id = $1 AND version = $2 AND status = 'pending'
RETURNING version;
~~~

这是比较并交换（Compare-and-Swap，CAS）的思路：把观察到的期望版本与写入时的实际版本比较，匹配才替换。约定所有可能改变审批判断的写入都递增版本。返回零行时先检查资源是否存在与可见，再按接口约定处理冲突，可让用户看到最新状态后重新决定。盲目用新版本自动重试会把旧决定应用到新信息上。

## 何时先锁住记录

当修改库存必须基于好几个当前字段，并同时改变和该 SKU 关联的同库记录时，可以在短事务里用行锁保护读取、计算与写入的过程。PostgreSQL 16 在默认 Read Committed 下可用：

~~~sql
BEGIN;
SELECT sku, quantity, reserved FROM inventory
WHERE sku = $1
FOR UPDATE;
-- 检查返回的行，执行相关 UPDATE、INSERT，成功后提交
COMMIT;
~~~

这是应用 SQL 的分步片段，参数由驱动绑定。锁定读会等待同一行上冲突的写入或行锁，普通读取通常仍可以看到可见的已提交版本。锁持有到事务结束；不要在持锁时等用户确认或调用耗时外部服务。锁多行时按稳定顺序取得，仍要处理死锁（Deadlock，即彼此等对方释放资源），数据库可能中止其中一个事务。

## 从最小规则开始

| 需求 | 可以先尝试 | 要处理的结果 |
| --- | --- | --- |
| 库存只要求「够就扣」 | 按库存值做原子条件更新 | 零行代表条件未命中 |
| 旧审批页面不能覆盖新状态 | 按版本号和状态条件写 | 冲突后重载或让用户重新判断 |
| 多步判断都依赖锁定行 | 短事务内锁定读再改 | 等待、锁顺序、事务失败 |

乐观方式的 UPDATE 在数据库里也可能获得行锁。这里说的乐观关注的是应用将冲突检查推迟到提交此次修改时。行锁也保护不了不存在的那一行；两个并发请求争着创建同一订单，应靠唯一约束等满足创建规则。

线上出现大量冲突时，先分辨是同一热门 SKU 正常串行竞争，还是应用将锁持有到了远程调用结束。记录锁等待与事务耗时可帮助区分。可自动重试的事务失败，也应该从完整的事务边界重跑，重新读取所依赖的状态。用户基于旧信息作出的审批决定则需要重新展示给用户核对。

## 小例子 · 确认按钮提交的是哪个版本

用户打开草稿第 7 版时看到「预约明天下午」。后来另一端把日期改成后天，保存为第 8 版。原页面再提交第 7 版时，版本条件不成立。页面刷新草稿，请用户按新的日期重新确认。

~~~mermaid
flowchart TD
    A["读取草稿第 7 版"] --> B["提交，附上预期版本 7"]
    B --> C{"数据库里的当前版本仍为 7？"}
    C -->|是| D["按条件更新，版本递增"]
    C -->|否| E["读取最新版并重新确认"]
~~~

### 对 Agent 开发的帮助

Agent 起草计划后可能等用户确认几分钟。确认请求可携带用户实际看到的草稿版本，执行前用条件更新检查。遇到版本冲突应重新展示计划。若某段操作确实需要行锁，把持锁范围限定在短暂的本地读写，避免跨越模型调用或人工确认。

## 自测

订单创建前用 SELECT FOR UPDATE 查一个尚不存在的幂等 Key，两个请求都会等吗？

<details>
<summary>参考答案</summary>

PostgreSQL 的这类行锁查询没有返回行，也就没有那一行可锁。可用唯一约束裁决创建冲突，或按业务设计锁定一条始终存在的父记录。

</details>

## 关联阅读

- [原子性、临界区与原子操作](./atomic-operations.md)
- [幂等、业务标识与重复执行](./idempotency.mdx)
- [PostgreSQL 16 显式锁文档](https://www.postgresql.org/docs/16/explicit-locking.html)
