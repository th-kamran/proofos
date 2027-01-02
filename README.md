# ProofOS

A personal accountability system. Plan the day, do the work, attach the evidence, review it at night.

A checkbox is a claim. Only submitted evidence counts as proof.

- [How a day works](#how-a-day-works)
- [The daily score](#the-daily-score)
- [Share your consistency](#share-your-consistency)
- [Run it on your computer](#run-it-on-your-computer)
- [Put it online](#put-it-online)
- [Install it on an Android phone](#install-it-on-an-android-phone)
- [Turn on the AI coach](#turn-on-the-ai-coach)
- [Plan a goal on a board](#plan-a-goal-on-a-board)
- [Sign-in with Neon Auth](#sign-in-with-neon-auth)
- [Passwords and backups](#passwords-and-backups)
- [Settings the app reads](#settings-the-app-reads)
- [For developers](#for-developers)

## How a day works

1. **Morning.** The Dashboard asks what you will finish today. One line is one task: `Solve 20 numericals 90m 19:30` sets the title, the time it takes and the start. The area, the importance and the goal are guessed from your words, and one tap changes them. The first task becomes the main one. Press **Lock the plan** when it is right. You can take that back for ten minutes, as long as nothing was started. Later additions are marked as unplanned and do not count towards the score.
2. **During the day.** The Dashboard shows the one thing to do now, the last seven days in numbers, the year as one map, and your goals. Start it, use Focus if you want nothing else on the screen, and press **Prove it** when it is finished. Proving a task also completes it. Several photos can go in at once.
3. **Night.** The review is one page of taps: what is done, what moves to tomorrow and what stopped it, how long you slept, what pulled you away. Nothing has to be written. Then the Dashboard asks about tomorrow. You have until the end of the next day to review. After that the day closes by itself, exactly as it stands.

**Less to write.** One tap plans the same as last time, or a task that was left open. Titles you used before are suggested while you type. Open any task and choose **Repeat this task** to have it planned on the weekdays you pick. In Daily Missions you can also note outcomes and fixed times for the day, if that helps you.

**Studying.** Open a finished study task and choose **Test me on this again**. It comes back as a short test from memory after 2, 7, 21 and 60 days. In Goals, add your exams by Nepali or English date, and the Dashboard counts down to the next one.

**Days off.** A day can be declared a rest day, a sick day, an exam day or a holiday, until the end of the next day. In Settings you can name weekdays that are always free. Days off are marked on the map. They neither count towards your days in a row nor end them.

**A title has to say what will be finished.** "Study physics" cannot be proved, so the app asks what will be done at the end, and suggests an answer. "Solve 20 numericals" is clear already.

Everything in the app uses one mark, the way a proof in maths ends with a solid block:

| Block | Meaning |
| --- | --- |
| Empty outline | Planned |
| Shaded with chalk | Claimed. You say you did it. Time and goal numbers are shaded too, because you enter them yourself. |
| Solid | Verified. You submitted evidence of it. |
| Solid with a frame | Verified by a public link that anyone can open |
| Struck through | Not done on a closed day |

The app always says how strong the evidence is:

- **Self-reported.** Your own record, or a link that does not open for everyone.
- **Evidence attached.** Written work, a photo or a document. Nobody has checked what it shows.
- **Independently verifiable.** A public link that opened when the app tried it. It does not prove who made it.

All days follow Nepal time, wherever you are. The Nepali date is shown next to the English one. You can turn that off in Settings.

**Quick ways around.** `Ctrl K` opens search and every action. `P` proves something, `T` adds a task, `D` logs a distraction. On an Android phone, press and hold the app icon for the same shortcuts. Choose between the greenboard, the blackboard and the whiteboard in Settings. The choice is kept per device.

## The daily score

The score is out of 100. You can change the weights in Settings, for example to raise academics before exams. A closed day keeps the score it was given, even if you change the weights later.

| Part | Standard weight |
| --- | --- |
| Priority tasks | 35 |
| Academic execution | 20 |
| Business execution | 15 |
| Evidence quality | 15 |
| Health and discipline | 10 |
| Planning accuracy | 5 |

A critical task counts 6, an important one 3 and an optional one 1, so one critical task outweighs five optional ones. A task you claim without evidence earns half. For health and discipline tasks that cannot sensibly be proved, such as hygiene, keep **My word is enough** ticked in the plan and your word earns full credit. If an area has no tasks that day, its weight moves to the others. Working longer never adds points, and short sleep costs some.

- **Victory:** the main task and every critical task have what they need, no important task is left undone, and the score is 70 or more.
- **Partial victory:** priority work reached at least 30%.
- **Missed:** anything less.

## Share your consistency

On the Dashboard, press **Share** next to the year map. Choose the year, the month or the day, a story or a post, and one of the three boards. You can add a line of your own, such as your name on Instagram.

- On a phone, **Share** opens the phone's own menu, and Instagram is in it. On a computer, save the picture and upload it.
- The picture is drawn on your device, in the size Instagram uses: 1080 by 1920 pixels for a story, 1080 by 1350 for a post.
- It only shows what is on record. A day counts towards **days in a row** when you planned it and reviewed it yourself, whatever the result was. A day that closed by itself does not count.
- The names of your tasks are left out unless you switch them on.

## Run it on your computer

You need [Node.js 24](https://nodejs.org).

```powershell
npm install
npm run dev
```

Open http://localhost:4330 and choose **Create account**.

Your records are kept in the `.data` folder on this computer. It is never uploaded to GitHub, so if you use the app this way, stop it now and then and copy that folder somewhere safe. An account made here is separate from an account on the online version.

Only one program can use `.data` at a time. Stop the app before you run one of the scripts below. They refuse to start while it is open.

## Put it online

This lets you use the app from any device. It needs two services, [Neon](https://neon.com) for the database and [Vercel](https://vercel.com) for the site. Both have a free plan.

### 1. Create the database

1. Create a project at Neon. Choose the region **AWS Asia Pacific (Singapore)**. It is the closest one to Nepal and cannot be changed later.
2. Click **Connect**, keep **Connection pooling** on, and copy the connection string. It contains the database password, so do not share it.

### 2. Create the site

1. Sign in to Vercel with the GitHub account that owns this repository.
2. Start a new project and import this repository. If it is not in the list, use **Adjust GitHub App Permissions**.
3. Before you deploy, add this environment variable:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | The connection string from Neon |

4. Click **Deploy**. The tables are created during the build.

### 3. Create your account

Open the address Vercel shows and choose **Create account**. Save the password in a password manager. To be able to reset a forgotten password by email, set up [Neon Auth](#sign-in-with-neon-auth) as well.

Every push to the `main` branch now updates the site.

### Without GitHub

You can also publish straight from this folder with Vercel's command line tool, after `vercel login`. These commands create the project, add a free database in Singapore and publish:

```powershell
vercel link
vercel integration add neon --plan free_v3 -m region=sin1 -m auth=false -e production --no-env-pull
vercel deploy --prod
```

To publish a new version, run the last command again. Pushing to GitHub does not update a site published this way. `.vercelignore` keeps your local records out of the upload, so leave that file in place.

### Who can sign up

Anyone who has the address can create an account. Everyone sees only their own records, but all accounts share the same database space.

To decide who gets in, make up a long code and add it to Vercel as `SIGNUP_CODE`, then redeploy. New accounts then need the code, and accounts that exist keep working. If you share the code with nobody, sign-up is closed.

### Good to know

- The site runs in Singapore, next to the database. That is set in `vercel.json`. If you pick another Neon region, change it to match, or every page gets slow.
- Neon's free plan holds 1 GB per project. Phone photos are shrunk to roughly half a megabyte, so that is well over a thousand of them. When it is full, new records cannot be saved, but nothing is deleted.
- The free database sleeps after five minutes without use. The first page after a break takes a little longer.
- If the build says `DATABASE_URL is not set`, add the variable in Vercel under Settings, Environment Variables, then redeploy.
- If Vercel blocks a deployment because of the commit author, it is connected to a different GitHub account from the one that made the commit.

Plan limits change. These were checked in January 2027.

## Install it on an Android phone

1. Open your ProofOS address in Chrome and sign in.
2. Open the menu with the three dots and tap **Add to Home screen**, then **Install**.

It opens in its own window like any other app. It needs an internet connection.

## Turn on the AI coach

The patterns on the coach page are calculated without AI and always work. Written reviews and answers to your own questions use the Claude API.

Before you turn it on:

- Usage is billed to your Claude Console account. The app allows 15 uses in 24 hours, for all accounts together.
- When you press a coach button, the records of that period are sent to Anthropic: tasks, notes, reviews, sleep, distractions, days off, your active goals and exams, and the description and first 400 characters of evidence. Photos, files and goal boards are never sent.
- The standard model, Claude Opus 5.6, needs 30-day data retention at Anthropic. If it declines a request, another Claude model answers instead.

**Online:** create a key at https://platform.claude.com. In Vercel, open Settings, Environment Variables, add it as `ANTHROPIC_API_KEY`, then redeploy.

**On your computer:** sign in once in a terminal.

```
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

Then create a file named `.env.local` in this folder with one of these lines, and restart the app:

```
ANTHROPIC_PROFILE=default
ANTHROPIC_API_KEY=your-key
```

The first line uses the sign-in, the second a key.

## Plan a goal on a board

In Goals, open a goal and choose **Plan it on a board**. The board is the open-source [Excalidraw](https://excalidraw.com) editor: shapes, arrows, text, drawing, pictures, libraries, and diagrams from Mermaid text. It starts with the goal and its steps already drawn.

- It saves by itself, and says so when it cannot.
- **Add a step** adds a smaller goal under this one and draws it on the board.
- If you change the board on two devices, the changes are merged when you save or come back to it.
- The menu can save the board as a PNG or SVG picture.
- A board holds up to 4 MB of drawing and 60 pictures.

A board is a plan, so it never counts as evidence.

## Sign-in with Neon Auth

Without it, the app keeps passwords itself, and a forgotten one can only be replaced with a script. With [Neon Auth](https://neon.com/docs/auth/overview), Neon keeps the accounts and the passwords, and a code by email lets you choose a new one. It is free for a project of this size.

1. In the [Neon console](https://console.neon.tech), open a project in Singapore and turn on **Auth**. It can be the project with your records or one of its own.
2. Under **Domains**, add the address of your site, for example `https://your-app.vercel.app`. Turn off localhost.
3. For email and password, choose verification by **code**, not by link. Leave "require verification" off.
4. Copy the **Auth URL** and add it to Vercel as `NEON_AUTH_BASE_URL`, then redeploy.

How it fits together:

- An account from before keeps working. The next time you sign in, its password moves to Neon Auth and is deleted from the app's database. Your records stay where they are.
- A Neon Auth account alone opens nothing. The app keeps its own list of accounts, and a `SIGNUP_CODE` still decides who can join it.
- The app keeps you signed in for 30 days by itself. If Neon Auth is down, you stay signed in, and only signing in has to wait.
- Codes work for 5 minutes. They come from `auth@mail.myneon.app`, so look in the spam folder too. For many users, set up your own sender in Neon.
- Confirm your email once in Settings. Then you know that the codes really reach you.

## Passwords and backups

**Forgotten password.** With Neon Auth, choose **Forgot your password?** on the sign-in page. Without it, this prints a temporary password and signs out every device:

```powershell
npm run reset-password -- you@example.com
```

For the online version, give the terminal the connection string from Neon first. If you created the database through Vercel, it is there under Storage, **Open in Neon**, **Connect**.

```powershell
$env:DATABASE_URL = "paste the connection string here"
npm run reset-password -- you@example.com
Remove-Item Env:DATABASE_URL
```

**Your own copy.** Settings, **Download my records** gives you every goal, plan, task, review, distraction, evidence record and board in one JSON file. Photos and documents are listed in it but not included. Download it now and then: on the free plan, Neon can only go back six hours.

## Settings the app reads

On your computer, put these in `.env.local`. Copy `.env.example` to start. Git ignores the file, so keys never reach GitHub. Online, set them in Vercel.

| Name | When you need it | What it does |
| --- | --- | --- |
| `DATABASE_URL` | Online | Postgres connection string. Without it, records are kept in `.data`. |
| `SIGNUP_CODE` | To limit who can join | Every new account needs this code. Without it, anyone who has the address can create one. |
| `NEON_AUTH_BASE_URL` | Reset by email | The Auth URL of your Neon project. Without it, the app keeps the passwords itself. |
| `ANTHROPIC_API_KEY` | AI coach | Claude API key. |
| `ANTHROPIC_PROFILE` | AI coach on your computer | Uses the `ant auth login` sign-in instead of a key. |
| `COACH_MODEL` | Never | Another Claude model for the coach. The standard is `claude-opus-5-6`. |
| `PROOFOS_DATA` | Never | Another folder for the local database. |

## For developers

Next.js, React, TypeScript, Tailwind CSS, Base UI and Postgres. Without `DATABASE_URL`, development uses an embedded Postgres (PGlite).

```powershell
npm test            # the rules, in a few seconds
npm run test:e2e    # builds the app and uses it in Microsoft Edge, as a computer and as a phone
npm run smoke -- https://your-app.vercel.app    # checks a running site from the outside
npm run typecheck
npm run migrate
```

`npm test` uses throwaway databases in memory and never touches `DATABASE_URL`. To run the database tests on a real server, set `TEST_DATABASE_URL` to an empty database that has the migrations applied. The browser tests use a database in memory and a stand-in for Neon Auth on this computer. They also check every page for accessibility problems on all three boards.

| Folder | Contents |
| --- | --- |
| `app` | Pages, server actions (`actions.ts`) and the routes for files, boards and the download |
| `components` | `ui.tsx` has the block and everything built from it, `planner.tsx` the line that becomes a task, `day.tsx` the tasks of a day, `prove.tsx` the proof flow, `year.tsx` the year map, `share.tsx` the pictures for sharing, `shell.tsx` the frame and the search menu |
| `lib` | The rules. `ops.ts` makes the changes to a record, `plan.ts` everything that makes planning quick, `study.ts` exams and tests from memory, `words.ts` reads a task title, `queries.ts` reads records, `score.ts` scores a day, `insights.ts` finds patterns, `consistency.ts` counts days in a row, `picture.ts` draws the shared pictures, `coach.ts` talks to Claude, `auth.ts` handles accounts and sessions, `neon.ts` talks to Neon Auth |
| `migrations` | The database schema as numbered SQL files. To change it, add a new file and leave the old ones alone |
| `scripts` | Migrations, password reset, the smoke check and the board's fonts |
| `tests` | Scoring, daily work, accounts, Neon Auth and boards |
| `e2e` | Browser tests |

The main tables are `users`, `sessions`, `goals`, `days`, `tasks`, `routines`, `revisits`, `exams`, `time_entries`, `evidence`, `files`, `distractions`, `coach_reports` and `goal_plans`. Every row belongs to one user, and every query is limited to the person who is signed in. Passwords are kept by Neon Auth, or without it as scrypt hashes. Sign-in attempts are limited, and uploaded files are only served to their owner.
