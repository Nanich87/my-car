<div align="center">
  <img src="docs/icon.png" alt="My Car icon" width="112" />

  <h1>My Car (Моята кола)</h1>

  <p>A mobile app for tracking the costs of your own cars, their servicing and the expiry dates of the vignette, third-party liability insurance and the technical inspection.<br />Written in <a href="https://nativescript.org/">NativeScript</a> (TypeScript).</p>

<a href="README.bg.md"><img src="https://img.shields.io/badge/%D0%91%D1%8A%D0%BB%D0%B3%D0%B0%D1%80%D1%81%D0%BA%D0%B8-6b7685?style=for-the-badge" alt="Български" /></a>
<a href="README.md"><img src="https://img.shields.io/badge/English-2b7de9?style=for-the-badge" alt="English" /></a>

  <br />
  <br />

<a href="https://github.com/Nanich87/my-car/actions/workflows/build.yml"><img src="https://github.com/Nanich87/my-car/actions/workflows/build.yml/badge.svg" alt="Build" /></a>
<img src="https://img.shields.io/badge/NativeScript-9-65adf1?logo=nativescript&logoColor=white" alt="NativeScript 9" />
<img src="https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white" alt="TypeScript" />
<img src="https://img.shields.io/badge/Android-34a853?logo=android&logoColor=white" alt="Android" />
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-f0a500" alt="MIT License" /></a>
</div>

> The app's interface is in **Bulgarian** only.

## Features

- **Several cars.** Make and model, registration number; total spent and number of expenses for each.
- **Expenses by category:** fuel, service, repair, tyres, vignette, third-party liability, technical inspection, comprehensive insurance (casco), tax, parking, car wash, fine and other.
- **Summary for each car:** total, current year, by category and **average fuel consumption (l/100 km)**. Fuel consumption is calculated from the litres and the odometer at each refuelling.
- **Service – what was replaced and when.** For a service, repair or tyre expense you tick the replaced parts (oil, filters, timing belt, brake pads, discs, fluids, battery, tyres, etc.). The "Service" screen shows when and at what mileage each part was replaced and when the next replacement is due (by km or by time):
  - 🔴 overdue
  - 🟠 due soon (under 1000 km or under 1 month)
  - 🟢 OK

  The intervals have default values and can be set for each car.

- **Documents with an expiry date:** vignette (annual, quarterly, monthly, weekly, weekend), third-party liability, technical inspection and casco. "Valid until" is calculated automatically from the date and the period but can be changed by hand. Expiring documents are visible right in the list of cars.
- **Reminders before expiry:** 30, 7 and 1 day before and on the day of expiry, at 10:00. They work with the app closed and are restored after the phone restarts.
- **Attachments:** invoices, receipts, photos, PDFs and other files for each expense – take a photo on the spot or choose files from the phone (or the cloud), then open them from the list of expenses with the 📎 button. Android only.
- **Backup and moving to another phone:** the "⋮" menu saves all cars, expenses and attached files to a single ZIP file, wherever you choose. When restoring, the backup is merged with the current data or replaces it. Android only.
- **Dark mode** and the standard Android calendar for picking dates.
- **Data stays on the phone** in a local SQLite database. No server, no registration, no internet needed.

## Screenshots

|                                  Cars                                  |                                        Car                                         |                                              Expenses                                               |
| :--------------------------------------------------------------------: | :--------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/cars.png" width="240" alt="List of cars" /> |        <img src="docs/screenshots/car.png" width="240" alt="Car summary" />        |           <img src="docs/screenshots/expenses.png" width="240" alt="List of expenses" />            |
|                              **Service**                               |                              **Vignette / document**                               |                                            **Reminder**                                             |
|  <img src="docs/screenshots/service.png" width="240" alt="Service" />  | <img src="docs/screenshots/document.png" width="240" alt="New vignette expense" /> | <img src="docs/screenshots/notification.png" width="240" alt="Reminder for an expiring vignette" /> |

> The screenshots were taken with demo data.

## Getting started

You need [Node.js](https://nodejs.org/), the [NativeScript CLI](https://docs.nativescript.org/setup/) and the Android SDK (or Xcode for iOS).

```bash
npm install
ns run android          # on a connected phone or emulator
ns build android        # APK in platforms/android/app/build/outputs/apk/

npm run check           # types, ESLint, Prettier and tests
npm test                # tests only
npm run format          # format with Prettier
```

On every push to `main` and every pull request, [GitHub Actions](.github/workflows/build.yml) checks the types, runs ESLint, Prettier and the tests, and builds a debug APK that can be downloaded from the build page (_Artifacts_ section).

The app has been tried on Android. The iOS resources (icon, name) are prepared, but it has not been run on an iPhone.

## Releases

Signed APKs are on the [Releases](https://github.com/Nanich87/my-car/releases) page.

Pushing a version tag builds a signed release APK and publishes it as a GitHub Release ([`release.yml`](.github/workflows/release.yml)):

```bash
git tag v1.0.0
git push origin v1.0.0
```

The tag sets the app version (`v1.2.3` → versionName `1.2.3`, versionCode `10203`).

Signing uses these repository secrets (_Settings → Secrets and variables → Actions_):

| Secret                      | Value                                  |
| --------------------------- | -------------------------------------- |
| `ANDROID_KEYSTORE_BASE64`   | the keystore file, `base64 -w0 my.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password                      |
| `ANDROID_KEY_ALIAS`         | key alias                              |
| `ANDROID_KEY_PASSWORD`      | key password                           |

## Structure

```
app/
  app.ts                 entry point; reschedules reminders when the data changes
  app.css                styles (incl. dark mode)
  strings.ts             all texts of the app (in XML: {{ t('car.total') }})
  data/
    model.ts             types and constants (categories, documents, service parts)
    logic.ts             side-effect-free calculations: expiry dates, fuel consumption, service
    format.ts            formatting for display (1 234,56 €, 12.03.2027)
    db.ts                SQLite database: schema, migrations, transactions
    store.ts             reading and writing cars, expenses and intervals
    backup.ts            backup and restore (ZIP)
    backup-format.ts     contents of the backup: validation and comparison with the current data
    attachments.ts       attached files: camera, choosing, opening, cleanup
    notify.ts            scheduling of reminders for expiring documents
  workers/
    zip.worker.ts        writing and reading the ZIP on a separate thread
  pages/
    cars-page.*          list of cars
    car-page.*           summary and expenses of a car
    expense-page.*       add / edit an expense
    service-page.*       service – what was replaced and when
    car-dialog.ts        add / edit a car
    view-attachment.ts   viewing the attached files
tests/                   tests of logic.ts, format.ts and backup-format.ts (node --test)
App_Resources/           icons, name, Android / iOS settings
```

## Notes

- Data is kept in the SQLite database `mycar.db` through [`@nativescript-community/sqlite`](https://github.com/nativescript-community/sqlite) and is deleted when the app is uninstalled.
  - The tables are `cars`, `expenses`, `expense_parts` (replaced parts), `attachments` (attached files) and `service_intervals`. Deleting a car deletes its data in cascade.
  - The attached files themselves are copies in the app's `attachments` folder. They are left out of Android's Google Drive backup (25 MB per app) so that they can't stop the database from being backed up; after restoring from it only their records remain.
  - The category is stored as a key (`fuel`, `vignette`…) and the amount in cents (`amount_cents`) to avoid rounding errors.
  - The schema is versioned with `PRAGMA user_version`: every change is a new function in `MIGRATIONS` in `app/data/db.ts`, run in a transaction.
  - On first start, data from older versions (kept in `ApplicationSettings`) is migrated automatically.
  - The plugin's synchronous queries are used; they require NativeScript 9.1 or newer.
- The backup is a ZIP with `data.json` and an `attachments/` folder. It is not password protected.
  - The format is versioned (`BACKUP_VERSION` in `app/data/backup-format.ts`); a backup from a newer version is refused.
  - The backup is unpacked to a temporary folder and checked before anything is changed. The database is written in a single transaction.
  - When merging, records are matched by `id`: new ones are added, different ones become as in the backup, attached files are never removed. A car entered separately on two phones stays as two cars.
- Reminders use [`@nativescript/local-notifications`](https://github.com/NativeScript/plugins/tree/main/packages/local-notifications). Android may delay them by up to about an hour to save battery. The plugin version is pinned because the code works around a bug in it through one of its internal classes.
- The "⋮" menu shows the number of scheduled reminders and sends a test reminder.

## License

[MIT](LICENSE)
