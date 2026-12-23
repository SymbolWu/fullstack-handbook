---
title: "进程、线程、协程与事件循环"
slug: "/computer/execution-model"
description: "理解程序的运行实例、线程执行、异步暂停与 Node.js 的调度边界。"
sidebar_position: 2
tags: ["Process","Thread","Coroutine","Event Loop","libuv"]
course: "01.02"
difficulty: "入门"
minutes: 12
prerequisites: ["01.01"]
---

进程（Process）是运行中的程序及其资源环境，线程（Thread）是其中可由操作系统调度的执行流，协程（Coroutine）则是能暂停并继续的计算单元，通常由语言或库调度。事件循环（Event Loop）负责在任务就绪后安排回调执行。

## 一台 Node 服务器有哪些执行单元

执行两次 `node app.js` 会创建两个进程，各有自己的 JS 堆，因此同一个模块里的计数器会各算各的。每个进程即使只有一个执行应用 JS 的主线程，运行时仍可以有其他线程处理文件 I/O、垃圾回收等工作。用 `worker_threads` 可以显式创建并行执行 JS 的 Worker，普通 JavaScript 对象默认不会自动共享。

协程可以在等待操作时保留自己的执行位置，让同一线程先去做别的事。JS 的 `async/await` 有类似的暂停与继续行为：`await` 暂停这个异步函数，Promise 完成后安排剩余部分继续。暂停期间，局部变量仍是之前保存的值，外部状态可能已经变化。

## 等待发生在哪里

Node.js 将网络套接字（Socket，应用收发网络数据的接口）交给操作系统，在就绪时由运行时处理后续工作。对某些无法用同样方式等待的操作，例如常用异步文件系统调用，libuv 可用后台线程池。线程池有容量，多项后台操作会排队。最终执行普通 JS 回调仍需要主线程空出来。

~~~js
console.log('开始');
setTimeout(() => console.log('定时器'), 0);
Promise.resolve().then(() => console.log('Promise'));
console.log('同步代码结束');
~~~

用 Node.js 保存为 `order.cjs` 后运行 `node order.cjs`，预期依次输出「开始」「同步代码结束」「Promise」「定时器」。本例只展示同一段同步代码结束后，已就绪的 Promise 微任务优先于这里的定时器回调。Node 有多个事件循环阶段，涉及 I/O 的定时器顺序要按上下文分析。零延时也需要等待主线程。

## 异步接口也会卡住

家庭媒体 API 先异步读取视频元数据，再在主线程同步处理一个很大的对象。读取期间其他请求可以前进；同步计算那段时间，定时器和已经完成 I/O 的回调都要等待。给同步计算外面加上 `async` 仍会占着主线程。CPU 密集任务可以放到有上限的 Worker 池或独立进程，避免每个请求都启动新线程从而引入额外开销。

反过来，主线程空闲并不表示共享数据安全。请求 A 等待数据库时，请求 B 也可能读到同一个旧值。跨进程部署时，内存里的队列与锁只照顾各自的进程。

如果上传功能同时接受几十份文件，会出现另一种等待：主线程有余力，但文件操作都在等线程池或磁盘。调高并发会让更多请求排队并持有缓冲区。排查时可以把一次请求的计时拆成收到请求、提交 I/O、I/O 完成和响应送出，结合进程 CPU 用量判断是哪一段变长，再决定限制上传并发还是拆出转码 Worker。

## 小例子 · 等待取件时接下一单

请求 A 开始读取文件，读完前它的后半段先挂起。请求 B 这时到达，主线程可以直接处理它的简短状态查询。A 的文件读完后，后续代码进入可执行队列，等主线程空闲后接着运行。

~~~mermaid
sequenceDiagram
    participant A as 请求 A
    participant N as Node 主线程
    participant F as 文件 I/O
    participant B as 请求 B
    A->>N: 读文件
    N->>F: 提交异步读取
    B->>N: 查询任务状态
    N-->>B: 返回状态
    F-->>N: 读取完成
    N-->>A: 继续处理并返回
~~~

### 对 Agent 开发的帮助

Agent 等模型或外部工具响应时，可以让其他会话继续推进。若把大量文本同步分段放在主线程，已到达的模型输出也要等待才能转发。用日志比较「输出已收到」与「输出已转发」的时间，可帮助区分上游等待和本地处理。

## 自测

把 `setTimeout` 改成 10ms，并在最后加入一段耗时 200ms 的同步计算，定时器会在什么时候输出？

<details>
<summary>参考答案</summary>

至少等当前同步计算结束，已排队的 Promise 回调也会先运行。10ms 是本例定时器可以变为到期的等待时间，回调执行还需要获得调度机会。

</details>

## 关联阅读

- [计算机、程序、操作系统与资源](./programs-and-resources.md)
- [并发、并行、串行与竞态](../05-concurrency/race-conditions.mdx)
- [Node.js 事件循环](https://nodejs.org/learn/asynchronous-work/event-loop-timers-and-nexttick)
- [Node.js Worker Threads](https://nodejs.org/api/worker_threads.html)
