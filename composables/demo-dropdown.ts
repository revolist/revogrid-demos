/** Popup and keyboard settings used by the demo dropdowns. */
export function dropdownConfig(ariaLabel: string) {
  return { ariaLabel, topLayer: true, nativeTabNavigation: true };
}

/** Build options when the displayed label is the stored value. */
export function stringOptions(values: readonly string[]) {
  return values.map((value) => ({ value, label: value }));
}
