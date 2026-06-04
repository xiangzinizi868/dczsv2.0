import {
  FamilyDishMutationError,
  parseUpdateFamilyDishInput,
  updateFamilyDish,
} from "@/lib/services/dishes";

export async function PATCH(request: Request) {
  try {
    const payload = await request.json();
    const input = parseUpdateFamilyDishInput(payload);
    const result = await updateFamilyDish(input);

    return Response.json(result);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ message: "请求体必须是合法 JSON" }, { status: 400 });
    }

    if (error instanceof FamilyDishMutationError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "更新家庭菜品失败";

    return Response.json({ message }, { status: 500 });
  }
}
