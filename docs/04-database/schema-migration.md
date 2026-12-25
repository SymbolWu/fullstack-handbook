---
title: "数据库结构迁移与历史数据迁移"
slug: "/database/schema-migration"
description: "理解数据库如何随代码演进，判断字段变更是否需要清洗、回填和保留历史数据。"
sidebar_position: 11
tags: ["Schema Migration", "Data Migration", "Backfill", "Data Cleansing", "DDL"]
course: "04.11"
difficulty: "进阶"
minutes: 15
prerequisites: ["04.01", "04.06"]
---

数据库迁移（Database Migration）是把已有数据库从一种约定状态转换到另一种约定状态的、可记录和可重复执行的变更过程。这里讨论的是应用迭代中的结构与数据演进，不是把数据库服务器搬到另一台机器。

## 为什么改了代码还不够？

假设家庭媒体系统第一版只有视频标题，第二版增加观看状态。修改 TypeScript 类型、Python ORM 模型或前端表单，并不会自动改变已经运行的数据库。数据库有独立的生命周期，里面还保存着用户上传的视频信息和播放记录。

~~~mermaid
flowchart TD
    A["V1 代码与已有数据库"] --> B["V2 代码要求新的字段"]
    B --> C["结构迁移：增加字段和约束"]
    C --> D["按业务规则处理已有记录"]
    D --> E["验证结构、数据及应用兼容性"]
    E --> F["V2 可安全使用新结构"]
~~~

Schema Migration（结构迁移）负责表、列、索引、约束等定义的变化；Data Migration（数据迁移）负责已有记录的转换、填充或重新组织。新建表可能完全不涉及旧数据；拆分表往往两者都需要。

## 每次变更都要检查历史数据

| 变更 | 典型历史数据问题 | 处理思路 |
| --- | --- | --- |
| 新增独立表 | 通常无 | 检查外键、权限及资源成本 |
| 新增可空字段 | 旧行没有值 | 允许 NULL，并让代码处理缺省状态 |
| 新增必填字段 | 旧行不能满足 NOT NULL | 合法默认值，或先可空、回填、再添加约束 |
| 缩短字段或修改类型 | 旧值可能不合法、超出范围 | 扫描旧数据，明确转换和异常规则 |
| 添加 UNIQUE | 旧行可能重复 | 检查重复，按业务规则解决冲突 |
| 添加外键 | 可能存在孤儿数据 | 修复或隔离无有效关联的记录 |
| 重命名、删除字段 | 旧代码依赖、数据丢失 | 分阶段切换、核查依赖与保留需求 |
| 拆分一张表 | 旧记录必须映射到新表 | 生成关联、回填、核对、切换 |

新增不是一定安全，删除也不是永远禁止。数据库上线以后，能否改变结构取决于数据、依赖、可用性与恢复成本，而不是版本号。

## 回填：给已有记录补上新字段

Backfill（数据回填）是根据已确认的业务规则，为历史记录补充数据。例如媒体系统新增长度有限的播放状态字段，历史记录全部应为「未知」而不是武断地标为已观看。

以下使用 PostgreSQL 16 的临时表，整段在同一测试连接执行，临时表在断开连接时自动清理。不要将示例直接用于真实业务表。

~~~sql
CREATE TEMP TABLE handbook_media (
  id integer PRIMARY KEY,
  title text NOT NULL
);
INSERT INTO handbook_media VALUES (1, '视频 A'), (2, '视频 B');

ALTER TABLE handbook_media ADD COLUMN viewing_status text;
SELECT * FROM handbook_media; -- 旧记录的新字段为 NULL

UPDATE handbook_media
SET viewing_status = 'unknown'
WHERE viewing_status IS NULL;

ALTER TABLE handbook_media
  ALTER COLUMN viewing_status SET NOT NULL;

SELECT * FROM handbook_media; -- 两条记录均为 unknown
~~~

这三个步骤分别是扩展结构、回填历史数据、收紧约束。若直接添加没有默认值的 NOT NULL 列，已有行无法满足约束。若所有旧行确实具有同一个合法默认值，也可考虑数据库端 DEFAULT；应用 ORM 的默认值不一定等同于数据库默认值。生产环境必须同时管住新写入，避免回填后又出现新的 NULL。

## 清洗：历史数据不符合新规则时怎么办？

Data Cleansing（数据清洗）不是简单把所有错误值改成任意可通过校验的值。若年龄原先使用文本保存，'25' 可转换为整数、'未知' 可能转为 NULL，但 '18岁'、空字符串与越界值需要业务确认。不要把未知年龄随意改成 0。

新增邮箱唯一约束前，可以先查询重复值：

~~~sql
SELECT email, COUNT(*)
FROM users
WHERE email IS NOT NULL
GROUP BY email
HAVING COUNT(*) > 1;
~~~

这条查询只用于说明检查思路，假设测试库存在 users 表。重复邮箱属于不同用户时，不能直接删除重复记录；账号合并、重新绑定或拒绝迁移是不同业务决策。预检查和最终添加约束之间还可能有并发写入，因此必须配合写入规则和数据库约束。

## 小例子 · 将单个视频标签拆成多标签

原来 videos 表只有一个 category 字段。后来要求一个视频可属于多个分类。新建 video_categories 关联表，将每个旧 category 映射到对应分类 ID，验证视频数量、关联数量与空值规则，再切换应用查询。对于多对多关联，应定义唯一约束，例如 (video_id, category_id)，避免重复回填制造重复关系。

是否保留旧字段及如何删除，见[生产环境数据库迁移](./safe-database-migration.md)。

### 对 Agent 开发的帮助

原本只保存整个模型回复，后来需要独立保存每次工具调用。历史回复可能根本没有结构化调用记录，无法凭空恢复。应给历史记录标明数据版本或缺失状态，允许旧记录继续读取，而不是伪造调用明细。可从数据模型设计时就考虑版本与可追溯性。

## 动手练习 / 自测

1. 在上面的临时表实验中，先尝试新增无默认值的非空列，观察错误。再执行可空列、回填、约束的正确流程。确认原始视频数据没有改变。
2. 假设历史播放进度可能是 NULL、负数或超出视频时长，设计增加 CHECK 约束前的检查和异常处理规则。
3. 如果一个用户原先只有一个地址，现在要支持多个地址，为什么只创建一张新表还不够？

<details>
<summary>参考答案</summary>

第一题应看到 NOT NULL 约束失败的现象，正确流程保留原有行。第二题先明确未知值的含义、查询不合法行、决定保留或修正策略，再确保新写入满足规则。第三题必须迁移原有地址，建立与用户的关联并核对；否则新应用读不到旧地址。

</details>

## 关联阅读

- [数据库、DBMS、关系模型与 SQL](./relational-data.md)
- [事务与 ACID](./transactions.md)
- [Alembic 与迁移版本管理](./alembic.md)
- [生产环境数据库迁移](./safe-database-migration.md)
- [PostgreSQL 16 ALTER TABLE](https://www.postgresql.org/docs/16/sql-altertable.html)
