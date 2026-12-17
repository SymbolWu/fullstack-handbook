---
title: "Volume、Bind Mount 与数据持久化"
slug: "/docker/storage-and-volumes"
description: "用 MySQL 追踪容器内数据的物理位置，区分可写层、Volume、Bind Mount 与备份。"
sidebar_position: 7
tags: ["Docker Volume", "Bind Mount", "Persistent Storage", "Writable Layer", "MySQL", "Anonymous Volume"]
course: "11.07"
difficulty: "入门"
minutes: 18
prerequisites: ["11.01", "11.02", "04.01"]
---

**MySQL 容器负责运行数据库程序；持久化的数据最终写到存储设备上。** Docker 的挂载机制决定：容器内的 `/var/lib/mysql`，实际对应宿主机哪里，或者对应何种外部存储。

这里要纠正一个常见直觉：**容器可写层的数据也在宿主机的存储上。** Volume 与 Bind Mount 的关键不是“数据才终于放到宿主机”，而是**数据是否独立于容器生命周期，以及谁来管理存储位置**。

## 先沿着一次 SQL 写入走一遍

设想在 Linux 服务器上启动 MySQL 8.4 容器，用户执行：

~~~sql
CREATE DATABASE media_app;
USE media_app;
CREATE TABLE videos (id BIGINT PRIMARY KEY, title VARCHAR(200));
INSERT INTO videos VALUES (1, '演示视频');
~~~

MySQL 解析 SQL、执行查询和事务逻辑，可能在内存中缓存数据；为了持久化，会按自己的存储引擎机制写数据页、日志等文件。默认官方镜像的数据目录通常是 `/var/lib/mysql`，不代表宿主机也有同名目录。

~~~mermaid
flowchart TD
    A[客户端发送 INSERT] --> B[MySQL 容器内的 mysqld 进程]
    B --> C[读写 /var/lib/mysql]
    C --> D{该路径挂载到了哪里？}
    D --> E[容器可写层]
    D --> F[Docker Volume]
    D --> G[宿主机 Bind Mount]
    E --> H[底层存储设备]
    F --> H
    G --> H
~~~

上述是简化的本地存储示意；Docker Volume 也能接入插件、网络或远端存储，不保证一定是本地普通文件夹。

## Image、Container、可写层有什么区别？

- **Image（镜像）**：构建时准备好的只读文件层和运行配置，如 MySQL 程序、系统库、配置。
- **Container（容器）**：镜像启动后的进程及运行环境。每个容器可以有自己的可写层。
- **Writable Layer（容器可写层）**：容器运行时对未挂载路径所做的新增/修改。使用常见的联合文件系统机制（如 overlay2）。
- **Volume / Bind Mount**：把某块独立的存储以指定路径挂进容器，供程序像访问本地目录一样读写。

镜像不会因为执行一次 INSERT 就自动改变。如果数据库数据写在可写层，`docker stop` / `docker start` 同一个容器一般保留该层；**删除这个容器会删除其可写层**。但官方 MySQL 镜像通常已声明 `VOLUME /var/lib/mysql`，所以下面的“纯可写层”只是原理对照，不能直接认为对官方镜像不加 `-v` 就能复现。

## 方式一：可写层（原理对照）

假设一个**没有预声明数据卷、也没有挂载该目录**的数据库镜像，把数据写到容器的 `/var/lib/mysql`：

| 操作 | 写在容器可写层的数据 |
| --- | --- |
| 停止 / 启动同一个容器 | 一般还在 |
| 删除容器 | 随可写层一起删除 |
| 再从同一个镜像创建新容器 | 不会自动带回旧数据 |

采用 overlay2 且使用默认 Docker data-root 的 Linux 主机上，可写层涉及 `/var/lib/docker/overlay2/` 等 Docker 内部目录；实际布局取决于存储驱动与版本，**不建议直接修改 Docker 内部数据**。

## 方式二：Named Volume（Docker 管理的命名卷）

~~~bash
docker volume create mysql-data

# 请仅在自己的测试环境运行；把占位密码改成安全值
docker run -d --name handbook-mysql \
  -e MYSQL_ROOT_PASSWORD='replace-with-test-secret' \
  -v mysql-data:/var/lib/mysql \
  mysql:8.4
~~~

冒号左右代表：

| 左边（挂载来源） | 右边（容器内目标） |
| --- | --- |
| `mysql-data`：命名 Volume | `/var/lib/mysql`：MySQL 数据目录 |

在默认 Linux 本地 volume 驱动、默认 Docker 数据根目录的典型情况下，实际目录类似：

~~~text
/var/lib/docker/volumes/mysql-data/_data/
~~~

但是这个路径**不能在所有机器上硬编码**：rootless Docker、Docker Desktop、修改 data-root 或远程存储驱动的行为都可能不同。可用下列命令查询实际挂载点：

~~~bash
docker volume inspect mysql-data
docker inspect handbook-mysql --format '{{json .Mounts}}'
~~~

`docker volume inspect` 给出 Volume 的 Mountpoint 等信息，`docker inspect` 的 `Mounts` 显示来源、类型、容器内的目标路径。Docker Desktop 上的路径通常位于其 Linux VM 环境中，不一定能直接从 macOS Finder 访问。

**Volume 不是 MySQL 专有的“应用文件夹”。** 一个 Volume 可以被多个容器挂载，也可以在原容器销毁后交给新容器。Docker 负责创建、挂载和管理卷元数据，MySQL 自己进行数据库文件读写；多个 MySQL 实例**不能因为可以挂同一个卷就同时安全地写同一数据目录**。

## 方式三：Bind Mount（自己指定宿主机目录）

~~~bash
# 在自己拥有管理权限的 Linux 测试机上先准备目录
mkdir -p ./mysql-data

docker run -d --name handbook-mysql-bind \
  -e MYSQL_ROOT_PASSWORD='replace-with-test-secret' \
  --mount type=bind,source="$(pwd)/mysql-data",target=/var/lib/mysql \
  mysql:8.4
~~~

现在容器内的 `/var/lib/mysql` 对应宿主机当前目录下的 `mysql-data/`。宿主机和容器看到的是**同一份底层文件**，不是同步复制两份。数据库目录的访问权限需符合 MySQL 运行用户的要求。

`--mount type=bind` 在源目录不存在时通常报错；旧式 `-v /host/path:/container/path` 在某些情况下会自动创建宿主机目录。生产环境应明确创建并设置权限，避免拼错路径而意外建立空目录。

## 三种方式到底差在哪？

| 维度 | 容器可写层 | Named Volume | Bind Mount |
| --- | --- | --- | --- |
| 位置由谁管理 | Docker 容器存储 | Docker Volume 管理 | 用户选择源路径 |
| 是否在宿主机存储 | 通常是 | 本地驱动通常是 | 通常是宿主机路径 |
| 删除容器后 | 数据随层删除 | 默认保留卷 | 宿主机目录保留 |
| 可否重建后复用 | 不能复用旧层 | 挂回同名卷 | 挂回相同源路径 |
| 典型用途 | 临时写入 | 数据库持久化 | 影音文件、可直接管理的目录 |

删除容器一般不会清除命名卷，但 `docker volume rm`、卷清理、宿主机磁盘故障或误操作仍可能丢失数据。命名 Volume 也不是云端自动备份。

## 如果没有指定 -v，官方 MySQL 的数据放哪里？

官方 MySQL 镜像通常声明 `VOLUME /var/lib/mysql`。当你运行它但不显式挂载时，Docker 会为这个目录创建一个**匿名 Volume（Anonymous Volume）**。它依然可以在宿主机占用真实磁盘空间，名字常是一段生成的标识。

停止和启动原容器通常可继续使用这个匿名卷。删除容器时匿名卷可能留在 Docker 中，也可能因使用了 `docker rm -v` / `docker run --rm` 等清理操作而消失；**重新创建容器不会自动选择旧匿名卷**。这就是“硬盘上文件还在，新 MySQL 却像空数据库”的一种可能原因。

~~~bash
docker inspect handbook-mysql --format '{{json .Mounts}}'
docker volume ls
~~~

上面的 inspect 命令仅适用于仍存在的对应容器。若原容器已被删除，应检查卷清单以及此前保存的部署配置，**不要盲目删除未识别的卷**。

## 数据丢失案例：Keycloak 为什么会“重启后没数据”？

以 Keycloak 连接数据库为例，要先区分：

1. **Keycloak 进程/容器是否重建**：应用本身重建不应直接抹掉一个独立管理的数据库。
2. **数据库是什么**：独立 MySQL/PostgreSQL、开发模式数据库，还是其他数据源？
3. **数据库文件在哪**：容器层、匿名卷、命名卷、绑定目录，还是 Kubernetes 临时卷/PVC？
4. **重建后挂载是否一致**：容器是否指向了新空卷、不同数据库地址或不同 schema？
5. **是否有备份**：即使卷还在，也要具备恢复能力。

不能仅凭“容器没了”就断言“数据一定没了”；必须检查数据库部署与持久化配置。Kubernetes 的 PV/PVC 属于另一层存储抽象，也不能直接把 Pod 或 Namespace 当作 Docker Volume。

## 实操：观察真实位置，不删除现有数据

在有权限的测试主机上，先用只读命令观察：

~~~bash
docker ps -a
docker volume ls
docker volume inspect mysql-data
docker inspect handbook-mysql --format '{{json .Mounts}}'
~~~

对照 `Type`、`Source`、`Destination`：`Source` 是宿主/驱动侧的挂载来源，`Destination` 是容器里的路径。找不到目标容器时，先确认容器名和状态。不要对生产数据库执行 `docker rm -v` 或 `docker volume prune` 来“测试”。

持久化**不等于备份**。备份 MySQL 应选择有一致性保证的逻辑导出或适配存储引擎的物理备份，并定期验证恢复；直接在数据库运行中随意复制目录不能当作可靠备份方案。

## 自测

1. MySQL 在容器内写到 `/var/lib/mysql`，宿主机执行 `ls /var/lib/mysql` 没找到，是否说明数据不存在？
2. `-v mysql-data:/var/lib/mysql` 和 `-v /data/mysql:/var/lib/mysql` 最核心的区别是什么？
3. 删掉数据库容器但保留命名卷，新容器为什么还可能读不到数据？

<details>
<summary>参考答案</summary>

1. 不是。容器内路径与宿主机路径不同；使用 `docker inspect` 查看挂载来源。
2. 前者使用 Docker 管理的命名卷，后者指定宿主机目录。两者都能独立于容器生命周期保留数据。
3. 可能挂错卷名或挂载位置，也可能连接到不同数据库。先核查配置和 `Mounts`，不要直接断言数据丢失。

</details>

## 关联阅读

- [容器、镜像、Docker 与虚拟机](./containers-and-images.mdx)
- [Namespace、cgroups 与容器原理](./namespaces-and-cgroups.md)
- [数据库、DBMS、关系模型与 SQL](../04-database/relational-data.md)
- [Kubernetes 是什么，为什么需要它](../12-kubernetes/orchestration.md)
- [Docker Volumes 官方文档](https://docs.docker.com/engine/storage/volumes/)
- [Docker Bind Mounts 官方文档](https://docs.docker.com/engine/storage/bind-mounts/)
- [Docker 容器存储官方文档](https://docs.docker.com/engine/storage/)
