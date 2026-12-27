/**
 * Прикачени файлове: избор, снимане, отваряне и чистене (само Android).
 *
 * Файловете се копират в папка „attachments“ на приложението, а в базата (таблица attachments)
 * се пази само името им. Нов файл се копира веднага, но записът му се създава чак при запазване
 * на разхода; каквото няма запис в базата, се трие от removeOrphanFiles().
 */
import { AndroidActivityResultEventData, Application, File, knownFolders, path, Utils } from '@nativescript/core'
import { fileExtension } from './logic'
import { Attachment } from './model'
import { getAttachmentFiles, newId } from './store'

const JPEG = 'image/jpeg'
const UNKNOWN_MIME = 'application/octet-stream'

function folderPath(): string {
  return knownFolders.documents().getFolder('attachments').path // създава папката, ако я няма
}

export function attachmentPath(a: Attachment): string {
  return path.join(folderPath(), a.file)
}

export function attachmentExists(a: Attachment): boolean {
  return File.exists(attachmentPath(a))
}

/** Адрес, през който друго приложение може да чете/пише файла (виж file_paths.xml); `name` е името, което то вижда. */
function contentUri(filePath: string, name: string): android.net.Uri {
  const context = Utils.android.getApplicationContext()

  return androidx.core.content.FileProvider.getUriForFile(
    context,
    `${context.getPackageName()}.provider`,
    new java.io.File(filePath),
    name,
  )
}

let lastRequestCode = 7100

/** Пуска чужд екран и чака резултата му; null = отказ. */
function startForResult(intent: android.content.Intent): Promise<{ data?: android.content.Intent } | null> {
  return new Promise((resolve, reject) => {
    const app = Application.android
    const requestCode = ++lastRequestCode
    const onResult = (args: AndroidActivityResultEventData) => {
      if (args.requestCode !== requestCode) {
        return
      }

      app.off(app.activityResultEvent, onResult)
      resolve(args.resultCode === android.app.Activity.RESULT_OK ? { data: args.intent } : null)
    }

    app.on(app.activityResultEvent, onResult)
    try {
      const activity = app.foregroundActivity ?? app.startActivity
      activity.startActivityForResult(intent, requestCode)
    } catch (e) {
      app.off(app.activityResultEvent, onResult)
      reject(e)
    }
  })
}

/** Снима с камерата на телефона; null = отказ. */
export async function takePhoto(name: string): Promise<Attachment | null> {
  const id = newId()
  const file = `${id}.jpg`
  const target = path.join(folderPath(), file)
  const intent = new android.content.Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE)
  intent.putExtra(android.provider.MediaStore.EXTRA_OUTPUT, contentUri(target, name))
  intent.addFlags(
    android.content.Intent.FLAG_GRANT_WRITE_URI_PERMISSION | android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION,
  )

  const result = await startForResult(intent)
  const size = File.exists(target) ? File.fromPath(target).size : 0

  return result && size > 0 ? { id, file, name, mime: JPEG, size } : null
}

/** Системният избор на файлове (един или няколко); празен списък = отказ. */
export async function chooseFiles(): Promise<android.net.Uri[]> {
  const intent = new android.content.Intent(android.content.Intent.ACTION_OPEN_DOCUMENT)
  intent.addCategory(android.content.Intent.CATEGORY_OPENABLE)
  intent.setType('*/*')
  intent.putExtra(android.content.Intent.EXTRA_ALLOW_MULTIPLE, true)

  const data = (await startForResult(intent))?.data
  const clip = data?.getClipData()
  if (clip) {
    return Array.from({ length: clip.getItemCount() }, (_, i) => clip.getItemAt(i).getUri())
  }

  const uri = data?.getData()

  return uri ? [uri] : []
}

/** Копира избран файл в папката на приложението (на фонова нишка – файлът може да е в облака). */
export async function importFile(uri: android.net.Uri): Promise<Attachment> {
  const context = Utils.android.getApplicationContext()
  const source = org.nativescript.widgets.FileHelper.fromUri(context, uri)
  const mime = context.getContentResolver().getType(uri) ?? UNKNOWN_MIME
  const id = newId()
  const name = source.getName() || id
  const ext = fileExtension(name) || android.webkit.MimeTypeMap.getSingleton().getExtensionFromMimeType(mime)
  const file = ext ? `${id}.${ext}` : id
  const target = path.join(folderPath(), file)

  await new Promise<void>((resolve, reject) => {
    source.copyToFile(
      context,
      new java.io.File(target),
      new org.nativescript.widgets.FileHelper.Callback({
        onSuccess: () => resolve(),
        onError: (e) => reject(new Error(String(e))),
      }),
    )
  })

  return { id, file, name, mime, size: File.fromPath(target).size }
}

/** Отваря файла с друго приложение; хвърля грешка, ако няма подходящо. */
export function openAttachment(a: Attachment): void {
  const intent = new android.content.Intent(android.content.Intent.ACTION_VIEW)
  intent.setDataAndType(contentUri(attachmentPath(a), a.name), a.mime)
  intent.addFlags(android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION)
  const activity = Application.android.foregroundActivity ?? Application.android.startActivity
  activity.startActivity(intent)
}

/** Трие файловете без запис в базата (изтрит разход или кола, отказана редакция). */
export function removeOrphanFiles(): void {
  try {
    const known = getAttachmentFiles()
    for (const entity of knownFolders.documents().getFolder('attachments').getEntitiesSync()) {
      if (!known.has(entity.name)) {
        entity.removeSync()
      }
    }
  } catch (e) {
    console.error('removeOrphanFiles', e)
  }
}
