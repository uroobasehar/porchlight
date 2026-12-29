# Porchlight

A location sharing app for family and friends, built with Expo (React Native) and Supabase.

Your circle is a street. Everyone has a house and a front door in their own colour. When the porch lamp is on, their location is live. When it's dim, you're seeing where they were a while ago. When it's dark, they've paused or their phone is out of reach. The sky follows the time of day.

"Porchlight" is a working name. To rename the app, change `name`, `slug` and `scheme` in `app.config.ts`, then search the project for `Porchlight` and `porchlight://`.

## Install it on an Android phone

Every push to `main` builds an APK on GitHub and tests it on an emulator, with two real accounts on the real server. If that works, it goes on the [Releases page](../../releases/tag/test-build). Open `porchlight.apk` on the phone and allow the install when Android asks.

The APK is signed with a shared test key. That's fine for people you know. Google Play needs your own key, which `npx eas-cli@latest build --profile production` makes for you.

## What it does

- **Map and status.** At Home since 3:40, walking, on the road at 42 km/h, last seen 35 min ago, battery level, and a short message from the person. The map is OpenStreetMap, through OpenFreeMap. It's free and needs no key.
- **Buzz.** One-tap messages that make phones buzz: "Come home", "Call me", or your own. Send one to a person or the whole circle, and answer with one tap.
- **Circles.** Be in up to 20, each with its own picture, people, places and privacy. Owner, admin and member roles.
- **Invites.** An 8-character code, a link and a QR code. Codes last 3 days, work for 10 people, and can be cancelled. People see who is in the circle before they join.
- **Checkpoints.** Drop a point on your way, by searching, dragging the map or pressing and holding it. When you drive past, the circle gets a notification. Once, or every time.
- **Trips.** Say where you're heading. The circle sees how far you have to go and hears when you're nearly there and when you arrive. You can also have them told if you're late, stop for 15 minutes, or your phone goes quiet for 20.
- **Places.** Save Home or School, with alerts for arriving and leaving.
- **Drives.** Distance, time and top speed for each drive, and a weekly summary for each person. Optional speed alerts.
- **SOS.** Press and hold to alert a circle and share your exact spot, even if you had paused. It does not contact the emergency services.
- **Privacy per circle.** Exact spot, a rough area about 2 km wide, or paused for an hour, until morning, or until you turn it back on.

## Signing in

**Email and password** works now. New accounts go through the `signup` function in `supabase/functions`, which doesn't send a confirmation email, because Supabase's built-in sender only delivers to your own team. This has two effects:

- Nobody checks that people own the address they type. If the real owner later signs in with Google, the database locks out whoever made the account and pauses its sharing (`owner_proved_email` in the migration).
- There is no "forgot password" yet. That needs a mail service: see [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

**Google** needs two things only you can set up. The button starts working as soon as they're done, with no new build.

1. In [Google Cloud](https://console.cloud.google.com/auth/clients), create an OAuth client of type **Web application**. Add this redirect address:
   `https://tdfbwosfbvqmhokrgkhc.supabase.co/auth/v1/callback`
2. In Supabase, open **Authentication > Sign In / Providers > Google**, switch it on, and paste the client ID and secret. Then open **Authentication > URL Configuration** and add `porchlight://auth` to the redirect addresses.

While your Google app is in testing mode, only the test users you list can sign in. Publish it to let everyone in.

## How checkpoints work

A phone reports its position every so often, not all the time. On a fast road it can travel a long way between two reports. So the server draws a line from the last position to the new one, and a checkpoint counts as passed when that line goes within about 200 metres of it.

During a trip, or while a one-time checkpoint is waiting, the phone uses GPS and reports about every 10 seconds. That uses more battery. It goes back to normal the next time the app is opened after the trip.

The late, stopped and quiet alerts are checked once a minute by the database itself (`check_journeys`), so they work even if the phone is off or lost. Someone sharing a rough area, or paused, sends no checkpoint alerts.

## Notifications

They work without any setup, as long as someone allows location "all the time":

- With the app open, a banner and a buzz appear at once.
- With it closed, the app checks for news each time it reports its location, about once a minute, and shows a normal notification. A phone that is asleep or saving battery can take longer.

For instant alerts, add push. It needs a free Firebase project and an Expo account:

1. Run `npx eas-cli@latest init` and set the id it prints as the repository variable `EAS_PROJECT_ID`.
2. Follow [Expo's push guide](https://docs.expo.dev/push-notifications/push-notifications-setup/) to connect Firebase, and set `GOOGLE_SERVICES_JSON` to the path of its `google-services.json` when you build.

The server side is already running: the database calls the `push` function for each event.

An SOS can't override an iPhone's silent switch. That needs a "critical alerts" entitlement, which Apple grants on request.

## Work on it

You need Node 22 or newer.

```bash
npm install
cp .env.example .env
npm run web      # in a browser, with a drawn map
npm run demo     # in the Expo Go app: the demo and most screens, without the real map or background location
npm run android  # a real build, with Android Studio installed
```

For iPhones, use `npx eas-cli@latest build --profile development --platform ios`. That needs a paid Apple Developer account.

| Folder | What's there |
| --- | --- |
| `src/app` | One file per screen |
| `src/components` | Shared pieces. `Street.tsx` draws the houses, `NativeMap.tsx` is the real map, `DrawnMap.tsx` the browser preview |
| `src/lib/backend` | `supabase.ts` is the real server, `demo.ts` the invented family |
| `src/lib/location-task.ts` | Background location |
| `src/lib/alerts.ts` | Turns new events into banners and notifications |
| `src/lib/theme.ts` | Colours, doors, emoji and skies |
| `supabase` | Database, access rules, rule tests, and the `signup` and `push` functions |
| `scripts` | `smoke-test.py` and `friend.mjs` are the emulator test |

```bash
npm run typecheck
npm run lint
npm run test:db   # checks the access rules on a local Postgres
```

To move to another Supabase project, run `npx supabase db push` and `npx supabase functions deploy` against it. It uses the `pg_cron` and `pg_net` extensions. Then change the address in the third migration file, `.env.example` and the workflow.

## How privacy is enforced

The rules live in the database, not only in the screens.

- Only the latest position is stored. Drives are saved as a summary, without the route.
- Each circle gets its own copy, already blurred or blank to match what the person chose there. A changed app can't ask for more.
- Pausing wipes the shared position at once. The circle is told that you paused.
- Nobody can be added without joining, and everyone can see who else is in the circle.
- If someone sets an alert on you, you can see it and cancel it.
- Removed people lose access at once. Activity and drives are deleted after 30 days.
- People can delete their account from inside the app.

Two things to know. The phone keeps sending its position while you're paused, and the server throws it away. And whoever runs the Supabase project can read its database, so say so in your privacy policy.

The Supabase address and the key that starts with `sb_publishable_` are meant to be public. Never commit a key that starts with `sb_secret_`.

## Before you publish

- Write a privacy policy. Both stores require one.
- Google Play reviews background location by hand and asks for a short video of the feature. The "Turn on your light" page has the wording they look for.
- Get legal advice if children will use it. Many countries have rules on collecting their data.
- Test on real phones for a few days. Some Android brands stop background apps to save battery, and people may need to turn that off for this app.
- Supabase pauses free projects that go unused for a while. Check its current limits before you rely on it.

## Known limits

- iPhones report when they move, so a still phone's lamp dims after 15 minutes even though the person hasn't gone anywhere. Change `LIVE_FOR` in `src/lib/describe.ts` to adjust it.
- If someone force-quits the app, their location may stop until they open it again.
- If the phone has no signal, updates are dropped, not queued.
- A checkpoint near a crossing or a parallel road can go off for someone on the other road.
- Drive distances are straight lines between reports, so they come out a little short.
- `porchlight://` links only work for people who have the app, and many chat apps won't make them tappable. The code always works.
