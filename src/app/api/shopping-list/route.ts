import {
  getShoppingList,
  parseShoppingListQuery,
  ShoppingListError,
} from "@/lib/services/shopping-list";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = parseShoppingListQuery(url.searchParams);
    const result = await getShoppingList(query);

    return Response.json(result);
  } catch (error) {
    if (error instanceof ShoppingListError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "查询买菜清单失败";

    return Response.json({ message }, { status: 500 });
  }
}
