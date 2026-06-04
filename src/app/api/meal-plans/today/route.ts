import {
  getTodayMealPlans,
  parseTodayMealPlansQuery,
  TodayMealPlansError,
} from "@/lib/services/meal-plans";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = parseTodayMealPlansQuery(url.searchParams);
    const result = await getTodayMealPlans(query);

    return Response.json(result);
  } catch (error) {
    if (error instanceof TodayMealPlansError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "查询今日菜单失败";

    return Response.json({ message }, { status: 500 });
  }
}
