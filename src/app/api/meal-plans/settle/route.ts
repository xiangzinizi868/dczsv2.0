import {
  parseSettleMealPlanInput,
  SettleMealPlanError,
  settleMealPlan,
} from "@/lib/services/meal-plans";

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const input = parseSettleMealPlanInput(payload);
    const result = await settleMealPlan(input);

    return Response.json(result);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ message: "请求体必须是合法 JSON" }, { status: 400 });
    }

    if (error instanceof SettleMealPlanError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "结单失败";

    return Response.json({ message }, { status: 500 });
  }
}
