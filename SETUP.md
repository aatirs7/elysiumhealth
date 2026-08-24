# Manual setup

Everything here needs a human. Interactive sign in, 2FA, or a browser. The rest
of the project is provisioned and verified already, see `HANDOFF.md`.

Run commands from `elysiumhealth/app` unless stated. In a Claude Code session
you can prefix any of these with `!` to run them inline.

---

## 1. Apple, TestFlight and push notifications

These are one sitting. The same Apple sign in unlocks the build certificate,
the provisioning profile, and the APNs push key.

**Prerequisite:** an active Apple Developer Program membership, 99 USD a year,
on the Apple ID you sign in with. You already ship ElysiumVault, so this is
almost certainly done. Confirm at https://developer.apple.com/account that the
membership is not expired.

### 1a. Create the app record in App Store Connect

TestFlight needs an app record before anything can be submitted to it.

1. Go to https://appstoreconnect.apple.com/apps and press the plus, New App.
2. Platform iOS. Name: `ElysiumHealth`. Primary language: English (U.S.).
3. Bundle ID: pick `com.elysiumventures.health` from the dropdown. If it is not
   listed, skip to step 1b first and come back. The build command registers the
   identifier for you.
4. SKU: `elysiumhealth`. Any unique string, it is never shown to anyone.
5. User Access: Full Access.

Then copy the app's Apple ID, the numeric one shown under App Information, and
put it in `app/eas.json` under `submit.production.ios.ascAppId`. For reference,
ElysiumVault's is `6799794926`. Yours will be a different number.

### 1b. Build, which generates every credential

    cd app
    npm run build:dev

This prompts for Apple sign in and 2FA. Answer yes when it offers to:

- register the bundle identifier `com.elysiumventures.health`
- generate a Distribution Certificate
- generate a Provisioning Profile
- **generate a Push Notifications Key.** Say yes. This is the APNs key, and it
  is the only thing standing between the app and working push. Apple allows two
  such keys per account, so if it says the limit is reached, reuse the existing
  one rather than revoking anything, since revoking breaks other apps.

That produces a development client you can install on your phone. It is the
build to use day to day, because haptics, notifications and pager physics all
behave differently in the simulator.

### 1c. First TestFlight build

    npm run build:prod
    npm run submit

`submit` uploads to App Store Connect. Processing takes five to fifteen minutes,
then the build shows up in TestFlight. Add yourself as an internal tester and it
installs through the TestFlight app. Internal testing needs no Apple review.

### Verify push actually works

Once 1b has run, confirm the key exists:

    eas credentials --platform ios

Look for a Push Key entry. If it is there, push is ready end to end: the key is
on EAS, the background mode is in `app.json`, and `/api/push/register` is live.

---

## 2. Vercel preview environment variables

Optional. Only matters if you ever want preview deploys. Production and
development are already set, which is everything TestFlight needs.

Vercel CLI 54.9.1 has a bug where it rejects the exact command it recommends, so
do this in the browser:

1. https://vercel.com/aatir-siddiquis-projects/elysiumhealth/settings/environment-variables
2. Add `DATABASE_URL`, `CRON_SECRET`, `CLERK_SECRET_KEY` and `ENCRYPTION_KEY`,
   each scoped to Preview only. Copy the values from `backend/.env.local`.

---

## 3. Google Health API

Not needed yet. Nothing in the current build depends on it and every metric has
manual entry. Do this before the biometrics sync step.

The legacy Fitbit Web API is decommissioned in September 2026, so all of this is
against the Google Health API from the start. Do not build on Fitbit OAuth.

1. **Migrate the Fitbit account to a personal Google account.** Google Workspace
   accounts are not supported, so it has to be a personal one. Do this first,
   because everything below depends on it.
2. Create a project at https://console.cloud.google.com. Name it
   `elysiumhealth`.
3. Enable the Google Health API for that project.
4. OAuth consent screen: External, and leave it in **Testing** mode. Add the
   personal Google account from step 1 as a test user. Do not submit for
   verification. The restricted scope cap is 100 users, which for a single user
   app means verification is pure overhead.
5. Create an OAuth 2.0 Client ID, type iOS, bundle ID
   `com.elysiumventures.health`.
6. Request exactly these scopes, read only, nothing more:
   - `googlehealth.activity_and_fitness.readonly`
   - `googlehealth.sleep.readonly`
   - `googlehealth.health_metrics.readonly`
   - `googlehealth.body_measurements.readonly`
7. Put the client id in `backend/.env.local` as `GOOGLE_HEALTH_CLIENT_ID` and
   mirror it into Vercel production.

Existing Fitbit OAuth tokens do not transfer, so this is a fresh consent flow.

---

## 4. Optional, only when you want AI generated workouts

Add an Anthropic API key to `backend/.env.local` as `ANTHROPIC_API_KEY` and
mirror it into Vercel production. Nothing needs it until that step.
