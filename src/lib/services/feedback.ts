import { FEEDBACK_RATINGS, type FeedbackRating } from "@/lib/domain";
import type { Feedback, FamilyDish, MealPlan } from "@/lib/domain";
import { supabaseServer } from "@/lib/supabase";

export type SubmitFeedbackInput = {
  familyId: string;
  mealPlanId: string;
  dishId: string;
  memberId: string | null;
  rating: FeedbackRating;
};

export type SubmitFeedbackResult = {
  feedback: Feedback;
  family_dish: Pick<FamilyDish, "dish_id" | "weight" | "is_favorite" | "is_blocked">;
};

export type FeedbackQuery = {
  familyId: string;
  mealPlanId?: string;
  dishId?: string;
};

export type FeedbackResult = {
  items: Feedback[];
};

export class FeedbackError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FeedbackError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFeedbackRating(value: unknown): value is FeedbackRating {
  return typeof value === "string" && FEEDBACK_RATINGS.includes(value as FeedbackRating);
}

function getWeightDelta(rating: FeedbackRating) {
  if (rating === "喜欢") {
    return 1;
  }

  if (rating === "不爱") {
    return -1;
  }

  return 0;
}

export function parseSubmitFeedbackInput(payload: unknown): SubmitFeedbackInput {
  if (!isRecord(payload)) {
    throw new FeedbackError("请求体必须是 JSON 对象");
  }

  const familyId = typeof payload.familyId === "string" ? payload.familyId.trim() : "";
  const mealPlanId = typeof payload.mealPlanId === "string" ? payload.mealPlanId.trim() : "";
  const dishId = typeof payload.dishId === "string" ? payload.dishId.trim() : "";
  const memberId = typeof payload.memberId === "string" ? payload.memberId.trim() : null;

  if (!familyId) {
    throw new FeedbackError("家庭 ID 不能为空");
  }

  if (!mealPlanId) {
    throw new FeedbackError("餐单 ID 不能为空");
  }

  if (!dishId) {
    throw new FeedbackError("菜品 ID 不能为空");
  }

  if (!isFeedbackRating(payload.rating)) {
    throw new FeedbackError("反馈评价不正确");
  }

  return {
    familyId,
    mealPlanId,
    dishId,
    memberId: memberId || null,
    rating: payload.rating,
  };
}

export function parseFeedbackQuery(searchParams: URLSearchParams): FeedbackQuery {
  const familyId = (searchParams.get("familyId") ?? searchParams.get("family_id"))?.trim() ?? "";
  const mealPlanId = (searchParams.get("mealPlanId") ?? searchParams.get("meal_plan_id"))?.trim();
  const dishId = (searchParams.get("dishId") ?? searchParams.get("dish_id"))?.trim();

  if (!familyId) {
    throw new FeedbackError("家庭 ID 不能为空");
  }

  return {
    familyId,
    mealPlanId: mealPlanId || undefined,
    dishId: dishId || undefined,
  };
}

async function assertFeedbackContext(input: SubmitFeedbackInput) {
  const { data: mealPlan, error: mealPlanError } = await supabaseServer
    .from("meal_plans")
    .select("id, family_id, dish_ids")
    .eq("id", input.mealPlanId)
    .eq("family_id", input.familyId)
    .maybeSingle();

  if (mealPlanError) {
    throw new Error(mealPlanError.message);
  }

  if (!mealPlan) {
    throw new FeedbackError("餐单不存在");
  }

  if (!((mealPlan as Pick<MealPlan, "dish_ids">).dish_ids ?? []).includes(input.dishId)) {
    throw new FeedbackError("菜品不属于该餐单");
  }

  if (input.memberId) {
    const { data: member, error: memberError } = await supabaseServer
      .from("members")
      .select("id")
      .eq("id", input.memberId)
      .eq("family_id", input.familyId)
      .maybeSingle();

    if (memberError) {
      throw new Error(memberError.message);
    }

    if (!member) {
      throw new FeedbackError("家庭成员不存在");
    }
  }
}

async function upsertFeedback(input: SubmitFeedbackInput) {
  const query = supabaseServer
    .from("feedback")
    .select("id")
    .eq("family_id", input.familyId)
    .eq("meal_plan_id", input.mealPlanId)
    .eq("dish_id", input.dishId);

  const { data: existingFeedback, error: existingFeedbackError } = input.memberId
    ? await query.eq("member_id", input.memberId).maybeSingle()
    : await query.is("member_id", null).maybeSingle();

  if (existingFeedbackError) {
    throw new Error(existingFeedbackError.message);
  }

  if (existingFeedback) {
    const { data: feedback, error } = await supabaseServer
      .from("feedback")
      .update({ rating: input.rating })
      .eq("id", existingFeedback.id)
      .select("*")
      .single();

    if (error || !feedback) {
      throw new Error(error?.message ?? "更新反馈失败");
    }

    return feedback as Feedback;
  }

  const { data: feedback, error } = await supabaseServer
    .from("feedback")
    .insert({
      family_id: input.familyId,
      meal_plan_id: input.mealPlanId,
      dish_id: input.dishId,
      member_id: input.memberId,
      rating: input.rating,
    })
    .select("*")
    .single();

  if (error || !feedback) {
    throw new Error(error?.message ?? "提交反馈失败");
  }

  return feedback as Feedback;
}

async function applyFeedbackToFamilyDish(input: SubmitFeedbackInput) {
  const { data: existingFamilyDish, error: existingFamilyDishError } = await supabaseServer
    .from("family_dishes")
    .select("dish_id, weight, is_favorite, is_blocked, last_eaten_at, eat_count")
    .eq("family_id", input.familyId)
    .eq("dish_id", input.dishId)
    .maybeSingle();

  if (existingFamilyDishError) {
    throw new Error(existingFamilyDishError.message);
  }

  const typedExisting = existingFamilyDish as
    | (Pick<FamilyDish, "dish_id" | "weight" | "is_favorite" | "is_blocked" | "last_eaten_at" | "eat_count">)
    | null;
  const weight = Math.max(0, (typedExisting?.weight ?? 1) + getWeightDelta(input.rating));
  const nextFamilyDish = {
    family_id: input.familyId,
    dish_id: input.dishId,
    weight,
    is_favorite: input.rating === "喜欢" ? true : typedExisting?.is_favorite ?? false,
    is_blocked: typedExisting?.is_blocked ?? false,
    last_eaten_at: typedExisting?.last_eaten_at ?? null,
    eat_count: typedExisting?.eat_count ?? 0,
  };

  const { data: familyDish, error } = await supabaseServer
    .from("family_dishes")
    .upsert(nextFamilyDish, { onConflict: "family_id,dish_id" })
    .select("dish_id, weight, is_favorite, is_blocked")
    .single();

  if (error || !familyDish) {
    throw new Error(error?.message ?? "更新菜品偏好失败");
  }

  return familyDish as SubmitFeedbackResult["family_dish"];
}

export async function submitFeedback(input: SubmitFeedbackInput): Promise<SubmitFeedbackResult> {
  await assertFeedbackContext(input);

  const feedback = await upsertFeedback(input);
  const familyDish = await applyFeedbackToFamilyDish(input);

  return {
    feedback,
    family_dish: familyDish,
  };
}

export async function getFeedback(query: FeedbackQuery): Promise<FeedbackResult> {
  let request = supabaseServer
    .from("feedback")
    .select("*")
    .eq("family_id", query.familyId)
    .order("created_at", { ascending: false });

  if (query.mealPlanId) {
    request = request.eq("meal_plan_id", query.mealPlanId);
  }

  if (query.dishId) {
    request = request.eq("dish_id", query.dishId);
  }

  const { data, error } = await request;

  if (error) {
    throw new Error(error.message);
  }

  return {
    items: (data ?? []) as Feedback[],
  };
}
