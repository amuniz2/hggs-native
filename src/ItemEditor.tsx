import { CameraView, useCameraPermissions } from "expo-camera";
import { useRef, useState } from "react";
import { Image, Platform, Pressable, Text, View } from "react-native";
import { takePhoto } from "./files";
import {
  blankItem,
  sortByName,
  type Item,
  type Location,
  type Store,
} from "./model";
import { lookupBarcode } from "./products";
import {
  Button,
  Check,
  ChoiceField,
  Editor,
  Field,
  confirm,
  messageFrom,
  styles,
} from "./ui";

type Props = {
  item?: Item;
  initialLocation?: Location;
  stores: Store[];
  startScan?: boolean;
  onClose: () => void;
  onSave: (item: Item) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
};

export function ItemEditor({
  item,
  initialLocation,
  stores,
  startScan = false,
  onClose,
  onSave,
  onDelete,
}: Props) {
  const [draft, setDraft] = useState<Item>(
    () =>
      item ?? {
        ...blankItem(),
        locations: initialLocation ? [initialLocation] : [],
      },
  );
  const [normalQuantity, setNormalQuantity] = useState(
    String(draft.defaultQuantity),
  );
  const [neededQuantity, setNeededQuantity] = useState(
    String(draft.quantityNeeded),
  );
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(startScan && Platform.OS !== "web");
  const [permission, askPermission] = useCameraPermissions();
  const scannerLocked = useRef(false);
  const patch = (values: Partial<Item>) =>
    setDraft((previous) => ({ ...previous, ...values }));

  async function perform(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      await task();
    } catch (error) {
      setNotice(messageFrom(error));
    } finally {
      setBusy(false);
    }
  }

  function lookup(code: string) {
    patch({ barcode: code });
    return perform(async () => {
      const product = await lookupBarcode(code.trim());
      if (!product)
        return setNotice(
          "No product matched this barcode. Enter the item details below.",
        );
      setDraft((previous) => ({
        ...previous,
        name: previous.name.trim() ? previous.name : product.name,
        description: previous.description.trim()
          ? previous.description
          : product.description,
      }));
      setNotice(`Open Food Facts found ${product.name}.`);
    });
  }

  function changeLocation(index: number, location: Location) {
    setDraft((previous) => ({
      ...previous,
      locations: previous.locations.map((entry, i) =>
        i === index ? location : entry,
      ),
    }));
  }

  async function save() {
    const name = draft.name.trim();
    const defaultQuantity = Number(normalQuantity.replace(",", "."));
    const quantityNeeded = Number(neededQuantity.replace(",", "."));
    if (!name) return setNotice("Enter an item name.");
    if (
      !normalQuantity.trim() ||
      !neededQuantity.trim() ||
      ![defaultQuantity, quantityNeeded].every(
        (n) => Number.isFinite(n) && n >= 0,
      )
    ) {
      return setNotice("Enter non-negative quantities.");
    }
    await onSave({
      ...draft,
      name,
      description: draft.description.trim(),
      units: draft.units.trim(),
      barcode: draft.barcode?.trim(),
      defaultQuantity,
      quantityNeeded,
    });
  }

  return (
    <Editor title={item ? "Edit item" : "Add item"} onClose={onClose}>
      {notice !== "" && (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {notice}
        </Text>
      )}
      {scanning && (
        <View style={styles.card}>
          <View style={[styles.row, styles.space]}>
            <Text style={styles.h2}>Scan a barcode</Text>
            <Button
              kind="secondary"
              title="Cancel scan"
              onPress={() => setScanning(false)}
            />
          </View>
          {permission?.granted ? (
            <CameraView
              style={{ height: 240 }}
              facing="back"
              barcodeScannerSettings={{
                barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "itf14"],
              }}
              onBarcodeScanned={({ data }) => {
                if (scannerLocked.current) return;
                scannerLocked.current = true;
                setScanning(false);
                void lookup(data);
              }}
            />
          ) : (
            <Button
              title="Allow camera access"
              onPress={() =>
                void perform(async () => {
                  if (!(await askPermission()).granted)
                    setNotice(
                      "Allow camera access in Android settings or enter the barcode below.",
                    );
                })
              }
            />
          )}
        </View>
      )}
      <View style={styles.row}>
        <Field
          label="Item name"
          value={draft.name}
          onChangeText={(name) => patch({ name })}
        />
        <Check
          checked={draft.default}
          label="Default"
          onPress={() => patch({ default: !draft.default, inCart: false })}
        />
        <Text style={styles.body}>Usually Need</Text>
      </View>
      <Field
        label="Description"
        value={draft.description}
        onChangeText={(description) => patch({ description })}
        multiline
      />
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Field
            label="Usual quantity"
            value={normalQuantity}
            onChangeText={setNormalQuantity}
            keyboardType="decimal-pad"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="Quantity needed"
            value={neededQuantity}
            onChangeText={setNeededQuantity}
            keyboardType="decimal-pad"
          />
        </View>
      </View>
      <Field
        label="Units"
        value={draft.units}
        onChangeText={(units) => patch({ units })}
        placeholder="e.g. cans or pounds"
      />
      <View style={styles.row}>
        <Check
          checked={draft.need}
          label="Needed on shopping list"
          onPress={() => patch({ need: !draft.need, inCart: false })}
        />
        <Text style={styles.body}>Needed on shopping list</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.h2}>Store locations</Text>
        {draft.locations.map((location, index) => {
          const store = stores.find(
            (candidate) => candidate.id === location.storeId,
          );
          return (
            <View key={index} style={styles.card}>
              <ChoiceField
                label="Store"
                value={String(location.storeId)}
                options={sortByName(stores).map((row) => ({
                  value: String(row.id),
                  label: row.name,
                }))}
                onChange={(value) =>
                  changeLocation(index, {
                    storeId: Number(value),
                    aisle: "",
                    section: "",
                  })
                }
              />
              {store && (
                <>
                  <ChoiceField
                    label="Aisle"
                    value={location.aisle}
                    options={[
                      { value: "", label: "No aisle" },
                      ...store.aisles.map((name) => ({
                        value: name,
                        label: name,
                      })),
                    ]}
                    onChange={(aisle) =>
                      changeLocation(index, { ...location, aisle })
                    }
                  />
                  <ChoiceField
                    label="Section"
                    value={location.section}
                    options={[
                      { value: "", label: "No section" },
                      ...store.sections.map((name) => ({
                        value: name,
                        label: name,
                      })),
                    ]}
                    onChange={(section) =>
                      changeLocation(index, { ...location, section })
                    }
                  />
                </>
              )}
              <Button
                kind="secondary"
                title="Remove location"
                onPress={() =>
                  patch({
                    locations: draft.locations.filter((_, i) => i !== index),
                  })
                }
              />
            </View>
          );
        })}
        {stores.length ? (
          <Button
            kind="secondary"
            title="Add store location"
            onPress={() =>
              patch({
                locations: [
                  ...draft.locations,
                  { storeId: sortByName(stores)[0].id, aisle: "", section: "" },
                ],
              })
            }
          />
        ) : (
          <Text style={styles.muted}>
            Create a store in the Stores tab to add a location.
          </Text>
        )}
      </View>
      <View style={styles.card}>
        <Field
          label="Barcode"
          value={draft.barcode ?? ""}
          keyboardType="number-pad"
          onChangeText={(barcode) => patch({ barcode })}
        />
        <View style={styles.wrap}>
          <Button
            kind="secondary"
            title="Look up barcode"
            disabled={busy || !draft.barcode?.trim()}
            onPress={() => void lookup(draft.barcode ?? "")}
          />
          {Platform.OS !== "web" && (
            <Button
              kind="secondary"
              title="Scan barcode"
              disabled={busy}
              onPress={() => {
                scannerLocked.current = false;
                setScanning(true);
              }}
            />
          )}
        </View>
        <Text style={styles.muted}>Product lookup by Open Food Facts.</Text>
      </View>
      {Platform.OS !== "web" && (
        <View style={styles.card}>
          {draft.photoUri && (
            <Image
              source={{ uri: draft.photoUri }}
              accessibilityLabel="Item photo"
              style={{ width: "100%", height: 160, borderRadius: 12 }}
              resizeMode="contain"
            />
          )}
          <View style={styles.wrap}>
            <Button
              kind="secondary"
              title={draft.photoUri ? "Retake photo" : "Take photo"}
              disabled={busy}
              onPress={() =>
                void perform(async () => {
                  const photoUri = await takePhoto();
                  if (photoUri) patch({ photoUri });
                })
              }
            />
            {draft.photoUri && (
              <Pressable
                accessibilityRole="button"
                onPress={() => patch({ photoUri: undefined })}
              >
                <Text style={styles.danger}>Remove photo</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}
      <Button
        title={busy ? "Working…" : "Save item"}
        disabled={busy}
        onPress={() => void perform(save)}
      />
      {item && (
        <Button
          kind="danger"
          title="Delete item"
          disabled={busy}
          onPress={() =>
            confirm(
              `Delete ${item.name}?`,
              "This removes the item from pantry and shopping lists.",
              "Delete",
              () => void perform(() => onDelete(item.id)),
              true,
            )
          }
        />
      )}
    </Editor>
  );
}
