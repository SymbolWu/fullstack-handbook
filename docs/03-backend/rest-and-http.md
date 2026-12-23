---
title: "REST、HTTP 方法与资源建模"
slug: "/backend/rest-and-http"
description: "用订单和审批接口理解资源、HTTP 方法、幂等语义和状态码。"
sidebar_position: 4
tags: ["REST","Resource","HTTP Methods","Safe Method","Idempotence"]
course: "03.04"
difficulty: "入门"
minutes: 12
prerequisites: ["03.01"]
---

REST（Representational State Transfer，表述性状态转移）是一种面向可标识资源的架构风格。客户端通过统一接口操作资源的表示，例如订单的 JSON 数据。实践中常用 HTTP 资源建模，REST 还包含无状态交互、可缓存响应等约束。

## 先给业务对象一个地址

资源可以是订单、订单集合，也可以是审批决定。订单的状态从待付款改为取消时，规则可能涉及权限、库存归还和已有支付。路径和方法表达调用方想做什么，后端根据业务状态决定是否允许。

| 请求 | 意图 | 可能的结果 |
| --- | --- | --- |
| `GET /orders/o1` | 读取订单表示 | 200，或 404 |
| `POST /checkouts/c1/orders` | 从一个结算单尝试建单 | 201，或按契约返回已有结果 |
| `PUT /profiles/me/preferences` | 替换目标偏好表示 | 200 或 204 |
| `PATCH /orders/o1` | 按约定应用部分修改 | 200，条件不满足时可能 409 或 412 |
| `DELETE /sessions/s1` | 解除目标地址与会话的关联 | 204，重试时可返回 404 |
| `POST /approvals/a1/decisions` | 追加一条审批决定 | 201，状态冲突时可用 409 |

创建成功返回 201 时，可用 Location 指出创建资源的位置。202 表达已接受但尚未完成。204 响应没有正文，前端别直接调用 `response.json()`。对于 409 与 412，常见分工是前者表示业务或资源现状冲突，后者表示请求中的 `If-Match` 等条件未成立。

## 安全性与幂等性

HTTP 的安全方法（Safe Method）表达读取意图，GET 是例子。服务记录一次读取日志仍符合这个意图。用 GET 链接执行删单，则浏览器预取都可能误触发。方法的幂等性（Idempotence）关心同一请求重复后的预期作用。PUT 将偏好设为同一目标值，DELETE 重复后目标仍不存在，响应码可以随状态变化。

POST 的通常语义不保证幂等。API 可以用业务唯一标识和请求指纹，对相同购买意图复用结果。PATCH 取决于补丁的语义。把余额设为某值与增加固定金额都是部分修改，重复执行的效果不同。HTTPS 保护传输，HTTP 在这里说的安全性指读取意图，两者各管一层。

## 让前端知道冲突后做什么

审批页可能拿到版本 `"17"` 后停留了十分钟。提交时带 `If-Match: "17"`，服务端只允许在当前版本仍为 17 时修改，失败返回 412。响应契约可以约定错误码和重载动作，让页面保留用户正在编辑的内容。增加可选响应字段通常能让旧客户端继续用；若必须改变旧字段语义，先设计兼容期，再考虑 URL 版本或媒体类型版本。

这里的版本标记可以由读取响应的 ETag（Entity Tag，表示版本的校验器）提供。服务端校验后还要把版本条件带进写入语句，否则在校验通过与写入之间仍有窗口。要用有审计意义的资源表达「审批」，追加一条决定比把 `status` 暴露为可任意赋值的字段更能保留审批人、意见和审批时间。

## 小例子 · 提交摘要任务，再读任务状态

在一个简化接口里，`POST /runs` 创建摘要运行记录并返回 `201 Created`。该记录刚创建时是「待执行」。浏览器可通过 `GET /runs/r-01` 读取状态，直到获得包含结果的完成记录。

~~~mermaid
flowchart TD
    A["POST /runs · 创建运行记录"] --> B["201 Created · 返回运行 ID"]
    B --> C["GET /runs/r-01 · 读取状态"]
    C --> D{"记录的状态"}
    D -->|仍在执行| E["稍后再查"]
    E --> C
    D -->|已完成| F["展示结果"]
    D -->|失败| G["展示失败信息"]
~~~

### 对 Agent 开发的帮助

给 Agent 暴露工具时，可以把 `get_run` 和 `start_run` 定义成两个操作，明确前者反复调用只读取状态，后者可能启动新任务。Agent 因超时重发创建请求时，可按[幂等约定](../05-concurrency/idempotency.mdx)复用操作 ID。

## 自测

已有 `POST /approvals/a1/decisions`。同一个评审人点两次「同意」时，是否应生成两条决定？

<details>
<summary>参考答案</summary>

先确定业务规则。若当前一轮只有一次决定，用审批单、轮次和评审人组成唯一范围，再明确同参数重试和参数冲突的响应。HTTP 路径只是表达操作对象。

</details>

## 关联阅读

- [服务端、API 与请求生命周期](./request-lifecycle.md)
- [幂等、业务标识与重复执行](../05-concurrency/idempotency.mdx)
- [悲观锁、乐观锁与条件更新](../05-concurrency/locking-strategies.md)
- [RFC 9110 的方法语义](https://www.rfc-editor.org/rfc/rfc9110.html#section-9)
- [Fielding 对 REST 的定义](https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm)
