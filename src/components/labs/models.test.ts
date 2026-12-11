import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialOrders, sendOrder, initialStock, stepStock, initialDocker, runDocker} from './models.ts';

test('request ID changes on retry and creates a second order', () => {
  const lost = sendOrder(initialOrders(), 'lost');
  const retry = sendOrder(lost, 'retry');
  assert.equal(retry.orders.length, 2);
  assert.notEqual(retry.events[0].key, retry.events[1].key);
});

test('intent ID survives response loss, conflicts preserve state, equal payload can create a new order', () => {
  const lost = sendOrder(initialOrders('intent'), 'lost');
  const reply = sendOrder(lost, 'retry');
  const repeated = sendOrder(reply, 'submit');
  const conflict = sendOrder(repeated, 'conflict');
  const next = sendOrder(conflict, 'new');
  assert.equal(repeated.orders.length, 1);
  assert.deepEqual(conflict.orders, lost.orders);
  assert.match(conflict.events.at(-1)!.result, /409/);
  assert.equal(next.orders.length, 2);
  assert.equal(next.orders[1].quantity, next.orders[0].quantity);
  assert.notEqual(next.orders[0].key, next.orders[1].key);
});

function finish(state: ReturnType<typeof initialStock>) {
  return state.steps.reduce(stepStock, state);
}

test('interleaved read and write drops updates and can oversell with a nonnegative remainder', () => {
  const result = finish(initialStock(1, 2));
  assert.equal(result.sold, 2);
  assert.equal(result.remaining, 0);
  assert.equal(result.snapshots[0], 1);
  assert.equal(result.snapshots[1], 1);
  assert.equal(finish(initialStock(3, 2)).remaining, 2);
  assert.equal(stepStock(result), result);
});

test('serial and atomic modes preserve inventory over every supported input', () => {
  for (const mode of ['serial', 'atomic'] as const) {
    for (let units = 0; units <= 5; units++) {
      for (let users = 1; users <= 6; users++) {
        const {sold, remaining} = finish(initialStock(units, users, mode));
        assert.equal(sold, Math.min(units, users));
        assert.equal(remaining + sold, units);
      }
    }
  }
  assert.equal(finish(initialStock(0, 2)).sold, 0);
});

test('Docker blocks missing images and conflicts, preserves named volumes across recreations', () => {
  const settings = {port: 4380, volume: true};
  const apply = (state: ReturnType<typeof initialDocker>, action: Parameters<typeof runDocker>[1]) =>
    runDocker(state, action, settings);
  const initial = initialDocker();
  assert.equal(apply(initial, 'run'), initial);
  const container = ['build', 'occupy', 'run', 'write', 'publish'].reduce<(typeof initial)>(
    (state, action) => apply(state, action as Parameters<typeof runDocker>[1]), initial);
  assert.equal(container.container?.published, false);
  assert.match(container.log.at(-1)!, /发布失败/);
  const published = apply(apply(container, 'occupy'), 'publish');
  assert.equal(published.container?.entries, 1);
  assert.equal(published.container?.published, true);
  const rebuilt = apply(apply(published, 'remove'), 'run');
  assert.equal(rebuilt.container?.entries, 1);
  assert.equal(rebuilt.container?.published, false);
});

test('Docker discards a removed writable layer and can publish an alternate port', () => {
  const settings = {port: 4381, volume: false};
  const actions = ['build', 'occupy', 'run', 'publish', 'write', 'remove', 'run', 'publish'] as const;
  const result = actions.reduce((state, action) => runDocker(state, action, settings), initialDocker());
  assert.equal(result.container?.published, true);
  assert.equal(result.container?.entries, 0);
  assert.equal(result.volumeEntries, null);
});
