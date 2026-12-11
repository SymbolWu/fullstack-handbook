import React, {useState, type ReactNode} from 'react';
import {initialOrders, sendOrder, initialStock, stepStock, initialDocker, runDocker, type StockMode, type IdempotencyMode} from './models';

function Action({children, onClick, disabled = false, primary = false}: {
  children: ReactNode; onClick: () => void; disabled?: boolean; primary?: boolean;
}) {
  return <button type="button" className={`button button--sm button--${primary ? 'primary' : 'secondary'}`} onClick={onClick} disabled={disabled}>{children}</button>;
}

function Log({entries}: {entries: string[]}) {
  return <div className="lab-log" tabIndex={0} role="region" aria-label="执行日志">
    {entries.length ? <ol>{entries.map((entry, index) => <li key={index}>{entry}</li>)}</ol> : <p>等待操作</p>}
  </div>;
}

export function IdempotencyDemo() {
  const [state, setState] = useState(() => initialOrders());
  function send(action: Parameters<typeof sendOrder>[1]) {
    setState(current => sendOrder(current, action));
  }
  return <section className="lab" aria-label="幂等实验">
    <p>先提交并丢失响应，再重试或重复点击「提交」。切换策略会重开实验。模型在单步内完成唯一约束检查与写入。</p>
    <div className="lab-controls">
      <label>Key 策略
        <select value={state.mode} onChange={e => setState(initialOrders(e.target.value as IdempotencyMode))}>
          <option value="request">每次请求新 ID</option>
          <option value="intent">复用意图 ID + 原子唯一约束</option>
        </select>
      </label>
    </div>
    <div className="lab-controls">
      <Action primary onClick={() => send('submit')}>提交</Action>
      <Action onClick={() => send('lost')}>提交并丢失响应</Action>
      <Action onClick={() => send('retry')} disabled={!state.events.length}>重试原参数</Action>
      <Action onClick={() => send('new')} disabled={!state.events.length}>提交新意图（同参数）</Action>
      <Action onClick={() => send('conflict')} disabled={!state.events.length}>同一意图改为两件</Action>
      <Action onClick={() => setState(initialOrders(state.mode))}>重置</Action>
    </div>
    <p className="lab-state" role="status">请求 {state.events.length} 次 · 已落库订单 {state.orders.length} 笔 · 当前意图 I-{state.intent}</p>
    <Log entries={state.events.map(event => `请求 ${event.number} · ${event.action} · ${event.key} · ${event.quantity} 件 · ${event.result}`)} />
  </section>;
}

export function StockDemo() {
  const [state, setState] = useState(() => initialStock());
  function configure(initial: number, users: number, mode: StockMode) {
    setState(initialStock(initial, users, mode));
  }
  return <section className="lab" aria-label="并发库存实验">
    <p>每位顾客买一件。交错模式固定为所有人先读再写；串行模式让每个人做完读写再轮到下一个。原子模式每步检查并更新当前值。</p>
    <div className="lab-controls">
      <label>初始库存<select value={state.initial} onChange={e => configure(Number(e.target.value), state.users, state.mode)}>
        {[0, 1, 2, 3, 4, 5].map(number => <option key={number}>{number}</option>)}
      </select></label>
      <label>顾客数<select value={state.users} onChange={e => configure(state.initial, Number(e.target.value), state.mode)}>
        {[1, 2, 3, 4, 5, 6].map(number => <option key={number}>{number}</option>)}
      </select></label>
      <label>执行方式<select value={state.mode} onChange={e => configure(state.initial, state.users, e.target.value as StockMode)}>
        <option value="interleaved">交错读写</option>
        <option value="serial">串行读写</option>
        <option value="atomic">原子条件扣减</option>
      </select></label>
    </div>
    <div className="lab-controls">
      <Action primary disabled={state.log.length === state.steps.length} onClick={() => setState(stepStock)}>下一步</Action>
      <Action onClick={() => configure(state.initial, state.users, state.mode)}>重置</Action>
    </div>
    <p className="lab-state" role="status">步骤 {state.log.length} / {state.steps.length} · 剩余 {state.remaining} 件 · 成交 {state.sold} 件 · 超卖 {Math.max(0, state.sold - state.initial)} 件</p>
    <Log entries={state.log} />
  </section>;
}

export function DockerDemo() {
  const [state, setState] = useState(() => initialDocker());
  const [settings, setSettings] = useState({port: 4380, volume: false});
  const active = state.container ?? settings;
  const mount = active.volume ? ' --mount source=handbook-media-data,target=/data' : '';
  const [command, setCommand] = useState('docker build -t handbook-media:demo .');
  function run(action: Parameters<typeof runDocker>[1], nextCommand: string) {
    setState(current => runDocker(current, action, settings));
    setCommand(nextCommand);
  }
  const withoutPort = `docker run -d --name handbook-media${mount} handbook-media:demo`;
  const withPort = `docker run -d --name handbook-media -p 127.0.0.1:${active.port}:8080${mount} handbook-media:demo`;
  return <section className="lab" aria-label="Docker 容器实验">
    <p>浏览器用静态规则模拟 Docker。先构建、运行，再发布端口。发布通过重建实现，冲突时模型在删除前发现问题。写入后删除并重建，比较同名卷与容器可写层。</p>
    <div className="lab-controls">
      <label>宿主端口<select value={settings.port} disabled={!!state.container} onChange={e => setSettings({...settings, port: Number(e.target.value)})}>
        <option value={4380}>4380</option><option value={4381}>4381</option>
      </select></label>
      <label><input type="checkbox" disabled={!!state.container} checked={settings.volume} onChange={e => setSettings({...settings, volume: e.target.checked})} /> 挂载命名卷</label>
      <Action disabled={state.container?.published && state.container.port === 4380}
        onClick={() => run('occupy', '模拟操作：切换宿主端口 4380 的占用状态')}>{state.occupied ? '释放模拟占用' : '模拟占用 4380'}</Action>
    </div>
    <div className="lab-controls">
      <Action primary onClick={() => run('build', 'docker build -t handbook-media:demo .')} disabled={state.built}>构建镜像</Action>
      <Action onClick={() => run('run', withoutPort)} disabled={!state.built || !!state.container}>运行容器</Action>
      <Action onClick={() => run('publish', state.occupied && active.port === 4380
        ? '模拟预检失败：127.0.0.1:4380 已占用'
        : `docker rm -f handbook-media\n${withPort}`)} disabled={!state.container || state.container.published}>发布端口</Action>
      <Action onClick={() => run('write', "docker exec handbook-media sh -c 'echo played >> /data/history.log'")} disabled={!state.container}>写一条记录</Action>
      <Action onClick={() => run('remove', 'docker rm -f handbook-media')} disabled={!state.container}>删除容器</Action>
      <Action onClick={() => {setState(initialDocker()); setSettings({port: 4380, volume: false}); setCommand('docker build -t handbook-media:demo .');}}>重置</Action>
    </div>
    <p className="lab-state" role="status">
      镜像{state.built ? '已构建' : '未构建'} · 容器{state.container ? '运行中' : '不存在'} ·
      端口{state.container?.published ? `已发布 ${state.container.port}` : '未发布'} ·
      容器可见记录 {state.container?.entries ?? '—'} 条 · 卷记录 {state.volumeEntries ?? '—'} 条
    </p>
    <pre className="lab-command"><code>{command}</code></pre>
    <Log entries={state.log} />
  </section>;
}
