---
title: "索引与查询执行计划"
slug: "/database/indexes-and-plans"
description: "用 PostgreSQL 16 实验理解 B-tree、联合索引、回表和 EXPLAIN。"
sidebar_position: 4
tags: ["Index","B-tree","Query Plan","EXPLAIN","Index Scan","Selectivity"]
course: "04.04"
difficulty: "进阶"
minutes: 14
prerequisites: ["04.01"]
---

索引（Index）是数据库维护的额外访问结构，让某些查询能直接定位到一段候选记录；执行计划（Query Plan）描述数据库实际准备怎样找到、连接和排序这些数据。

## 为什么「最近订单」适合一条联合索引

假设每个用户只占订单表的一小部分。查询要过滤用户并从最新往前取十条。PostgreSQL 的 B-tree（平衡搜索树）可以按键有序遍历、处理等值与范围条件。下面的索引先按 `user_id` 分组，再在每组内按时间与订单 ID 排序。数据库找到该用户的索引范围后，就可以顺序读取少量条目；订单 ID 让时间相同的记录也有稳定顺序。

~~~sql
BEGIN;
CREATE TEMP TABLE handbook_orders (
  id integer PRIMARY KEY,
  user_id integer NOT NULL,
  created_at timestamptz NOT NULL,
  amount_cents integer NOT NULL
);
INSERT INTO handbook_orders
SELECT n, n % 1000, TIMESTAMPTZ '2025-01-01 00:00:00+00'
  + n * INTERVAL '1 second', 1999
FROM generate_series(1, 30000) AS n;
ANALYZE handbook_orders;

EXPLAIN (ANALYZE, BUFFERS)
SELECT id, created_at, amount_cents FROM handbook_orders
WHERE user_id = 42 ORDER BY created_at DESC, id DESC LIMIT 10;

CREATE INDEX ON handbook_orders (user_id, created_at DESC, id DESC);

EXPLAIN (ANALYZE, BUFFERS)
SELECT id, created_at, amount_cents FROM handbook_orders
WHERE user_id = 42 ORDER BY created_at DESC, id DESC LIMIT 10;
ROLLBACK;
~~~

用 PostgreSQL 16 测试连接运行。先比较有没有 Seq Scan（顺序扫描）和 Sort 节点，再看 Index Scan（索引扫描）的匹配条件。规划器会根据统计信息和成本选择计划，具体计划以本机输出为准。回滚会移除临时表和索引。

## 看懂成本、实际行数和回表

`cost` 是估算权重，`rows` 是预计输出行数。执行过的计划还有 `actual time`、实际行数和 `loops`。把估算与实测分开读，优先定位实际处理了太多行或重复运行很多次的节点。EXPLAIN 本身只显示计划；带 ANALYZE 会真实执行语句，因此写语句仅在测试范围内运行。

上面的索引未包含金额，读取该列时 PostgreSQL 要根据索引项查表行，这一步俗称回表。即使查询所用列都在索引里，Index Only Scan 仍可能访问数据页以核对行可见性。大量记录都满足条件时，顺序读取表页可能更省。索引还增加写入维护量和磁盘占用。

## 先看查询形状

仅按全站时间排行时，仍得跨越所有用户组，上述索引的键序不能直接输出一个全局时间序列。与其看到任意 WHERE 就加索引，可以先收集慢查询和典型参数，用执行计划判断主要成本来自读取、排序、连接还是等待。查询形状和数据分布都会改变结果。

可以再问一遍「用的是哪部分索引」。在查询计划里，Index Cond 是用于定位索引范围的条件，Filter 是找到候选行后仍要判断的条件。在实验里加一个 `amount_cents > 3000`，由于数据全是 1999，结果会变为空；即使还走用户索引，也得查看该用户的候选行，再逐条筛掉。LIMIT 在筛选后数输出行，这时无法拿到前 10 条就停止读取。

## 小例子 · 找到晓晓最近的两次任务

想象一张借阅表，先按借阅人分组，每组再按时间从近到远排列。找晓晓最近的两条，只需定位到她的那一组再往下取两行。若查询要找所有人的最近记录，同样的顺序需要跨组比较时间。

~~~mermaid
flowchart TD
    A["查询晓晓最近两次任务"] --> B["按用户 ID 定位索引范围"]
    B --> C["在范围内按开始时间和 ID 倒序读"]
    C --> D["按需读取表行，凑足两条满足条件的记录"]
~~~

图中是一种可选的访问路径，实际是否采用它以查询执行计划为准。

### 对 Agent 开发的帮助

运行历史越攒越多后，先分清常用的是「按用户看最近运行」，还是「按某次运行查工具调用」。它们的过滤条件和排序不同，适合的索引也可能不同。先用实际慢查询和执行计划定位开销，再决定索引的列和顺序。

## 自测

用户 42 的查询用了索引，为何选中全表大半数据时同类查询可能改用顺序扫描？

<details>
<summary>参考答案</summary>

当筛选命中比例很高，索引查到大量候选后还要访问大量表页。规划器可能估算顺序读取整表、再筛选更便宜。比较实际行数和缓冲区读写比单看有没有使用索引更有意义。

</details>

## 关联阅读

- [数据库、DBMS、关系模型与 SQL](./relational-data.md)
- [PostgreSQL 16 的多列索引](https://www.postgresql.org/docs/16/indexes-multicolumn.html)
- [PostgreSQL 16 的 EXPLAIN 指南](https://www.postgresql.org/docs/16/using-explain.html)
