<div align="center">
  <img src="docs/icon.png" alt="Иконата на „Моята кола“" width="112" />

  <h1>Моята кола</h1>

  <p>Мобилно приложение за записване на разходите по личните автомобили, обслужването и сроковете на винетка, гражданска отговорност и технически преглед.<br />Написано на <a href="https://nativescript.org/">NativeScript</a> (TypeScript).</p>

<a href="README.bg.md"><img src="https://img.shields.io/badge/%D0%91%D1%8A%D0%BB%D0%B3%D0%B0%D1%80%D1%81%D0%BA%D0%B8-2b7de9?style=for-the-badge" alt="Български" /></a>
<a href="README.md"><img src="https://img.shields.io/badge/English-6b7685?style=for-the-badge" alt="English" /></a>

  <br />
  <br />

<a href="https://github.com/Nanich87/my-car/actions/workflows/build.yml"><img src="https://github.com/Nanich87/my-car/actions/workflows/build.yml/badge.svg" alt="Build" /></a>
<img src="https://img.shields.io/badge/NativeScript-9-65adf1?logo=nativescript&logoColor=white" alt="NativeScript 9" />
<img src="https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white" alt="TypeScript" />
<img src="https://img.shields.io/badge/Android-34a853?logo=android&logoColor=white" alt="Android" />
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-f0a500" alt="MIT License" /></a>
</div>

## Възможности

- **Няколко автомобила.** Марка и модел, регистрационен номер; общо похарчено и брой разходи за всеки.
- **Разходи по категории:** гориво, обслужване, ремонт, гуми, винетка, гражданска отговорност, технически преглед, каско, данък, паркинг, измиване, глоба и друго.
- **Обобщение за всяка кола:** общо, за текущата година, по категории и **среден разход на гориво (л/100 км)**. Разходът на гориво се изчислява от литрите и километража при зарежданията.
- **Обслужване – кога какво е сменено.** При разход за обслужване, ремонт или гуми се отмятат сменените части (масло, филтри, ангренаж, накладки, дискове, течности, акумулатор, гуми и др.). Екранът „Обслужване“ показва за всяка част кога и на колко километра е сменена и кога е следващата смяна (по км или по време):
  - 🔴 просрочено
  - 🟠 наближава (под 1000 км или под 1 месец)
  - 🟢 наред

  Интервалите имат стойности по подразбиране и се настройват за всяка кола.

- **Документи със срок:** винетка (годишна, тримесечна, месечна, седмична, уикенд), гражданска отговорност, технически преглед и каско. „Валидна до“ се изчислява автоматично от датата и срока, но може да се промени ръчно. Изтичащите документи се виждат още в списъка с колите.
- **Известия преди изтичане:** 30, 7 и 1 ден преди и в деня на изтичане, в 10:00. Работят и при затворено приложение, а след рестарт на телефона се възстановяват.
- **Прикачени файлове към разход:** фактури, бележки, снимки, PDF и други – снимат се на място или се избират от телефона (или облака), а от списъка с разходи се отварят с бутона 📎. Само за Android.
- **Тъмен режим** и стандартен календар на Android за избор на дата.
- **Данните остават на телефона** в локална SQLite база. Няма сървър, регистрация или нужда от интернет.

## Екрани

|                                  Автомобили                                   |                                        Кола                                         |                                            Разходи                                             |
| :---------------------------------------------------------------------------: | :---------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/cars.png" width="240" alt="Списък с автомобили" /> |     <img src="docs/screenshots/car.png" width="240" alt="Обобщение за кола" />      |         <img src="docs/screenshots/expenses.png" width="240" alt="Списък с разходи" />         |
|                                **Обслужване**                                 |                               **Винетка / документ**                                |                                          **Известие**                                          |
|    <img src="docs/screenshots/service.png" width="240" alt="Обслужване" />    | <img src="docs/screenshots/document.png" width="240" alt="Нов разход за винетка" /> | <img src="docs/screenshots/notification.png" width="240" alt="Известие за изтичаща винетка" /> |

> Снимките са направени с демо данни.

## Стартиране

Нужни са [Node.js](https://nodejs.org/), [NativeScript CLI](https://docs.nativescript.org/setup/) и Android SDK (или Xcode за iOS).

```bash
npm install
ns run android          # на свързан телефон или емулатор
ns build android        # APK в platforms/android/app/build/outputs/apk/

npm run check           # типове, ESLint, Prettier и тестове
npm test                # само тестовете
npm run format          # форматиране с Prettier
```

При всеки push в `main` и при всеки pull request [GitHub Actions](.github/workflows/build.yml) проверява типовете, пуска ESLint, Prettier и тестовете и сглобява debug APK, който може да се изтегли от страницата на билда (раздел _Artifacts_).

Приложението е пробвано на Android. iOS ресурсите (икона, име) са подготвени, но не е пускано на iPhone.

## Издания (releases)

Готовите подписани APK файлове са на страницата [Releases](https://github.com/Nanich87/my-car/releases).

Качването на таг с версия компилира подписан release APK и го публикува като GitHub Release ([`release.yml`](.github/workflows/release.yml)):

```bash
git tag v1.0.0
git push origin v1.0.0
```

Тагът задава версията на приложението (`v1.2.3` → versionName `1.2.3`, versionCode `10203`).

Подписването използва тези secrets на хранилището (_Settings → Secrets and variables → Actions_):

| Secret                      | Стойност                            |
| --------------------------- | ----------------------------------- |
| `ANDROID_KEYSTORE_BASE64`   | файлът с ключа, `base64 -w0 my.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | парола на keystore файла            |
| `ANDROID_KEY_ALIAS`         | име (alias) на ключа                |
| `ANDROID_KEY_PASSWORD`      | парола на ключа                     |

## Структура

```
app/
  app.ts                 входна точка; пренарежда известията при промяна на данните
  app.css                стилове (вкл. тъмен режим)
  strings.ts             всички текстове на приложението (в XML: {{ t('car.total') }})
  data/
    model.ts             типове и константи (категории, документи, части за обслужване)
    logic.ts             изчисления без странични ефекти: срокове, разход на гориво, обслужване
    format.ts            форматиране за показване (1 234,56 €, 12.03.2027)
    db.ts                SQLite база: схема, миграции, транзакции
    store.ts             четене и записване на коли, разходи и интервали
    attachments.ts       прикачени файлове: снимане, избор, отваряне, чистене
    notify.ts            планиране на известията за изтичащи документи
  pages/
    cars-page.*          списък с автомобили
    car-page.*           обобщение и разходи за кола
    expense-page.*       добавяне / редакция на разход
    service-page.*       обслужване – кога какво е сменено
    car-dialog.ts        добавяне / редакция на кола
    view-attachment.ts   преглед на прикачените файлове
tests/                   тестове на logic.ts и format.ts (node --test)
App_Resources/           икони, име, Android / iOS настройки
```

## Бележки

- Данните се пазят в SQLite база `mycar.db` чрез [`@nativescript-community/sqlite`](https://github.com/nativescript-community/sqlite) и се изтриват при деинсталиране на приложението.
  - Таблиците са `cars`, `expenses`, `expense_parts` (сменените части), `attachments` (прикачени файлове) и `service_intervals`. При изтриване на кола изтриването е каскадно.
  - Самите прикачени файлове са копия в папка `attachments` на приложението. Те не влизат в архива на Android в Google Drive (до 25 MB на приложение), за да не попречат на архивирането на базата; след възстановяване от него остават само записите за тях.
  - Категорията се пази като ключ (`fuel`, `vignette`…), а сумата – в центове (`amount_cents`), за да няма грешки от закръгляне.
  - Схемата се версионира с `PRAGMA user_version`: всяка промяна е нова функция в `MIGRATIONS` в `app/data/db.ts`, изпълнена в транзакция.
  - При първо стартиране данните от по-старите версии (пазени в `ApplicationSettings`) се прехвърлят автоматично.
  - Използват се синхронните заявки на плъгина, които изискват NativeScript 9.1 или по-нов.
- Известията използват [`@nativescript/local-notifications`](https://github.com/NativeScript/plugins/tree/main/packages/local-notifications). Android може да ги забави с до около час, за да пести батерия. Версията на плъгина е фиксирана, защото кодът заобикаля грешка в него чрез вътрешен му клас.
- Менюто „⋮“ показва броя планирани известия и пуска тестово известие.

## Лиценз

[MIT](LICENSE)
