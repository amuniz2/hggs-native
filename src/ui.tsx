import React from "react";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export const colors = {
  paper: "#F7F7EF",
  white: "#FFFFFF",
  ink: "#18291F",
  soft: "#506257",
  green: "#20583D",
  mint: "#E0EDDC",
  border: "#D9E1D7",
  warning: "#8E342C",
  peach: "#F2E3D3",
};

export function Button({
  title,
  onPress,
  kind = "primary",
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  kind?: "primary" | "secondary" | "danger";
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        kind === "primary" ? styles.primary : styles.secondary,
        (disabled || pressed) && styles.dim,
      ]}
    >
      <Text
        style={[
          styles.buttonLabel,
          kind === "primary" && styles.white,
          kind === "danger" && styles.danger,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.soft}
        {...props}
        style={[styles.input, props.multiline && styles.multiline, props.style]}
      />
    </View>
  );
}

export function ChoiceField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        style={[styles.input, styles.row, styles.space]}
        onPress={() => setOpen(!open)}
      >
        <Text style={styles.body}>
          {options.find((option) => option.value === value)?.label ?? "Choose"}
        </Text>
        <Text style={styles.body}>{open ? "−" : "⌄"}</Text>
      </Pressable>
      {open && (
        <View style={styles.optionList}>
          {options.map((option) => (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: value === option.value }}
              onPress={() => {
                onChange(option.value);
                setOpen(false);
              }}
              style={[styles.option, value === option.value && styles.selected]}
            >
              <Text style={styles.body}>{option.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export function Check({
  checked,
  label,
  onPress,
}: {
  checked: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={styles.checkTarget}
    >
      <View style={[styles.check, checked && styles.checked]}>
        {checked && <Text style={styles.white}>✓</Text>}
      </View>
    </Pressable>
  );
}

export function Editor({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.screen}>
        <View style={[styles.editorHeader, styles.row, styles.space]}>
          <Text accessibilityRole="header" style={styles.h2}>
            {title}
          </Text>
          <Button kind="secondary" title="Close" onPress={onClose} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.editorBody}
        >
          {children}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export function Empty({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <View style={styles.empty}>
      <Text style={styles.h2}>{title}</Text>
      <Text style={styles.muted}>{description}</Text>
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.green} size="large" />
    </View>
  );
}

export function confirm(
  title: string,
  message: string,
  action: string,
  onConfirm: () => void,
  destructive = false,
) {
  if (Platform.OS === "web") {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    {
      text: action,
      style: destructive ? "destructive" : "default",
      onPress: onConfirm,
    },
  ]);
}

export function messageFrom(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  space: { justifyContent: "space-between" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  h1: {
    color: colors.ink,
    fontSize: 37,
    lineHeight: 44,
    fontWeight: "800",
    letterSpacing: -1.4,
  },
  h2: { color: colors.ink, fontSize: 21, fontWeight: "700", flexShrink: 1 },
  label: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  body: { color: colors.ink, fontSize: 16, flexShrink: 1 },
  muted: { color: colors.soft, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  notice: { color: colors.warning, fontSize: 14, lineHeight: 20 },
  white: { color: colors.white },
  danger: { color: colors.warning },
  button: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    flexShrink: 1,
  },
  primary: { backgroundColor: colors.green },
  secondary: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonLabel: {
    color: colors.green,
    fontWeight: "700",
    fontSize: 14,
    textAlign: "center",
  },
  dim: { opacity: 0.58 },
  field: { gap: 6 },
  input: {
    color: colors.ink,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 16,
    minHeight: 46,
  },
  multiline: { minHeight: 82, textAlignVertical: "top" },
  optionList: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    overflow: "hidden",
  },
  option: { padding: 13, minHeight: 44 },
  selected: { backgroundColor: colors.mint },
  checkTarget: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  check: {
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.green,
  },
  checked: { backgroundColor: colors.green },
  editorHeader: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  editorBody: {
    padding: 20,
    paddingBottom: 42,
    gap: 16,
    width: "100%",
    maxWidth: 700,
    alignSelf: "center",
  },
  empty: {
    padding: 20,
    gap: 6,
    backgroundColor: colors.mint,
    borderRadius: 20,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
});
