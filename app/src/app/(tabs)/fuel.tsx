import { FloatingCard } from "@/components/FloatingCard";
import { Screen } from "@/components/Screen";
import { Type } from "@/components/Type";

export default function FuelScreen() {
  return (
    <Screen title="Fuel">
      <FloatingCard>
        <Type variant="title">Not built yet</Type>
        <Type variant="caption" tone="muted">
          Food log by meal, quick add, barcode scan and saved meals land here.
        </Type>
      </FloatingCard>
    </Screen>
  );
}
