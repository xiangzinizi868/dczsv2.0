import {
  FamilyMembersError,
  getFamilyMembers,
  parseFamilyMembersQuery,
} from "@/lib/services/family";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = parseFamilyMembersQuery(url.searchParams);
    const result = await getFamilyMembers(query);

    return Response.json(result);
  } catch (error) {
    if (error instanceof FamilyMembersError) {
      return Response.json({ message: error.message }, { status: 400 });
    }

    const message = error instanceof Error ? error.message : "查询家庭成员失败";

    return Response.json({ message }, { status: 500 });
  }
}
