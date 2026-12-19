# Raj’s Realm · ASCII and glass

Raj Srivastav’s portfolio opens at a mountain lake. It includes a glass profile, three research projects, two campus roles, a character sheet, contact links and the résumé PDF. The site runs as plain HTML, CSS and JavaScript. Fonts, artwork and the PDF are bundled. Hosting requires only a static file server.

**Privacy** — This archive contains the full résumé, including the phone number and email address. The static files contain no login system. Keep the repository and host private for personal use. If you publish the site publicly, anyone with its URL can read the page and download the résumé.

## Try it locally

Extract the ZIP into a folder and open `index.html`. To preview over HTTP on Windows, open a terminal in that folder and run the command below. On macOS or Linux, use `python3` in place of `py`.

```sh
py -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000). After entering the portfolio, choose **Résumé PDF** to download the résumé.

## Enter the scene

The first screen is a full-window ASCII mountain lake. Move across it to shift the view. Skim the lake to leave small ripples or click it for a larger wake. Brush the foreground grass to bend nearby blades. A fingertip works too, and swiping still scrolls normally.

Scroll down or choose **Scroll to enter**. The landscape keeps moving under the glass as the profile, quest log, character sheet and contact details come into view. **Base camp** or the wordmark takes you back to the lake.

- **Gust** sends a wave through the meadow. **Rain** toggles the rain and its surface ripples.
- **Pause** freezes the scene. Visitors who prefer reduced motion start paused. The time settings still work.
- The speaker enables locally synthesised camp ambience. Sound starts off.

The scene is drawn live in Canvas 2D. It uses no background video, downloaded scripts, external fonts or tracking. Browsers without JavaScript get the bundled still landscape, the résumé and expandable project notes. Browsers without backdrop blur use a denser background behind the text.

## Time of day

**Auto** follows each visitor’s device clock. It works offline and needs no location permission. The palette, sky, meadow and controls update together, even when a page stays open. The sun or moon moves as the hours pass.

| Local time | Scene |
| --- | --- |
| 05:00 to 09:00 | Morning with warm light and a pale gold sky |
| 09:00 to 17:00 | Day with blue skies and a green meadow |
| 17:00 to 20:00 | Sunset with amber grass and violet hills |
| 20:00 to 05:00 | Night with a full moon, stars and fireflies |

Select the sky icon beside the sound control to preview a scene. Select **Auto** or reload the page to resume clock-based changes. The pause control stops ambient motion. People who prefer reduced motion start with a still scene and can still use the time picker.

To adjust the schedule, edit the four `start` values in `theme.js`. They are minutes after midnight, in ascending order. For example, use `6*60+30` to start the morning at 06:30. The menu times update from the same values.

## Campfire and side quests

Hover over the green-cloaked character beside the fire, tap it on a phone or reach it with Tab. The portrait on the character sheet offers the same treat. Choose **Take one** for a toasted marshmallow. **No thanks**, Escape or a click outside closes the invitation.

Choose **Side quests** to open the three research projects. Each has field notes, a GitHub link and a short puzzle. A wrong answer reveals a hint. A solved card keeps its check mark until the page reloads.

- [Stock Market News Prediction](https://github.com/raj-srivastav28/STOCK-MARKET-NEWS-PREDICTION) asks how volatility affects a stock’s weight. The performance figures are historical backtest results before costs.
- [NIFTY 50 Market Regime Detection](https://github.com/raj-srivastav28/Market_Regime_Detection) asks how much of a position to keep during market stress. The notes discuss look-ahead bias in the original test.
- [QAOA Portfolio Optimization](https://github.com/raj-srivastav28/qaoa_portfolio) asks how many portfolios you can form by picking four of twelve stocks. The results come from noiseless simulations.

Choose **Campus** to see Coordinator at Arbitrage and Head of Outreach & PR at the Computing and Networking Council. The **Character** section includes Raj’s degree, running profile, research experience, achievements and tools. The field notes and puzzles work offline.

## Upload to GitHub

1. Create a repository, for example `rajs-realm`. Choose **Private** to keep a personal backup.
2. Open the repository’s upload page. In an empty repository, choose **uploading an existing file**. In an existing repository, choose **Add file → Upload files**.
3. Drag the **contents of the extracted folder** into the upload area, including `assets/` and `tools/`. Commit the files to the `main` branch. Check that `index.html` is visible beside `assets/` on the repository’s first page.

A private repository with Pages disabled keeps this copy private. A standard personal GitHub Pages deployment makes the résumé and contact details accessible on the web. [GitHub file uploads](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) · [GitHub Pages visibility and publishing](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

### Publish with GitHub Pages

1. When ready to publish, open **Settings → Pages** in the repository. GitHub Free supports Pages from public repositories.
2. Set **Source** to **Deploy from a branch**, choose **main** and **/(root)**, then save.
3. After deployment, use **Visit site** on the Pages settings screen. A project repository named `rajs-realm` normally appears at `https://YOUR-USERNAME.github.io/rajs-realm/`. To use your account homepage, choose the repository name `YOUR-USERNAME.github.io`.

The included `.nojekyll` file tells Pages to serve the static files directly. [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)

### Update an existing copy

Replace the previous site files with the contents of this archive. Include the complete assets folder. The HTML, styles and scripts work together, so replace all five root website files at the same time. If your host caches the old CSS or scripts, refresh its cache after uploading.

## Use another host

Upload the folder containing `index.html` to your static host. For a host that imports a Git repository, select its **Static** or **Other** preset, leave the build command empty, and set the publish directory to `.` (the repository root). Relative asset paths support domains and project subdirectories. For a manual upload, the runtime files are `index.html`, `styles.css`, `theme.js`, `world.js`, `interface.js` and the complete `assets/` folder.

## Edit the site

| Change | File |
| --- | --- |
| Marshmallow invitation, quest notes, answers, biography, skills, contact details or links | `index.html` |
| Glass tint, blur, type, responsive layouts and breakpoints | `styles.css` |
| Time schedule, automatic switching and previews | `theme.js` |
| ASCII scene, sky, waterfall, water, rain, wind, traveller and pointer effects | `world.js` |
| Character dialogue, puzzles, navigation, dialogs, filters, audio and email copying | `interface.js` |
| Résumé download | Replace `assets/Raj_Srivastav_Resume.pdf` or run `py tools/resume.py path/to/new-resume.pdf` |
| Still fallback landscapes, portrait and quest illustrations | `tools/artwork.py` |
| Pixel lettering, icons and web fonts | `tools/type_and_icons.py` |

To regenerate the included artwork or fonts, install the optional Python tools and run the script for the asset you changed. Run these commands in the extracted folder. The scripts write into `assets/`. The original font files and their licences are under `tools/font-sources/`.

```sh
py -m pip install -r tools/requirements.txt
py tools/artwork.py
py tools/type_and_icons.py
```

The PDF is the supplied résumé. The optional `py tools/resume.py` command checks the bundled file without changing it. Add the path to a different PDF to replace it. After replacing the résumé, edit the on-page text separately in `index.html`. To update the address, change both the visible email and the `mailto:` link. The copy button reads that visible text.
