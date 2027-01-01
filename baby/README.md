# Our baby plan

A phone-sized web app for two parents to prepare for a baby together. No
dependencies and no build step: one HTML file, a manifest, a service worker and
icons. It lives in this folder and is served by GitHub Pages at
`https://<your-user>.github.io/app/baby/`, next to Investor Management, which it
does not touch.

## What it does

- **Today**: the current week of pregnancy, days to go, this week's five jobs,
  the next visit and list progress, plus "Your baby this week": a drawing of
  the baby beside a fruit or vegetable of about the same size, average length
  and weight, two things that are developing (with the dates later milestones
  are expected, worked out from the due date) and one way a partner can help.
  The drawings are original SVG illustrations generated in `index.html`
  (`babySvg`, `fruitSvg`); there are no image files.
- **Weeks**: five practical jobs a week for weeks 11 to 40, each with the guide
  for that week. You can add your own jobs to any week.
- **Key dates** (on Today): the usual windows for screenings, the anatomy
  ultrasound, the glucose test, Tdap and the group B strep test, plus term
  dates, all worked out from the due date.
- **Shopping list** (Lists → Shopping): about 140 things to buy from birth to
  12 months, in four stages of three months, each with a suggested quantity.
  Tap + when you buy or receive one; the app shows how many you have and how
  many are still to buy, per item and per stage. You can change any quantity,
  skip an item, add your own, and copy the to-buy list as text for a registry.
  The recommendations are written for a baby born in July in a warm climate;
  each stage shows its months, worked out from the due date or birth date.
- **Lists**: hospital bag, safety (car seat, safe sleep, home, warning signs),
  money and paperwork with deadlines, and a shared shortlist of baby names
  where each of you marks favourites. You can add your own items to any list.
- **Visits**: each appointment with its date, questions and results. Picking
  the date suggests questions for that week of the pregnancy. A visit can be
  shared as text in English or Portuguese and added to the phone's calendar
  (`.ics` file).
- **Baby**, before the birth: from week 28, a kick counter (time to 10
  movements) and a contraction timer.
- **Baby**, after you tap "Baby's here": a log of feeds, sleep and diapers, a
  growth log, the well-child checkup dates for the first year, and a short
  guide for each of the first 12 weeks and months 4 to 6.
- **Settings**: due date, baby's name, birth date, your name on this phone
  (shown next to what you tick or log), backup export and import.

The guide, the key dates, the checkup dates and the suggested questions are
general information, not medical advice. The paperwork list is not legal, tax
or insurance advice. Your provider's and your plan's instructions come first.

## Where the data lives

Everything is saved on the phone (localStorage) and the app opens offline after
the first visit. Nothing personal is in this repository: the code is public,
your entries are not.

With sync turned on, the whole plan is also kept as one row in your own
Supabase project, readable only after signing in.

## Sync between two phones (Supabase, free plan)

Tap the pill at the top ("This phone only") to open the sync screen.

1. In your Supabase project (the one Investor Management uses works), open
   **SQL Editor**, paste the script shown under **First time: set up the
   database** (also in `index.html`, `SETUP_SQL`) and run it. It creates the
   table `babyplan_state` with row-level security: each user reads and writes
   only their own row.
2. In **Project Settings → API**, copy the **Project URL** and the public key
   (**anon** / **publishable**) into the app. Never use the `service_role` or
   `secret` key.
3. Enter an email and a password that both of you will use, and tap **Create
   account** once. If new sign-ups are turned off in the project, add the user
   under **Authentication → Users** instead, then tap **Sign in**.
4. On the second phone: on the first phone tap **Copy setup code** and send it
   over, paste it under **Have a setup code from the other phone?**, then sign
   in with the same email and password.

Both phones use one shared account, so use an account made for this app, not
the one that holds your Investor Management data.

Unlike Investor Management, this app never asks you to choose between the
phone and the cloud. Every record carries the time it was last changed, and a
sync keeps the newest version of each record, so ticks, visits and log entries
made on two phones at the same time are all kept. The name set under "Your
name on this phone" stays on that phone; it is only attached to the records
that phone creates. The app syncs after each
change, when it comes back to the front, when the network returns, and every
20 seconds while open. The baby log keeps the last 60 days, kick sessions 120
days and contractions 14 days.

## Install on an iPhone

Open the address in Safari, tap **Share**, then **Add to Home Screen**. The app
then opens full screen with its own icon. An app added to the Home Screen keeps
its own data, separate from Safari, so sign in to sync there too.

## Updating

Edit `index.html`. If you add files, list them in `ASSETS` in `sw.js` and raise
the cache name (`babyplan-v1`).
