export function translateCategory(name, t) {
  if (!name) return "";
  return t(`categories.${name}`, { defaultValue: name });
}
