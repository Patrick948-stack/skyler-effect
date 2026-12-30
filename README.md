# The Skyler Effect

**Live website: https://cheery-valkyrie-c4bc58.netlify.app/**

An interactive website about the double standard applied to female antiheroes on screen. Audiences often excuse Walter White and hate Skyler White; this site asks why, lets you test your own judgments, and shows the evidence across 23 TV shows.

Made for WRT 2 (multimodal project). Plain HTML, CSS and JavaScript, with no libraries, no backend and no accounts. The test and its scoring run entirely in the browser, and no answers are saved or sent.

[![Home page: Walter and Skyler side by side, with the headline "Judged by different standards"](docs/screenshots/home.jpg)](https://cheery-valkyrie-c4bc58.netlify.app/)

## Screenshots

| | |
|---|---|
| **About**: the project and the "Skyler White syndrome"<br>![About page](docs/screenshots/about.jpg) | **Test**: a 5-minute quick test or a 10-minute full test<br>![Test page with the Quick test and Full test choices](docs/screenshots/test.jpg) |
| **Issue**: who gets the benefit of the doubt?<br>![Issue page intro with a deck of show posters](docs/screenshots/issue-intro.jpg) | **Behind the camera**: who gets to tell the story<br>![Three charts on women in film and TV jobs](docs/screenshots/behind-the-camera.jpg) |
| **The wall**: a turning ring of 23 show pages; scroll to spin it<br>![Ring of show pages](docs/screenshots/wall.jpg) | **A page from the wall**, enlarged<br>![Breaking Bad page comparing how Walter and Skyler were received](docs/screenshots/wall-open.jpg) |
| **Solution**: four steps to break the habit<br>![Laptop scene with the four steps](docs/screenshots/solution-open.jpg) | **Works Cited**: every source, in MLA<br>![Works Cited list](docs/screenshots/works-cited.jpg) |

## Open it

Visit the [live website](https://cheery-valkyrie-c4bc58.netlify.app/), or download this repo and double-click `index.html`. There is nothing to install.

## Pages

| Menu | File | What it does |
|---|---|---|
| Home | `index.html` | The Walter / Skyler image, the headline "Judged by different standards" and three buttons (Learn more, Quick test, Explore the evidence) |
| About | `pages/about.html` | The project's aim, the "Skyler White syndrome", why it matters (sourced), the industry's part in it, and what's on the site |
| Test | `pages/test.html` | A route chooser with two tests that use the same logic. "Quick test" (`#quick`, about 5 minutes): half of every part, so 8 stories, a shorter word-sorting task, four first impressions and 7 statements. "Full test" (about 10 minutes): 16 stories, word sorting, six first impressions and 13 statements. The timer is on by default; turning it off shows a warning about having time to give the politically correct answer. Each story has a female and a male version with different details but the same offense and kind of reason, and common, clearly gendered names. Results are descriptive (timeouts not counted), then you rate one story's matched version |
| Issue | `pages/issue.html` | The intro and a deck of six poster pairs, then "Behind the camera" (three sourced statistics with charts, and seven quotes shown one at a time), then a screen explaining how to use the wall, and last the 3D wall of 23 show pages. Each screen slides up over the one before. Scrolling spins the wall, hovering or tapping enlarges a page, and a floating button leads to Solution. Small phones and reduced motion get a plain grid |
| Solution | `pages/solution.html` | "The Solution", then two collapsed sections. "For movies and TV shows audience" opens on the laptop scene with the four steps (Spot red flags, Compare side by side, Read her motive, Repeat it), zoomed in on desktop so the text is readable, then "Why the recommendation might work": a short summary of the research and two evidence cards (caption, chart, what it means): Bohnet et al. 2016 judged alone vs together, Lai et al. 2016 effects fading within days. "For writers and creators" lists nine solutions; "Write more counterstereotypic women" carries an evidence card (8 of 17 methods worked, Lai et al. 2014; Blair et al. 2001), "Train executives" carries a before/after dumbbell (Devine et al. 2017), "Track and publish" a #1 critics card (Inclusion List), "Greenlight" a $618M vs $413M bar pair (CAA and shift7), and the script-review one, after its clapperboard, a Bechdel ROI bar pair (FiveThirtyEight); it carries the three test cards and, under them, the clapperboard (cropped to the slate). Built by `js/solution.js` from `data/solution.json` |
| More | `pages/more.html` | Three reading lists, then an animated Works Cited: all sources in one alphabetical MLA list (`js/cited-list.js`, built from `pages/works-cited.html` by `tools/build-data.py`) |
| Works Cited | `pages/works-cited.html` | Every source and image credit in MLA, with where the site uses it; printable |

## Edit the words without touching code

| File | Holds |
|---|---|
| `data/test.json` | The 16 stories (each with a female and a male version), word-pairing words, the 6 descriptions, the 12 + 1 statements |
| `data/solution.json` | Solution page copy. Links are positions in `sources.json`, not URLs |
| `data/more.json` | More page copy. Links are positions in `sources.json` → `more` |
| `data/sources.json` | Every statistic, test and link the Solution and More pages show |
| `data/wall.json` | Generated: one entry per PDF page on the Issue wall |

After editing any `.json` file, run:

```
python3 tools/build-data.py
```

This writes `data/site-data.js`, the one file the pages actually load. (Browsers block reading `.json` files from a double-clicked page, so the data is bundled into a script.)

## Rebuild the Issue wall

The wall comes from `pdfs/antiheroes.pdf` (23 landscape pages, one show each). The PDF is not in this repo, so this step only works with your own copy in `pdfs/`; the finished images in `assets/wall/` are all the site needs. Any page with a cast block ("PLAYED BY") becomes a wall page; a cover without one would be skipped. The pages are rendered untouched. On a Mac with `cwebp` installed (`brew install webp`):

```
python3 tools/build-wall.py
```

This writes `assets/wall/*-thumb.webp` (800 px) and `*-full.webp` (3300 px, readable when zoomed), regenerates `data/wall.json` (with each page's show and characters as hidden alt text) and the no-JavaScript list in `pages/issue.html`, and reruns `build-data.py`. It checks that every show page was written. If you swap in a PDF with a different page shape, update `RATIO` at the top of `js/wall.js` and the `aspect-ratio` in `css/issue.css`.

## Images

| File | Used for |
|---|---|
| `assets/images/hero.jpg` | Home hero, and the backdrop of the laptop screen |
| `assets/images/laptop-wide.webp`, `laptop-tall.webp` (+ `@2x`) | Solution laptop scene: wide above 700 px, tall below |
| `assets/images/clapperboard.webp` (+ `@2x`) | Solution clapperboard scene |
| `assets/wall/` | Generated wall pages |

The laptop screens are HTML laid over the green screen in each photo. The positions are percentages measured from the images and are noted at the top of the laptop section in `css/solution.css`; if you swap a laptop image, re-measure them.

## Code

- `js/test.js`: the test screens and results
- `js/stats.js`: the maths (Welch interval for G and C, Brief IAT D score with a bootstrap range)
- `js/wall.js`: the page ring, the enlarged view and its zoom
- `js/solution.js`, `js/more.js`: build those pages from the bundled data
- `js/issue-intro.js`: the Issue deck, screen stacking and reveals; `js/industry.js`: the count-up on "Behind the camera"; `js/practice.js`: the "Try the same standard" tool (no longer shown on Solution) (nothing typed is saved or sent)
- `js/main.js`: the mobile menu
- `js/motion.js` + `css/motion.css`: shared motion (scroll reveals, header, menu underline, page fades, pills, cards); `js/home.js`: the Home intro and depth effect

## Motion tokens

Every speed and curve lives at the top of `css/motion.css`:

| Token | Value | Used for |
|---|---|---|
| `--ease-out` | `cubic-bezier(.22,1,.36,1)` | things arriving |
| `--ease-in-out` | `cubic-bezier(.65,0,.35,1)` | things moving across |
| `--dur-micro` | 150 ms | press and hover feedback |
| `--dur-ui` | 300 ms | menus, header, cards |
| `--dur-reveal` | 600 ms | scroll reveals |
| `--dur-scene` | 900 ms | scene entrances |
| `--stagger` | 60 ms | gap between siblings (8 at most) |
| `--rise` / `--lift` | 16 px / 4 px | reveal distance / card lift |

With "reduce motion" switched on in the system settings, everything shows at once or fades in 150 ms or less; there is no intro, parallax, auto-turning ring or autoplay.

## Publish

Only `index.html`, `pages/`, `css/`, `js/`, `data/` and `assets/` are needed. The live site is hosted on Netlify: drag a folder with those into the site's Deploys tab to update it.

## Credits

Made by Patrick Mulikuza for WRT 2, December 2026.

The show posters, stills and portraits belong to their respective owners and are used here for a class project. Sources and image credits are listed on the [Works Cited page](https://cheery-valkyrie-c4bc58.netlify.app/pages/works-cited).
