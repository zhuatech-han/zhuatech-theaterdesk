/* 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 */
import { randomUUID, randomBytes } from 'node:crypto'
const date = (n) => new Date(n + 28800000).toISOString().slice(0, 10)
const valid = (v, m = '请检查填写内容') => {
  if (!v) throw Error(m)
}
const clean = (v, max, min = 1) => {
  valid(
    typeof v === 'string' &&
      v.trim().length >= min &&
      v.trim().length <= max &&
      !/[\x00-\x1f]/.test(v),
  )
  return v.trim()
}
function mobile(v) {
  valid(typeof v === 'string' && /^1[3-9]\d{9}$/.test(v), '请填写正确的手机号')
  return v
}

const live = (t) => ['held', 'pending', 'approved'].includes(t.status)
const occupies = (t) =>
  ['held', 'pending', 'approved', 'inside', 'departed'].includes(t.status)
const canGate = (r) => r === 'admin' || r === 'gate' || r.endsWith('+gate')
const team = (role, t) => role === 'admin' || role.split('+')[0] === t.service
const review = (role, t) =>
  role === 'admin' || (t.mode === 'team' && team(role, t))
const badge = () => randomBytes(6).toString('hex').toUpperCase()

export const initial = () => ({ seq: 0, events: [], entries: [], blocks: [] })
export function advance(q, now) {
  let changed = false
  for (const t of q.entries)
    if (live(t) && now >= (t.status === 'held' ? t.until : t.end)) {
      t.status = 'expired'
      if (t.until && !t.net) t.reason = '锁座超时，座位已释放'
      delete t.pass
      t.version++
      changed = true
    }
  return changed
}
const num = (n, max, min = 1) => Number.isSafeInteger(n) && n >= min && n <= max
const forEvent = (q, e) => q.entries.filter((t) => t.eventId === e.id)
const seats = (rows) => rows.reduce((n, t) => n + t.size, 0)

const open = (e, now) => !e.paused && e.open <= now && now < e.close
const taken = (rows) => rows.filter(occupies).flatMap((x) => x.seats)
function issue(t, now, operator) {
  t.approver = operator
  t.reviewed = now
  if (t.due) {
    t.status = 'held'
    t.until = Math.min(t.end, now + 15 * 60000)
  } else {
    t.status = 'approved'
    t.pass = badge()
  }
}
function publish(q, b, site, now) {
  const {
    service,
    start,
    end,
    open,
    close,
    rows,
    front,
    price,
    premium,
    limit,
    mode,
  } = b
  const venue = clean(b.venue, 60)
  valid(Object.hasOwn(site.services, service) && typeof service === 'string')
  valid(
    [open, close, start, end].every((n) => num(n, 253402214399999)) &&
      open < close &&
      close > now &&
      start < end &&
      close <= end &&
      start <= end - 60000,
    '请核对订票和场次起止时间',
  )
  valid(
    num(rows, 18, 2) &&
      num(front, rows - 1) &&
      num(limit, 6) &&
      num(price, 9999900, 0) &&
      num(premium, 9999900, price),
    '请核对排数、限购张数和分区票价',
  )
  valid(['auto', 'team', 'admin'].includes(mode))
  valid(
    !q.events.some(
      (x) =>
        x.venue.normalize('NFKC').toLowerCase() ===
          venue.normalize('NFKC').toLowerCase() &&
        x.start < end &&
        x.end > start,
    ),
    '该演出厅已有重叠场次',
  )
  const id = 'E' + String(q.events.length + 1).padStart(4, '0')
  q.events.unshift({
    id,
    version: 1,
    title: clean(b.title, 48),
    venue,
    intro: clean(b.intro, 240),
    reserved: [],
    rows,
    front,
    premium,
    service,
    start,
    end,
    open,
    close,
    capacity: rows * 8,
    limit,
    price,
    mode,
    paused: false,
  })
  return id
}
function identity(b, site, e) {
  const name = clean(b.name, 20),
    phone = mobile(b.phone)

  const list = b.seats
  valid(
    Array.isArray(list) &&
      list.length &&
      list.length <= e.limit &&
      list.every((n) => num(n, e.capacity)) &&
      new Set(list).size === list.length,
    '请选择有效且不重复的座位',
  )
  return {
    name,
    phone,
    company: clean(b.company ?? '', 50, site.companyRequired ? 1 : 0),
    seats: list.slice().sort((a, b) => a - b),
    size: list.length,
    due: list.reduce(
      (sum, n) => sum + (n <= e.front * 8 ? e.premium : e.price),
      0,
    ),
  }
}
function lookup(q, b, now) {
  const pass = clean(b.pass, 12, 12).toUpperCase()
  const t = q.entries.find((v) => v.pass === pass && v.status === 'approved')
  valid(t && now < t.end, '票码无效或已使用')
  valid(now >= t.start - 1800000, '开演前 30 分钟开始验票')
  valid(!q.blocks.some((x) => x.phone === t.phone), '已限制入场')
  return t
}
// All writes run against an isolated snapshot under the Spring transaction's store lock.
export function change(q, b, owner, site, role, now, operator) {
  const { op } = b

  if (['publish', 'toggle', 'reserve', 'settle', 'refund'].includes(op))
    valid(role === 'admin', '需要管理员权限')
  if (op === 'publish') return publish(q, b, site, now)
  if (op === 'toggle' || op === 'reserve') {
    const e = q.events.find((x) => x.id === b.id)
    valid(e && e.version === b.version && now < e.close, '场次已更新或已截止')
    if (op === 'toggle') e.paused = !e.paused
    else {
      valid(
        Array.isArray(b.reserved) &&
          new Set(b.reserved).size === b.reserved.length &&
          b.reserved.every((n) => num(n, e.capacity)),
        '请核对保留座',
      )
      const occupied = new Set(taken(forEvent(q, e)))
      valid(
        !b.reserved.some((n) => occupied.has(n)),
        '不能保留已经锁定或出票的座位',
      )
      e.reserved = b.reserved.slice().sort((a, b) => a - b)
    }
    e.version++
    return e.id
  }
  if (op === 'block' || op === 'unblock') {
    valid(role === 'admin')
    if (op === 'unblock') {
      const index = q.blocks.findIndex((v) => v.id === b.id)
      valid(index >= 0, '记录已更新')
      return q.blocks.splice(index, 1)[0].id
    }
    const phone = mobile(b.phone)
    valid(!q.blocks.some((x) => x.phone === phone), '已在限制名单中')
    const block = {
      id: randomUUID(),
      phone,
      reason: clean(b.reason, 80),
      at: now,
      operator,
    }
    q.blocks.unshift(block)
    for (const t of q.entries)
      if (t.phone === phone && live(t)) {
        t.status = 'revoked'
        t.reason = '订票已撤销，请联系现场'
        t.version++
        t.reviewed = now
        t.approver = operator
        delete t.pass
      }

    return block.id
  }

  if (op === 'apply' || op === 'counter') {
    const offline = op === 'counter'
    valid(
      offline ? canGate(role) : owner && b.agree === true,
      '请先确认订票授权',
    )
    const e = q.events.find((x) => x.id === b.eventId)
    valid(e && open(e, now), '订票未开放')
    valid(
      e.version === b.eventVersion && site.version === b.siteVersion,
      '设置已更新，请核对场次',
    )
    valid(
      typeof b.request === 'string' &&
        /^[a-f0-9]{32}$/.test(b.request) &&
        !q.entries.some((t) => t.request === b.request),
      '请勿重复提交',
    )
    const t = identity(b, site, e)
    valid(!q.blocks.some((x) => x.phone === t.phone), '请联系票务方')
    const rows = forEvent(q, e)
    valid(
      !rows.some((x) => x.phone === t.phone && (occupies(x) || live(x))),
      '该手机号已订票',
    )
    const busy = new Set([...taken(rows), ...e.reserved])
    valid(
      t.seats.every((x) => !busy.has(x)),
      '所选座位已被占用，请重新选择',
    )
    Object.assign(t, {
      id: randomUUID(),
      code: 'T' + String(++q.seq).padStart(6, '0'),
      at: now,
      request: b.request,
      owner: offline ? null : owner,
      version: 1,
      source: offline ? '现场' : '线上',
      service: e.service,
      host: site.hosts[e.service],
      createdBy: operator,
      eventId: e.id,
      title: e.title,
      venue: e.venue,
      start: e.start,
      end: e.end,
      day: date(e.start),
      mode: e.mode,
      net: 0,
    })
    if (t.mode === 'auto') issue(t, now, '系统')
    else t.status = 'pending'
    q.entries.unshift(t)
    return t.code
  }
  if (op === 'verify') {
    valid(canGate(role))
    return lookup(q, b, now).code
  }
  const t = q.entries.find((v) => v.id === b.id)
  valid(t && t.version === b.version, '记录已变化，请刷新')

  if (op === 'settle') {
    valid(
      t.status === 'held' && t.due > 0 && !t.net && now < t.until,
      '当前不可登记收款',
    )
    t.net = t.due
    t.paidAt = now
    t.status = 'approved'
    t.pass = badge()
  } else if (op === 'refund') {
    valid(
      t.net > 0 && ['revoked', 'expired', 'cancelled'].includes(t.status),
      '当前不可登记退款',
    )
    t.net = 0
    t.refunded = now
  } else if (op === 'cancel') {
    valid(owner && t.owner === owner && live(t), '不可取消')
    t.status = 'cancelled'
    delete t.pass
  } else if (['approve', 'reject', 'revoke'].includes(op)) {
    valid(review(role, t), '无审核权限')
    valid(
      op === 'revoke'
        ? ['held', 'approved'].includes(t.status)
        : t.status === 'pending',
      '当前状态不可审核',
    )
    if (op === 'approve') {
      issue(t, now, operator)
    } else {
      delete t.pass
      t.reason = clean(b.reason, 80)
      t.status = op === 'reject' ? 'rejected' : 'revoked'
    }
    t.approver = operator
    t.reviewed = now
  } else if (op === 'enter') {
    valid(canGate(role) && t.net === t.due, '请核对验票权限和收款记录')
    valid(
      t.status === 'approved' && t.start - 1800000 <= now && now < t.end,
      '不在可入场时段',
    )
    valid(
      t.source === '现场' ? b.checked === true : lookup(q, b, now) === t,
      '请核对订票凭证',
    )
    t.status = 'inside'
    t.arrived = now
    t.entryBy = operator
    delete t.pass
  } else if (op === 'leave') {
    valid(canGate(role) && t.status === 'inside', '该购票人未入场')
    t.status = 'departed'
    t.departed = now
    t.exitBy = operator
  } else throw Error('无效操作')
  t.version++

  return t.code
}
export function snapshot(q, owner, role, site, now) {
  const entries = []
  const events = q.events.map((e) => {
    const rows = forEvent(q, e),
      occupied = taken(rows)
    return {
      ...e,
      occupied,
      left: e.capacity - e.reserved.length - occupied.length,
      active: open(e, now),
      checked:
        role === 'admin' ? seats(rows.filter((x) => x.arrived)) : undefined,
    }
  })
  for (const t of q.entries) {
    const mine = !!owner && t.owner === owner
    const managed =
      team(role, t) ||
      (canGate(role) &&
        (['approved', 'inside', 'departed'].includes(t.status) ||
          t.source === '现场'))
    if (!mine && !managed) continue
    const {
      owner: cookie,
      request,
      pass,
      createdBy,
      approver,
      entryBy,
      exitBy,
      ...v
    } = t
    entries.push({
      ...v,

      mine,
      managed,
      reviewable: review(role, t),
      ...(mine && t.status === 'approved' ? { pass } : {}),
      ...(managed ? { createdBy, approver, entryBy, exitBy } : {}),
    })
  }
  return {
    site,
    now,
    entries,
    events,
    blocks: role === 'admin' ? q.blocks : [],
    scope: role,
  }
}
