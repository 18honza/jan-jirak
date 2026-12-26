---
name: Jan Jirák
description: A vending machine whose stacked cans are a bar chart.
colors:
  can-green: "#7ed348"
  ink: "#1b1f4b"
  recess: "#2f3568"
  glass: "#f1f6ff"
  white: "#ffffff"
  gorilla-orange: "#ff8a00"
  muted: "#4a4f7d"
  muted-on-ink: "#b9c0e6"
typography:
  title:
    fontFamily: "Tilt Warp, Arial Rounded MT Bold, sans-serif"
    fontSize: "clamp(3rem, 1.75rem + 5.1vw, 5.5rem)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.02em"
  name:
    fontFamily: "Tilt Warp, Arial Rounded MT Bold, sans-serif"
    fontSize: "clamp(2rem, 1.6rem + 1.6vw, 3rem)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.01em"
  entry:
    fontFamily: "Golos Text Variable, system-ui, sans-serif"
    fontSize: "clamp(1.3125rem, 1.24rem + 0.3vw, 1.5rem)"
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: "Golos Text Variable, system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 400
    lineHeight: 1.45
rounded:
  plate: "8px"
  control: "12px"
  panel: "22px"
spacing:
  side: "32px"
  section: "144px"
  side-phone: "20px"
  section-phone: "96px"
components:
  button:
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 22px"
    height: "48px"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.white}"
    rounded: "{rounded.control}"
    padding: "8px 22px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.recess}"
  date-plate:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.white}"
    rounded: "{rounded.plate}"
---

## Overview

The site is one vending machine. Its stacked cans are a working bar chart, and one press of a key changes the answer from "Gorilla sells best" to "Gorilla sells worst per school". It shows an analyst at work before the visitor reads a word about him.

Playful in objects, plain in words. Cans, tickets, plates and the tray come from the machine; sentences stay short and factual.

**The Working Joke Rule.** Every playful object does a job: a can is 1,000 CZK, a key changes the question, the tray holds the contact details. If it only decorates, leave it out.

## Colors

Flat blocks with hard edges between them. Green is the machine's painted body and the main ground. Ink is its cabinet, the text colour and the contact section. Glass is the lit interior and the ground for projects.

**The One Orange Rule.** Orange belongs to Gorilla and the can that rolls out. It is never a general accent or link colour. Drink colours appear only on their own cans.

Muted text uses `muted` on glass, `recess` on green and `muted-on-ink` on ink. Do not swap them: contrast depends on the ground.

## Typography

Tilt Warp is the lettering on the machine: headings, project names, key figures and dates. Golos Text does everything that is read as a sentence. SQL uses the visitor's own monospace font. Body text drops to 1.0625rem on phones.

## Layout

Sections are separated by a change of ground colour, not by lines or cards. From 1200px wide a channel (112px) runs down the right side for the rolling can. It appears only with scripts on and reduced motion off.

On phones the machine comes right after the two contact buttons, and the schema and dashboard tabs are folded.

## Elevation & Depth

Depth belongs to the machine: its cabinet side, the lit interior, cans and the tray's inner shadow. Text, buttons and sections are flat.

## Shapes

Moulded plastic corners: small on plates (8px), medium on controls (12px), large on panels (22px). The Vyvent image has punched notches and a torn stub because the product sells tickets.

## Components

- **Machine keys:** "In total" and "Per school" switch the chart. The pressed key looks pushed in, and the verdict beside the machine changes with it.
- **Cans:** real 3D where the browser can draw it, with a CSS cabinet as the stand-in.
- **Date plates:** ink labels like the price labels on a machine shelf.
- **Fold:** a full-width outlined control that opens long detail on phones.
- **Buttons:** outlined by default, ink-filled for the main action, white outline on ink.

## Do's and Don'ts

- Do label sample data wherever its numbers appear.
- Do keep the portrait splitting the name in the first screen, and the sunglasses off in the tray.
- Don't show real holdings, returns or losses from the dashboard.
- Don't put text in green on glass or white: it is too faint to read.
- Don't use inline scripts or styles: the security policy in `public/_headers` blocks them.
