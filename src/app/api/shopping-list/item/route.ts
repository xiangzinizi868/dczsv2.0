import {
  parseUpdateShoppingListItemInput,
  ShoppingListError,
  updateShoppingListItem,
} from "@/lib/services/shopping-list";

export async function PATCH(request: Request) {
  try {
    const payload = await request.json();
    const input = parseUpdateShoppingListItemInput(payload);
    const result = await updateShoppingListItem(input);

    return Response.json(result);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ message: "请求体必须是合法 JSON" }, { status: 400 });
    }

    if (error instanceof ShoppingListError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "更新买菜清单项失败";

    return Response.json({ message }, { status: 500 });
  }
}
