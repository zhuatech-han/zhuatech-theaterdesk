/* 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { randomBytes } from 'node:crypto'
import { initial, change, snapshot, advance } from '../entries.js'
import { loadSite, validateSite } from '../config.js'
const at = Date.parse('2026-10-02T23:30:00+08:00')
const event = {
  title: '独幕剧',
  service: 'A',
  venue: '一楼',
  front: 1,
  intro: '公益演出',
  start: at,
  end: at + 7200000,
  open: at - 60000,
  close: at + 3600000,
  price: 0,
  rows: 2,
  limit: 2,
  premium: 0,
  mode: 'auto',
}
function setup(opts = {}) {
  const q = initial(),
    site = loadSite()
  const write = (op, data = {}, role = 'admin', now = at, owner = 'mine') =>
    change(q, { ...data, op }, owner, site, role, now, 'tester')
  const read = (owner = 'mine', role = 'guest') =>
    snapshot(q, owner, role, site, at)
  const apply = (n = 1, extra = {}) => {
    write(
      'apply',
      {
        name: '陈',
        phone: '1380000000' + n,
        agree: true,
        seats: [1],
        eventId: 'E0001',
        eventVersion: 1,
        siteVersion: 1,
        request: randomBytes(16).toString('hex'),
        ...extra,
      },
      'guest',
    )
    return q.entries[0]
  }
  write('publish', { ...event, ...opts })
  return { q, write, read, apply, e: q.events[0] }
}
const ref = (t) => ({ id: t.id, version: t.version })
for (const [name, patch] of Object.entries({
  空主题: { title: ' ' },
  错误日期: { close: at },
  负金额: { price: -1 },
  小数分: { price: 0.01 },
  未知分组: { service: 'Z' },
  超限: { limit: 7 },
  空场地: { venue: '' },
  非法审核: { mode: 'bad' },
  无后区: { front: 2 },
  超大影厅: { rows: 19 },
  小数排: { rows: 2.5 },
  票价倒挂: { price: 1 },
  开始晚于结束: { start: at + 7200001 },
}))
  test(name, () => assert.throws(() => setup(patch)))
for (const [name, patch] of Object.entries({
  未授权: { agree: false },
  无效手机: { phone: '123' },
  无效姓名: { name: '' },
  未选座: { seats: [] },
  重复座: { seats: [1, 1] },
  无效座: { seats: [0] },
  越界: { seats: [17] },
  小数座: { seats: [2.5] },
  非数字: { seats: ['2'] },
  超限订票: { seats: [1, 2, 3] },
  场次版本过期: { eventVersion: 0 },
  设置过期: { siteVersion: 0 },
  场次不存在: { eventId: 'E9999' },
}))
  test(name, () => assert.throws(() => setup().apply(1, patch)))
test('去重与隔离', () => {
  const { apply, read, write } = setup(),
    t = apply()
  assert.throws(() => apply())
  assert.equal(read('else').entries.length, 0)
  assert.equal(read(null, 'gate').entries[0].pass, undefined)
  assert.equal(read().entries[0].owner, undefined)
  assert.throws(() => write('cancel', ref(t), 'guest', at, 'else'))
})

test('同厅时间重叠', () => {
  const { write } = setup()
  assert.throws(() => write('publish', event))
  assert.throws(() => write('publish', { ...event, venue: ' 一楼 ' }))
  write('publish', { ...event, start: event.end, end: event.end + 3600000 })
})
test('不同影厅同座号', () => {
  const { write, apply } = setup()
  write('publish', { ...event, venue: '二楼' })
  apply()
  assert(apply(1, { eventId: 'E0002' }).pass)
})
test('同手机号单场一笔有效订单', () => {
  const { apply } = setup()
  apply()
  assert.throws(() => apply(1, { seats: [2] }))
})
test('保留座禁售与撤销', () => {
  const { write, e, apply, read } = setup()
  write('reserve', { ...ref(e), reserved: [1] })
  assert.equal(read().events[0].left, 15)
  assert.throws(() => apply(2, { eventVersion: 2 }))
  write('reserve', { ...ref(e), reserved: [] })
  assert(apply(2, { eventVersion: 3 }).pass)
})
test('不能覆盖已售座', () => {
  const { write, e, apply } = setup()
  apply()
  assert.throws(() => write('reserve', { ...ref(e), reserved: [1] }))
})
test('保留座权限及版本', () => {
  const { e, write } = setup()
  const b = { ...ref(e), reserved: [5] }
  assert.throws(() => write('reserve', b, 'gate'))
  write('reserve', b)
  assert.throws(() => write('reserve', b))
})
test('原子校验避免部分占座', () => {
  const { apply, read } = setup()
  apply()
  assert.throws(() => apply(2, { seats: [2, 1] }))
  assert.equal(read().events[0].left, 15)
  assert(apply(2, { seats: [2] }).pass)
})
test('收费区混选，忽略客户端金额', () => {
  const { apply, write } = setup({ premium: 12000, price: 8000 }),
    t = apply(1, { seats: [16, 2], due: 1, net: 1 })
  assert.deepEqual(t.seats, [2, 16])
  assert.equal(t.due, 20000)
  assert.equal(t.net, 0)
  assert(!t.pass)
  assert.throws(() => write('settle', ref(t), 'gate'))
  write('settle', ref(t))
  assert(t.pass)
  assert.equal(t.net, t.due)
  assert.throws(() => write('settle', ref(t)))
})
test('超时拒收，释放可重购', () => {
  const { apply, write, q } = setup({ premium: 100 })
  const t = apply()
  assert.equal(t.until, at + 900000)
  assert(!advance(q, t.until - 1))
  assert.throws(() => write('settle', ref(t), 'admin', t.until))
  assert(advance(q, t.until))
  assert.equal(t.status, 'expired')
  assert.equal(apply(2).status, 'held')
})
test('临近散场不延长付款', () => {
  const { apply } = setup({ premium: 100, close: at + 60000, end: at + 90000 })
  assert.equal(apply().until, at + 90000)
})
test('已支付退票退款防重', () => {
  const { apply, write } = setup({ premium: 8800 }),
    t = apply()
  write('settle', ref(t))
  const pass = t.pass
  write('cancel', ref(t), 'guest')
  assert.throws(() => write('verify', { pass }))
  write('refund', ref(t))
  assert.equal(t.net, 0)
  assert.throws(() => write('refund', ref(t)))
  assert.equal(apply(2).status, 'held')
})
test('审核隔离与超时起算', () => {
  const { apply, write } = setup({ mode: 'team', premium: 3000 }),
    t = apply()
  assert(!t.pass)
  assert.throws(() => write('approve', ref(t), 'B'))
  write('approve', ref(t), 'A', at + 1000)
  assert.equal(t.until, at + 901000)
  assert(!t.pass)
})
test('管理员审核驳回释放', () => {
  const { apply, write } = setup({ mode: 'admin' }),
    t = apply()
  assert.throws(() => write('approve', ref(t), 'A'))
  write('reject', { ...ref(t), reason: '资料不全' })
  assert.equal(apply(2).status, 'pending')
})
test('提前半小时验票，离场不重售', () => {
  const { apply, write } = setup({ start: at + 1800000 }),
    t = apply(),
    pass = t.pass
  assert.throws(() => write('verify', { pass }, 'gate', at - 1))
  assert.equal(write('verify', { pass }, 'gate'), t.code)
  write('enter', { ...ref(t), pass }, 'gate')
  assert.throws(() => write('verify', { pass }))
  write('leave', ref(t), 'gate', event.end)
  assert.throws(() => apply(2))
})
test('停售不影响已出票', () => {
  const { e, apply, write } = setup(),
    t = apply()
  write('toggle', ref(e))
  assert.throws(() => apply(2, { seats: [2], eventVersion: 2 }))
  assert.equal(write('verify', { pass: t.pass }), t.code)
})
test('限制名单撤销并保密', () => {
  const { apply, write, read } = setup(),
    t = apply()
  write('block', { phone: t.phone, reason: '内部记录' })
  assert(!t.pass)
  assert(!JSON.stringify(read()).includes('内部记录'))
  assert.throws(() => apply())
})
test('失效订单不得入场', () => {
  const { apply, q, write } = setup(),
    t = apply(),
    pass = t.pass
  advance(q, event.end)
  assert.throws(() => write('enter', { ...ref(t), pass }))
  assert(!t.pass)
})
test('重复组名', () => {
  const s = loadSite()
  s.services.B = s.services.A
  assert.throws(() => validateSite(s))
})
test('禁止非管理人员排期', () =>
  assert.throws(() => setup().write('publish', event, 'A')))
