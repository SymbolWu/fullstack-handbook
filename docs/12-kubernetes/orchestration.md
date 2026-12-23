---
title: "Kubernetes 是什么，为什么需要它"
slug: "/kubernetes/orchestration"
description: "从单机 Compose 过渡到集群，理解声明式期望状态与持续协调。"
sidebar_position: 1
tags: ["Kubernetes","K8s","Container Orchestration","Reconciliation","Deployment","Pod","Service"]
course: "12.01"
difficulty: "入门"
minutes: 11
prerequisites: ["11.01"]
---

Kubernetes（K8s）是容器化工作负载的编排系统，根据声明的期望状态在集群机器上调度和持续协调工作负载。持续协调（Reconciliation）就是反复观察实际状态，并采取措施让实际状态接近期望。

## 从一台机器到多台

一个家庭媒体服务通常只要一台运行主机。Docker Compose 可用一个配置描述 API、数据库、网络和卷，在同一个 Docker 环境启动它们。主机宕机时这台机器上的服务都会受影响。定期备份和演练在另一台机器恢复，通常是单机方案中应先验证的一环。

若业务已使用多台机器，团队要回答「这份 API 能跑在哪台？机器坏了谁重建？更新期间入口应把请求发给哪一个实例？」靠人工维护宿主机与端口列表会越来越难。Kubernetes 用一组控制器（持续比较期望与实际的程序）、调度器和节点代理协调这类工作。

~~~mermaid
flowchart TD
    A[声明 API 需要 3 个副本] --> B[控制器比较实际与期望]
    B --> C{当前是否需要补副本}
    C -->|需要| D[创建 Pod 对象]
    D --> E[调度器选择可用节点]
    E --> F[节点启动容器并报告状态]
    F --> B
    C -->|已满足| G[继续观察状态变化]
    G --> B
~~~

## 先认识三个对象

| 对象 | 用途 | 媒体服务示例 |
| --- | --- | --- |
| Pod | 集群中一起调度的基本运行单元，可含一个或多个共享网络的容器 | 一个 API 实例 |
| Deployment | 管理一组 Pod 副本和版本更新，通常通过 ReplicaSet 维持副本 | 声明三个 API 副本 |
| Service | 为一组后端提供稳定访问入口 | Pod 替换后，请求仍发往原来的服务名 |

声明 Deployment 有三个副本后，正常情况下控制器会尝试补足。若节点资源不够，Pod 仍可能停在 Pending（尚未成功运行）状态。探针报告某个 Pod 未就绪时，默认服务流量可以避开它。可用性还取决于副本对应的节点、发布规则和数据层。

下面是一段概念用 YAML，省略完整清单所需的模板与选择器。它表达需求的形状，无需本地集群练习。

~~~yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: media-api
spec:
  replicas: 3
~~~

## 数据和任务依旧要设计

把三个 API Pod 放在不同节点是可选择的部署策略，单写 replicas 并不指定分布。存储卷必须由可用的存储方案提供，磁盘故障仍需恢复与备份。Pod 重建也可能让转码任务重新执行，因此任务应该能识别已经生成的产物，并按业务规则重试。数据库连接上限、发布兼容性和日志定位还是应用团队的工作。

排查新版本没接到请求时，可以顺着协调链看：Deployment 有没有生成新的 Pod，Pod 有没有分到节点，容器进程与就绪检查是否正常，Service 的选择规则有没有选中它。每一步都有独立状态，能解释为何声明的副本数已经满足，页面却仍访问不到服务。单机方案同样可按进程、监听和入口检查，等多机运维需求足够明确再承担集群维护成本。

## 小例子 · 三个副本里停了一个

你声明需要三个 API 副本。一个 Pod 被删除后，控制器发现实际副本数不足，创建替代 Pod。替代 Pod 需要经过调度、启动和就绪检查，期间可能经历一段副本数或可服务实例数不足的时间。若机器资源不足，替代 Pod 也可能一直等不到可用节点。

### 对 Agent 开发的帮助

Agent 工作进程如果只把运行状态存在某个 Pod 的内存里，Pod 被替换后，新进程看不到旧状态。把任务进度、产物位置与可恢复步骤存在应用可重新读取的位置，并处理任务被重复执行的情况。单机也会遇到进程退出，同样可以先用任务持久化和进程重启来解决。

## 自测

三个 API 副本都连同一台单实例数据库。数据库所在主机坏了，增加 API 副本数能恢复写入吗？

<details>
<summary>参考答案</summary>

不能靠 API 副本恢复数据库。要按数据库自己的备份、复制和切换方案恢复数据与连接。集群补副本主要解决 API 运行实例不足的问题。

</details>

## 关联阅读

- [容器、镜像、Docker 与虚拟机](../11-docker/containers-and-images.mdx)
- [Namespace、cgroups 与容器原理](../11-docker/namespaces-and-cgroups.md)
- [幂等、业务标识与重复执行](../05-concurrency/idempotency.mdx)
- [Kubernetes 概览](https://kubernetes.io/docs/concepts/overview/)
- [Kubernetes Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
