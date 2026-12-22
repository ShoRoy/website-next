# Writing content into the website templates

How to add a project, a publication, or a section to this site without breaking the design.
Snippets below are copied from the built pages; replace anything in `<angle brackets>`.

## 1. Before you start

- The site is built with [Quarto](https://quarto.org). To build it, run `quarto render` in the
  site folder. To work on it locally, run `quarto preview`.
- Never remove the `noindex` lines in `_quarto.yml` (the `include-in-header` block with the
  `robots` and `googlebot` meta tags). They keep this preview copy out of search engines. Only
  the site's owner removes them, as part of replacing the live site with this copy.
- The name is drawn as an image, never typed as page text: an inline SVG in the home page's
  opening, and `assets/wordmark.svg` / `assets/wordmark-dark.svg` in the navbar. Do not type the
  name anywhere; do not replace those images with text.
- The theme lives in `styles/common.scss` (shared), `styles/light.scss` and `styles/dark.scss`.
  The title block (label line above the title, summary below it) is `_partials/title-block.html`.
  You should not need to edit any of these to add content.
- A page's front matter has `title`. List pages add `description`, which shows as the lead
  line under the title. Case studies use `summary` and `label` instead (see 2a). The home
  page is different: it has `pagetitle` and no visible title.
- New images, videos and PDFs go in `assets/`. Add each new file to the `resources:` list in
  `_quarto.yml`. Files in `assets/thumbs/` and `assets/posters/` are already covered by their
  `*` lines.
- A new page: create `<name>.qmd` at the top level. It is built automatically. To show it in
  the top menu, add it under `navbar:` `left:` in `_quarto.yml`:
  ```yaml
        - text: "<Menu name>"
          href: <name>.qmd
  ```
- Everything goes in `.qmd` files; HTML appears only inside ```{=html} fenced blocks, as shown
  below. Inside these blocks Markdown does not work: write `<strong>`, `<em>` and
  `<a href="...">`, and write `&amp;` for &. Paste new entries between the block's opening and
  closing fences.

## 2. Add a project

Four steps. Do them in order.

### 2a. The case-study page (`projects/<slug>.qmd`)

Front matter: `summary` becomes the lead paragraph under the title, `label` the small mono
line above it.

```yaml
---
title: "<Project title>"
summary: "<One or two sentences: what it is and what you did.>"
label: "<Kind · Keywords>"
---
```

Put your role in a margin note right after the front matter:

```markdown
::: {.column-margin}
**Role:** <your role and one line of context>
:::
```

Write the body as plain Markdown sections. The current pages use, in order:
`## Problem`, `## Technical Approach`, `## Scale and Constraints`, `## Validation`, `## Outcome`,
`## Links`. Use plain `##` headings, without `.section-head` numbers.

Figures go in Quarto figure syntax inside a page-wide block:

```markdown
::: {.column-page}
![<Caption.>](../assets/<figure>.jpg){fig-alt="<Describe the figure for a screen reader.>"}
:::
```

Videos go in a raw HTML plate inside a page-wide block. Never autoplay:

````markdown
::: {.column-page}
```{=html}
<figure class="plate">
  <video controls preload="none" playsinline poster="../assets/posters/<poster>.jpg" aria-label="<What the video shows>">
    <source src="../assets/<video>.mp4" type="video/mp4">
  </video>
  <figcaption><What the video shows, in one or two sentences.></figcaption>
</figure>
```
:::
````

Finish the page with the `project-nav` block (see 2d). Paths are relative to the page, so from
`projects/` use `../assets/...`.

### 2b. The entry in `projects/index.qmd`

Copy an existing entry inside the `<ol class="work-list">` block and edit it:

```html
<li class="work-entry">
  <div class="work-num"><NN></div>
  <div class="work-body">
    <p class="label-line"><Kind> &middot; <Keywords></p>
    <h3 class="work-title"><a href="<slug>.html"><Project title></a></h3>
    <p class="work-summary"><One or two sentences.></p>
    <p class="link-row"><a href="<slug>.html">Open project</a></p>
  </div>
  <a class="work-thumb" href="<slug>.html" tabindex="-1" aria-hidden="true"><img src="../assets/thumbs/<thumb>.jpg" alt="" width="160" height="100"></a>
</li>
```

- Numbers run in list order, starting at 01.
- The thumbnail is a 320×200 JPG in `assets/thumbs/` (it displays at 160×100). Name it after the
  project, e.g. `assets/thumbs/myproject.jpg`.
- The `label-line` is `<Kind> &middot; <Keywords>`, mirroring the case study's `label`.
- The `work-title` is a short title for lists. It can differ from the page's `title` (the ML
  case study is "Physics-aware ML benchmarks" in the list). Use the same short title on the
  home page and in `project-nav`.

### 2c. The home page, if the project is featured

The home page (`index.qmd`) has its own `work-list` under "Featured Works". To feature the
project, add the same entry there in the position you want, and renumber the following entries.
On the home page the links are `projects/<slug>.html` and the thumbnail is
`assets/thumbs/<thumb>.jpg`; the link text is `Read case study` instead of `Open project`. The
home list also holds non-project entries (e.g. the talk), so always number by position in the
list.

### 2d. The previous/next links (`project-nav`)

The order of the `work-list` in `projects/index.qmd` is the order of the case studies. Each
case study ends with a `project-nav` block. The first project has only a Next link, the last
only a Previous link, the rest have both:

````markdown
```{=html}
<nav class="project-nav" aria-label="Projects">
  <a class="project-prev" href="<prev-slug>.html"><span class="nav-label">Previous</span><span class="nav-title"><Previous project title></span></a>
  <a class="project-next" href="<next-slug>.html"><span class="nav-label">Next</span><span class="nav-title"><Next project title></span></a>
</nav>
```
````

The `<span class="nav-title">` text must match the `work-title` link text in
`projects/index.qmd`, word for word. Drop the `<a>` you don't need.

Adding a project at the end:

1. The new page gets a Previous link to the current last project.
2. Edit the old last project: add a Next link to the new page.
3. Nothing else changes.

Adding a project in the middle, after page B and before page C:

1. The new page gets Previous → B and Next → C.
2. Page B: change its Next link to the new page.
3. Page C: change its Previous link to the new page.
4. In `projects/index.qmd`, insert the entry and renumber everything after it; do the same in
   `index.qmd` if the project is featured there.

## 3. Add a publication

Publications live in `publications.qmd`, grouped under `<h2 class="pub-group">` headings:
`Preprint and Manuscript Under Review`, `Peer-Reviewed Journals`, `Conference Proceedings`,
`Selected Presentations`. Put the entry in the right group, newest first within the group. Copy
an entry and edit:

```html
<li class="pub-entry">
  <div class="pub-year"><YYYY></div>
  <div class="pub-body">
    <p class="pub-title"><Title of the paper></p>
    <p class="pub-authors">Last, F., <strong>Roy, S.</strong>, Last, F.</p>
    <p class="pub-venue"><em><Journal name></em> <volume(issue), pages, year></p>
    <p class="pub-note">Open access.</p>
    <p class="link-row"><a href="https://doi.org/<doi>">doi:<doi></a></p>
  </div>
</li>
```

- Your name is always wrapped in `<strong>…</strong>`, other authors are not.
- The venue: journal (or conference) name in `<em>…</em>`, then volume/issue/pages/year as plain
  text.
- `pub-note` is optional (e.g. `Open access.` or an award). Omit the line if there is none.
- The `link-row` is optional too; leave it out when there is nothing to link.
- If the entry is added under a group that has no entries yet, copy the
  `<h2 class="pub-group">…</h2><ol class="pub-list">…</ol>` pair as one unit.
- The home page has its own "Selected Publications" list (`index.qmd`, under section head 03)
  with the same `pub-entry` markup. To show a publication there too, copy the same entry into
  the `pub-list` under "Selected Publications" in `index.qmd`, newest first.

## 4. Figures and videos

- Page-wide figures: at least 1400 px wide; aim for 1400–1600 px and under about 300 KB per file.
- Renderings and contour plots: JPEG, quality 85.
- Line drawings with small text: PNG.
- Always write alt text: `fig-alt="…"` on Quarto figures, `alt="…"` on raw `<img>`. Describe what
  the figure shows, not that it exists.
- Every figure gets a caption: the Quarto caption for `![…](…){…}` figures, `<figcaption>` for
  `figure.plate`.
- Every video needs a poster: a still frame from the video, at the video's own size, saved as a
  JPG in `assets/posters/` with the video's file name. Reference it with `poster="…"`. Videos are
  capped at 75% of the screen height by the theme; do not add your own height limits.
- Thumbnails for project entries are 320×200 JPG in `assets/thumbs/` (see 2b).

## 5. Page parts you can use anywhere

Section head with a number (two-digit, increments per section):

```markdown
## Selected work {.section-head number="01"}
```

Without the number, a plain `##` heading has the same size, no number and no rule. On the home
page the heads are numbered 01, 02, 03 in order; renumber the ones after a new head.

Label line (small uppercase line):

```html
<p class="label-line"><Kind> &middot; <Keywords></p>
```

Link row (the dots between links are drawn by the theme; do not type them):

```html
<p class="link-row"><a href="<url>">One</a><a href="<url>">Two</a></p>
```

Margin note (falls inline below its paragraph on phones):

```markdown
::: {.column-margin}
<Note text.>
:::
```

Focus list (mono list; the separators between items are drawn by the theme):

```html
<ul class="focus-list">
  <li><Item one></li>
  <li><Item two></li>
</ul>
```

## 6. Check before you publish

1. Run `quarto render`. It must finish without errors or warnings.
2. Open the changed page at phone width (about 390 px) and at desktop width. Check the page you
   edited and, if you touched navigation or lists, the pages it links to.
3. Confirm the noindex lines are still there: open a built page in `_site/` in a text editor and
   search for `noindex`. Expect exactly two matches: one `<meta name="robots" ...>` and one
   `<meta name="googlebot" ...>`. If you edited `_quarto.yml`, check every page.

If the render fails or a page looks broken, fix it before publishing; do not publish a broken build.
