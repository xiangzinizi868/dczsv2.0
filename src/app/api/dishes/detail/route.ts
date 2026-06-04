import {
  DishDetailError,
  getDishDetail,
  parseDishDetailQuery,
} from "@/lib/services/dishes";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = parseDishDetailQuery(url.searchParams);
    const result = await getDishDetail(query);

    return Response.json(result);
  } catch (error) {
    if (error instanceof DishDetailError) {
      return Response.json({ message: error.message }, { status: 404 });
    }

    const message = error instanceof Error ? error.message : "查询菜品详情失败";

    return Response.json({ message }, { status: 500 });
  }
}
