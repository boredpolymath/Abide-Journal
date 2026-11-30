# Release checks

Abide Journal’s first release covers local Scripture meditation, private journaling, and manual backups. A person can use it directly in a browser after opening it once with the local server running. The journal uses references and optional passage text entered by the reader.

## Browser targets

The release targets Chrome on desktop and Android, and Safari on macOS and iOS. The local release candidate is for testing on a computer. A physical phone needs to reach the same build on a secure origin to exercise PWA installation and offline launch.

## Checked on the development Mac

- Chrome at 390px and 1440px passed the guided draft journey, offline reload, commitment follow-up, and backup restore in a fresh profile. The release test also checks keyboard entry into a meditation, malformed backup rejection, and safe refresh after a new service worker takes control.
- Keyboard checks in Chrome at 390px and 1440px cover the skip link, passage validation and focus recovery, quiet mode, guide controls, and the import dialog. The dialog exposes its name and description in the accessibility tree, starts on Cancel, and restores focus after Escape. Confirming the import restores focus to Import data. Settings and History reflow at 320 CSS pixels in mobile emulation.
- The broader Chrome smoke test covered layout at 320px, 375px, 768px, and 1440px, save failure recovery, backup conflicts, data deletion, reconnection, and the absence of external requests in the tested workflows.
- The manifest uses standalone display and includes actual 192px and 512px PNG icons. Installation from a browser menu and offline relaunch as an installed app need device verification.
- The startup check uses two cold Chrome profiles at each width, 4× CPU slowdown, 150 ms simulated latency, 1.6 Mbps download and 750 kbps upload. It checks Chrome’s Largest Contentful Paint against the 2.5-second target. The four recorded runs measured 1,168–1,176 ms. These measurements describe loopback startup on the development machine under emulation.
- Playwright WebKit passed guided draft reload with the origin connection cut, reflection and commitment saving, and backup restore in a fresh browser context at 390px and 1440px.
- At actual 200% browser zoom in Chromium (640 CSS pixels), Today, the passage editor, Meditation guides, History, and Settings fit without horizontal overflow.

## Checks still open

- Run the core journey in native Safari on macOS. The automated WebKit result covers the engine. Safari WebDriver on the development Mac requires **Allow Remote Automation**, and the manual launch attempt timed out.
- In Chrome on Android and Safari on iOS, open the journal and install it if offered. Create a draft with a guided answer, close the installed app, disconnect, reopen it, and finish the reflection. Confirm the reflection appears in History and try exporting and restoring a backup with fictional entries.
- Complete a manual accessibility pass with a screen reader. Cover the passage editor, guides, quiet mode, history, settings, and dialogs. Check focus visibility, reading order, status and error announcements, and reflow at 200% zoom.
- Confirm prompt clarity and task discoverability with representative readers.
- For a hosted release, verify HTTPS on the chosen production origin and repeat the cold-start measurement there. A new origin has separate browser storage and existing users can move their journal using a backup.

Run the local release test using the command in [CONTRIBUTING.md](../CONTRIBUTING.md).
