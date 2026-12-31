---
title: How to switch from Fitbod to Kedge and keep your history
seo_title: How to export Fitbod workout history and move it to Kedge
description: Export your Fitbod workout history as a CSV file and import it into Kedge. What carries over, what doesn't, and how Kedge sets your starting weights.
card: "Export from Fitbod, import into Kedge, and keep every set you've logged."
question: How do I export my Fitbod workout history?
crumb: Switch from Fitbod
date: 2026-12-28
researched: 2026-12-28
checked: 2026-12-31
status: live
related: /compare/kedge-vs-fitbod/, switch-workout-apps, switch-from-hevy, /tools/one-rep-max/
sources:
  - Fitbod on the US App Store, checked Dec 28, 2026 | https://apps.apple.com/us/app/fitbod-gym-fitness-planner/id1041517543
  - Fitbod Help Center, feature overview (Apple Health sync), checked Dec 28, 2026 | https://help.fitbod.me/hc/en-us/sections/360012732693-App-Features
  - Fitbod to Hevy converter, open-source notes on Fitbod's export file, checked Dec 28, 2026 | https://github.com/sinan92/fitbod-to-hevy-converter
---
You can bring your Fitbod history to Kedge: export your workouts from Fitbod as a CSV file, then import it in Kedge under Settings › Your data › Import workout history. Your sets, reps, weights and warm-ups come with you, and Kedge can use your last 8 weeks to set the weights in your new plan.

**Heads up:** Kedge reads Fitbod files starting with the first app update after launch. Until then, export your file now and keep it; the steps below won't change.

## Step 1: Export your workouts from Fitbod

On iPhone, the export is in the Log tab's settings:

1. Open Fitbod and tap **Log**.
2. Tap **Settings** (the gear), then scroll down to **Export Workout Data**.
3. Save the CSV file to the Files app or iCloud Drive.

Fitbod's [help center](https://help.fitbod.me/hc/en-us/sections/360012732693-App-Features) doesn't document the export, so these steps come from people who've used it, and the menu name may differ a little in your version. If you don't see the option, for example on Android, ask Fitbod support for a CSV of your workout history. Keep one untouched copy of the file.

## Step 2: Import it into Kedge

1. In Kedge, open **Settings › Your data › Import workout history**.
2. Tap **Choose the file** and pick the Fitbod export.
3. Kedge shows how many workouts and sets it found, and the dates they cover.
4. Leave **Set my plan's weights from my last 8 weeks** on if you want your plan to start from where you are now.
5. Tap **Import**.

Importing works during the free trial too, so you can bring your history over before you decide.

## What comes over, and what doesn't

**Comes over:**
- Every set with reps, with its weight and date. Fitbod doesn't name workouts, so Kedge groups sets less than 3 hours apart into one workout.
- Warm-up sets, kept separate so they don't count as working sets.
- Pounds or kilograms. Fitbod's file says which it used, and Kedge converts to your unit.

**Doesn't come over:**
- Cardio and timed sets, like a run or a plank. Kedge only reads sets with reps.
- Notes, and Fitbod's muscle recovery percentages.

Dumbbell weights come over as the weight in each hand, the way you logged them. Exercises Kedge knows are matched to its own; anything else is kept under Fitbod's name, so the history is still there. Import the same file twice and nothing doubles.

## How your history sets your new plan

With the switch on, Kedge looks at your working sets from the last 8 weeks, works out an estimated one-rep max for each lift, and starts your plan from those. Sets of more than 12 reps and warm-ups are left out, since they say less about your strength. You can do the same math yourself with the [one-rep max calculator](/tools/one-rep-max/).

If you haven't trained in the last 8 weeks, your weights stay as they are and your history is still saved. Coming back after time off? [Here's how much to take off](/guides/back-to-lifting-after-a-break/).

## Should you cancel Fitbod first?

Export first, then decide. If you pay for Fitbod through the App Store and want to stop, cancel it in your Apple ID subscriptions. If you bought it on Fitbod's website, cancel it there.

## Why people switch

[Fitbod](https://apps.apple.com/us/app/fitbod-gym-fitness-planner/id1041517543) is a good workout generator. People who move to Kedge usually want one coach for the whole week: a plan that changes after a bad night or a missed day, food logging, and form checks on their own video. See the full [Kedge vs Fitbod comparison](/compare/kedge-vs-fitbod/), or the [guide to switching from any app](/guides/switch-workout-apps/).
