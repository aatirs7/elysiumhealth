import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { haptics } from "@/lib/haptics";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space, type } from "@/theme/tokens";
import { Type } from "./Type";

/**
 * The interactive vocabulary: a button that shows its work, a themed field,
 * and a segmented control. Three controls, one file, because every screen
 * uses all three and a fourth variant should have to argue its way in.
 *
 * PENDING STATES, NO OPTIMISM. The owner asked for this in as many words.
 * `PillButton` runs an async action and shows a spinner until the server has
 * actually answered; nothing anywhere flips its label before the write lands.
 */

export function PillButton({
  label,
  onPress,
  kind = "primary",
  disabled = false,
}: {
  label: string;
  onPress: () => Promise<void> | void;
  kind?: "primary" | "quiet";
  disabled?: boolean;
}) {
  const { t } = useTheme();
  const [working, setWorking] = useState(false);
  const blocked = disabled || working;

  return (
    <Pressable
      disabled={blocked}
      onPress={async () => {
        haptics.select();
        setWorking(true);
        try {
          await onPress();
        } finally {
          setWorking(false);
        }
      }}
      style={({ pressed }) => [
        styles.pill,
        kind === "primary"
          ? { backgroundColor: t.accent }
          : {
              backgroundColor: t.card.fill,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: t.card.border,
            },
        (pressed || blocked) && { opacity: 0.55 },
      ]}
    >
      {working ? (
        <ActivityIndicator
          size="small"
          color={kind === "primary" ? t.accentInk : t.text2}
        />
      ) : (
        <Type
          variant="body"
          style={{
            color: kind === "primary" ? t.accentInk : t.text,
            fontWeight: "600",
          }}
        >
          {label}
        </Type>
      )}
    </Pressable>
  );
}

/**
 * Native left-aligned typing, per the house alignment rule: a caret that
 * drifts as you type is a worse control than a left edge.
 */
export function Field(props: TextInputProps) {
  const { t } = useTheme();
  return (
    <TextInput
      placeholderTextColor={t.muted}
      {...props}
      style={[
        styles.field,
        {
          color: t.text,
          backgroundColor: t.card.fill,
          borderColor: t.card.border,
          fontSize: type.body.size,
        },
        props.style,
      ]}
    />
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const { t } = useTheme();
  return (
    <View
      style={[
        styles.segments,
        { backgroundColor: t.card.fill, borderColor: t.card.border },
      ]}
    >
      {options.map((option) => (
        <Pressable
          key={option.value}
          onPress={() => {
            haptics.select();
            onChange(option.value);
          }}
          style={[
            styles.segment,
            option.value === value && { backgroundColor: t.accentDim },
          ]}
        >
          <Type
            variant="caption"
            tone={option.value === value ? "accent" : "muted"}
          >
            {option.label}
          </Type>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 48,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xxl,
  },
  field: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.lg,
  },
  segments: {
    flexDirection: "row",
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 2,
  },
  segment: {
    flex: 1,
    alignItems: "center",
    paddingVertical: space.sm + 2,
    borderRadius: radius.pill,
  },
});
