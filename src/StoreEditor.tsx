import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  locationUsed,
  nextId,
  removeStore,
  renameLocation,
  sortByName,
  storeLayout,
  type Item,
  type Pantry,
  type Store,
} from "./model";
import { Button, Editor, Field, confirm, messageFrom, styles } from "./ui";

export type Commit = (mutate: (current: Pantry) => Pantry) => Promise<void>;

export function StoreEditor({
  store,
  state,
  commit,
  onClose,
  onItem,
}: {
  store?: Store;
  state: Pantry;
  commit: Commit;
  onClose: () => void;
  onItem: (item: Item) => void;
}) {
  const [name, setName] = useState(store?.name ?? "");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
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
  async function saveStore() {
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Enter a store name.");
    await commit((data) => {
      if (
        data.stores.some(
          (row) =>
            row.id !== store?.id &&
            row.name.toLowerCase() === trimmed.toLowerCase(),
        )
      ) {
        throw new Error("A store already has that name.");
      }
      const existing = store && data.stores.find((row) => row.id === store.id);
      return storeLayout(
        data,
        existing
          ? { ...existing, name: trimmed }
          : {
              id: nextId(data.stores),
              name: trimmed,
              aisles: [],
              sections: [],
            },
      );
    });
    if (!store) onClose();
  }

  return (
    <Editor title={store ? "Edit store" : "Add store"} onClose={onClose}>
      {notice !== "" && (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {notice}
        </Text>
      )}
      <Field label="Store name" value={name} onChangeText={setName} />
      <Button
        title={store ? "Save store name" : "Create store"}
        disabled={busy}
        onPress={() => void perform(saveStore)}
      />
      {store && (
        <>
          <LayoutList
            store={store}
            field="aisle"
            state={state}
            commit={commit}
          />
          <LayoutList
            store={store}
            field="section"
            state={state}
            commit={commit}
          />
          <View style={styles.card}>
            <Text style={styles.h2}>Items at this store</Text>
            {sortByName(
              state.items.filter((item) =>
                item.locations.some(
                  (location) => location.storeId === store.id,
                ),
              ),
            ).map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                style={styles.option}
                onPress={() => onItem(item)}
              >
                <Text style={styles.body}>{item.name}</Text>
              </Pressable>
            ))}
            {!state.items.some((item) =>
              item.locations.some((location) => location.storeId === store.id),
            ) && (
              <Text style={styles.muted}>
                Assign this store from an item’s location settings.
              </Text>
            )}
          </View>
          <Button
            kind="danger"
            title="Delete store"
            disabled={busy}
            onPress={() =>
              confirm(
                `Delete ${store.name}?`,
                "The store and its locations will be removed. Pantry items are kept.",
                "Delete",
                () =>
                  void perform(async () => {
                    await commit((data) => removeStore(data, store.id));
                    onClose();
                  }),
                true,
              )
            }
          />
        </>
      )}
    </Editor>
  );
}

function LayoutList({
  store,
  field,
  state,
  commit,
}: {
  store: Store;
  field: "aisle" | "section";
  state: Pantry;
  commit: Commit;
}) {
  const list = field === "aisle" ? "aisles" : "sections";
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function update(change: Parameters<Commit>[0]) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      await commit(change);
      setEditing(null);
      setDraft("");
    } catch (error) {
      setNotice(messageFrom(error));
    } finally {
      setBusy(false);
    }
  }

  function save() {
    const name = draft.trim();
    if (!name) return setNotice(`Enter a name for the ${field}.`);
    void update((data) => {
      const latest = data.stores.find((row) => row.id === store.id);
      if (!latest) throw new Error("This store is unavailable.");
      if (
        latest[list].some(
          (value) =>
            value !== editing && value.toLowerCase() === name.toLowerCase(),
        )
      ) {
        throw new Error(`That ${field} already exists.`);
      }
      return editing
        ? renameLocation(data, latest, field, editing, name)
        : storeLayout(data, { ...latest, [list]: [...latest[list], name] });
    });
  }

  return (
    <View style={styles.card}>
      <Text style={styles.h2}>{field === "aisle" ? "Aisles" : "Sections"}</Text>
      {notice !== "" && (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {notice}
        </Text>
      )}
      {[...store[list]]
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .map((name) => (
          <View key={name} style={[styles.row, styles.space]}>
            <Text style={styles.body}>{name}</Text>
            <View style={styles.wrap}>
              <Button
                kind="secondary"
                title="Rename"
                disabled={busy}
                onPress={() => {
                  setEditing(name);
                  setDraft(name);
                }}
              />
              {!locationUsed(state, store.id, field, name) && (
                <Button
                  kind="danger"
                  title="Remove"
                  disabled={busy}
                  onPress={() =>
                    confirm(
                      `Remove ${name}?`,
                      `This removes the unused ${field} from ${store.name}.`,
                      "Remove",
                      () =>
                        void update((data) => {
                          const latest = data.stores.find(
                            (row) => row.id === store.id,
                          );
                          if (
                            !latest ||
                            locationUsed(data, store.id, field, name)
                          )
                            throw new Error(`This ${field} is in use.`);
                          return storeLayout(data, {
                            ...latest,
                            [list]: latest[list].filter(
                              (value) => value !== name,
                            ),
                          });
                        }),
                      true,
                    )
                  }
                />
              )}
            </View>
          </View>
        ))}
      <Field
        label={editing ? `Rename ${field}` : `New ${field}`}
        value={draft}
        onChangeText={setDraft}
      />
      <View style={styles.wrap}>
        <Button
          title={editing ? "Save name" : `Add ${field}`}
          disabled={busy}
          onPress={save}
        />
        {editing && (
          <Button
            kind="secondary"
            title="Cancel rename"
            onPress={() => {
              setEditing(null);
              setDraft("");
            }}
          />
        )}
      </View>
    </View>
  );
}
