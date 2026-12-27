/**
 * Архивиране и възстановяване на всички данни (само Android).
 *
 * Архивът е ZIP с data.json (виж backup-format.ts) и папка attachments/ с прикачените файлове.
 * Мястото се избира със системния избор на файлове, затова не са нужни разрешения.
 */
import { File, Folder, knownFolders, path } from '@nativescript/core'
import type { ZipRequest, ZipResponse } from '../workers/zip.worker'
import { startForResult } from './activity-result'
import { attachmentExists, attachmentsFolder } from './attachments'
import { BackupDiff, BackupError, diffBackup, ParsedBackup, parseBackup, serializeBackup } from './backup-format'
import { toIsoDate } from './logic'
import { exportData, importData } from './store'

export interface BackupSummary {
  cars: number
  expenses: number
  files: number
  /** Прикачени файлове, които липсват и не са включени */
  missingFiles: number
}

export interface RestorePreview extends BackupSummary, BackupDiff {
  data: ParsedBackup
}

export type RestoreMode = 'merge' | 'replace'

function runZip(req: ZipRequest): Promise<void> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../workers/zip.worker.ts', import.meta.url))
    worker.onmessage = ({ data }: { data: ZipResponse }) => {
      worker.terminate()
      if (data.ok) {
        resolve()
      } else {
        reject(new Error(data.error))
      }
    }

    worker.onerror = (e) => {
      worker.terminate()
      reject(new Error(String(e.message ?? e)))
    }

    worker.postMessage(req)
  })
}

function fileIntent(action: string, mime: string): android.content.Intent {
  const intent = new android.content.Intent(action)
  intent.addCategory(android.content.Intent.CATEGORY_OPENABLE)
  intent.setType(mime)

  return intent
}

// ---------- Архивиране ----------

/** Избор къде да се запише архивът; null = отказ. */
export async function chooseBackupTarget(): Promise<string | null> {
  const intent = fileIntent(android.content.Intent.ACTION_CREATE_DOCUMENT, 'application/zip')
  intent.putExtra(android.content.Intent.EXTRA_TITLE, `my-car-${toIsoDate(new Date())}.zip`)
  const uri = (await startForResult(intent))?.data?.getData()

  return uri ? uri.toString() : null
}

export async function writeBackup(uri: string): Promise<BackupSummary> {
  const data = exportData()
  let missingFiles = 0
  const files: string[] = []
  for (const e of data.expenses) {
    const present = e.attachments.filter(attachmentExists)
    missingFiles += e.attachments.length - present.length
    files.push(...present.map((a) => a.file))
    e.attachments = present
  }

  const json = serializeBackup(data, new Date().toISOString())
  await runZip({ type: 'write', uri, json, folder: attachmentsFolder(), files })

  return { cars: data.cars.length, expenses: data.expenses.length, files: files.length, missingFiles }
}

// ---------- Възстановяване ----------

/** Тук архивът се разопакова и проверява, преди да се промени каквото и да е. */
function stagingFolder(): Folder {
  return knownFolders.temp().getFolder('restore')
}

function stagedFile(name: string): string {
  return path.join(stagingFolder().path, 'attachments', name)
}

export function clearStaging(): void {
  try {
    stagingFolder().removeSync()
  } catch (e) {
    console.error('clearStaging', e)
  }
}

/** Избор на архив; null = отказ. Някои файлови приложения не разпознават .zip, затова са позволени всички файлове. */
export async function chooseBackupSource(): Promise<string | null> {
  const uri = (await startForResult(fileIntent(android.content.Intent.ACTION_OPEN_DOCUMENT, '*/*')))?.data?.getData()

  return uri ? uri.toString() : null
}

/** Разопакова и проверява архива, без да променя данните. След това се вика applyRestore или clearStaging. */
export async function readBackup(uri: string): Promise<RestorePreview> {
  clearStaging()
  const folder = stagingFolder().path
  await runZip({ type: 'read', uri, folder })
  const dataPath = path.join(folder, 'data.json')
  if (!File.exists(dataPath)) {
    throw new BackupError('invalid')
  }

  const data = parseBackup(File.fromPath(dataPath).readTextSync())
  let files = 0
  let missingFiles = 0
  for (const e of data.expenses) {
    const present = e.attachments.filter((a) => File.exists(stagedFile(a.file)) || attachmentExists(a))
    missingFiles += e.attachments.length - present.length
    files += present.length
    e.attachments = present
  }

  return {
    data,
    cars: data.cars.length,
    expenses: data.expenses.length,
    files,
    missingFiles,
    ...diffBackup(exportData(), data),
  }
}

/** Записва прочетения архив. При грешка базата остава каквато е била. */
export function applyRestore(data: ParsedBackup, mode: RestoreMode): void {
  // Файловете се местят преди записа в базата; ако той се провали, те остават без запис и се трият
  // от removeOrphanFiles(). Съществуващ файл не се презаписва – името му е уникално.
  for (const a of data.expenses.flatMap((e) => e.attachments)) {
    if (!attachmentExists(a)) {
      const target = new java.io.File(attachmentsFolder(), a.file)
      if (!new java.io.File(stagedFile(a.file)).renameTo(target)) {
        throw new Error(`renameTo: ${a.file}`)
      }
    }
  }

  importData(data, mode === 'replace')
}
