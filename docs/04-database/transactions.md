---
title: "事务与 ACID"
slug: "/database/transactions"
description: "理解 BEGIN、COMMIT、ROLLBACK 和订单写入的一致性边界。"
sidebar_position: 6
tags: ["Transaction","ACID","Atomicity","Isolation","Durability","COMMIT"]
course: "04.06"
difficulty: "进阶"
minutes: 12
prerequisites: ["04.01"]
---

事务（Transaction）把若干数据库操作放在一个提交边界里，让应用能整体提交或回滚，并按所选的隔离级别与其他并发事务协调。

## 创建订单时可能只成功了一半

订单入库、扣库存、绑定优惠券都可能失败。如果三个写操作独立提交，库存扣完、订单写入失败时，用户没有订单，下一位顾客却少了一件可买库存。把属于同一购买意图的本地变更放进同一个事务，并检查每步返回结果，才能清楚定义成功。

~~~mermaid
flowchart TD
    A[BEGIN 开始] --> B[按条件扣减库存]
    B --> C{更新到一行吗}
    C -->|是| D[插入订单]
    C -->|否| R[ROLLBACK 回滚]
    D -->|成功| E[COMMIT 提交]
    D -->|失败| R
~~~

应用应等待提交结果再响应「下单成功」。数据库已提交但响应丢失仍可能发生，此时由[幂等](../05-concurrency/idempotency.mdx)处理调用方不确定的结果。

## ACID 分别保什么

| 属性 | 关心的问题 | 订单例子 |
| --- | --- | --- |
| Atomicity 原子性 | 本次事务的变更能否整体提交 | 插单失败时，尚未提交的库存扣减一起回滚 |
| Consistency 一致性 | 合法状态经正确事务后是否仍合法 | 库存非负由约束保障，订单与库存关联规则由应用和约束共同实现 |
| Isolation 隔离性 | 并发事务可以观察到什么 | PostgreSQL 16 的默认 Read Committed 按语句取可见快照，同一事务的两次查询可能看到不同提交 |
| Durability 持久性 | 确认提交后，在约定故障条件下数据能否恢复 | PostgreSQL 默认使用写前日志（WAL）等机制；关闭同步提交或遭遇存储损坏时需要另看配置和备份 |

隔离级别描述可见性与并发保证。它可能由数据库用锁和行版本共同实现。将旧库存读到应用、稍后按旧值写回，即使包了事务，在默认级别下仍可能造成丢失更新。

## 在同一数据库连接上回滚

下面用临时表模拟一次订单失败。使用测试连接，确保先执行的建表语句在 psql 的普通自动提交模式下完成。临时表在断开连接时自动清理。

~~~sql
CREATE TEMP TABLE handbook_stock (sku text PRIMARY KEY, quantity integer CHECK (quantity >= 0));
INSERT INTO handbook_stock VALUES ('TENT', 1);
BEGIN;
UPDATE handbook_stock SET quantity = quantity - 1
WHERE sku = 'TENT' AND quantity > 0
RETURNING quantity;
-- 模拟还未插入订单就遇到失败
ROLLBACK;
SELECT quantity FROM handbook_stock WHERE sku = 'TENT';
~~~

UPDATE 返回 0 这个库存数；最后 SELECT 应返回 1。上面是「事务内看得到自己的改动」与「回滚撤销未提交变更」的对照。真实 Node 服务使用连接池时，应签出一条连接，在它上面从 BEGIN 执行到 COMMIT 或 ROLLBACK，再把连接归还。

再在新的连接里重新执行，改为 COMMIT，末次查询会读到 0。随后让同样的条件更新再执行一次，RETURNING 将返回零行。这是 SQL 成功执行、但未命中业务条件的情况。应用在事务内遇到这种结果应走库存不足分支，不能把「驱动没有抛异常」当成订单已经成立。

## 小例子 · 聊天记录和待执行任务一起落库

用户发出「总结报告」后，服务需要保存一条用户消息和一条待执行任务。如果两张表在同一个数据库，可以把两条写入放进一个事务。假设任务写入因为约束失败，服务回滚，消息也不会单独留下一条永远没结果的记录。

### 对 Agent 开发的帮助

可以先在短事务内保存消息和任务，再由工作进程开始调用模型。调用完成后，用另一次短事务保存结果和完成状态。这样数据库事务无需跨越整个模型等待期。若进程在模型已执行、结果尚未保存时退出，恢复流程要处理这次结果未知的调用，数据库回滚无法撤销远程操作。

## 自测

下单事务里调用支付网关，网关扣款成功后数据库插入失败。ROLLBACK 会退钱吗？

<details>
<summary>参考答案</summary>

回滚只作用于这个数据库中的未提交变更。支付需要独立的支付尝试标识、结果查询和后续退款或补偿流程。长时间等待外部调用还会拉长数据库事务。

</details>

## 关联阅读

- [数据库结构迁移与历史数据迁移](./schema-migration.md)
- [生产环境数据库迁移](./safe-database-migration.md)

- [数据库、DBMS、关系模型与 SQL](./relational-data.md)
- [原子性、临界区与原子操作](../05-concurrency/atomic-operations.md)
- [悲观锁、乐观锁与条件更新](../05-concurrency/locking-strategies.md)
- [PostgreSQL 16 事务教程](https://www.postgresql.org/docs/16/tutorial-transactions.html)
- [PostgreSQL 16 隔离级别](https://www.postgresql.org/docs/16/transaction-iso.html)
