// Fixed categorical palette (validated reference palette). Colors follow the
// category's position in metadata order, never its rank or filter state.
const SERIES_COLORS = [
  "#257de0",
  "#f47230",
  "#00b894",
  "#f2a600",
  "#ee7fac",
  "#008a17",
  "#7d5bd6",
  "#6b6b6b",
];

export function categoryColor(categoryId: string, allCategoryIds: string[]) {
  const index = allCategoryIds.indexOf(categoryId);
  return SERIES_COLORS[(index < 0 ? 0 : index) % SERIES_COLORS.length];
}
