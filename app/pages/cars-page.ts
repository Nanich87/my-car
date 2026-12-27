import { Dialogs, Frame, isAndroid, ItemEventData, NavigatedData, Observable, Page } from '@nativescript/core'
import { removeOrphanFiles } from '../data/attachments'
import {
  applyRestore,
  chooseBackupSource,
  chooseBackupTarget,
  clearStaging,
  readBackup,
  RestorePreview,
  writeBackup,
} from '../data/backup'
import { BackupError } from '../data/backup-format'
import { dbReady } from '../data/db'
import { daysText, formatMoney } from '../data/format'
import { documentStatus, sumCents, toIsoDate } from '../data/logic'
import { Car, categoryLabel, DocState } from '../data/model'
import { scheduledCount, testNotification } from '../data/notify'
import { getCars, getExpensesByCar } from '../data/store'
import { L } from '../strings'
import { editCarDialog } from './car-dialog'

interface CarRow extends Car {
  totalText: string
  countText: string
  expiredText: string
  soonText: string
}

class CarsViewModel extends Observable {
  cars: CarRow[] = []
  /** Какво се изпълнява в момента (архивиране); празно = нищо. */
  busyText = ''

  refresh(): void {
    const today = toIsoDate(new Date())
    const expensesByCar = getExpensesByCar()
    const rows = getCars().map((car): CarRow => {
      const exps = expensesByCar.get(car.id) ?? []
      const docs = documentStatus(exps, today)
      const alerts = (state: DocState) =>
        docs
          .filter((d) => d.state === state && d.daysLeft != null)
          .map((d) => L.cars.alert(categoryLabel(d.category), daysText(d.daysLeft as number)))
          .join('\n')

      return {
        ...car,
        totalText: formatMoney(sumCents(exps)),
        countText: L.cars.expenseCount(exps.length),
        expiredText: alerts('expired'),
        soonText: alerts('soon'),
      }
    })
    this.set('cars', rows)
  }

  addCar = async (): Promise<void> => {
    if (this.busyText) {
      return
    }

    if (await editCarDialog()) {
      this.refresh()
    }
  }

  openCar = (args: ItemEventData): void => {
    const car = this.cars[args.index]
    if (car) {
      Frame.topmost().navigate({ moduleName: 'pages/car-page', context: { carId: car.id } })
    }
  }

  moreMenu = async (): Promise<void> => {
    if (this.busyText) {
      return
    }

    const count = await scheduledCount()
    const choice = await Dialogs.action({
      title: L.cars.scheduledNotifications(count),
      cancelButtonText: L.common.close,
      actions: [...(isAndroid ? [L.backup.create, L.backup.restore] : []), L.cars.testNotification],
    })
    if (choice === L.backup.create) {
      await this.backup()
    } else if (choice === L.backup.restore) {
      await this.restore()
    } else if (choice === L.cars.testNotification && !(await testNotification())) {
      await Dialogs.alert({
        title: L.cars.notificationsOffTitle,
        message: L.cars.notificationsOffMessage,
        okButtonText: L.common.ok,
      })
    }
  }

  ignoreTap = (): void => {}

  // ---------- Архив ----------

  private async backup(): Promise<void> {
    const title = L.backup.create
    try {
      const uri = await chooseBackupTarget()
      if (!uri) {
        return
      }

      this.set('busyText', L.backup.writing)
      const res = await writeBackup(uri)
      this.set('busyText', '')
      const lines = [L.backup.done(L.backup.contents(res.cars, res.expenses, res.files))]
      if (res.missingFiles) {
        lines.push(L.backup.missingFiles(res.missingFiles))
      }

      await Dialogs.alert({ title, message: lines.join('\n\n'), okButtonText: L.common.ok })
    } catch (e) {
      console.error('backup', e)
      this.set('busyText', '')
      await Dialogs.alert({ title: L.common.error, message: L.backup.writeFailed, okButtonText: L.common.ok })
    }
  }

  private async restore(): Promise<void> {
    let error = L.backup.readFailed
    try {
      const uri = await chooseBackupSource()
      if (!uri) {
        return
      }

      this.set('busyText', L.backup.reading)
      const preview = await readBackup(uri)
      this.set('busyText', '')
      const mode = await this.chooseRestoreMode(preview)
      if (!mode) {
        return
      }

      error = L.backup.restoreFailed
      applyRestore(preview.data, mode)
      this.refresh()
      const contents = L.backup.contents(preview.cars, preview.expenses, preview.files)
      await Dialogs.alert({ title: L.backup.restore, message: L.backup.restored(contents), okButtonText: L.common.ok })
    } catch (e) {
      console.error('restore', e)
      this.set('busyText', '')
      removeOrphanFiles() // файлове, преместени преди грешката
      if (e instanceof BackupError) {
        error = e.reason === 'newer' ? L.backup.newer : L.backup.invalid
      }

      await Dialogs.alert({ title: L.common.error, message: error, okButtonText: L.common.ok })
    } finally {
      clearStaging()
    }
  }

  /** Показва какво има в архива и пита как да се зареди; null = отказ. */
  private async chooseRestoreMode(p: RestorePreview): Promise<'merge' | 'replace' | null> {
    const title = L.backup.restore
    if (!p.cars) {
      await Dialogs.alert({ title, message: L.backup.empty, okButtonText: L.common.ok })

      return null
    }

    const lines = [
      L.backup.inBackup(L.backup.contents(p.cars, p.expenses, p.files)),
      L.backup.diff(p.added, p.changed),
      ...(p.missingFiles ? [L.backup.missingFiles(p.missingFiles)] : []),
      ...(p.data.skipped ? [L.backup.skipped(p.data.skipped)] : []),
    ]
    const current = this.cars
    // няма какво да се губи – не питаме за начина
    if (!current.length) {
      const ok = await Dialogs.confirm({
        title,
        message: lines.join('\n\n'),
        okButtonText: L.backup.restoreOk,
        cancelButtonText: L.common.cancel,
      })

      return ok ? 'merge' : null
    }

    // затваряне с „назад“ връща false, затова „Замени всичко“ е неутралният бутон (undefined), а не „cancel“
    const choice = await Dialogs.confirm({
      title,
      message: [...lines, L.backup.modes].join('\n\n'),
      okButtonText: L.backup.merge,
      neutralButtonText: L.backup.replace,
      cancelButtonText: L.common.cancel,
    })
    if (choice !== undefined) {
      return choice ? 'merge' : null
    }

    const sure = await Dialogs.confirm({
      title: L.backup.replace,
      message: L.backup.replaceConfirm(current.map((c) => c.name).join(', ')),
      okButtonText: L.backup.replace,
      cancelButtonText: L.common.cancel,
    })

    return sure ? 'replace' : null
  }
}

export function navigatingTo(args: NavigatedData): void {
  const page = args.object as Page
  let vm = page.bindingContext as CarsViewModel | undefined
  if (!(vm instanceof CarsViewModel)) {
    vm = new CarsViewModel()
    page.bindingContext = vm
  }

  const model = vm
  // при първото отваряне базата може още да се отваря
  dbReady
    .then(() => model.refresh())
    .catch((e: unknown) => {
      console.error('dbReady', e)
      void Dialogs.alert({ title: L.common.error, message: L.cars.dbError(e), okButtonText: L.common.ok })
    })
}
