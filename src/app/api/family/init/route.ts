import { FamilyInitError, initFamily, parseInitFamilyInput } from "@/lib/services/family";

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const input = parseInitFamilyInput(payload);
    const result = await initFamily(input);

    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ message: "请求体必须是合法 JSON" }, { status: 400 });
    }

    if (error instanceof FamilyInitError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "家庭初始化失败";

    return Response.json({ message }, { status: 500 });
  }
}
