import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  BackupData,
  BackupError,
  BackupExpense,
  diffBackup,
  isAttachmentFileName,
  mergeAttachments,
  parseBackup,
  serializeBackup,
} from '../app/data/backup-format'
import { Attachment } from '../app/data/model'

const file = (id: string): Attachment => ({
  id,
  file: `${id}.pdf`,
  name: `Фактура ${id}.pdf`,
  mime: 'application/pdf',
  size: 5,
})

const expense: BackupExpense = {
  id: 'e1',
  carId: 'c1',
  date: '2026-12-27',
  category: 'service',
  amountCents: 12345,
  odometer: 150000,
  liters: 41.9,
  note: 'масло „5W-30“ 🛢',
  parts: ['oil', 'oilFilter'],
  validUntil: '2027-12-26',
  attachments: [file('a1')],
}
const data: BackupData = {
  cars: [{ id: 'c1', name: 'Шкода', plate: 'СА1234', intervals: { oil: { km: 15000, months: 12 } } }],
  expenses: [expense],
}
const raw = (patch: object) => JSON.stringify({ app: 'my-car', version: 1, ...data, ...patch })

function reason(text: string): string {
  try {
    parseBackup(text)
  } catch (e) {
    return e instanceof BackupError ? e.reason : String(e)
  }

  return 'ok'
}

describe('архив', () => {
  test('записаното се прочита без загуба', () => {
    assert.deepEqual(parseBackup(serializeBackup(data, '2026-12-27T10:00:00Z')), { ...data, skipped: 0 })
  })

  test('чужд, повреден или по-нов файл се отказва', () => {
    assert.equal(reason('PK...'), 'invalid')
    assert.equal(reason('null'), 'invalid')
    assert.equal(reason(raw({ app: 'my-expenses' })), 'invalid')
    assert.equal(reason(raw({ cars: undefined })), 'invalid')
    assert.equal(reason(raw({ version: 2 })), 'newer')
  })

  test('невалидни, повторени и „осиротели“ записи се пропускат и броят', () => {
    const res = parseBackup(
      raw({
        cars: [...data.cars, { id: 'c2' }, data.cars[0]],
        expenses: [
          expense,
          expense,
          { ...expense, id: 'e2', carId: 'няма' },
          { ...expense, id: 'e3', date: '2026-02-30' },
          { ...expense, id: 'e4', amountCents: '5' },
          { ...expense, id: 'e5', attachments: [file('a1'), { ...file('a2'), file: '../databases/mycar.db' }] },
        ],
      }),
    )
    assert.deepEqual(
      res.expenses.map((e) => e.id),
      ['e1', 'e5'],
    )
    assert.deepEqual(res.expenses[1].attachments, [])
    assert.equal(res.cars.length, 1)
    assert.equal(res.skipped, 8)
  })

  test('isAttachmentFileName не допуска пътища', () => {
    assert.ok(isAttachmentFileName('my5p4ajhgptjjper.pdf'))
    assert.ok(isAttachmentFileName('my5p4ajhgptjjper'))
    for (const bad of ['../x.pdf', 'a/b.pdf', '..', '', 'a\\b', '.db']) {
      assert.ok(!isAttachmentFileName(bad), bad)
    }
  })

  test('diffBackup брои новите и различните', () => {
    assert.deepEqual(diffBackup(data, data), { added: 0, changed: 0 })
    assert.deepEqual(diffBackup({ cars: [], expenses: [] }, data), { added: 2, changed: 0 })
    const changed = { cars: data.cars, expenses: [{ ...expense, amountCents: 1 }] }
    assert.deepEqual(diffBackup(data, changed), { added: 0, changed: 1 })
    const reordered = { cars: data.cars, expenses: [{ ...expense, parts: ['oilFilter', 'oil'] }] }
    assert.deepEqual(diffBackup(data, reordered), { added: 0, changed: 0 })
  })

  test('обединяването не маха прикачени файлове', () => {
    assert.deepEqual(
      mergeAttachments([file('a1'), file('a2')], [file('a2'), file('a3')]).map((a) => a.id),
      ['a1', 'a2', 'a3'],
    )
    const more = { cars: data.cars, expenses: [{ ...expense, attachments: [file('a1'), file('a2')] }] }
    assert.deepEqual(diffBackup(more, data), { added: 0, changed: 0 })
  })
})
