---
name: Jan Jirák
description: A climbing rope whose hanging objects are the menu, and which pulls the projects into view.
colors:
  charcoal: "#1c1c1d"
  raised-charcoal: "#29292b"
  light-grey: "#e6e8ea"
  text-on-charcoal: "#ecedee"
  muted-on-charcoal: "#a6a8ac"
  text-on-light: "#1c1c1d"
  muted-on-light: "#54575c"
  rope-red: "#e5371f"
  pool-of-light: "#313134"
  selected-text: "#ffffff"
typography:
  giant:
    fontFamily: "Host Grotesk Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "min(27vw, 45svh)"
    fontWeight: 600
    lineHeight: 0.86
    letterSpacing: "-0.045em"
  display:
    fontFamily: "Host Grotesk Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(3rem, 1.4rem + 6.6vw, 7.5rem)"
    fontWeight: 600
    lineHeight: 0.92
    letterSpacing: "-0.045em"
  name:
    fontFamily: "Host Grotesk Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(1.75rem, 1.45rem + 1.3vw, 2.75rem)"
    fontWeight: 600
    lineHeight: 1.04
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Host Grotesk Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 400
    lineHeight: 1.45
  page-title:
    fontFamily: "Host Grotesk Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(2.5rem, 1.8rem + 2.8vw, 4rem)"
    fontWeight: 600
  name-short-phone:
    fontFamily: "Host Grotesk Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 600
  body-phone:
    fontFamily: "Host Grotesk Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
  menu:
    fontFamily: "Host Grotesk Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
  label:
    fontFamily: "Host Grotesk Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
  menu-tiny-phone:
    fontFamily: "Host Grotesk Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
  label-phone:
    fontFamily: "Host Grotesk Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
rounded:
  control: "3px"
  bubble: "22px"
spacing:
  side: "40px"
  section: "168px"
  side-phone: "20px"
  section-phone: "104px"
components:
  button:
    backgroundColor: "{colors.text-on-charcoal}"
    textColor: "{colors.charcoal}"
    rounded: "{rounded.control}"
    padding: "10px 24px"
    height: "50px"
  bubble:
    backgroundColor: "{colors.text-on-charcoal}"
    textColor: "{colors.text-on-light}"
    rounded: "{rounded.bubble}"
    padding: "12px 20px 15px"
---

## Overview

Jan climbs mountains, so one red climbing rope runs through the site. On the first screen five real objects hang from it on carabiners and are the menu. Jan's name in the header says who he is in a speech bubble. Scrolling pulls the rope sideways: the objects leave on the left and the projects arrive on the right as large prints. It comes back opened, seen from very close, under "I also build websites and apps", runs on in one piece into "About me", and moves again through "Outside work" and "Contact".

**The Hanging Things Rule.** Every object leads somewhere or shows something: the laptop opens the projects, the clipboard is the CV, the boot stands for mountaineering. If it only decorates, leave it out.

## Colors

Two grounds: charcoal for the rope and the big moments, light grey for long reading.

**The Rope Red Rule.** Red belongs to the rope, the focus ring, selected text and one small detail per screen. It is never the colour of text, links or buttons.

## Typography

Host Grotesk does everything. Giant words stand behind the objects and are cut by them. Sentences are never covered by an object. No capitals-only labels, no monospace, no section numbers.

## Layout

The first screen and the four projects share one pinned window, 535svh of scrolling in all. The words and links are ordinary HTML on top of the drawing.

The giant name keeps at least 12px from the heading under it: it shrinks in windows under 860px high and is left out on phones under 660px high and in small, narrow windows. The numbers stand in `src/styles/stage.css`.

Below 700px wide, or in an upright window, the rope makes two swags and each print stands above its text. In windows lower than 480px, with reduced motion, without scripts or without WebGL, nothing is pinned: a picture of the rope takes its place and the projects follow as a normal list. There are five such pictures, for wide, low, phone and short phone windows and for a phone on its side, so the bubble and the two actions stay on the first screen.

The rope makes room for the speech bubble: in a wide window it starts under it and climbs to the right, on a phone both swags hang below it. On the way to the first project it rises and hangs level. On a phone on its side the actions stand beside the bubble. Nothing hangs behind the bubble at rest.

"I also build websites and apps" follows on charcoal, with the grain of the stage. Three rows between thin lines say what Jan makes; the first two show an example, the third asks what yours should do. Then come the button and the phone number. Under them is one large picture: seven white strands close into the red rope. The strands are all alike, and the page never explains how the workflow works. The statement stands under the strands, left of the rope, at every width.

This rope and the one in "About me" are one picture, which hangs out of its own part and over the next. So thickness, braid and shadow run unbroken over the edge between charcoal and grey, also while scrolling pulls the rope. Never split it into two pictures at that edge.

"About me" is light grey and still: a statement in display size, then rows with a date or name on the left and the facts on the right, divided by thin lines. From 1100px the rope from the part above runs down the right margin with one loop and leaves on the right; below that it crosses the page once, with its loop, between the edge and the statement. The words leave it room.

"Outside work" is one route down the page: a boot (Jan's own La Sportiva Aequilibrium ST GTX), then a racing helmet (Charles Leclerc's 2025 Bell), each on its own rope with its giant word behind it, then a rope over bolts that rises and falls like a price chart in front of "Investing". Its loose end drops into "Contact", with the phone tied on by a figure-eight knot. All sizes there are shares of the window's width, so words, rope and the still pictures keep their places. The canvas scrolls with the page; nothing is pinned.

The privacy and legal pages are one 62ch column on light grey, without a rope.

## Elevation & Depth

Depth comes from light: one warm key light from the upper left, a studio reflection and real shadows on the ground behind the rope. They are lighter (0.28 instead of 0.5) in upright windows, where the words lie right under the things, lighter still (0.12) under the projects there, and 0.28 in "Outside work". Interface parts have no shadows.

## Shapes

Square cuts. Prints have sharp corners, controls 3px. No pills, cards or glass. The speech bubble is the one rounded shape, at Jan's wish.

## Components

- **Charm:** a 3D object with a real link over it and a visible name beside its cord. It swings, can be dragged, and opens its target on a click. Jan's head turns to its side with sunglasses on hover and focus.
- **Speech bubble:** "Hi, I'm Jan." and one sentence, light on charcoal, with its tail at his name in the header. Only on the first screen: it closes when the page starts to scroll and opens again at the top. It has no shadow and no close button, and things can be dragged behind it.
- **Print:** a project picture on a white-edged sheet held by two carabiners, with the project's giant name behind it. Prints narrower than 500px use a version with one large panel, whose smallest words are at least 11px on screen.
- **Actions:** "Email Jan" and "Download CV", on the first screen and again after Skills. The part about websites and apps has its own pair: "Email Jan about a project" and the phone number.
- **Button:** one solid light button per screen. Everything else is underlined text.

## Motion

On the way down, boot, helmet and phone turn a little with the scroll and towards the mouse, the giant words drift sideways, and a fast scroll sets things swinging. When nothing moves, nothing is drawn. Where the graphics card cannot keep up, the rope and the things are drawn with fewer pixels.

Scrolling pulls the opened rope a little to the right through its picture. This is CSS only; with reduced motion, or in a browser without scroll-driven animations, the picture stands still.

The speech bubble pops up from the name 0.8 seconds after the page opens, in half a second and with one small overshoot. With reduced motion it is simply there.

The rope drops in once, within 1.6 seconds, and only when the page opens at the top. On a slow connection, if the code takes longer than 0.7 seconds, the still picture comes first and fades into the moving rope without the drop. After that things move only because the page or the pointer moves them. Giant words slide through the window in full and fade only near its edge, so the screen is never empty between two projects. A pressed object shrinks to 0.97 and grows back when let go. Keyboard focus jumps to a project at once.

## Do's and Don'ts

- Do say "sample", "mock" and "AI-assisted" next to the project they describe.
- Do keep the trademark note in the legal notice while real names and logos are on the boot and the helmet.
- Do show other people's work as theirs: the photos and prints on magdon.cz are the studio's.
- Don't show real holdings, returns or losses from the dashboard.
- Don't capture vertical scrolling: a finger on an object still scrolls the page.
- Don't use inline scripts or styles: the security policy in `public/_headers` blocks them.
