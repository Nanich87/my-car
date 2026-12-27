import { Dialogs } from '@nativescript/core'
import { attachmentExists, openAttachment } from '../data/attachments'
import { Attachment } from '../data/model'
import { getAttachments } from '../data/store'
import { L } from '../strings'

function error(message: string): Promise<void> {
  return Dialogs.alert({ title: L.common.error, message, okButtonText: L.common.ok })
}

/** Отваря файла с друго приложение или казва защо не може. */
export async function viewAttachment(a: Attachment): Promise<void> {
  if (!attachmentExists(a)) {
    return error(L.attachments.missing)
  }

  try {
    openAttachment(a)
  } catch (e) {
    console.error('openAttachment', e)
    await error(L.attachments.cannotOpen)
  }
}

/** Файловете на разход: единствен файл се отваря веднага, при няколко се избира от списък. */
export async function viewExpenseAttachments(expenseId: string): Promise<void> {
  const files = getAttachments(expenseId)
  if (files.length <= 1) {
    return files.length ? viewAttachment(files[0]) : undefined
  }

  // номерата различават файлове с еднакви имена – диалогът връща само текста
  const actions = files.map((a, i) => L.attachments.listItem(i + 1, a.name))
  const choice = await Dialogs.action({
    title: L.attachments.title,
    cancelButtonText: L.common.cancel,
    actions,
  })
  const picked = files[actions.indexOf(choice)]
  if (picked) {
    await viewAttachment(picked)
  }
}
