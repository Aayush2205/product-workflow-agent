# Product workflow agent

A pixel art lab where a small team of AI agents takes a product idea from analysis to test cases. You stay in charge: nothing moves to the next agent until you approve or skip the step.

![The lab: Fred Again playing at the DJ booth while Hugel and Kofi mix chemicals, Noor dances and the cat naps on the speaker](docs/lab.png)

## What it does

You describe what you need, such as "find where new investors drop off, write a PRD for the fix, then write its test cases". The manager splits that into jobs, and each specialist does one step.

| Character | Job |
|---|---|
| **Fred Again**, Manager | Splits your request into jobs and gives each step to the right person |
| **Hugel**, Analysis | Finds the main problem in your numbers and suggests likely causes |
| **Noor**, PRD | Turns the approved analysis into a product requirements document |
| **Kofi**, Test cases | Writes test cases from the approved PRD |

You can rename the crew, use your own pictures, change their instructions or add new agents from **Edit the team**.

## How a job moves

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

1. **You write a request.** You can also paste funnel numbers, one step per line: `step name, users`.
2. **The manager plans it.** The app sends your request and the list of agents to Claude, which returns a plan. The app checks the plan before showing it.
3. **You start a step.** That agent gets its own instructions, your numbers and the work you've approved so far.
4. **You review the result.** Edit it, ask for a redo with feedback, approve it or skip it.
5. **The next agent takes over.** The character carries the folder to the next bench.

The app calculates the drop-off figures itself, so Claude explains the numbers but doesn't work them out.

When the crew has no work, they mix chemicals, drink coffee, nap and chat. The cat sleeps, plays and chases a mouse. Anyone with a song list also plays at a DJ booth, where a sign shows who is playing and which song. There is no sound. This is only animation and doesn't use Claude.

## Running it

**With Claude:** the full app runs as an artifact on [claude.ai](https://claude.ai), which provides the AI, saving and picture uploads. Each person uses their own Claude account.

**From this repo:** you can see the lab, but the agents can't run and nothing is saved.

```
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

To run the agents outside claude.ai, you would need to add a small server that holds a Claude API key, plus a database. Never put an API key in these files.

## Files

| File | What it does |
|---|---|
| `index.html` | The page and its styling |
| `logic.js` | The agents' instructions, prompts and funnel calculations |
| `lab.js` | The room, characters, cat, activities and speech bubbles |
| `app.js` | Buttons, saving and calls to Claude |
| `crew/` | The character pictures, with their [credits](crew/CREDITS.md) |
| `credits.js` | The artist credits shown at the bottom of the app |

## Changing things

- **How an agent thinks:** edit `BUILT_IN` in `logic.js`.
- **What the crew does when idle:** add to `DOINGS` in `lab.js`.
- **What they say:** edit `LINES` in `lab.js`.
- **Who is a DJ:** open **DJ songs** under a character in **Edit the team** and add one song per line. The booth appears once someone has a song.
- **What the cat does:** `CAT` in `lab.js` sets how long each activity lasts and how often it happens.

- **How the crew looks:** pick from ten looks in **Edit the team**. Each one is a sheet of poses in `crew/`.

## Art credits

The characters are built from open-licensed pixel art made for the [Liberated Pixel Cup](https://lpc.opengameart.org), using parts from the [Universal LPC Spritesheet Character Generator](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator). Every artist, licence and source is listed in [crew/CREDITS.md](crew/CREDITS.md).

The pictures in `crew/` are shared under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). If you reuse them, keep the credits and use the same licence. The room, the cat and the objects are drawn by the code in `lab.js`.

## Good to know

- Fred Again and Hugel are a fan tribute to two DJs. This project isn't connected to or endorsed by them.
- Claude can make mistakes. Review every step, especially anything about regulations or disclosures.
- The sample numbers are made up. Don't paste confidential company data unless you're allowed to.
