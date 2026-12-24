# Product workflow agent

A small team of AI agents that takes a product idea from analysis to test cases, shown as a pixel art lab. A manager agent plans the work, specialist agents do one step each, and nothing moves forward until you approve or skip it.

![The lab: Fred Again playing at the DJ booth while Hugel and Kofi mix chemicals, Noor dances and the cat naps on the speaker](docs/lab.png)

**Contents:** [What it does](#what-it-does) · [Try it](#try-it) · [How it works](#how-it-works) · [The lab](#the-lab) · [Teach the agents](#teach-the-agents) · [Run it](#run-it) · [For developers](#for-developers) · [What's next](#whats-next) · [Art credits](#art-credits) · [Good to know](#good-to-know)

## What it does

Moving a feature from "something is wrong in the funnel" to "ready to test" means writing an analysis, a product requirements document (PRD) and test cases, each based on the one before. This app gives each of those to its own agent and keeps you in charge of the handovers.

| Character | Role | What they do |
|---|---|---|
| **Fred Again** | Manager | Splits your request into jobs and gives each step to the right agent |
| **Hugel** | Analysis | Finds the main problem in your numbers and suggests likely causes |
| **Noor** | PRD | Turns the approved analysis into a PRD |
| **Kofi** | Test cases | Writes test cases from the approved PRD |

## Try it

You need the app open on claude.ai (see [Run it](#run-it)). You don't need any data of your own.

![The app with the sample request filled in, ready to send to the manager](docs/app.png)

1. Click **Use made-up sample data**. It fills in a request and some funnel numbers.
2. Click **Send to Fred Again**. He plans the job.
3. Go to Hugel's bench and click **Start Hugel**.
4. Read the analysis. You can edit it, or write what should change and click **Redo with this feedback**.
5. Click **Approve and send to Noor**, then do the same for the PRD and the test cases.
6. Click **Copy the whole job** to paste the finished work into your own documents.

To use your own numbers, paste one funnel step per line as `step name, users`:

```
Opened Invest tab, 42000
Viewed a fund, 23100
Started KYC, 11800
```

## How it works

```mermaid
flowchart LR
  You([Your request]) --> Fred[Fred Again plans the job]
  Fred --> Hugel[Hugel: analysis]
  Hugel --> A{You approve}
  A --> Noor[Noor: PRD]
  Noor --> B{You approve}
  B --> Kofi[Kofi: test cases]
  Kofi --> C{You approve}
  C --> Done([Job complete])
```

- **Every agent is Claude with different instructions.** An agent sees its own instructions, your request, your numbers and the steps you've approved so far.
- **The manager only plans.** The app checks the plan before showing it, and each job uses only the agents it needs.
- **The app does the maths.** It calculates the drop-off figures itself, so Claude explains the numbers but doesn't work them out.
- **Agents don't learn from past jobs.** To change how one works for good, change its instructions.

## The lab

The characters show what is happening:

- **Working:** the agent stays at their bench.
- **Waiting for you:** they raise their hands and ask you to check their work.
- **Approved:** they carry the job folder to the next bench.
- **The light on each nameplate** is blue-green for working, yellow for waiting for your review and green for approved.

With no work to do, the crew mix chemicals, drink coffee, dance and nap. Fred Again and Hugel take turns at the DJ booth, where a sign shows who is playing and which song (there is no sound). The cat sleeps, plays and chases a mouse. This is only animation and doesn't use Claude.

## Teach the agents

Click **Edit the team** in the app. No code is needed.

- **Change how an agent works:** edit **Instructions it follows**.
- **Add an agent:** give it a name, one line on what it does and its instructions. The manager uses that one line to decide when to give it work.
- **Change a character:** pick a new name, one of ten looks or your own picture.
- **Make someone a DJ:** open **DJ songs** and add one song per line.

## Run it

| Where | What works |
|---|---|
| **On [claude.ai](https://claude.ai)**, as an artifact | Everything. The owner has to share the app with you, and you use your own Claude account. |
| **From this repo** | You can look around the lab, but the agents can't run and nothing is saved. |

To look around from this repo, run this in the project folder, then open `http://localhost:8000`:

```
python3 -m http.server 8000
```

To run the agents outside claude.ai, you would need to add a small server that holds a Claude API key, plus a database. Never put an API key in these files.

## For developers

It is plain HTML, CSS and JavaScript, with nothing to install or build.

| File | What it does |
|---|---|
| `index.html` | The page and its styling |
| `logic.js` | The agents' instructions, prompts and funnel calculations |
| `lab.js` | The room, characters, cat, DJ booth and speech bubbles |
| `app.js` | Buttons, saving and calls to Claude |
| `crew/` | The character pictures and their [credits](crew/CREDITS.md) |
| `credits.js` | The artist credits shown at the bottom of the app |

| To change | Edit |
|---|---|
| The built-in agents' instructions | `BUILT_IN` in `logic.js` |
| The starting names, looks and songs | `HEROES` in `lab.js` |
| What the crew does between jobs | `DOINGS` in `lab.js` |
| What they say | `LINES` in `lab.js` |
| How often the cat does each thing | `CAT` in `lab.js` |

## What's next

This is version 1: you paste in the numbers and approve each step. These ideas for version 2 aren't built yet:

- Let the analysis agent read data directly from tools such as Amplitude and Databricks.
- Use related Confluence pages and Jira tickets when writing the PRD, and create tickets from approved test cases.
- Check a funnel every day and send an alert when it drops.

## Art credits

The characters are built from open-licensed pixel art made for the [Liberated Pixel Cup](https://lpc.opengameart.org), using parts from the [Universal LPC Spritesheet Character Generator](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator). Every artist, licence and source is listed in [crew/CREDITS.md](crew/CREDITS.md).

The pictures in `crew/` are shared under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). If you reuse them, keep the credits and use the same licence. The room, the cat and the objects are drawn by the code in `lab.js`.

## Good to know

- Claude can make mistakes. Review every step, especially anything about regulations or disclosures.
- The sample numbers are made up. Don't paste confidential company data unless you're allowed to.
- Fred Again and Hugel are a fan tribute to two DJs. This project isn't connected to or endorsed by them.
