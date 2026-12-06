import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { decodeBackup, encodeBackup, mergeBackup } from "./src/backup";
import { openBackup, shareFile } from "./src/files";
import { ItemEditor } from "./src/ItemEditor";
import {
  matches,
  nextId,
  shoppingGroups,
  shoppingText,
  sortByName,
  type Item,
  type Location,
  type Pantry,
} from "./src/model";
import { readPantry, writePantry } from "./src/storage";
import { StoreEditor, type Commit } from "./src/StoreEditor";
import {
  Button,
  Check,
  ChoiceField,
  Empty,
  Field,
  Loading,
  colors,
  confirm,
  messageFrom,
  styles,
} from "./src/ui";

type Tab = "Pantry" | "Shopping" | "Stores";
type EditorState =
  | { type: "item"; item?: Item; initialLocation?: Location; scan?: boolean }
  | { type: "store"; storeId?: number };
const tabs: Tab[] = ["Pantry", "Shopping", "Stores"];
const tabIcon: Record<Tab, string> = {
  Pantry: "▤",
  Shopping: "✓",
  Stores: "⌂",
};

function PantryApp() {
  const [state, setState] = useState<Pantry>();
  const [tab, setTab] = useState<Tab>("Pantry");
  const [filter, setFilter] = useState("");
  const [editor, setEditor] = useState<EditorState>();
  const [notice, setNotice] = useState("");
  const [backupBusy, setBackupBusy] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const current = useRef<Pantry>(undefined);
  const pending = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    readPantry()
      .then((data) => {
        if (!active) return;
        current.current = data;
        setState(data);
      })
      .catch((error) => {
        if (active) setNotice(messageFrom(error));
      });
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  const commit: Commit = (mutate) => {
    const result = pending.current.then(async () => {
      if (!current.current) throw new Error("Pantry data is unavailable.");
      const next = mutate(current.current);
      await writePantry(next);
      current.current = next;
      setState(next);
    });
    pending.current = result.catch(() => {});
    return result;
  };
  const report = (error: unknown) => setNotice(messageFrom(error));
  const closeEditor = () => setEditor(undefined);
  const openItem = (item: Item) => setEditor({ type: "item", item });
  const updateItem = (id: number, patch: (item: Item) => Item) =>
    commit((data) => ({
      ...data,
      items: data.items.map((item) => (item.id === id ? patch(item) : item)),
    }));

  function addDefaultShoppingItems() {
    const pantry = state;
    pantry?.items.forEach((item) => {
      item.need = item.need || item.default;
    });
    setState(pantry);
  }

  async function saveItem(item: Item) {
    await commit((data) => {
      const locations = item.locations.filter(
        (location, index, list) =>
          list.findIndex(
            (row) =>
              row.storeId === location.storeId &&
              row.aisle === location.aisle &&
              row.section === location.section,
          ) === index,
      );
      const saved = { ...item, locations };
      if (item.id)
        return {
          ...data,
          items: data.items.map((row) => (row.id === item.id ? saved : row)),
        };
      return {
        ...data,
        items: [...data.items, { ...saved, id: nextId(data.items) }],
      };
    });
    closeEditor();
  }

  async function backup(action: "import" | "export") {
    setNotice("");
    setBackupBusy(true);
    try {
      if (action === "export") {
        await shareFile(
          "grocery-data.hggs",
          encodeBackup(current.current!),
          "application/json",
        );
      } else {
        const selected = await openBackup();
        if (!selected) return;
        const imported = decodeBackup(selected.text);
        confirm(
          "Import pantry backup?",
          `${selected.name} contains ${imported.items.length} items and ${imported.stores.length} stores. Matching names will be updated.`,
          "Import",
          () =>
            void commit((data) => mergeBackup(data, imported))
              .then(() => setNotice("Pantry backup imported."))
              .catch(report),
        );
      }
    } catch (error) {
      report(error);
    } finally {
      setBackupBusy(false);
    }
  }

  if (!state)
    return (
      <SafeAreaView style={styles.screen}>
        {notice ? (
          <View style={page.content}>
            <Empty title="Couldn’t open your pantry" description={notice} />
            <Button
              title="Try again"
              onPress={() => {
                setNotice("");
                setLoadAttempt((count) => count + 1);
              }}
            />
          </View>
        ) : (
          <Loading />
        )}
      </SafeAreaView>
    );

  const selectedStore = state.stores.find(
    (store) => store.id === state.activeStoreId,
  );
  const groups = shoppingGroups(state, filter);
  const allGroups = shoppingGroups(state);
  const listItems = new Map(
    allGroups.flatMap((group) =>
      group.items.map((item) => [item.id, item] as const),
    ),
  );
  const cartCount = [...listItems.values()].filter(
    (item) => item.inCart,
  ).length;
  const shoppingLocation = selectedStore
    ? { storeId: selectedStore.id, aisle: "", section: "" }
    : undefined;
  const visibleItems = sortByName(state.items).filter((item) =>
    matches(item, filter),
  );

  function listRow(item: Item, shopping: boolean) {
    const checked = shopping ? item.inCart : item.need;
    const detail =
      shopping || item.need
        ? [item.quantityNeeded, item.units]
            .filter((value) => value !== "")
            .join(" ")
        : "";
    return (
      <View key={item.id} style={page.itemRow}>
        <Check
          checked={checked}
          label={`${shopping ? "In cart" : "Needed"} — ${item.name}`}
          onPress={() =>
            void updateItem(item.id, (previous) =>
              shopping
                ? { ...previous, inCart: !previous.inCart }
                : {
                    ...previous,
                    need: !previous.need,
                    inCart: false,
                    quantityNeeded: previous.need
                      ? previous.quantityNeeded
                      : previous.defaultQuantity,
                  },
            ).catch(report)
          }
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit ${item.name}`}
          onPress={() => openItem(item)}
          style={page.itemMain}
        >
          <Text style={[page.itemName, shopping && checked && page.inCart]}>
            {item.name}
          </Text>
          {!!item.description && (
            <Text numberOfLines={1} style={styles.muted}>
              {item.description}
            </Text>
          )}
        </Pressable>
        {!!detail && <Text style={page.quantity}>{detail}</Text>}
      </View>
    );
  }

  async function shareList() {
    try {
      const message = shoppingText(allGroups, selectedStore?.name);
      if (Platform.OS === "web")
        await shareFile("shopping-list.txt", message, "text/plain");
      else await Share.share({ title: "Grocery shopping list", message });
    } catch (error) {
      report(error);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={page.content}
      >
        <View style={[styles.row, styles.space]}>
          <Text accessibilityRole="header" style={styles.h1}>
            {tab}
          </Text>
          <Button
            title={tab === "Stores" ? "+ Add store" : "+ Add item"}
            onPress={() =>
              setEditor(
                tab === "Stores"
                  ? { type: "store" }
                  : {
                      type: "item",
                      initialLocation:
                        tab === "Shopping" ? shoppingLocation : undefined,
                    },
              )
            }
          />
        </View>
        {!!notice && (
          <View style={page.banner}>
            <Text accessibilityLiveRegion="polite" style={styles.muted}>
              {notice}
            </Text>
            <Button
              kind="secondary"
              title="Dismiss"
              onPress={() => setNotice("")}
            />
          </View>
        )}

        {tab === "Pantry" && (
          <>
            <View style={page.summary}>
              <Text style={page.summaryNumber}>{state.items.length}</Text>
              <View>
                <Text style={styles.label}>Pantry items</Text>
                <Text style={styles.muted}>
                  {state.items.filter((item) => item.need).length} on your
                  shopping list
                </Text>
              </View>
            </View>
            <View style={styles.wrap}>
              {Platform.OS !== "web" && (
                <Button
                  kind="secondary"
                  title="Scan barcode"
                  onPress={() => setEditor({ type: "item", scan: true })}
                />
              )}
              <Button
                kind="secondary"
                title="Import backup"
                disabled={backupBusy}
                onPress={() => void backup("import")}
              />
              <Button
                kind="secondary"
                title="Export backup"
                disabled={backupBusy}
                onPress={() => void backup("export")}
              />
              <Button
                kind="secondary"
                title="Add default"
                onPress={() => void addDefaultShoppingItems()}
              />
            </View>
            <Field
              label="Search pantry"
              value={filter}
              onChangeText={setFilter}
              placeholder="Find an item"
            />
            {visibleItems.length ? (
              <View style={page.list}>
                {visibleItems.map((item) => listRow(item, false))}
              </View>
            ) : (
              <Empty
                title={filter ? "No matches" : "Your pantry is empty"}
                description={
                  filter
                    ? "Try a different search."
                    : "Add an item or import a backup from HGGS."
                }
              />
            )}
          </>
        )}

        {tab === "Shopping" && (
          <>
            <View style={[page.summary, page.shoppingSummary]}>
              <Text style={page.summaryNumber}>
                {listItems.size - cartCount}
              </Text>
              <View>
                <Text style={styles.label}>Left to shop</Text>
                <Text style={styles.muted}>{cartCount} in cart</Text>
              </View>
            </View>
            <ChoiceField
              label="Shopping store"
              value={String(state.activeStoreId ?? "")}
              options={[
                { value: "", label: "All stores" },
                ...sortByName(state.stores).map((store) => ({
                  value: String(store.id),
                  label: store.name,
                })),
              ]}
              onChange={(id) =>
                void commit((data) => ({
                  ...data,
                  activeStoreId: id ? Number(id) : null,
                })).catch(report)
              }
            />
            <View style={styles.wrap}>
              <Button
                kind="secondary"
                title="Share shopping list"
                disabled={!allGroups.length}
                onPress={() => void shareList()}
              />
            </View>
            <Field
              label="Search shopping list"
              value={filter}
              onChangeText={setFilter}
              placeholder="Find an item"
            />
            {groups.map((group) => (
              <View key={group.key} style={page.section}>
                <View style={[styles.row, styles.space]}>
                  <Text style={styles.h2}>{group.title}</Text>
                  {selectedStore && (
                    <Button
                      kind="secondary"
                      title="Add here"
                      onPress={() =>
                        setEditor({
                          type: "item",
                          initialLocation: group.location ?? shoppingLocation,
                        })
                      }
                    />
                  )}
                </View>
                <View style={page.list}>
                  {group.items.map((item) => listRow(item, true))}
                </View>
              </View>
            ))}
            {!groups.length && (
              <Empty
                title={filter ? "No matches" : "Nothing to shop for here"}
                description={
                  filter
                    ? "Try a different search."
                    : "Mark pantry items as needed, or add an item to this list."
                }
              />
            )}
          </>
        )}

        {tab === "Stores" && (
          <>
            {state.stores.length ? (
              <View style={page.list}>
                {sortByName(state.stores).map((store) => (
                  <Pressable
                    key={store.id}
                    accessibilityRole="button"
                    onPress={() =>
                      setEditor({ type: "store", storeId: store.id })
                    }
                    style={[page.itemRow, styles.space]}
                  >
                    <View style={page.itemMain}>
                      <Text style={page.itemName}>{store.name}</Text>
                      <Text style={styles.muted}>
                        {store.aisles.length} aisles · {store.sections.length}{" "}
                        sections
                      </Text>
                    </View>
                    <Text style={styles.muted}>›</Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <Empty
                title="No stores yet"
                description="Add a store to organize your shopping list by aisle and section."
              />
            )}
          </>
        )}
      </ScrollView>
      <View style={page.navigation}>
        {tabs.map((target) => (
          <Pressable
            key={target}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === target }}
            onPress={() => {
              setTab(target);
              setFilter("");
              setNotice("");
            }}
            style={[page.tab, tab === target && page.activeTab]}
          >
            <Text style={page.tabIcon} aria-hidden>
              {tabIcon[target]}
            </Text>
            <Text style={page.tabLabel}>{target}</Text>
          </Pressable>
        ))}
      </View>
      {editor?.type === "item" && (
        <ItemEditor
          item={editor.item}
          initialLocation={editor.initialLocation}
          startScan={editor.scan}
          stores={state.stores}
          onClose={closeEditor}
          onSave={saveItem}
          onDelete={async (id) => {
            await commit((data) => ({
              ...data,
              items: data.items.filter((item) => item.id !== id),
            }));
            closeEditor();
          }}
        />
      )}
      {editor?.type === "store" && (
        <StoreEditor
          store={state.stores.find((store) => store.id === editor.storeId)}
          state={state}
          commit={commit}
          onClose={closeEditor}
          onItem={openItem}
        />
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <PantryApp />
    </SafeAreaProvider>
  );
}

const page = StyleSheet.create({
  content: {
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
    padding: 20,
    paddingBottom: 32,
    gap: 16,
  },
  summary: {
    backgroundColor: colors.mint,
    borderRadius: 20,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  shoppingSummary: { backgroundColor: colors.peach },
  summaryNumber: {
    fontSize: 38,
    lineHeight: 44,
    fontWeight: "800",
    color: colors.green,
    letterSpacing: -1,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 62,
    padding: 8,
    paddingRight: 14,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
  },
  itemMain: { flex: 1, paddingVertical: 5, paddingHorizontal: 6, minWidth: 0 },
  itemName: { fontSize: 17, fontWeight: "700", color: colors.ink },
  inCart: { textDecorationLine: "line-through", color: colors.soft },
  quantity: {
    color: colors.green,
    fontWeight: "700",
    maxWidth: "26%",
    textAlign: "right",
  },
  list: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderColor: colors.border,
    borderWidth: 1,
    overflow: "hidden",
  },
  section: { gap: 8 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.peach,
    borderRadius: 12,
    padding: 10,
  },
  navigation: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    paddingVertical: 7,
    paddingHorizontal: 12,
    gap: 8,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 50,
    borderRadius: 13,
  },
  activeTab: { backgroundColor: colors.mint },
  tabIcon: { fontSize: 18, color: colors.green, fontWeight: "700" },
  tabLabel: { fontSize: 13, color: colors.green, fontWeight: "700" },
});
