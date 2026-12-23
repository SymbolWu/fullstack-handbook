---
title: "原子性、临界区与原子操作"
slug: "/concurrency/atomic-operations"
description: "把检查库存与扣减缩成一次可验证的状态变更，理解原子操作的作用域。"
sidebar_position: 2
tags: ["Atomic Operation","Critical Section","Read-Modify-Write","Conditional Update"]
course: "05.02"
difficulty: "进阶"
minutes: 12
prerequisites: ["05.01","04.06"]
---

原子操作（Atomic Operation）在约定的观察范围内表现为一次不可分割的动作。临界区（Critical Section）是访问共享资源、需要协调执行的一段代码。先画清观察范围，再讨论原子性才有意义。

## 从组件更新到数据库写入

你可能用过 React 的函数式更新 `setCount(current => current + 1)`。它把「用哪一个值来计算」留给状态更新机制。在数据库中也可以让 SQL 按数据库选中的当前行来计算新值。读改写（Read-Modify-Write）分散在多步时，每一步能正确运行，组合后的结果仍可能覆盖他人更新。

订单库存还有一个条件：只有余额足够才允许扣减。如果把条件判断留在旧的 SELECT 结果里，再执行 `SET quantity = quantity - 1`，可以避免写回同一个旧常量，却仍可能多扣。需要让条件和写入处于同一次状态转移。

~~~sql
UPDATE inventory
SET quantity = quantity - $2
WHERE sku = $1 AND quantity >= $2
RETURNING quantity;
~~~

这是 PostgreSQL 16、唯一 SKU 且数量参数严格为正的应用片段。在默认 Read Committed 下，若匹配行已经被并发事务修改，UPDATE 等待对方结束，并对新版本重新检查 WHERE 条件。返回一行表示扣减发生，返回零行可能意味着库存不足或 SKU 不存在。应用可根据契约将两者区分。SQL 参数应由驱动绑定。

## 观察范围扩到整笔订单

库存行更新成功之后，创建订单的 INSERT 还可能失败。此时要求库存和订单一起回滚，靠的是事务的提交边界。事务里的库存改动也可能引起其他事务等待。若还要通知仓库，这个数据库无法回滚已经发送的消息，需要另行设计可重试的任务和消费者幂等。

临界区也可以用互斥锁（Mutex）保护。进程内锁适用于该进程内共同遵守协议的任务。一旦两个服务实例都访问同一 SKU，各自持有的进程内锁便覆盖不到对方。单行条件更新能把竞争收敛到拥有该行的数据库，且保持不相关 SKU 可以独立推进。

结算单有多个 SKU 时，单条 UPDATE 的原子范围只够处理对应行。若要求整单成功，在同一个事务中按固定顺序逐条扣减，任一 SKU 未命中就回滚。此时还要考虑每次提交对应哪份结算单，同一意图重试仍可能再次执行库存扣减。把[幂等判断](./idempotency.mdx)与业务写入放进同一提交边界才能一起解决两个问题。

## 小例子 · 领取最后一张体验券

体验券只剩一张。A 和 B 同时点击领取，由数据库把「仍有余量」与「扣减一张」放进同一条条件更新。先成功并提交的一方拿到最后一张，另一方检查到余量已经为零，更新不到任何一行。

~~~mermaid
flowchart TD
    A["执行同一条条件更新"] --> B{"当前余量至少为 1？"}
    B -->|是| C["扣减一张，更新一行"]
    B -->|否| D["更新零行"]
    C --> E["应用继续本次领取"]
    D --> F["应用提示已领完"]
~~~

### 对 Agent 开发的帮助

同一个 Agent 运行只剩一次工具调用额度时，不能让两个并行分支都先查到余额再分别调用。用条件更新先领取额度，再由领取成功的分支发起调用。额度扣减和外部调用分属两个系统，仍需定义结果未知时是否能归还额度或重试。

## 自测

1. SKU 余量为 1，两个不同用户都买一件。两条条件 UPDATE 各自可能返回几行？
2. 扣减 SQL 返回一行后，订单写入失败。什么时候能恢复库存而不另外加回？

<details>
<summary>参考答案</summary>

第一题，在两个事务都按默认级别运行且先成功的更新提交时，一个返回一行，另一个重查条件后返回零行。若第一个回滚，第二个可能成功。第二题，两步在同一尚未提交的事务里，应用可回滚整个事务。

</details>

## 关联阅读

- [并发库存实验](./race-conditions.mdx)
- [事务与 ACID](../04-database/transactions.md)
- [悲观锁、乐观锁与条件更新](./locking-strategies.md)
- [PostgreSQL 16 Read Committed](https://www.postgresql.org/docs/16/transaction-iso.html#XACT-READ-COMMITTED)
