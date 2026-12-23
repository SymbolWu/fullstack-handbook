---
title: "服务端、API 与请求生命周期"
slug: "/backend/request-lifecycle"
description: "以家庭媒体服务为例，理解监听、路由、业务校验、读取数据和响应。"
sidebar_position: 1
tags: ["Server","API","Router","Request Lifecycle","Middleware"]
course: "03.01"
difficulty: "入门"
minutes: 10
prerequisites: ["02.01","02.03"]
---

服务端（Server）是接收外部请求、执行应用规则并返回结果的程序；API（Application Programming Interface）是调用方与程序之间约定的操作入口和数据契约。

## 从监听到返回 JSON

设想家庭媒体站请求 `GET /api/media/m17`。通常有入口把请求送到正在监听的 Node 进程。路由（Router）根据方法和路径定位处理函数。公共处理逻辑，例如分配请求标识、认证用户，常由中间件（Middleware）在处理函数前后执行。处理函数校验媒体 ID，查记录并确认当前用户能看，再把必要字段序列化（Serialization，即转换为可传输的字节）到响应。

~~~mermaid
flowchart TD
    A[收到 HTTP 请求] --> B[匹配路由]
    B --> C[校验身份和输入]
    C --> D[执行业务规则并读取数据]
    D --> E[构造状态码与响应正文]
    C --> F[返回可预期的错误]
    D --> F
    F --> E
~~~

规则失败和基础设施失败应留下不同线索。例如 ID 格式非法可返回 400，数据库连接超时应记录请求标识与实际异常，给客户端返回约定的服务错误。日志里的内部细节不必交给浏览器。还可以明确采用何种策略处理无权访问的资源，例如同时把不存在和不可见视为 404。

## 运行最小服务

把下面保存为 `media.cjs`，用 Node.js 运行 `node media.cjs`。它仅绑定本机，使用虚构公开记录；示例生产路径中的认证和数据库读取以固定数据代替。

~~~js
const {createServer} = require('node:http');
const record = {id: 'm17', title: '周末徒步'};
createServer((req, res) => {
  const {pathname} = new URL(req.url, 'http://127.0.0.1');
  const route = pathname === '/api/media/m17';
  const status = !route ? 404 : req.method === 'GET' ? 200 : 405;
  if (status === 405) res.setHeader('Allow', 'GET');
  res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8'});
  res.end(JSON.stringify(status === 200 ? record : {error: status === 404 ? 'not_found' : 'method_not_allowed'}));
}).listen(4318, '127.0.0.1');
~~~

执行 `curl -i http://127.0.0.1:4318/api/media/m17` 预期得到 200，末尾换成不存在的 ID 得到 404。用 `curl -i -X POST` 访问同一合法路径得到 405 和 Allow 头。结束后在服务终端按 Ctrl+C。如果端口已占用，在代码和 curl 中同时换一个。

## 请求的生命周期和业务生命周期

上传媒体后可以创建转码任务，用 202 Accepted 表示收到并接受处理，同时给出查询任务状态的地址。转码完成时间与上传 HTTP 请求的结束时间分开。若客户端断开，服务器之前提交的数据库更改仍可能生效；要支持重试，需要[幂等策略](../05-concurrency/idempotency.mdx)和可查询的业务状态。

一个单体服务可以把路由、规则与数据访问放在同一进程内的不同模块。这样改规则时依旧有清晰的边界，部署和调试仍沿同一条请求路径进行。

设计错误响应时，可以在 JSON 里固定用 `code` 供前端分支，用 `message` 给人读，再附上 `requestId` 供故障定位。前端可针对 `media_not_found` 显示返回列表的入口，后端可凭同一个请求标识查代理日志和数据库异常。当调用方的超时早于后端时，这条标识也便于追踪后来是否已经产生业务结果。

## 小例子 · 上传完成，摘要还在生成

用户提交文件后，API 创建任务 `t-01`，回复 `202 Accepted` 并返回任务编号。此时上传请求已结束，摘要任务还在运行。页面随后查询 `GET /runs/t-01`，可依次看到「运行中」和「已完成」。

### 对 Agent 开发的帮助

把 HTTP 请求和 Agent 运行分别用请求 ID、运行 ID 追踪。用户刷新页面后，可以按运行 ID 查询同一个任务。工作进程仍可能遇到参数校验、权限或工具超时，要把失败阶段写进运行记录，便于界面呈现错误和后台定位。

## 自测

用户换了一个只有别人能访问的媒体 ID，前端还是发出了正常格式的请求。服务在哪一步阻止读取？

<details>
<summary>参考答案</summary>

身份确认后，用当前用户身份与媒体可见性规则做授权判断。ID 格式校验和知道当前用户是谁只是前置条件。查询可以直接限制可见范围，失败时再按接口约定返回错误。

</details>

## 关联阅读

- [从输入 URL 到页面与 API 响应](../02-network/url-to-response.md)
- [REST、HTTP 方法与资源建模](./rest-and-http.md)
- [Node.js HTTP API](https://nodejs.org/api/http.html)
