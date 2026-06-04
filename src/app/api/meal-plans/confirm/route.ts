import {
  ConfirmMealPlanError,
  confirmMealPlan,
  parseConfirmMealPlanInput,
} from "@/lib/services/meal-plans";

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const input = parseConfirmMealPlanInput(payload);
    const result = await confirmMealPlan(input);

    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ message: "请求体必须是合法 JSON" }, { status: 400 });
    }

    if (error instanceof ConfirmMealPlanError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "落单失败";

    return Response.json({ message }, { status: 500 });
  }
}
