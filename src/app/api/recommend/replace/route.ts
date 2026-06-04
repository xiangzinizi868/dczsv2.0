import {
  parseRecommendReplaceInput,
  RecommendError,
  replaceRecommendDish,
} from "@/lib/services/recommend";

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const input = parseRecommendReplaceInput(payload);
    const result = await replaceRecommendDish(input);

    return Response.json(result);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ message: "请求体必须是合法 JSON" }, { status: 400 });
    }

    if (error instanceof RecommendError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "替换推荐菜品失败";

    return Response.json({ message }, { status: 500 });
  }
}
