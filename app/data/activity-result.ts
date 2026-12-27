import { AndroidActivityResultEventData, Application } from '@nativescript/core'

let lastRequestCode = 7100

export function currentActivity(): android.app.Activity {
  return Application.android.foregroundActivity ?? Application.android.startActivity
}

/** Android: пуска чужд екран (камера, избор на файл) и чака резултата му; null = отказ. */
export function startForResult(intent: android.content.Intent): Promise<{ data?: android.content.Intent } | null> {
  return new Promise((resolve, reject) => {
    const app = Application.android
    const requestCode = ++lastRequestCode
    const onResult = (args: AndroidActivityResultEventData) => {
      if (args.requestCode !== requestCode) {
        return
      }

      app.off(app.activityResultEvent, onResult)
      const result = args.resultCode === android.app.Activity.RESULT_OK ? { data: args.intent } : null
      // резултатът идва преди приложението да е отново отпред; диалог, показан тогава, се затваря веднага
      const onResumed = () => {
        app.off(app.activityResumedEvent, onResumed)
        setTimeout(() => resolve(result), 0)
      }

      app.on(app.activityResumedEvent, onResumed)
    }

    app.on(app.activityResultEvent, onResult)
    try {
      currentActivity().startActivityForResult(intent, requestCode)
    } catch (e) {
      app.off(app.activityResultEvent, onResult)
      reject(e)
    }
  })
}
