/**
 * Записва и чете ZIP архива на отделна нишка – с много снимки отнема време, а файлът може да е в облака.
 * Използва се от data/backup.ts.
 */
import '@nativescript/core/globals'
import { isAttachmentFileName } from '../data/backup-format'

export type ZipRequest =
  | { type: 'write'; uri: string; json: string; folder: string; files: string[] }
  | { type: 'read'; uri: string; folder: string }

export type ZipResponse = { ok: true } | { ok: false; error: string }

const DATA_ENTRY = 'data.json'
const FILES_PREFIX = 'attachments/'

const worker = self as unknown as {
  onmessage: (msg: { data: ZipRequest }) => void
  postMessage: (res: ZipResponse) => void
}

function resolver(): android.content.ContentResolver {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- класът няма типове
  return (com as any).tns.NativeScriptApplication.getInstance().getContentResolver()
}

function copy(from: java.io.InputStream, to: java.io.OutputStream): void {
  const buffer = Array.create('byte', 64 * 1024)
  for (let n = from.read(buffer); n !== -1; n = from.read(buffer)) {
    to.write(buffer, 0, n)
  }
}

function write(req: ZipRequest & { type: 'write' }): void {
  // „wt“ = презаписва файла, ако вече съществува
  const out = resolver().openOutputStream(android.net.Uri.parse(req.uri), 'wt')
  const zip = new java.util.zip.ZipOutputStream(new java.io.BufferedOutputStream(out))
  try {
    zip.setLevel(java.util.zip.Deflater.BEST_SPEED) // снимките и PDF вече са компресирани
    zip.putNextEntry(new java.util.zip.ZipEntry(DATA_ENTRY))
    zip.write(new java.lang.String(req.json).getBytes('UTF-8'))
    zip.closeEntry()
    for (const name of req.files) {
      const input = new java.io.FileInputStream(new java.io.File(req.folder, name))
      try {
        zip.putNextEntry(new java.util.zip.ZipEntry(FILES_PREFIX + name))
        copy(input, zip)
        zip.closeEntry()
      } finally {
        input.close()
      }
    }
  } finally {
    zip.close()
  }
}

function read(req: ZipRequest & { type: 'read' }): void {
  const input = resolver().openInputStream(android.net.Uri.parse(req.uri))
  const zip = new java.util.zip.ZipInputStream(new java.io.BufferedInputStream(input))
  try {
    for (let entry = zip.getNextEntry(); entry; entry = zip.getNextEntry()) {
      const name = String(entry.getName())
      const file = name.startsWith(FILES_PREFIX) ? name.slice(FILES_PREFIX.length) : ''
      // всичко друго се прескача; името се проверява, за да не се пише извън папката
      if (name !== DATA_ENTRY && !isAttachmentFileName(file)) {
        continue
      }

      const target = new java.io.File(req.folder, name)
      target.getParentFile().mkdirs()
      const out = new java.io.FileOutputStream(target)
      try {
        copy(zip, out)
      } finally {
        out.close()
      }
    }
  } finally {
    zip.close()
  }
}

worker.onmessage = ({ data }) => {
  try {
    if (data.type === 'write') {
      write(data)
    } else {
      read(data)
    }

    worker.postMessage({ ok: true })
  } catch (e) {
    worker.postMessage({ ok: false, error: String(e) })
  }
}
