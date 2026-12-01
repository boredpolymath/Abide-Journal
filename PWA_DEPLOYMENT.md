# PWA identity isolation

The installed identity of this app is https://boredpolymath.github.io/Abide-Journal/.

Manifest id is /Abide-Journal/. It is resolved from the origin root under the Web App Manifest specification. A value of ./ identifies the hostname root and can replace another installed project that uses the same value.

The deployment guard checks repository ownership, manifest identity, launch URL, scope, title, icon paths and cache ownership before upload. Service-worker regression checks seed a foreign cache and verify it survives activation, is never read for fallback, and is never populated by an out-of-scope request.

## Repair an installation affected by the old shared identity

Open each app's explicit browser URL and export its saved records using its backup feature before changing installed shortcuts. Check that each backup opens correctly in the corresponding app.

After the corrected manifests are live, install each app separately from its own URL. The browser may keep an existing shortcut attached to the old hostname-root identity. Remove that obsolete shortcut after the new installations work. Keep browser site data when removing it. Avoid any option to delete site data or clear browsing data, since the apps share the same hostname and records could be affected.

The app cannot safely rename an already installed conflicting identity through a manifest change. Existing installed shortcuts may therefore require this one-time repair.

## Shared origin

GitHub Pages projects under boredpolymath.github.io share an origin. Distinct IDs, scopes and cache namespaces prevent accidental app replacement and cache interference. They do not provide security isolation from other code served on that hostname.

[Web App Manifest identity specification](https://www.w3.org/TR/appmanifest/#id-member)
