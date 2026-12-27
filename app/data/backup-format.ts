/**
 * Съдържание на архива (data.json): проверка при четене и сравнение с текущите данни.
 * Без зависимости от NativeScript и базата, за да се ползва и в тестовете.
 */
import { Attachment, Car, Expense, Interval } from './model'

const BACKUP_APP = 'my-car'
/** Увеличава се при промяна, която старите версии на приложението не могат да прочетат. */
const BACKUP_VERSION = 1

export interface BackupCar extends Car {
  /** Само променените от потребителя интервали */
  intervals: Record<string, Interval>
}

export interface BackupExpense extends Omit<Expense, 'attachmentCount'> {
  attachments: Attachment[]
}

export interface BackupData {
  cars: BackupCar[]
  expenses: BackupExpense[]
}

export interface ParsedBackup extends BackupData {
  /** Невалидни записи, които няма да бъдат заредени */
  skipped: number
}

export interface BackupDiff {
  added: number
  changed: number
}

/** `invalid` – не е архив на приложението; `newer` – направен е от по-нова версия. */
export class BackupError extends Error {
  constructor(readonly reason: 'invalid' | 'newer') {
    super(`backup: ${reason}`)
  }
}

export function serializeBackup(data: BackupData, exportedAt: string): string {
  return JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION, exportedAt, ...data }, null, 2)
}

// ---------- Четене ----------

type Raw = Record<string, unknown>

const isObject = (v: unknown): v is Raw => v != null && typeof v === 'object' && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string' && v !== ''
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0
const isPositive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0

function isIsoDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    return false
  }

  const d = new Date(`${v}T00:00:00Z`)

  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v)
}

/** Име на файл в папката „attachments“ – без пътища, за да не може архив да пише извън нея. */
export function isAttachmentFileName(v: unknown): v is string {
  return typeof v === 'string' && /^[\w-]+(\.[a-z0-9]{1,8})?$/i.test(v)
}

function toCar(raw: unknown): BackupCar | null {
  if (!isObject(raw) || !isText(raw.id) || !isText(raw.name)) {
    return null
  }

  const intervals: Record<string, Interval> = {}
  for (const [key, iv] of Object.entries(isObject(raw.intervals) ? raw.intervals : {})) {
    if (isObject(iv) && isCount(iv.km) && isCount(iv.months)) {
      intervals[key] = { km: iv.km, months: iv.months }
    }
  }

  return { id: raw.id, name: raw.name, plate: typeof raw.plate === 'string' ? raw.plate : '', intervals }
}

function toAttachment(raw: unknown): Attachment | null {
  if (!isObject(raw) || !isText(raw.id) || !isAttachmentFileName(raw.file) || !isText(raw.name) || !isText(raw.mime)) {
    return null
  }

  return { id: raw.id, file: raw.file, name: raw.name, mime: raw.mime, size: isCount(raw.size) ? raw.size : 0 }
}

function toExpense(raw: unknown): Omit<BackupExpense, 'attachments'> | null {
  if (
    !isObject(raw) ||
    !isText(raw.id) ||
    !isText(raw.carId) ||
    !isIsoDate(raw.date) ||
    !isText(raw.category) ||
    !isCount(raw.amountCents)
  ) {
    return null
  }

  const e: Omit<BackupExpense, 'attachments'> = {
    id: raw.id,
    carId: raw.carId,
    date: raw.date,
    category: raw.category,
    amountCents: raw.amountCents,
  }
  if (isPositive(raw.odometer)) {
    e.odometer = Math.round(raw.odometer)
  }

  if (isPositive(raw.liters)) {
    e.liters = raw.liters
  }

  if (isText(raw.note)) {
    e.note = raw.note
  }

  if (isIsoDate(raw.validUntil)) {
    e.validUntil = raw.validUntil
  }

  const parts = Array.isArray(raw.parts) ? raw.parts.filter((p) => isText(p) && /^\w+$/.test(p)) : []
  if (parts.length) {
    e.parts = [...new Set(parts as string[])]
  }

  return e
}

/** Чете data.json; невалидните и повторените записи се пропускат и се броят. */
export function parseBackup(text: string): ParsedBackup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new BackupError('invalid')
  }

  if (!isObject(data) || data.app !== BACKUP_APP || !isCount(data.version)) {
    throw new BackupError('invalid')
  }

  if (data.version > BACKUP_VERSION) {
    throw new BackupError('newer')
  }

  if (!Array.isArray(data.cars) || !Array.isArray(data.expenses)) {
    throw new BackupError('invalid')
  }

  let skipped = 0
  const cars = new Map<string, BackupCar>()
  for (const raw of data.cars) {
    const car = toCar(raw)
    if (car && !cars.has(car.id)) {
      cars.set(car.id, car)
    } else {
      skipped++
    }
  }

  const expenses = new Map<string, BackupExpense>()
  const attachmentIds = new Set<string>()
  for (const raw of data.expenses) {
    const e = toExpense(raw)
    if (!e || expenses.has(e.id) || !cars.has(e.carId)) {
      skipped++
      continue
    }

    const attachments: Attachment[] = []
    for (const rawFile of Array.isArray(raw.attachments) ? raw.attachments : []) {
      const a = toAttachment(rawFile)
      if (a && !attachmentIds.has(a.id)) {
        attachmentIds.add(a.id)
        attachments.push(a)
      } else {
        skipped++
      }
    }

    expenses.set(e.id, { ...e, attachments })
  }

  return { cars: [...cars.values()], expenses: [...expenses.values()], skipped }
}

// ---------- Сравнение и обединяване ----------

function sameCar(a: BackupCar, b: BackupCar): boolean {
  // интервал, който липсва в архива, остава какъвто е
  const intervals = Object.entries(b.intervals).every(
    ([key, iv]) => a.intervals[key]?.km === iv.km && a.intervals[key].months === iv.months,
  )

  return a.name === b.name && a.plate === b.plate && intervals
}

function sameExpense(a: BackupExpense, b: BackupExpense): boolean {
  const fields = (e: BackupExpense) =>
    JSON.stringify([
      e.carId,
      e.date,
      e.category,
      e.amountCents,
      e.odometer ?? null,
      e.liters ?? null,
      e.note ?? null,
      e.validUntil ?? null,
      [...(e.parts ?? [])].sort(),
    ])
  const files = new Set(a.attachments.map((x) => x.id))

  return fields(a) === fields(b) && b.attachments.every((x) => files.has(x.id))
}

/** Прикачените файлове от двете места – обединяването никога не маха файл. */
export function mergeAttachments(current: readonly Attachment[], incoming: readonly Attachment[]): Attachment[] {
  const ids = new Set(current.map((a) => a.id))

  return [...current, ...incoming.filter((a) => !ids.has(a.id))]
}

/** Колко коли и разходи от архива са нови и колко се различават от текущите. */
export function diffBackup(current: BackupData, incoming: BackupData): BackupDiff {
  const res: BackupDiff = { added: 0, changed: 0 }
  const count = <T extends { id: string }>(now: T[], next: T[], same: (a: T, b: T) => boolean) => {
    const byId = new Map(now.map((x) => [x.id, x]))
    for (const x of next) {
      const old = byId.get(x.id)
      if (!old) {
        res.added++
      } else if (!same(old, x)) {
        res.changed++
      }
    }
  }

  count(current.cars, incoming.cars, sameCar)
  count(current.expenses, incoming.expenses, sameExpense)

  return res
}
