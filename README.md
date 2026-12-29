# Porchlight

A location sharing app for family and friends, built with Expo (React Native) and Supabase.

Everyone in a circle is shown as a front door. When the porch lamp is on, their location is live. When it's dim, you're seeing where they were a while ago. When it's dark, they've paused or their phone is out of reach.

"Porchlight" is a working name. To rename the app, change `name`, `slug` and `scheme` in `app.config.ts`, then search the project for `Porchlight` and `porchlight://`.

## What it does

- **Map and status.** At Home since 3:40, walking, on the road at 42 km/h, last seen 35 min ago, battery level, and a short message from the person.
- **Quick actions.** Call, text, WhatsApp, directions, ask to check in, and a one-time alert when someone next arrives or leaves.
- **Circles.** Create as many as you like, with owner, admin and member roles.
- **Invites.** An 8-letter code, a link and a QR code. Codes last 3 days, work for 10 people, and can be cancelled. People see who is in the circle before they join.
- **Places.** Save Home or School, with alerts for arriving and leaving.
- **Check-ins and activity.** One tap to say you're safe or on your way.
- **SOS.** Press and hold to alert a circle and share your exact spot, even if you had paused. It does not contact the emergency services.
- **Privacy per circle.** Exact spot, a rough area about 2 km wide, or paused for an hour, until morning, or until you turn it back on.

## Install it on an Android phone

Every push to `main` builds an APK on GitHub, opens it on an emulator to check that it works, and puts it on the [Releases page](../../releases/tag/test-build). Open `porchlight.apk` on the phone and allow the install when Android asks.

With nothing set up, that APK opens the demo family. To make it a real app, follow "Make it real" below, then add these under **Settings > Secrets and variables > Actions** in this repository and run the build again:

- Secrets: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `GOOGLE_MAPS_ANDROID_KEY`
- Variables: `EAS_PROJECT_ID`, and `EXPO_PUBLIC_INVITE_URL` if you use invite links

The APK is signed with a shared test key. That's fine for trying it out with people you know, but Google Play needs your own key, which `npx eas-cli@latest build --profile production` makes for you.

## Try it on a computer

You need Node 22 or newer.

```bash
npm install
npm run demo     # scan the QR code with the Expo Go app
npm run web      # or open it in a browser, with a drawn map
```

Tap **Look around with a demo family**. No accounts or keys are needed. If Expo Go says it doesn't support this SDK version, use a development build (step 2 below).

## Make it real

### 1. Connect a server

1. Create a **new** project at [supabase.com](https://supabase.com).
2. Set up the database:
   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```
   Or paste `supabase/migrations/20260101000000_init.sql` into the SQL Editor and run it.
3. The app signs people in with a code sent by email. In **Authentication > Email Templates**, change both **Confirm signup** and **Magic link** to include the code:
   ```html
   <p>Your Porchlight code is <strong>{{ .Token }}</strong></p>
   ```
4. Copy `.env.example` to `.env` and fill in the two Supabase values from the **Connect** button.

Supabase's built-in email sender is only for trying things out. It won't email people outside your Supabase team, so set up [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) before you invite anyone.

### 2. Put it on phones

Expo Go can't share location in the background, so real use needs your own build.

```bash
npx eas-cli@latest init                                # prints a project id: put it in .env as EAS_PROJECT_ID
npx eas-cli@latest env:push development --path .env    # copies .env to the build service
npx eas-cli@latest build --profile development
npm start
```

- **Android** needs a Google Maps key to show a real map. Turn on "Maps SDK for Android" in Google Cloud, create a key, and set `GOOGLE_MAPS_ANDROID_KEY`.
- **iPhone** uses Apple Maps with no key. Building for a real iPhone needs a paid Apple Developer account.
- The app id is `com.uroobasehar.porchlight`. To use another, set `APP_ID` before anyone installs the app, because phones treat a new id as a different app.

### 3. Turn on notifications

1. Set up push credentials with [Expo's guide](https://docs.expo.dev/push-notifications/push-notifications-setup/). Android needs a free Firebase project. Set `GOOGLE_SERVICES_JSON` to the path of its `google-services.json`. For cloud builds, upload that file with `npx eas-cli@latest env:create --type file`.
2. Deploy the sender:
   ```bash
   npx supabase functions deploy push
   ```
3. In the Supabase dashboard, open **Integrations > Database Webhooks** and create one:
   - Table `events`, event **Insert**
   - Type **Supabase Edge Function**, function `push`, method POST
   - Add a header named `apikey` with a secret key from **Settings > API Keys** (it starts with `sb_secret_`)

Never put the secret key in the app or in `.env`.

An SOS can get through Focus modes that allow time-sensitive alerts. It can't override an iPhone's silent switch. That needs a "critical alerts" entitlement, which Apple grants on request.

### 4. Invite links (optional)

Codes, QR codes and `porchlight://` links work right away for people who have the app. Many chat apps won't make a `porchlight://` address tappable. For links that open anywhere, host a page on your own domain, set `EXPO_PUBLIC_INVITE_URL`, and add the two small files described in [Expo's linking guide](https://docs.expo.dev/linking/overview/).

## How privacy is enforced

The rules live in the database, not only in the screens.

- Only the latest position is stored. There is no trail.
- Each circle gets its own copy, already blurred or blank to match what the person chose there. A changed app can't ask for more.
- Pausing wipes the shared position at once. The circle is told that you paused.
- Nobody can be added without joining, and everyone can see who else is in the circle.
- If someone sets an alert on you, you can see it and cancel it.
- Removed people lose access at once. Activity is deleted after 30 days.
- People can delete their account from inside the app.

Two things to know. The phone keeps sending its position while you're paused, and the server throws it away. And whoever runs the Supabase project can read its database, so say so in your privacy policy.

## Before you publish

- Write a privacy policy. Both stores require one.
- Google Play reviews background location by hand and asks for a short video of the feature. The "Turn on your light" page has the wording they look for.
- Get legal advice if children will use it. Many countries have rules on collecting their data.
- Test on real phones for a few days. Some Android brands stop background apps to save battery, and people may need to turn that off for this app.

## Known limits

- iPhones report when they move, so a still phone's lamp dims after 15 minutes even though the person hasn't gone anywhere. Change `LIVE_FOR` in `src/lib/describe.ts` to adjust it.
- If someone force-quits the app, their location may stop until they open it again.
- If the phone has no signal, updates are dropped, not queued.

## Find your way around

| Folder | What's there |
| --- | --- |
| `src/app` | One file per screen |
| `src/components` | Shared pieces. `LiveMap.tsx` is for phones, `DrawnMap.tsx` for the browser preview and for the demo without a map key |
| `src/lib/backend` | `supabase.ts` is the real server, `demo.ts` the invented family |
| `src/lib/location-task.ts` | Background location |
| `src/lib/describe.ts` | Turns a position into "At Home since 3:40" |
| `supabase` | Database, access rules, rule tests and the push sender |

```bash
npm run typecheck
npm run lint
npm run test:db   # checks the access rules on a local Postgres
```
