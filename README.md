# Last Light

Dhruv Bamal's cinematic portfolio: a small robot crosses an abandoned world and shares its light with dead machines. It is meant to be opened by `launch gui` in the terminal portfolio, Constellation.

**State:** chapters 1 (The Awakening: About), 2 (The Forgotten Academy: Education), 3 (The Data Core: Skills), 4 (The Engineering District: Completed Projects), 5 (The Corporate Archives: the Deloitte Australia job simulation), 6 (The Arena: Hackathons), 7 (The Network: open source, GitHub, LinkedIn, LeetCode) and 8 (The Last Departure: Contact and Résumé) are playable in one go, without loading in between. Every section can also be read in the quick menu.

**Open:** the contact form checks what is written, but it is not connected to anything. It says so instead of claiming that a message was sent. How messages are delivered still has to be chosen (see Contact form).

## Run

Needs Node 22.12 or later.

```bash
npm install
npm run dev        # development
npm test           # movement, collision and content tests
npm run build      # checks content, types, then builds to dist/
npm run preview    # serves dist/ with the production security headers
```

## Controls

| | Keyboard | Touch |
|---|---|---|
| Move | ← → or A D | arrow pads |
| Jump, hold to fly | Space, ↑ or W | large pad |
| Share light, look closer, board the ship | E | "Share light", "Look closer", "Give it your light" |
| Skip the opening or the takeoff | Enter or Esc | Skip |

## Update content

Facts have one source, `../portfolio1-constellation/src/content`; do not edit `src/content` or `public/resume.pdf` here. Change them there, then:

```bash
npm run content
```

It copies the content, says where each thing now stands in the 3D world and which signs stay blank, and tests the result. [UPDATING.md](UPDATING.md) has a recipe for every kind of change. `npm run build` stops if the copies were edited here, or are behind the source when both projects are on the same machine. On a server that only has this project, it cannot see that they are behind.

## Settings

- `VITE_TERMINAL_URL`: the https address of Constellation. Without it, a production build shows no "Return to terminal" button rather than a dead one.
- `VERCEL_PROJECT_PRODUCTION_URL`: set by Vercel; used for the canonical and sharing addresses.
- `?quality=light|balanced|high|cinema` on the page forces a graphics level. Otherwise it starts from the device and steps down if frames are slow.

## Contact form

- It appears on the last screen, in the quick menu and on the plain page. It asks for a name, an email address and a message, because those are needed to answer, and nothing else. What has been typed stays in memory while the page is open; it is never stored.
- `src/contact/message.ts` cleans and checks a message. It uses nothing of the page, so a server must use the same file: checks in a browser can be skipped by anyone.
- `src/contact/send.ts` is the only place that sends. `sent` may only be returned after the delivery service has confirmed it. Until a service is chosen it returns `unconnected`, and nothing leaves the page.
- `site` is a field that people never see. `took` is how long the writing lasted. Both are handed to `send` so that a server can refuse scripts.

## Structure

- `src/core`: movement, in two dimensions with a fixed time step. No rendering, so it is tested on its own.
- `src/world`: the path through 3D space, geometry and plants, and the chapters.
  - `chapterN/layout.ts` holds the numbers: every platform, wall, ceiling, hint and camera key. `chapterN/build.ts` builds the fixed scenery around them, `ChapterN.ts` everything that moves or can be used.
  - `level.ts` joins the chapters into one route. A new chapter is one more entry there and in `Game.ts`.
  - When you move scenery the robot can reach, change `solids` in the layout too: `tests/scenery*.test.ts` fail if the robot can pass through something visible, or is stopped by something that is not.
  - `floor()` in `world/level.ts` says how deep the robot may fall before it is brought back. Where two floors lie above each other (the dock under the square), it has to be below the lower one; `tests/controller.test.ts` fails if anything one can stand on counts as fallen.
  - `src/world/detail.ts` has the small things a place collects: lockers, vents, cables, papers, tools, crates, weeds. `chapterN/detail.ts` says where they stand. They stay out of the lane the robot drives in, never stand in front of a sign, and things between the lens and the robot are at most about half a metre high.
  - Surfaces are only drawn from their front. `tests/shapes.test.ts` fails if one of the helpers in `geometry.ts` makes a shape one can look into. Where a floor, roof or wall ends towards the lens, let it reach as far as its neighbours do, or a narrow screen looks through the gap.
  - `chapter2/land.ts` is the only place that knows how high the open ground is. The grass is made from it and everything that grows is planted on it; `tests/ground.test.ts` fails if a tree hangs in the air or a window looks out on a hole.
  - A chapter must be switched on (`seen` in `ChapterN.ts`) before any window or gap can show it, or it pops into view. The same goes for the zones inside chapter 3 (`zone(from, to)`).
  - Everything that has no installation of its own (further projects, jobs, certificates, profiles, skill groups) is written on light boards: `world/places.ts` decides which and where, `world/post.ts` builds them. Nothing in the world may throw because a fact is missing; `pick` and `gap` in `world/words.ts` leave the sign blank instead. `tests/updates.test.ts` loads the site with much more, rewritten and much less content.
  - What a chapter shows about Dhruv comes from `src/content`. For chapter 2, `chapter2/education.ts` reads the one education entry; the lecture slides are its coursework, in order. For chapter 3, `chapter3/skills.ts` gives each skill group its machine: with more skills than a machine has signs, some share one (`fit` in `world/words.ts`). Nothing on the machines is a rating: the columns, waves and bars are only there to move. For chapter 4, `chapter4/projects.ts` reads the two projects and finds the numbers their installations show inside the sentences of the content; if such a sentence changes so that a number can no longer be found, that sign stays blank and `npm run content` names it. For chapter 5, `chapter5/record.ts` reads the one simulation entry. The sign in the room and the first line of its panel both say that it is a virtual job simulation and not employment, and no display there shows a figure: the content gives none. For chapter 6, `chapter6/prize.ts` reads the one hackathon entry and takes every word on the screens, bands and signs from it; if the wording changes so that a word can no longer be found, it stops with a message. The number of participants stands only in the full sentence on the panel, never on a display in the hall, and the project built there is not named anywhere.
  - The lift between chapters 3 and 4 (`src/core/Lift.ts`) is made of ordinary solid blocks that move. While it rides, `stage(s, y)` in `level.ts` tells light, sound and camera how far along the journey that height counts.
  - Rain is one value, `world.uRain`: above its height, surfaces turned to the sky get a wet film, puddles and rings. `covers()` in `chapter4/build.ts` lists the roofs that keep it off.
  - The tower of chapter 5 is seen from the street of chapter 4 long before it is entered. Its ground floor is the real one (`chapter5/build.ts`), everything above is one of the city's houses (`office()` in `chapter4/build.ts`).
  - The doors between chapters 5 and 6 are one shared value, `door.open` in `chapter5/door.ts`. Once they are shut behind the robot, chapter 5 is switched off; what could still be seen of it from the arena (the houses behind the windows) ends earlier, at its own `zone`.
  - A chapter can frame upright screens differently with `over`, `near` and `turn` in its camera keys (`src/engine/CameraRig.ts`). Chapter 6 uses this so that a phone does not look over the ceiling of the passage.
  - The seats, the crowd, the trophy and the confetti of chapter 6 are in `src/fx/arena.ts`.
  - Chapter 7 is one evening above a sea of clouds. `src/fx/signal.ts` holds its sky, clouds, far ridges, dishes, radio links and racks; `chapter7/land.ts` is the only place that knows how high the ridge is, and everything that stands or grows there is planted on it.
  - `chapter7/signals.ts` reads the four terminals' facts and addresses from the content. Links open in a new tab with `noopener noreferrer`; no address is written in the chapter itself.
  - The passage out of the arena (`wayOut` in `chapter6/build.ts`) has solid walls on both sides of the gate. The arena seen from outside is a `shell` of its own that appears exactly when the lens passes the plane of the gate, where nothing of it can be in the picture. The sky fades into the wet floor's reflection only near the exit (`heaven()`).
  - Wind is one value, `world.uWind`: zero everywhere before the ridge.
  - Office things that come in large numbers (glass, screens, ceiling lights, sheets of paper) are single instanced meshes in `src/fx/office.ts`.
  - Chapter 8: `chapter8/build.ts` is the launch site, `ship.ts` the ship (its own group, so it can leave), `Chapter8.ts` the departure. The moments of the takeoff are in `DEPART` in `src/timing.ts`; fire, steam and the lit windows are in `src/fx/launch.ts`. `ALOFT` in `chapter8/moods.ts` is the light above the clouds. "Back to the launch pad" puts everything back, so it can leave again.
- Start and loading: each chapter is built by a generator (`src/core/steps.ts`) that can pause between two frames, and chapters are built one after another while the robot is still waking up. `GATES` in `Game.ts` says where each chapter begins: if the robot gets close to one before that chapter is ready, the rest of it is finished at once. A builder that works for longer than a frame needs another `yield`.
- `src/engine`: renderer, lighting, materials, textures, post-processing, camera, quality levels.
  - `quality.ts` starts from what the device looks like and only steps down: first the resolution (below about 54 frames a second), then effects. Brave reports a random number of processor cores, so there it always starts high.
  - Shapes give up their copy in memory once the graphics card has them (`release` in `world/Chapter.ts`, about 400 MB). Nothing can raycast against or merge them after that.
- `src/actor`: the robot's model and animation. `src/fx`: dust, beams, holograms, sparks, mist, falling leaves, birds, papers, and the city: rain, neon, holograms, distant houses, the letter machine and the grains.
- Flashing: `Flicker` in `src/fx/effects.ts` drives the failing lights and holds still for visitors who ask for reduced motion.
- `src/audio`: all music and sound, synthesised while you play.
- `src/ui`: opening, the name shown once after it (`Title.tsx`), controls, the reading panels, menu (résumé and contact on top, then projects first), and the plain page shown without WebGL.
- `dev/`: viewers for the robot and the world, for development only; they are not in the build.

## Assets

Models, textures, lights and sound are generated by the code. The only outside assets are the Barlow and Barlow Condensed fonts (SIL Open Font License, from npm). `public/og.jpg` is a frame of the game.

## Deploy

`vercel.json` holds the security headers. Import the folder in Vercel, set `VITE_TERMINAL_URL`, deploy. It has not been deployed yet.
