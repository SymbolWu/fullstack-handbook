---
title: "Alembic 与迁移版本管理"
slug: "/database/alembic"
description: "掌握 Alembic 的 revision、upgrade、autogenerate，以及与 SQLAlchemy、Git 和部署的关系。"
sidebar_position: 16
tags: ["Alembic", "SQLAlchemy", "Migration", "Revision", "Autogenerate", "Prisma Migrate"]
course: "04.16"
difficulty: "入门"
minutes: 18
prerequisites: ["04.01", "04.11"]
---

Alembic 是 Python 生态中的数据库迁移工具，常与 SQLAlchemy 配合使用。它将数据库变更写成有依赖关系的版本脚本，并记录数据库已迁移到何处。Node.js 中的 Prisma Migrate 是功能相近的工具，但具体行为不同。

## 三个层次不要混淆

| 工具或机制 | 管理对象 |
| --- | --- |
| SQLAlchemy ORM | 用 Python 对象描述、查询和写入数据 |
| Alembic | 记录并执行数据库结构与必要的数据变更 |
| Git | 保存代码和迁移脚本的版本历史 |
| Docker Volume | 让数据库文件独立于容器的生命周期 |

ORM 模型是代码所期望的结构；实际数据库有自己的表和数据。编辑模型并不会自动变更已有表，迁移也不等于备份。

## Alembic 如何知道应该执行哪些操作？

~~~mermaid
flowchart LR
    A["001 创建 videos"] --> B["002 增加 description"]
    B --> C["003 增加索引"]
    D["数据库当前 revision 001"] -.-> A
    E["upgrade head"] --> B
    E --> C
~~~

每个迁移文件有 revision 标识、父版本 down_revision、upgrade 和 downgrade 函数。上图采用教学简化编号，实际通常为生成的字符串。Alembic 读取数据库内的 alembic_version 表，根据脚本的依赖图找到待执行的迁移；不是根据文件名或应用版本号判断。多个团队分支可能形成多头，需要审查并合并迁移分支，不能无条件假设 head 唯一。

假设当前版本 001、目标 003，执行 upgrade head 会执行 002 和 003。在正常单头、版本记录一致且无并发迁移的情况下，再次运行不会重复执行已应用迁移。这是版本记录带来的重复升级安全性，不代表任意一条自定义 SQL 都天然幂等。

## 常用命令和实际运行时机

| 命令 | 意图 |
| --- | --- |
| alembic init migrations | 初始化迁移配置及目录 |
| alembic revision -m "message" | 创建待编辑的迁移文件 |
| alembic revision --autogenerate -m "message" | 对比模型元数据与真实数据库，生成候选脚本 |
| alembic upgrade head | 升级到单一最新版本 |
| alembic current | 查看目标数据库记录的 revision |
| alembic history | 查看脚本历史 |
| alembic downgrade -1 | 回退一层版本（需审查脚本与数据影响） |

autogenerate 必须配置数据库连接和 SQLAlchemy 的 target_metadata，导入模型；它并不理解业务含义。重命名字段可能被识别为删除旧字段并新建字段，数据回填也需要开发人员设计。不要在生产部署时临时生成迁移文件，而应将已审核、已测试的脚本随 Git 提交并发布。

## 在本机完成一个最小真实实验

为了专注版本机制，用 SQLite 文件数据库，不依赖线上数据库；SQLite 的 ALTER TABLE 和事务行为与 PostgreSQL 不同，不用这个实验推断生产环境的锁或 DDL 能力。需要 Python 3 和能安装依赖的环境。在全新空目录执行：

~~~bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install alembic sqlalchemy
alembic init migrations
~~~

在 alembic.ini 中把 sqlalchemy.url 的原值改成：

~~~ini
sqlalchemy.url = sqlite:///handbook_lab.db
~~~

执行 alembic revision -m "create videos"，保留生成文件头中的 revision 与 down_revision 等元数据，将 upgrade、downgrade 的函数体改为：

~~~python
def upgrade():
    op.create_table(
        "videos",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("title", sa.String(200), nullable=False),
    )

def downgrade():
    op.drop_table("videos")
~~~

运行 alembic upgrade head，再添加测试数据：

~~~bash
python -c "import sqlite3; c=sqlite3.connect('handbook_lab.db'); c.execute(\"INSERT INTO videos VALUES (1, 'demo')\"); c.commit(); c.close()"
alembic current
~~~

执行 alembic revision -m "add description"，在新生成文件中编辑：

~~~python
def upgrade():
    op.add_column(
        "videos",
        sa.Column("description", sa.String(200), nullable=True)
    )

def downgrade():
    op.drop_column("videos", "description")
~~~

运行以下命令，预期第一遍升级增加字段，第二遍不再执行同一迁移，原来的视频仍存在且 description 为 None：

~~~bash
alembic upgrade head
alembic upgrade head
alembic current
python -c "import sqlite3; c=sqlite3.connect('handbook_lab.db'); print(c.execute('SELECT * FROM videos').fetchall()); c.close()"
~~~

再把 alembic.ini 指向另一个从未创建过的 SQLite 文件（sqlite:///handbook_fresh.db），仅执行 alembic upgrade head。新库应有全部表结构，但没有原库的业务数据。这说明迁移提供从零重建结构的路径，不负责复制业务数据。实验结束退出虚拟环境（deactivate），删除自己新建的测试目录即可。

可选：定义 SQLAlchemy 的 DeclarativeBase 与 Video 模型，把 Base.metadata 导入 migrations/env.py，赋给 target_metadata。修改模型，观察 autogenerate 生成的脚本，检查它是否符合你的真正变更意图。

## 部署时是否必须迁移？

每次发布可以包含一个固定的迁移步骤，即使本次代码无数据库变更也只会检查版本。但实际执行应该来自一个独立的受控任务（例如 CI/CD 或 Kubernetes Job），并确保同一数据库没有多个迁移同时运行。迁移顺序必须与应用新旧版本兼容，特别是删除字段不能一律安排在代码更新之前。详见[生产环境数据库迁移](./safe-database-migration.md)。

### 对 Agent 开发的帮助

Agent 的会话、消息、任务、工具调用表会不断变化。将结构变化写入版本脚本，可以让本机开发、测试及生产使用一致定义；迁移前还要保留历史消息，检查正在运行的 Worker 和旧版 Agent 是否仍依赖旧字段。

## 自测

为什么在 alembic_version 中手动改成最新 revision 不是升级？已经发布的迁移文件为什么不应随意编辑？

<details>
<summary>参考答案</summary>

只修改版本记录不会执行真实结构修改，可能造成工具认为已升级、应用却缺字段的状态。已发布的迁移已经被不同环境执行过，修改原文件不会让这些环境自动重跑它，导致同一 revision 对应不同真实结构。应创建新的修正迁移，例外需要有明确基线重建方案。

</details>

## 关联阅读

- [数据库结构迁移与历史数据迁移](./schema-migration.md)
- [生产环境数据库迁移](./safe-database-migration.md)
- [Volume、Bind Mount 与数据持久化](../11-docker/storage-and-volumes.md)
- [Alembic 官方教程](https://alembic.sqlalchemy.org/en/latest/tutorial.html)
- [Alembic 自动生成迁移的限制](https://alembic.sqlalchemy.org/en/latest/autogenerate.html)
