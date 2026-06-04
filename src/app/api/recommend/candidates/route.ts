import {
  getRecommendCandidates,
  parseRecommendCandidatesQuery,
  RecommendError,
} from "@/lib/services/recommend";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = parseRecommendCandidatesQuery(url.searchParams);
    const result = await getRecommendCandidates(query);

    return Response.json(result);
  } catch (error) {
    if (error instanceof RecommendError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "查询推荐候选失败";

    return Response.json({ message }, { status: 500 });
  }
}
