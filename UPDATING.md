# Updating the content

All facts of both portfolios stand in one place: `../portfolio1-constellation/src/content`. The 3D world, the menu, the plain page for search engines, the metadata and the terminal are all made from it.

1. Change the files there (recipes below).
2. In this project run `npm run content`. It copies the content, says where each thing now stands in the 3D world and which signs stay blank, and tests the result.
3. Look at it with `npm run dev`, then deploy both projects.

Run `npm test` in Constellation as well. It compares every statement with `tests/fixtures/cv.txt` (what the résumé says) and `tests/fixtures/notes.txt` (facts that are not on it), so that nothing is published that you have not written down there first. A new thing therefore starts with a line in one of these two files; the counts of nodes and links in its `tests/content.test.ts` are changed by hand.

If one of the two is not next to the other, set `CONTENT_SOURCE=/path/to/portfolio1-constellation`. Never edit `src/content` here: the build stops if you do.

## Recipes for `portfolio.ts`

**A new project.** Add to `entities`; it gets a light board in chapter 4 by itself.

```ts
{
  id: 'my-project', kind: 'project', label: 'My Project', title: 'My Project',
  subtitle: 'Python | FastAPI | PostgreSQL',
  bullets: ['What it does, in one sentence.', 'What was built or decided.'],
  links: [{ label: 'GitHub Repository', href: 'https://github.com/dhruv-bamal/my-project' }],
},
```

- `descriptions.ts`: one sentence under the same `id`.
- `caseStudies.ts`, if wanted: its story under the same `id`. The board, the menu and the terminal show it.
- `relations`: one line for each skill it used. Constellation draws its solar system from them.

**A job or an internship.** The same with `kind: 'experience'`, `subtitle: 'Full-time, City'` and `date: 'July 2027 – Present'`. It gets a board in chapter 5, and both sites change the heading "Job simulation" to "Experience" by themselves. Only an entry that is called a simulation, with "not employment" in its subtitle, is shown as one.

**A skill.** Add `['id', 'Name']` to a group in `skillGroups`, or delete the line. Delete its lines in `relations` and `descriptions.ts` too. A machine has a fixed number of signs: too many skills share one, too few leave one blank. What opens when the machine is read always lists all of them.

**A group of skills.** Rename it, or add a new one, in `skillGroups`. A renamed group keeps its machine; a new one gets a board in chapter 3.

**Another hackathon or open-source contribution.** Add an item to `entries` of `hackathons` or `open-source`. The first in the list is the one the arena, or the desk, shows in large letters; the others follow in the panel.

**Education.** Change the entry of the university. `CGPA:`, `Relevant Coursework:` and `Volunteering:` have their own places on the campus; any other line, and any further entry of `kind: 'education'`, is added to the notice board.

**A certificate, or another profile.** `kind: 'achievement'` or `kind: 'profile'`; it gets a board in chapter 7. For the contact page add the link to `profile.links` too.

**Name, headline, target roles, place, email.** `profile`, at the top. `tagline` is the line under the name on both sites (role and class year): keep it to one sentence.

**Résumé.** Replace `public/resume.pdf` in Constellation. Check that the phone number and photo are not in it.

**Taking something away.** Delete its entry, its `relations`, its description, its case study and its name in `highlights.ts` (the tour of Constellation). `npm run content` names what was forgotten, and sentences that still mention it. A machine that was built for it stays in the world and works, with blank signs.

## What is fixed

Two projects, the job simulation, the hackathon, GitHub, LinkedIn, LeetCode and the first open-source contribution have installations that were built for them, with numbers taken out of their sentences. If you rewrite such a sentence, a sign may stay blank; `npm run content` says which one, and which wording it looks for. Boards have four spots in chapter 4, three in chapter 5, two in chapter 7 and one in chapter 3; after that several things share the last one. Spots are listed in `src/world/places.ts`.
