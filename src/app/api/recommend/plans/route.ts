import {
  getRecommendPlans,
  parseRecommendPlansInput,
  RecommendError,
} from "@/lib/services/recommend";

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const input = parseRecommendPlansInput(payload);
    const result = await getRecommendPlans(input);

    return Response.json(result);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ message: "请求体必须是合法 JSON" }, { status: 400 });
    }

    if (error instanceof RecommendError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "生成推荐方案失败";

    return Response.json({ message }, { status: 500 });
  }
}
