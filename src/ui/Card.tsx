import type { JSX } from "nsh";
import { View } from "nsh";

export function Card(props: { children?: JSX.Element; class?: string }) {
  return (
    <View class={`rounded-(--radius-card) border border-border bg-card p-4 shadow-sm ${props.class ?? ""}`}>
      {props.children}
    </View>
  );
}
