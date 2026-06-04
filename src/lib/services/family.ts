import { MEMBER_ROLES, type MemberRole } from "@/lib/domain";
import type { Family, Member } from "@/lib/domain";
import { supabaseServer } from "@/lib/supabase";

export type InitFamilyMemberInput = {
  name: string;
  role: MemberRole;
  spicyTolerance: number;
  allergies: string[];
  dislikes: string[];
};

export type InitFamilyInput = {
  familyName: string;
  members: InitFamilyMemberInput[];
};

export type InitFamilyResult = {
  family: Pick<Family, "id" | "name">;
  members: Pick<Member, "id" | "family_id" | "name" | "role">[];
};

export type FamilyMembersQuery = {
  familyId: string;
};

export type FamilyMembersResult = {
  items: Member[];
};

export class FamilyInitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FamilyInitError";
  }
}

export class FamilyMembersError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FamilyMembersError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isMemberRole(value: unknown): value is MemberRole {
  return typeof value === "string" && MEMBER_ROLES.includes(value as MemberRole);
}

export function parseFamilyMembersQuery(searchParams: URLSearchParams): FamilyMembersQuery {
  const familyId = (searchParams.get("familyId") ?? searchParams.get("family_id"))?.trim() ?? "";

  if (!familyId) {
    throw new FamilyMembersError("家庭 ID 不能为空");
  }

  return {
    familyId,
  };
}

export function parseInitFamilyInput(payload: unknown): InitFamilyInput {
  if (!isRecord(payload)) {
    throw new FamilyInitError("请求体必须是 JSON 对象");
  }

  const familyName = typeof payload.familyName === "string" ? payload.familyName.trim() : "";

  if (!familyName) {
    throw new FamilyInitError("家庭名称不能为空");
  }

  if (!Array.isArray(payload.members) || payload.members.length === 0) {
    throw new FamilyInitError("至少需要填写一位家庭成员");
  }

  const members = payload.members.map((item, index) => {
    if (!isRecord(item)) {
      throw new FamilyInitError(`第 ${index + 1} 位成员信息格式不正确`);
    }

    const name = typeof item.name === "string" ? item.name.trim() : "";

    if (!name) {
      throw new FamilyInitError(`第 ${index + 1} 位成员名称不能为空`);
    }

    if (!isMemberRole(item.role)) {
      throw new FamilyInitError(`第 ${index + 1} 位成员角色不正确`);
    }

    if (typeof item.spicyTolerance !== "number" || !Number.isFinite(item.spicyTolerance)) {
      throw new FamilyInitError(`第 ${index + 1} 位成员辣度容忍度必须是数字`);
    }

    if (!isStringArray(item.allergies)) {
      throw new FamilyInitError(`第 ${index + 1} 位成员过敏信息必须是字符串数组`);
    }

    if (!isStringArray(item.dislikes)) {
      throw new FamilyInitError(`第 ${index + 1} 位成员忌口信息必须是字符串数组`);
    }

    return {
      name,
      role: item.role,
      spicyTolerance: item.spicyTolerance,
      allergies: item.allergies.map((allergy) => allergy.trim()).filter(Boolean),
      dislikes: item.dislikes.map((dislike) => dislike.trim()).filter(Boolean),
    };
  });

  if (!members.some((member) => member.role === "主厨")) {
    throw new FamilyInitError("至少需要一位主厨");
  }

  return {
    familyName,
    members,
  };
}

export async function getFamilyMembers(query: FamilyMembersQuery): Promise<FamilyMembersResult> {
  const { data: family, error: familyError } = await supabaseServer
    .from("families")
    .select("id")
    .eq("id", query.familyId)
    .maybeSingle();

  if (familyError) {
    throw new Error(familyError.message);
  }

  if (!family) {
    throw new FamilyMembersError("家庭不存在");
  }

  const { data: members, error: membersError } = await supabaseServer
    .from("members")
    .select("*")
    .eq("family_id", query.familyId)
    .order("created_at", { ascending: true });

  if (membersError) {
    throw new Error(membersError.message);
  }

  return {
    items: (members ?? []) as Member[],
  };
}

export async function initFamily(input: InitFamilyInput): Promise<InitFamilyResult> {
  const { data: family, error: familyError } = await supabaseServer
    .from("families")
    .insert({ name: input.familyName })
    .select("id, name")
    .single();

  if (familyError || !family) {
    throw new Error(familyError?.message ?? "创建家庭失败");
  }

  const memberRows = input.members.map((member) => ({
    family_id: family.id,
    name: member.name,
    role: member.role,
    spicy_tolerance: member.spicyTolerance,
    allergies: member.allergies,
    dislikes: member.dislikes,
  }));

  const { data: members, error: membersError } = await supabaseServer
    .from("members")
    .insert(memberRows)
    .select("id, family_id, name, role");

  if (membersError || !members) {
    throw new Error(membersError?.message ?? "创建家庭成员失败");
  }

  return {
    family,
    members,
  };
}
