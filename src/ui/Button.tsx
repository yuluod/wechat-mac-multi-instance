import { Text } from "nsh";
import { Button as BaseButton } from "nsh/base";

export function Button(props: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
  disabled?: boolean;
  busy?: boolean;
  class?: string;
}) {
  const variant = props.variant ?? "secondary";
  const size = props.size ?? "md";
  const color =
    variant === "primary" ? "bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80" :
    variant === "danger" ? "bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/80" :
    variant === "ghost" ? "text-foreground hover:bg-accent active:bg-accent/80" :
    "bg-secondary text-secondary-foreground hover:bg-secondary/80 active:bg-secondary/70";
  const padding = size === "sm" ? "px-3 py-1.5" : "px-4 py-2";
  return (
    <BaseButton
      onPress={props.onPress}
      disabled={props.disabled}
      busy={props.busy}
      class={`items-center justify-center rounded-(--radius-control) ${padding} transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-45 ${color} ${props.class ?? ""}`}
    >
      <Text class={`text-sm font-medium ${variant === "ghost" ? "text-foreground" : ""}`}>{props.label}</Text>
    </BaseButton>
  );
}
