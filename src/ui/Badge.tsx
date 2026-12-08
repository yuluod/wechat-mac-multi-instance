import { Text, View } from "nsh";

export function Badge(props: {
  label: string;
  tone?: "success" | "warning" | "info" | "danger" | "muted";
}) {
  const tone = props.tone ?? "muted";
  const classes =
    tone === "success" ? "bg-success-tint text-success" :
    tone === "warning" ? "bg-warning-tint text-warning" :
    tone === "info" ? "bg-info-tint text-info" :
    tone === "danger" ? "bg-danger-tint text-destructive" :
    "bg-muted text-muted-foreground";
  return (
    <View class={`self-start rounded-full px-2.5 py-1 ${classes}`}>
      <Text class="text-xs font-medium">{props.label}</Text>
    </View>
  );
}
