---
title: "数据库、DBMS、关系模型与 SQL"
slug: "/database/relational-data"
description: "把应用内存中的对象放进可靠的数据模型，理解表、约束和查询。"
sidebar_position: 1
tags: ["Database","DBMS","Relational Model","SQL","Primary Key","Foreign Key"]
course: "04.01"
difficulty: "入门"
minutes: 12
prerequisites: []
---

数据库（Database）是按结构组织的数据集合，数据库管理系统（DBMS）负责存储、查询、约束与协调访问。PostgreSQL 是一种关系型 DBMS；SQL 是常用来定义和操作关系数据的语言。

## 为什么不把应用状态留在内存里

家庭媒体的文件列表如果只存在 Node 模块里的数组中，重启会丢失，多进程各有一份，按用户检索和保证关联有效也要应用自己实现。关系数据库让多进程对同一份持久数据查询和写入，并将部分长期规则交给数据库维护。

关系模型用列表示属性，用行表示一条记录，用键来识别记录或建立关系。表在 SQL 里默认没有供查询依赖的行顺序。明确顺序要用 `ORDER BY`，即便一次测试刚好按插入顺序返回。

## 从两个对象到两张表

媒体文件及其所属资料库分别建表。一个资料库可以有多部媒体；媒体记录的外键（Foreign Key）要求对应资料库存在。主键（Primary Key）可以唯一标识行。唯一约束（Unique Constraint）也能表达业务规则，例如同一资料库不能重复登记同一文件路径。

下面是 PostgreSQL 16 的本地实验。使用有 TEMP 权限的测试连接，执行结束后回滚，避免创建长期表。

~~~sql
BEGIN;
CREATE TEMP TABLE handbook_library (
  id integer PRIMARY KEY,
  title text NOT NULL
);
CREATE TEMP TABLE handbook_media (
  id integer PRIMARY KEY,
  library_id integer NOT NULL REFERENCES handbook_library(id),
  path text NOT NULL,
  title text NOT NULL,
  UNIQUE (library_id, path)
);
INSERT INTO handbook_library VALUES (1, '旅行');
INSERT INTO handbook_media VALUES (17, 1, 'hike.mp4', '周末徒步');
SELECT m.id, m.title, l.title AS library
FROM handbook_media AS m
JOIN handbook_library AS l ON l.id = m.library_id
ORDER BY m.id;
ROLLBACK;
~~~

查询预期得到编号 17、标题「周末徒步」、所属资料库「旅行」。JOIN 按表达式把两个来源中的记录连接起来。试把第二条 INSERT 的资料库改为 2，数据库会因为引用不存在而拒绝写入。发生错误后执行 ROLLBACK 结束实验事务。

## 原文件和查询数据分开

媒体内容可以保存在文件系统或对象存储（按对象键保存二进制内容的服务），数据库存标题、可见范围、路径和转码状态。对家庭服务来说，单个数据库和有备份的本地文件目录足够开始。关系、约束和联查需求都较少的场景也可选择文档库或键值存储。先列需要的写入规则和查询方式，再评估存储。

需要特别留意资料库表的业务边界。外键能保证记录引用有效，却不会判断这个用户是否有权读取文件。权限规则仍需应用在请求的授权步骤或数据库策略中表达。

表的行也不必一比一对应 API 响应。比如媒体列表可以同时带资料库标题和对应的播放地址。应用读出两张表的组合结果后组装这些字段，正是关系模型的用处。资料库改名时只改标题来源的一行，其媒体列表下次查询就能看到新标题。若为了加速查询保存一份标题副本，还要定义何时更新这个副本。

## 小例子 · 三条消息放在哪里

晓晓打开了一个会话，在里面发了两条消息，助手回复一条。会话表只需要一行，消息表有三行，每行都带同一个会话 ID。修改会话标题时只更新会话那一行，三条消息继续关联到它。

~~~mermaid
erDiagram
    CONVERSATION ||--o{ MESSAGE : "包含"
    CONVERSATION {
        integer id PK
        string title
    }
    MESSAGE {
        integer id PK
        integer conversation_id FK
        string content
    }
~~~

图中的 PK 是主键，用来标识这一行。FK 是外键，用于约束消息所引用的会话确实存在。一个会话可以暂时没有消息，也可以包含多条消息。

### 对 Agent 开发的帮助

会话、消息和工具调用记录都有各自的身份与生命周期。给工具调用记下所属的运行 ID，刷新后就能按运行查回已有结果。用户能否访问这些记录还应由服务端根据身份和会话归属判断。

## 自测

两个不同资料库各保存一个路径为 `hike.mp4` 的文件。如何在允许这个场景的同时阻止同一资料库重复登记？

<details>
<summary>参考答案</summary>

约束 `(library_id, path)` 组合唯一；相同路径搭配不同资料库 ID 可共存。独立的媒体主键仍可用于 URL 和其他表引用。

</details>

## 关联阅读

- [索引与查询执行计划](./indexes-and-plans.md)
- [事务与 ACID](./transactions.md)
- [PostgreSQL 16 约束](https://www.postgresql.org/docs/16/ddl-constraints.html)
