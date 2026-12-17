---
title: "Namespace、cgroups 与容器原理"
slug: "/docker/namespaces-and-cgroups"
description: "理解 PID、网络、挂载视图与资源限制，建立 Linux 容器的底层模型。"
sidebar_position: 2
tags: ["Linux Namespace", "PID Namespace", "Network Namespace", "Mount Namespace", "cgroups", "Container Isolation"]
course: "11.02"
difficulty: "入门"
minutes: 15
prerequisites: ["01.02", "02.03", "11.01"]
---

**Linux Namespace（命名空间）让一组进程看到相对独立的系统资源视图；cgroups（控制组）则计量和限制这些进程可使用的资源。** 它们是容器的重要基础，但单靠二者并不能构成完整的容器安全边界。

## “视图”不是用户界面

这里的视图不是网页图形，也不是复制了一份硬件。它表示：**一个进程从自己的运行环境观察系统时，能看到怎样的进程编号、网络设备和挂载关系。**

假设同一台服务器运行 Nginx、MySQL 和 Node.js。如果不额外隔离，它们通常共享主机的 PID 和网络等环境；借助 Namespace，可以让 Node.js 看到自己的进程编号和网卡，而不必看到同一套主机资源。权限仍会另外决定进程能对资源做哪些操作。

~~~mermaid
flowchart TB
    H[同一台 Linux 主机内核] --> A[容器 A：Node.js]
    H --> B[容器 B：MySQL]
    A --> AP[PID 视图 A]
    A --> AN[网络视图 A]
    A --> AM[挂载视图 A]
    B --> BP[PID 视图 B]
    B --> BN[网络视图 B]
    B --> BM[挂载视图 B]
~~~

图中是**教学示意**：三个视图实际上来自三类不同的内核命名空间，容器也可以选择共享其中某一类；它不是一个不可拆分的“大盒子”。

## 进程视图：同一个进程可能有两个 PID

PID（Process ID）是进程编号。假设宿主机上的 Node.js 的 PID 是 3088，在一个新的 PID Namespace 内，它可能显示为 PID 1。这不是启动了两个 Node.js，而是同一进程在不同层级的命名空间内有不同编号。

| 从哪里观察 | 示例观察结果 |
| --- | --- |
| 宿主机执行 `ps` | systemd PID 1；Node.js PID 3088；MySQL PID 4096 |
| Node.js 所在容器执行 `ps` | Node.js PID 1；它的子进程 PID 2 等 |
| MySQL 所在容器执行 `ps` | MySQL PID 1；不会枚举容器外的 Node.js |

PID Namespace 并不意味着宿主机看不见容器进程；宿主机在其祖先 PID Namespace 中仍可观察这些进程。容器内部的 `ps` 通常还依赖正确挂载与该视图对应的 `/proc`。容器里的 PID 1 还需要正确处理信号和回收子进程，这关系到容器退出与优雅停机。

## 网络视图：端口为何可以重复

Network Namespace 具有自己的网络接口、IP 地址、路由、端口空间及网络栈相关配置。

设想两个容器都在内部监听 `0.0.0.0:3000`，它们的监听可以同时成功，因为属于**不同的网络命名空间**；如果在同一个网络命名空间内绑定同一 IP 和端口，通常会冲突。

| 网络环境 | 应用监听 | 结果 |
| --- | --- | --- |
| 容器 A：172.17.0.2 | 0.0.0.0:3000 | 成功 |
| 容器 B：172.17.0.3 | 0.0.0.0:3000 | 成功 |
| 宿主机：0.0.0.0 | 两个程序都绑定 :3000 | 后一个通常报端口占用 |

这些 IP 仅用于解释常见 Docker bridge 网络，**不是所有容器的固定地址**。容器 A 中的 `127.0.0.1` 指向 A 自己的网络命名空间，不会自动连接到 B。若用 `-p 8080:3000` 发布端口，表示将宿主机上的一个入口转发到容器内部端口；两个容器都想发布到相同的宿主机地址和 8080 端口，仍会冲突。Kubernetes 同一 Pod 内的容器通常**共享网络命名空间**，因此可以通过 localhost 相互访问。

## 挂载视图：容器内的 / 不是宿主机的 /

Linux 的文件路径组织成一棵以 `/` 为根的目录树。**挂载（Mount）**就是把一个文件系统或已有目录接入目录树中的某个位置。例如把磁盘文件系统挂到 `/mnt/data`。

**Mount Namespace 隔离的是挂载点及其关系的视图**：A 可以看到某个挂载，B 可以看到另一套挂载。它本身**不会复制文件、创建独立磁盘或自动改变进程的根目录**。容器通常还结合 rootfs、`pivot_root` 或其他根目录机制，让内部进程把自己的文件系统看作 `/`。

~~~mermaid
flowchart LR
    F[宿主机目录 /data/media] -->|Bind Mount| C[容器内 /app/media]
    V[Docker Volume mysql-data] -->|Volume 挂载| M[容器内 /var/lib/mysql]
~~~

同一份宿主机文件可以在容器里通过另一个路径访问。与镜像层、容器可写层、Volume 的详细关系，见 [Volume、Bind Mount 与数据持久化](./storage-and-volumes.md)。

## 还有哪些 Namespace？

| 类型 | 隔离的系统视图 |
| --- | --- |
| PID | 进程编号和进程树 |
| Network | 网卡、IP、路由、端口空间等 |
| Mount | 文件系统挂载点与挂载关系 |
| UTS | hostname、domain name |
| IPC | 部分进程间通信资源 |
| User | 用户/用户组 ID 映射及相关权限 |
| Cgroup | 控制组层级的可见视图 |
| Time | 部分系统时钟的偏移 |

例如 User Namespace 可以把容器内部的 UID 0 映射到宿主机的非特权 UID，但“容器里是 root”不自动意味着“宿主机也是 root”。实际安全还取决于 capabilities、seccomp、挂载权限和具体配置。

## cgroups 做的是资源控制，不是资源视图

如果 Namespace 的问题是**“我看见什么？”**，cgroups 的问题就是**“我最多能用多少？”**。容器可能有独立 PID 视图，却仍然与其他进程竞争同一 CPU 和内存。cgroups 可以对一组进程施加 CPU、内存等限制和统计。

~~~bash
# 仅供具有 Docker 权限的测试环境使用
docker run --rm --memory 256m --cpus 1 alpine:3.20 sh -c 'echo container started'
~~~

这个命令示意限制，而非保证每时每刻 CPU 恰好占一个核心。Linux 上常见的 cgroups v2 与控制器行为还可能受内核、运行时和宿主机配置影响。CPU/内存限制也不等同于对内核漏洞的安全隔离。

## 为什么 Docker 不是虚拟机？

虚拟机通常拥有独立的来宾 OS 内核；Linux 容器的进程共享所在 Linux 主机的内核。Docker 通过 Namespace、cgroups、文件系统、权限机制和容器运行时等组合提供环境。Docker Desktop 在 macOS 上运行 Linux 容器时，中间还存在提供 Linux 内核的 VM。

另一个很容易混淆的概念是 **Kubernetes Namespace**：它是集群 API 对象的逻辑分组，不等于 Linux 内核 Namespace，也不会自动实现网络或强安全隔离。

## 可选观察练习

在自己的**Linux 测试机**运行以下只读命令：

~~~bash
lsns
readlink /proc/self/ns/pid
readlink /proc/self/ns/net
readlink /proc/self/ns/mnt
~~~

括号内的 inode 标识可帮助比较**同一种** Namespace 是否相同。注意 `lsns` 的可见结果取决于权限；不能凭它断言系统不存在其他命名空间。若要比较宿主机和容器，分别在两边观察，避免修改生产服务器配置。

## 自测

1. A、B 两个容器内部都用 3000 端口，为什么可以？如果都发布到宿主机的 8080 呢？
2. 容器内 Node.js 显示 PID 1，宿主机看到 PID 3088，是否是两个进程？
3. 让容器看不到别人的进程，是否就意味着容器不能占满宿主机内存？

<details>
<summary>参考答案</summary>

1. 内部通常拥有独立 Network Namespace；发布到相同宿主机地址的 8080 则会冲突。
2. 可能是同一进程在两种 PID Namespace 视图下的不同编号。
3. 不是。资源使用需要 cgroups 等限制；可见性和配额是不同问题。

</details>

## 关联阅读

- [进程、线程、协程与事件循环](../01-computer/execution-model.md)
- [DNS、域名、IP 与端口](../02-network/dns-ip-ports.md)
- [容器、镜像、Docker 与虚拟机](./containers-and-images.mdx)
- [Volume、Bind Mount 与数据持久化](./storage-and-volumes.md)
- [Kubernetes 是什么，为什么需要它](../12-kubernetes/orchestration.md)
- [Linux namespaces 手册](https://man7.org/linux/man-pages/man7/namespaces.7.html)
- [Linux cgroups 手册](https://man7.org/linux/man-pages/man7/cgroups.7.html)
- [Docker 资源限制](https://docs.docker.com/engine/containers/resource_constraints/)
