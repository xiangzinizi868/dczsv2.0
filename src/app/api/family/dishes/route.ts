import {
  createFamilyDish,
  FamilyDishesError,
  FamilyDishMutationError,
  getFamilyDishes,
  parseCreateFamilyDishInput,
  parseFamilyDishesQuery,
} from "@/lib/services/dishes";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = parseFamilyDishesQuery(url.searchParams);
    const result = await getFamilyDishes(query);

    return Response.json(result);
  } catch (error) {
    if (error instanceof FamilyDishesError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "查询家庭候选池失败";

    return Response.json({ message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const input = parseCreateFamilyDishInput(payload);
    const result = await createFamilyDish(input);

    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ message: "请求体必须是合法 JSON" }, { status: 400 });
    }

    if (error instanceof FamilyDishMutationError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "创建私家菜失败";

    return Response.json({ message }, { status: 500 });
  }
}
