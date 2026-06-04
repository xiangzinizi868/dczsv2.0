import {
  FeedbackError,
  getFeedback,
  parseFeedbackQuery,
  parseSubmitFeedbackInput,
  submitFeedback,
} from "@/lib/services/feedback";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = parseFeedbackQuery(url.searchParams);
    const result = await getFeedback(query);

    return Response.json(result);
  } catch (error) {
    if (error instanceof FeedbackError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "查询反馈失败";

    return Response.json({ message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const input = parseSubmitFeedbackInput(payload);
    const result = await submitFeedback(input);

    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ message: "请求体必须是合法 JSON" }, { status: 400 });
    }

    if (error instanceof FeedbackError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "提交反馈失败";

    return Response.json({ message }, { status: 500 });
  }
}
