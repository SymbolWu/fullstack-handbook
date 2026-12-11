---
title: "服务器、Linux 与 SSH"
slug: "/linux-deploy/linux-and-ssh"
description: "用一台测试机理解远程登录、进程身份、监听端口和持续运行。"
sidebar_position: 1
tags: ["Server","Linux","SSH","Host Key","Least Privilege"]
course: "10.01"
difficulty: "入门"
minutes: 9
prerequisites: ["01.01","02.03"]
---

服务器是为其他程序提供服务的计算机或运行环境；Linux 是常见的服务端操作系统内核；SSH（Secure Shell）提供经过加密与身份验证的远程会话。云主机通常是一台虚拟机，使用方式仍像一台有 CPU、内存、磁盘和网卡的独立电脑。

## 登录和访问应用是两条路径

部署家庭媒体服务时，你可以在笔记本上用 SSH 登录 Linux 主机。此时连接的是目标机器的 SSH 服务进程，常见端口为 22。家人访问网页时连接的是网站 HTTPS 入口，常见端口为 443。两个连接可以经过不同的访问规则，网站正常也可能无法 SSH 登录。

首次连接需要核对主机密钥指纹（Host Key Fingerprint），确认远端服务器身份。指纹应从可信的机器控制台或管理员处取得。之后通常由本机 SSH 客户端核对记录的主机密钥。登录时用户的私钥留在本机，服务器按照配置使用公钥验证身份。主机密钥与用户密钥负责不同方向的验证。

## 在测试机确认自己到了哪里

有已经授权访问的测试 Linux 主机时，先从控制台核对指纹，把下面的用户和主机替换成测试值。没有测试机可以直接在本地 Linux 终端执行登录后的只读命令。

~~~bash
ssh learner@lab-host.example.test
~~~

~~~bash
hostname
id
pwd
ss -ltn
df -h .
exit
~~~

`hostname` 确认是哪台主机，`id` 查看身份和组，`pwd` 确认工作目录，`ss -ltn` 列出正在监听的 TCP 地址与端口，`df -h .` 查看当前目录所在文件系统容量。没有 `ss` 的发行版可使用系统提供的同类工具。只在 SSH 登录后执行最后的 `exit` 以关闭会话。

## 应用如何留在机器上运行

手动跑 `node server.js` 便于定位配置，却依赖当前会话和启动环境。正式运行可用系统服务管理器（如许多 Linux 发行版上的 systemd）或容器运行配置，指定进程用户、工作目录、重启规则以及日志去向。服务用户只需要读取应用、写入指定数据目录的权限。监听高位端口的 Node 应用可以通过 HTTPS 代理对外提供服务，便于将公网入口与管理端口分别配置。

一台机器上先明确静态资源、后端进程和数据目录的位置，升级应用前再验证备份能恢复。哪些文件由部署制品提供，哪些是运行时写入，决定了换机器时需要迁移什么。

手动启动成功、交给服务管理器却失败时，先比对实际运行用户、目录和环境变量。交互式 Shell 读到的配置脚本，服务管理器启动时未必会加载。数据库路径若写成相对路径，也会随工作目录变化。到日志中找失败的具体路径或端口，再检查该服务用户能否访问它。

## 自测

SSH 能连上，网页返回 502。你在远程机器上先检查什么？

<details>
<summary>参考答案</summary>

核对入口配置转发的地址和端口，用 `ss -ltn` 检查 Node 是否监听那里，再查看应用和代理日志。也可在远程机器上用 curl 请求该应用的本地端口，隔离代理因素。

</details>

## 关联阅读

- [计算机、程序、操作系统与资源](../01-computer/programs-and-resources.md)
- [DNS、域名、IP 与端口](../02-network/dns-ip-ports.md)
- [容器、镜像、Docker 与虚拟机](../11-docker/containers-and-images.mdx)
- [OpenSSH ssh 手册](https://man.openbsd.org/ssh)
