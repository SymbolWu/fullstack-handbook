export type IdempotencyMode = 'request' | 'intent';
export type Order = {id: number; key: string; quantity: number};
type RequestEvent = {number: number; key: string; quantity: number; action: string; result: string};

export function initialOrders(mode: IdempotencyMode = 'request') {
  return {mode, intent: 1, orders: [] as Order[], events: [] as RequestEvent[]};
}

export function sendOrder(state: ReturnType<typeof initialOrders>, action: 'submit' | 'lost' | 'retry' | 'new' | 'conflict') {
  const intent = state.intent + Number(action === 'new');
  const number = state.events.length + 1;
  const key = state.mode === 'intent' ? `I-${intent}` : `R-${number}`;
  const quantity = action === 'conflict' ? 2 : 1;
  const existing = state.orders.find(order => order.key === key);

  // This transition models an atomic unique constraint and commit.
  const order = existing ?? {id: state.orders.length + 1, key, quantity};
  const orders = existing ? state.orders : [...state.orders, order];
  const result = existing && existing.quantity !== quantity ? '409，参数冲突'
    : action === 'lost' ? `响应丢失 · O${order.id} 已在库中`
    : existing ? `200，返回已有订单 O${order.id}` : `201，创建订单 O${order.id}`;
  const labels = {submit: '提交当前意图', lost: '提交并丢失响应', retry: '重试原参数', new: '提交新意图', conflict: '改为两件再提交'};
  return {mode: state.mode, intent, orders, events: [...state.events, {number, key, quantity, action: labels[action], result}]};
}

export type StockMode = 'interleaved' | 'serial' | 'atomic';
type StockStep = {user: number; operation: 'read' | 'write' | 'atomic'};

export function initialStock(initial = 1, users = 2, mode: StockMode = 'interleaved') {
  const reads: StockStep[] = Array.from({length: users}, (_, user) => ({user, operation: 'read'}));
  const writes: StockStep[] = reads.map(({user}) => ({user, operation: 'write'}));
  const steps: StockStep[] = mode === 'interleaved' ? [...reads, ...writes]
    : mode === 'serial' ? reads.flatMap((read, index) => [read, writes[index]])
    : reads.map(({user}) => ({user, operation: 'atomic'}));
  return {initial, users, mode, remaining: initial, sold: 0, snapshots: {} as Record<number, number>, steps, log: [] as string[]};
}

export function stepStock(state: ReturnType<typeof initialStock>) {
  const step = state.steps[state.log.length];
  if (!step) return state;
  const {user, operation} = step;
  const label = `顾客 ${user + 1}`;
  if (operation === 'read') {
    return {...state, snapshots: {...state.snapshots, [user]: state.remaining},
      log: [...state.log, `${label}读取库存 ${state.remaining}`]};
  }
  const observed = operation === 'atomic' ? state.remaining : state.snapshots[user];
  if (observed <= 0) {
    return {...state, log: [...state.log, `${label}未购得，库存条件不成立`]};
  }
  return {...state, remaining: observed - 1, sold: state.sold + 1,
    log: [...state.log, `${label}${operation === 'atomic' ? '通过原子检查并扣减' : '按读到的值写回'}，库存写为 ${observed - 1}，成交一件`]};
}

export type DockerSettings = {port: number; volume: boolean};
type Container = DockerSettings & {published: boolean; entries: number};

export function initialDocker() {
  return {built: false, container: null as Container | null, volumeEntries: null as number | null, occupied: false, log: [] as string[]};
}

export function runDocker(state: ReturnType<typeof initialDocker>, action: 'build' | 'run' | 'publish' | 'write' | 'remove' | 'occupy', settings: DockerSettings) {
  const record = (message: string) => [...state.log, message];
  const {container} = state;
  switch (action) {
    case 'build':
      return {...state, built: true, log: record('已从 Dockerfile 构建镜像 handbook-media:demo')};
    case 'run':
      if (!state.built || container) return state;
      return {...state, container: {...settings, published: false, entries: settings.volume ? state.volumeEntries ?? 0 : 0},
        volumeEntries: settings.volume ? state.volumeEntries ?? 0 : state.volumeEntries, log: record('容器已运行，应用监听容器端口 8080')};
    case 'publish':
      if (!container || container.published) return state;
      if (state.occupied && container.port === 4380) {
        return {...state, log: record('发布失败：模拟宿主端口 4380 已占用，原容器仍可用')};
      }
      return {...state, container: {...container, published: true, entries: container.volume ? state.volumeEntries ?? 0 : 0},
        log: record(`已用端口映射重建容器，127.0.0.1:${container.port} → 容器 :8080`)};
    case 'write':
      if (!container) return state;
      return {...state, container: {...container, entries: container.entries + 1},
        volumeEntries: container.volume ? container.entries + 1 : state.volumeEntries,
        log: record(`记入一条播放记录，位置：${container.volume ? '命名卷' : '容器可写层'}`)};
    case 'remove':
      if (!container) return state;
      return {...state, container: null, log: record('容器及其可写层已删除，命名卷保持原状')};
    case 'occupy':
      if (container?.published && container.port === 4380) return state;
      return {...state, occupied: !state.occupied, log: record(state.occupied ? '已释放模拟冲突端口 4380' : '模拟其他进程占用端口 4380')};
  }
}
