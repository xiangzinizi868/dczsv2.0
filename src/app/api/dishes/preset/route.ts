import {
  getPresetDishes,
  parsePresetDishesQuery,
  PresetDishesError,
} from "@/lib/services/dishes";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = parsePresetDishesQuery(url.searchParams);
    const result = await getPresetDishes(query);

    return Response.json(result);
  } catch (error) {
    if (error instanceof PresetDishesError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "查询预置菜库失败";

    return Response.json({ message }, { status: 500 });
  }
}
