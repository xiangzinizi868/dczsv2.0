import {
  ColdStartError,
  parseColdStartInput,
  saveColdStartSelection,
} from "@/lib/services/cold-start";

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const input = parseColdStartInput(payload);
    const result = await saveColdStartSelection(input);

    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ message: "请求体必须是合法 JSON" }, { status: 400 });
    }

    if (error instanceof ColdStartError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "冷启动选择保存失败";

    return Response.json({ message }, { status: 500 });
  }
}
