# Abide Journal

Abide Journal is a private, offline-first Scripture meditation journal. Bring a passage you want to spend time with, reflect on it in your own words, and choose something to put into practice. When you return, your draft or next commitment is waiting on **Today**.

## Your first meditation

1. Open **Today → Begin meditation**. Enter a Scripture reference and, if you like, paste the passage text from your preferred translation.
2. Select **Choose a guide → Morning reflection** to open its prompts. If the prompts are collapsed, use **Show guided prompts**. You can browse or edit guides from the meditation and return to the passage you were reading.
3. Write your reflection and record a commitment. If you need to pause, choose **Finish later**. Use **Continue meditation** on Today to pick up your draft.
4. Return to **Follow up** to record how your commitment went. Open **Weekly review** to revisit reflections and choose a passage to carry into the following week.

Your passage library grows as you write. Add topics, mark favorites, or keep a passage in your review list to find it again. Desktop and mobile layouts share the same journal workflow and support light, dark, and system appearance.

## Run it locally

You need Python 3 and a browser with IndexedDB and service worker support. Chrome and Safari are the release targets. See the [release checks](docs/release-checks.md) for verified browsers and devices.

If you have the release ZIP, extract it and run the last command below from the extracted folder. To run from source, clone the repository first.

```sh
git clone https://github.com/boredpolymath/Abide-Journal.git
cd Abide-Journal
python3 -m http.server 8765 --bind 127.0.0.1
```

Open [Abide Journal on localhost](http://127.0.0.1:8765/). On macOS, you can instead double-click **Open Abide Journal.command** in the project folder. The launcher starts the server and opens your browser.

Open the journal once while the local server is running so the app can cache its files. You can then revisit the same address offline or install the journal from a compatible browser. The loopback server is accessible on the computer running it. Use a narrow browser window to try the mobile layout locally.

## Where your writing lives

Passages, drafts, guides, commitments, and reflections stay in IndexedDB in the browser profile and site address you used. Clearing site data can erase them. **Settings** lets you export a JSON backup and restore it in another browser or on another device. The export contains your journal text in readable form, so keep regular backups somewhere private. For a restore, open **Settings → Import data**, choose your JSON file, and confirm the record counts. Abide Journal uses the Scripture reference and optional passage text you provide. [Backup format and import behavior](docs/backup-format.md)

## Project and community

The app uses HTML, CSS, and JavaScript, with a service worker for offline access. All runtime assets are bundled. For changes, bug reports, or feature ideas, see the [contributing guide](CONTRIBUTING.md). Community participation follows the [code of conduct](CODE_OF_CONDUCT.md). Report security issues through the [security policy](SECURITY.md).

Abide Journal is available under the [MIT License](LICENSE). The bundled Google Sans Flex fonts use the [SIL Open Font License](assets/OFL.txt). The dawn landscapes are generated artwork.

## PWA deployment safeguards

See [PWA_DEPLOYMENT.md](PWA_DEPLOYMENT.md) for app identity isolation, deployment checks, and repair of an old conflicting shortcut.
