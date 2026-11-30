import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { LivePixEventStore } from '../index.js';

function makeStore() {
  const db = new DatabaseSync(':memory:');
  let alarmAt = null;
  const ctx = {
    storage: {
      sql: {
        exec(query, ...params) {
          const isRead = /^\s*(SELECT|PRAGMA|WITH)\b/i.test(query);
          if (!params.length && !isRead) {
            db.exec(query);
            return { toArray: () => [] };
          }
          const statement = db.prepare(query);
          if (isRead) {
            const rows = statement.all(...params);
            return { toArray: () => rows };
          }
          return statement.run(...params);
        }
      },
      async setAlarm(value) { alarmAt = value; },
      async deleteAlarm() { alarmAt = null; }
    },
    blockConcurrencyWhile(fn) { return fn(); }
  };
  return { store: new LivePixEventStore(ctx), db, getAlarm: () => alarmAt };
}

const ingest = (store, record) => store.fetch(new Request('https://event-store/ingest', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(record)
}));

const eventRecord = (type, id, overrides = {}) => ({
  transactionKey: 'proof-123', id, type, ts: Date.now(), receivedAt: new Date().toISOString(),
  name: type === 'message' ? 'Lucas' : 'Apoiador', message: type === 'message' ? 'Boa live!' : '',
  amount: 2500, currency: 'BRL', flagged: false, ...overrides
});

test('combina pagamento e mensagem da mesma transação em um único alerta e uma única estatística', async () => {
  const { store, getAlarm } = makeStore();
  const payment = await ingest(store, eventRecord('payment', 'pay-1'));
  assert.equal(payment.status, 200);
  const message = await ingest(store, eventRecord('message', 'msg-1'));
  const result = await message.json();
  assert.equal(result.merged, true);
  assert.ok(getAlarm() > Date.now());

  const statsResponse = await store.fetch(new Request('https://event-store/stats'));
  const { stats } = await statsResponse.json();
  assert.equal(stats.count, 1);
  assert.equal(stats.total, 2500);
  assert.equal(stats.last.name, 'Lucas');
  assert.equal(stats.top.name, 'Lucas');

  const originalNow = Date.now;
  Date.now = () => originalNow() + 3000;
  try { await store.alarm(); } finally { Date.now = originalNow; }

  const eventsResponse = await store.fetch(new Request('https://event-store/events?since=0'));
  const { events } = await eventsResponse.json();
  assert.equal(events.length, 1);
  assert.equal(events[0].type, 'message');
  assert.equal(events[0].name, 'Lucas');
  assert.equal(events[0].message, 'Boa live!');
  assert.equal(events[0].amount, 2500);
});

test('webhook repetido com o mesmo tipo e ID não altera a fila nem os totais', async () => {
  const { store } = makeStore();
  await ingest(store, eventRecord('message', 'msg-duplicate'));
  const duplicate = await ingest(store, eventRecord('message', 'msg-duplicate'));
  assert.equal((await duplicate.json()).duplicate, true);
  const statsResponse = await store.fetch(new Request('https://event-store/stats'));
  const { stats } = await statsResponse.json();
  assert.equal(stats.count, 1);
  assert.equal(stats.total, 2500);
});

test('pagamento sem mensagem também entra nas estatísticas', async () => {
  const { store } = makeStore();
  await ingest(store, eventRecord('payment', 'pay-only', { transactionKey: 'proof-only', name: 'Apoiador PIX' }));
  const response = await store.fetch(new Request('https://event-store/stats'));
  const { stats } = await response.json();
  assert.equal(stats.count, 1);
  assert.equal(stats.total, 2500);
  assert.equal(stats.last.name, 'Apoiador PIX');
});

test('atualização de mensagem após publicação enriquece o mesmo evento sem duplicar totais', async () => {
  const { store } = makeStore();
  await ingest(store, eventRecord('payment', 'pay-late', { transactionKey: 'proof-late' }));
  const originalNow = Date.now;
  Date.now = () => originalNow() + 3000;
  try { await store.alarm(); } finally { Date.now = originalNow; }
  await ingest(store, eventRecord('message', 'msg-late', {
    transactionKey: 'proof-late', name: 'Nome real', message: 'Mensagem depois'
  }));
  const eventsResponse = await store.fetch(new Request('https://event-store/events?since=0'));
  const { events } = await eventsResponse.json();
  assert.equal(events.length, 1);
  assert.equal(events[0].name, 'Nome real');
  assert.equal(events[0].message, 'Mensagem depois');
  const statsResponse = await store.fetch(new Request('https://event-store/stats'));
  const { stats } = await statsResponse.json();
  assert.equal(stats.count, 1);
  assert.equal(stats.total, 2500);
  assert.equal(stats.last.name, 'Nome real');
});
