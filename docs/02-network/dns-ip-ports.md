---
title: "DNS、域名、IP 与端口"
slug: "/network/dns-ip-ports"
description: "用域名解析、网络地址和监听端口理解 localhost 与服务可达性。"
sidebar_position: 3
tags: ["DNS","Domain Name","IP Address","Port","Loopback","Socket"]
course: "02.03"
difficulty: "入门"
minutes: 9
prerequisites: ["02.01"]
---

域名系统（DNS）是分布式命名系统，可以按名字查询记录；IP 地址在网络层标识通讯端点；端口在传输层帮助系统把流量交给对应应用。

## 名字查到地址之后还有什么

浏览器访问 `https://media.example.test:8443`，通常会先用主机名查询地址。递归解析器在缓存未命中时可向 DNS 层级查询，获得 A（IPv4 地址）、AAAA（IPv6 地址）或 CNAME（别名）等记录。缓存可按记录的 TTL（Time to Live）继续使用，修改记录后不同客户端可能在一段时间内解析到不同地址。

随后客户端向其中一个地址的 8443 端口连接。普通 Web URL 的端口来自显式端口或协议默认值。地址记录给出网络地址，端口仍需网络可达、被允许通过并有服务监听。多站点可以共享一个地址和端口，HTTPS 入口还可以根据域名选择证书和 HTTP 路由。

迁站时，某个同事能访问新页面，另一位还走到旧服务，可分别核对各自解析出的地址。权威名称服务器（Authoritative Name Server）负责提供某个 DNS 区域的记录，而递归解析器可能还持有旧答案。入口根据域名选站，所以直接输入某个 IP 即使成功连接，也可能拿到默认站点或遇到证书名称不匹配。

## 从本地监听理解地址

| 地址或写法 | 作为监听地址时的意义 |
| --- | --- |
| `127.0.0.1` | IPv4 环回地址，只接收本机环回路径的连接 |
| `::1` | IPv6 环回地址 |
| `0.0.0.0` | IPv4 通配监听，接受本机合适的 IPv4 接口上的连接 |
| 某个具体内网 IP | 绑定指定本地接口的地址 |

`localhost` 通常解析为环回地址，可能优先得到 IPv6 的 `::1`。容器里的环回指向容器自身的网络环境。监听 `0.0.0.0` 后是否能从另一台机器访问，还要看路由、宿主机防火墙以及云网络规则。客户端连接时使用真实目标地址。

## 在本机观察一个监听

需要 Node.js 和 curl。终端 A 运行以下代码，终端 B 执行 curl。端口已被占用时，可以在两处同时换成其他高位端口。用 Ctrl+C 停止服务。

~~~bash
node -e 'require("node:http").createServer((req, res) => res.end("ok")).listen(4318, "127.0.0.1")'
~~~

~~~bash
curl -v http://127.0.0.1:4318/
~~~

curl 输出包含连接到的地址、端口和 HTTP 状态。停止服务再访问，如果该端口无人监听，通常很快收到连接拒绝。能解析名字但连接超时，需要查网络路径和监听，超时原因也可能是中间设备丢弃流量。若已经看到 404，说明至少已有 HTTP 服务返回结果，可以继续排查路径和虚拟主机。

## 自测

Node 在云主机上监听 `127.0.0.1:3000`，同机器的代理能访问，家里电脑连接公网 IP 的 3000 失败。这样部署合理吗？

<details>
<summary>参考答案</summary>

如果设计只让代理对外提供 HTTPS，就很合理。代理走环回访问 Node，客户端连接代理对外监听的端口。检查公网 DNS、入口端口和代理到 Node 的转发即可。

</details>

## 关联阅读

- [从输入 URL 到页面与 API 响应](./url-to-response.md)
- [服务器、Linux 与 SSH](../10-linux-deploy/linux-and-ssh.md)
- [容器、镜像、Docker 与虚拟机](../11-docker/containers-and-images.mdx)
- [DNS 概念 RFC 1034](https://www.rfc-editor.org/rfc/rfc1034.html)
