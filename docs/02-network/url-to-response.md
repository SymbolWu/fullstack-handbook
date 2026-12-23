---
title: "从输入 URL 到页面与 API 响应"
slug: "/network/url-to-response"
description: "沿浏览器、DNS、TLS、HTTP 和数据库追踪一次页面加载和接口请求。"
sidebar_position: 1
tags: ["URL","HTTP","HTTPS","TLS","Network Waterfall"]
course: "02.01"
difficulty: "入门"
minutes: 11
prerequisites: []
---

浏览器访问 URL，是把资源地址解析成一次可能跨网络的读取，并按响应类型决定如何使用收到的内容。页面导航通常先拿 HTML，React 启动后发出的 API 请求会有自己的路径和响应。

## 跟踪一个冷启动页面

以示例地址 `https://media.example.test/library?sort=recent#favorites` 为例。协议是 HTTPS，主机名为 `media.example.test`，路径为 `/library`，查询字符串向服务表达排序选项，片段 `#favorites` 供浏览器页面使用。HTTPS 默认端口是 443。

~~~mermaid
sequenceDiagram
    participant B as 浏览器
    participant D as DNS 解析器
    participant W as HTTPS 入口
    participant A as API 服务
    participant P as PostgreSQL
    B->>D: 查询主机地址
    D-->>B: 返回可用地址
    B->>W: 建立连接并进行 TLS 握手
    B->>W: GET /library
    W-->>B: HTML 和脚本入口
    Note over B,W: 浏览器按需加载脚本和样式
    B->>W: GET /api/media
    W->>A: 转发 API 请求
    A->>P: 查询当前用户可见记录
    P-->>A: 返回结果
    A-->>B: 经入口返回 JSON
~~~

图示为简化设计。域名系统（DNS）把主机名解析为地址。浏览器连接地址和端口，TLS（Transport Layer Security）保护传输并校验服务端身份。HTTP/1.1 与 HTTP/2 的 HTTPS 通常用 TCP 加 TLS，HTTP/3 则用集成 TLS 的 QUIC。实际访问可以复用已有连接、缓存的解析结果或浏览器已缓存的响应，因而缺少图中的某些步骤。

这里的 HTTPS 入口可以是反向代理（Reverse Proxy），例如代应用接收浏览器流量并按路径转发的进程。浏览器到入口和入口到应用可以是两条独立连接，各有超时。数据库通常也有自己的连接。前端 Network 面板只能量到浏览器直接参与的那段，因而服务端常用请求标识把代理和应用日志串起来。

## 页面成功与接口成功分别判断

`GET /library` 可能由静态托管返回 SPA 的 HTML。脚本下载并执行后，`fetch('/api/media')` 又发出新的请求。部署入口按路径把 API 转到 Node 服务，服务完成身份检查和数据库查询，再构造 JSON。页面成功只证明浏览器拿到了页面资源。JSON 接口报 500、反向代理路由错误返回 HTML、响应合法但列表为空，前端需要用不同方式处理。

尝试在当前小书打开浏览器开发者工具的 Network 面板，勾选停用缓存再刷新，观察文档和脚本的请求、状态码、响应类型、发起者（Initiator）。打开本书搜索后还能看到本地索引的请求。实验结束后取消停用缓存。开发者工具里排队时间、等待首字节与下载时间指向不同阶段，某条请求的等待首字节也可能包括代理和后端工作。

## 把问题缩小到一跳

证书失败时浏览器可能连 HTTP 响应都没拿到。收到 502 时，至少入口的 HTTP 响应已经到达，下一步应检查代理到上游进程的路由、端口和日志。API 返回 200 而界面显示错误时，先核对 `Content-Type` 和实际响应正文，再检查前端如何解释这些数据。

## 小例子 · 页面打开了，按钮仍报错

访问任务列表页，`GET /tasks` 返回 HTML，页面正常显示。点「刷新列表」后，浏览器另外发出 `GET /api/tasks`。若入口无法联系 API 服务，这个请求可能返回 502。开发者工具里看两条请求，就能定位到失败发生在刷新数据这一步。

### 对 Agent 开发的帮助

聊天页加载完成后，发送消息才会开启新的 API 请求。可以分别记录「浏览器提交」「服务收到」「模型首个片段到达服务」「首个片段送到浏览器」。如果服务已收到片段而页面很久才出字，排查范围可以缩到服务转发、代理缓冲和前端消费这一段。

## 自测

同事能打开站点首页，却读不到视频列表。Network 里 `/api/media` 返回 200 与 `text/html`，最先查哪里？

<details>
<summary>参考答案</summary>

确认 API 路径是否被前端路由回退规则接管，返回了 SPA 的首页。查看响应正文、请求 URL 和入口路由配置，再决定是否继续查服务端。

</details>

## 关联阅读

- [DNS、域名、IP 与端口](./dns-ip-ports.md)
- [服务端、API 与请求生命周期](../03-backend/request-lifecycle.md)
- [HTTP 语义规范 RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html)
