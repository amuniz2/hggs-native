# HGGS Pantry for Android

This is a React Native rewrite of the original HGGS app. It keeps the pantry, shopping, and store workflows and can import an existing HGGS backup. This ZIP contains the source project and setup instructions. A standalone Android APK is still pending. [Original Ionic repository](https://github.com/amuniz2/ionic-hggs-app)

## Try it on your phone

1. Unzip the project on your computer. Install Node.js 22.13 or later and open a terminal in the extracted `hggs-native` folder.
2. Run these two commands.

   ```sh
   npm ci
   npm start
   ```

3. Install Expo Go on your Android phone. Connect the phone and computer to the same Wi-Fi network, then scan the QR code from the terminal with Expo Go. [Expo setup instructions](https://docs.expo.dev/get-started/start-developing/)

The project uses TypeScript, Expo SDK 58, and React Native 0.88. Android stores pantry data locally in SQLite. Barcode lookup uses Open Food Facts and requires an internet connection. The new Android package ID is `com.amuniz.hggspantry` so a standalone build can be installed alongside the Ionic app.

## Move your data

1. In the original app, open **Pantry Items**, tap the share control, and save the `grocery-data.hggs` attachment somewhere you can open on the phone.
2. In HGGS Pantry, open **Pantry → Import backup** and select that file.
3. Review the item and store counts, then confirm the import.

The importer reads both plain JSON backups and the double-encoded format written by the Ionic exporter. It merges items and stores by name and remaps their location IDs. **Export backup** writes a `.hggs` file. Item photos taken in the new app remain on the device and are excluded from backup files.

## Workflows

- **Pantry** supports searching, adding, editing, and deleting items, including quantities, units, photos, and locations at multiple stores. Mark an item as needed to add it to Shopping.
- **Shopping** supports a store filter, aisle and section groups, cart checkboxes, adding directly to a group, and sharing a text list.
- **Stores** supports adding or renaming stores, editing aisles and sections, and viewing the items assigned to each store. Renaming an aisle or section also updates its item locations.

## Original app review

I reviewed Ionic commit `5570d00` and used the pantry, store, and shopping screens and backup schema to guide the rewrite. [Reviewed commit](https://github.com/amuniz2/ionic-hggs-app/commit/5570d00cabf4d1a22177e24bfbbc9310a85756c9)

- The old project mixes Angular 15 runtime packages with Angular 9 compiler and CLI packages and TypeScript 3.8. The rewrite uses one Expo SDK to keep the React Native and device module versions aligned.
- The legacy database inserts some item fields directly into SQL strings. A name with an apostrophe can break a save. The rewrite uses SQLite parameters for persistence.
- The old barcode lookup includes a RapidAPI credential in the source and bundled client. The rewrite uses Open Food Facts and supports manual entry. If the original credential is still active, revoke it through RapidAPI.

## Verify

Run `npm run typecheck` and `npm test`. The tests cover the legacy backup format, repeated imports, location references, and aisle changes. Run `npx expo export --platform android --output-dir dist/android` to check that the Android JavaScript bundle builds. Use an Android phone to verify camera permissions, scanning, and the native share sheet.

The browser smoke test used a sample legacy backup and checked import, cart state after a reload, aisle renaming, list sharing, and backup export. A native APK and device test are still pending. The dependency audit reported a [moderate minimatch advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249) in Expo's fingerprinting dependency.
