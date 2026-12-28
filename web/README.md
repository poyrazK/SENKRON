# The new website

Built with Vite and TypeScript, without a UI framework. The calculation files in the folder above are used unchanged; the old page there keeps working.

    npm install
    npm run dev            # http://localhost:5180, always in day colours, the old page is at /old/
    npm run build          # dist/: the site, with the old page in old/ for the comparisons
    npm run build:single   # dist-single/kampus-nabzi.html: one file that opens with a double click

Compare every answer with the old page:

    npm run build
    npx vite preview --port 5293 --strictPort
    npm run compare        # in a second terminal, needs Chrome: the date page
    npm run compare:tools  # event, stand, week, classes, students, calendar and the printed plan
    npm run compare:live   # the live campus: twelve hours, places, students, names on the picture

With little free memory, set `JOBS=2` to keep fewer pages open at once.

| Folder | What is in it |
| --- | --- |
| `src/core` | the engine and its workers, saved choices, the clubs' week, wording |
| `src/advice` | one file per piece of advice: ask, length, second session, backup, who to tell |
| `src/live` | the live campus: `day.ts` works a day out and words it, `campus.ts` draws it in splats (with Spark and three), `flat.ts` draws it as a map |
| `src/views` | one file per section |
| `src/clay` | the site's own controls: `controls.ts` gives selects, dates, checkboxes, buttons and folds their behaviour, `kiln.ts` draws their form with three.js, `clay.css` is the flat look before or without it |
| `src/ui` | colours, type, shared styles, the paper hall (`hall.ts`), the map of the planners (`planmap.ts`) |

The controls are ordinary HTML elements underneath, so the pages read and set them as usual: write `<select>`, `<input type="date">`, `<input type="checkbox">` or `<button class="btn">` and the control is dressed when it enters the page. Two to four choices become a tray with a sliding key, more become a list. `btn go` is the one main step of a page (celadon), `btn quiet` is a text button without a form. One three.js renderer draws them all, only when a state changes, and copies the picture into the control's own canvas.

Each page says one thing first. What explains it goes into `fold()`, and choices that most people leave alone go into `more()` (both in `src/ui/fold.ts`). Text that only the new site adds carries `data-extra`, which the comparisons skip.

The 3D campus is loaded only when the live page or the opening is shown. It lowers its own sharpness and detail on slow machines, and the flat map takes its place where WebGL 2 is missing or the visitor prefers it.

The printed plan (`src/views/plan.ts`) is one A4 page. `pdf.js` paints it from backgrounds, top and bottom rules and words, so its style uses nothing else.
