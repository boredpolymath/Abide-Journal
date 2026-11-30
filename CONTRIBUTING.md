# Contributing to Abide Journal

Open a [GitHub issue](https://github.com/boredpolymath/Abide-Journal/issues/new/choose) to describe a bug or a change that would help you meditate, journal, or revisit a passage. Use invented journal entries in reports and screenshots.

To contribute code, fork the repository, create a branch, and follow the local setup in the [README](README.md). The app runs directly from the repository root.

- For journal behavior, start in `app.js`. For storage and backup compatibility, see `data.js`.
- For layout and appearance, see `index.html` and `style.css`. Check the affected screen at phone and desktop widths in light and dark themes.
- If you change cached app files, update the cache version in `sw.js` and add any new runtime assets to its file list. Reload the updated app and check it offline.
- For persistence changes, use a disposable browser profile. Save a draft, resume it, and export and restore sample data before submitting.

Open a pull request against `main` describing the user-visible change and the checks you ran. Please follow the [code of conduct](CODE_OF_CONDUCT.md).

## Run the meditation journey test

Run this command from the repository root.

```sh
node tests/meditation-journey.mjs
```

The test requires Node.js 20 or newer and a recent Chrome or Chromium. Set `CHROME_BIN` to the browser executable if it is installed in a custom location. The test serves the app on a temporary loopback port and uses disposable browser profiles. At 390px and 1440px, it checks guided draft recovery after an offline reload, reflection and commitment follow-up, backup restore into an empty profile, malformed import rejection, and safe service worker updates. It checks keyboard navigation and focus recovery in the passage editor and backup dialog, mobile reflow, and cold-start dashboard paint in Chrome.

## Run the cross-browser journey

With Python Playwright and its WebKit browser already installed, run `python3 tests/cross-browser.py webkit`. Pass `firefox` for the corresponding Firefox test. The test uses a local server and disposable browser contexts. It cuts the origin connection after first load to verify offline behavior.
