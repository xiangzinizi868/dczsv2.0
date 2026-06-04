import { DISH_TYPES, MEAL_TYPES, type DishType, type MealType } from "@/lib/domain";
import type { Dish, FamilyDish } from "@/lib/domain";
import { supabaseServer } from "@/lib/supabase";

const DEFAULT_CANDIDATE_LIMIT = 30;
const RECENT_DAYS = 7;

export type RecommendCandidatesQuery = {
  familyId: string;
  mealType: MealType;
  dishType?: DishType;
  limit: number;
};

export type RecommendCandidateItem = Pick<
  Dish,
  "id" | "name" | "category" | "dish_type" | "time_minutes" | "spicy_level" | "tags"
> & {
  family_dish: Pick<FamilyDish, "weight" | "is_favorite" | "last_eaten_at" | "eat_count"> | null;
};

export type RecommendCandidatesResult = {
  items: RecommendCandidateItem[];
};

export type RecommendPlansInput = {
  familyId: string;
  mealType: MealType;
};

export type RecommendPlan = {
  plan_id: string;
  name: string;
  dish_ids: string[];
  dishes: RecommendCandidateItem[];
  total_time_minutes: number;
  pairing_reason: string;
};

export type RecommendPlansResult = {
  plans: RecommendPlan[];
};

export type RecommendReplaceInput = {
  familyId: string;
  mealType: MealType;
  dishType: DishType;
  currentDishIds: string[];
};

export type RecommendReplaceResult = {
  item: RecommendCandidateItem | null;
};

export class RecommendError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RecommendError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMealType(value: unknown): value is MealType {
  return typeof value === "string" && MEAL_TYPES.includes(value as MealType);
}

function isDishType(value: unknown): value is DishType {
  return typeof value === "string" && DISH_TYPES.includes(value as DishType);
}

function parsePositiveInteger(value: string | null, fallback: number) {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    return fallback;
  }

  return parsed;
}

function getRecentBoundary() {
  const boundary = new Date();
  boundary.setDate(boundary.getDate() - RECENT_DAYS);
  return boundary.toISOString();
}

export function parseRecommendCandidatesQuery(searchParams: URLSearchParams): RecommendCandidatesQuery {
  const familyId = (searchParams.get("familyId") ?? searchParams.get("family_id"))?.trim() ?? "";
  const mealType = searchParams.get("mealType") ?? searchParams.get("meal_type");
  const dishType = searchParams.get("dishType") ?? searchParams.get("dish_type");
  const limit = Math.min(parsePositiveInteger(searchParams.get("limit"), DEFAULT_CANDIDATE_LIMIT), 100);

  if (!familyId) {
    throw new RecommendError("家庭 ID 不能为空");
  }

  if (!isMealType(mealType)) {
    throw new RecommendError("餐次不正确");
  }

  if (dishType && !isDishType(dishType)) {
    throw new RecommendError("菜品类型不正确");
  }

  return {
    familyId,
    mealType,
    dishType: dishType && isDishType(dishType) ? dishType : undefined,
    limit,
  };
}

export function parseRecommendPlansInput(payload: unknown): RecommendPlansInput {
  if (!isRecord(payload)) {
    throw new RecommendError("请求体必须是 JSON 对象");
  }

  const familyId = typeof payload.familyId === "string" ? payload.familyId.trim() : "";

  if (!familyId) {
    throw new RecommendError("家庭 ID 不能为空");
  }

  if (!isMealType(payload.mealType)) {
    throw new RecommendError("餐次不正确");
  }

  return {
    familyId,
    mealType: payload.mealType,
  };
}

export function parseRecommendReplaceInput(payload: unknown): RecommendReplaceInput {
  if (!isRecord(payload)) {
    throw new RecommendError("请求体必须是 JSON 对象");
  }

  const familyId = typeof payload.familyId === "string" ? payload.familyId.trim() : "";

  if (!familyId) {
    throw new RecommendError("家庭 ID 不能为空");
  }

  if (!isMealType(payload.mealType)) {
    throw new RecommendError("餐次不正确");
  }

  if (!isDishType(payload.dishType)) {
    throw new RecommendError("菜品类型不正确");
  }

  if (!Array.isArray(payload.currentDishIds) || !payload.currentDishIds.every((item) => typeof item === "string")) {
    throw new RecommendError("当前菜品 ID 必须是字符串数组");
  }

  return {
    familyId,
    mealType: payload.mealType,
    dishType: payload.dishType,
    currentDishIds: payload.currentDishIds.map((item) => item.trim()).filter(Boolean),
  };
}

async function getCandidates(query: RecommendCandidatesQuery) {
  const { data: family, error: familyError } = await supabaseServer
    .from("families")
    .select("id")
    .eq("id", query.familyId)
    .maybeSingle();

  if (familyError) {
    throw new Error(familyError.message);
  }

  if (!family) {
    throw new RecommendError("家庭不存在");
  }

  const { data: familyDishes, error: familyDishesError } = await supabaseServer
    .from("family_dishes")
    .select("dish_id, weight, is_favorite, is_blocked, last_eaten_at, eat_count")
    .eq("family_id", query.familyId);

  if (familyDishesError) {
    throw new Error(familyDishesError.message);
  }

  const familyDishMap = new Map(
    ((familyDishes ?? []) as (Pick<FamilyDish, "dish_id"> &
      Pick<FamilyDish, "weight" | "is_favorite" | "is_blocked" | "last_eaten_at" | "eat_count">)[]).map(
      (familyDish) => [familyDish.dish_id, familyDish],
    ),
  );

  let dishesRequest = supabaseServer
    .from("dishes")
    .select("id, name, category, dish_type, time_minutes, spicy_level, tags, family_id")
    .or(`family_id.is.null,family_id.eq.${query.familyId}`);

  if (query.mealType) {
    dishesRequest = dishesRequest.in("category", [query.mealType, "通用"]);
  }

  if (query.dishType) {
    dishesRequest = dishesRequest.eq("dish_type", query.dishType);
  }

  const { data: dishes, error: dishesError } = await dishesRequest;

  if (dishesError) {
    throw new Error(dishesError.message);
  }

  const recentBoundary = getRecentBoundary();

  return ((dishes ?? []) as (Pick<
    Dish,
    "id" | "name" | "category" | "dish_type" | "time_minutes" | "spicy_level" | "tags" | "family_id"
  >)[])
    .map((dish) => ({
      id: dish.id,
      name: dish.name,
      category: dish.category,
      dish_type: dish.dish_type,
      time_minutes: dish.time_minutes,
      spicy_level: dish.spicy_level,
      tags: dish.tags,
      family_dish: familyDishMap.get(dish.id) ?? null,
    }))
    .filter((dish) => !dish.family_dish?.is_blocked)
    .filter((dish) => !dish.family_dish?.last_eaten_at || dish.family_dish.last_eaten_at < recentBoundary)
    .sort((left, right) => (right.family_dish?.weight ?? 1) - (left.family_dish?.weight ?? 1));
}

export async function getRecommendCandidates(query: RecommendCandidatesQuery): Promise<RecommendCandidatesResult> {
  const items = await getCandidates(query);

  return {
    items: items.slice(0, query.limit),
  };
}

export async function getRecommendPlans(input: RecommendPlansInput): Promise<RecommendPlansResult> {
  if (input.mealType === "早餐") {
    const candidates = await getCandidates({ familyId: input.familyId, mealType: input.mealType, limit: 3 });
    const dishes = candidates.slice(0, 3);

    return {
      plans: [
        {
          plan_id: "A",
          name: "早餐推荐",
          dish_ids: dishes.map((dish) => dish.id),
          dishes,
          total_time_minutes: Math.max(0, ...dishes.map((dish) => dish.time_minutes)),
          pairing_reason: "基于家庭偏好推荐",
        },
      ].filter((plan) => plan.dish_ids.length > 0),
    };
  }

  const [meat, veg, soup] = await Promise.all([
    getCandidates({ familyId: input.familyId, mealType: input.mealType, dishType: "荤", limit: 2 }),
    getCandidates({ familyId: input.familyId, mealType: input.mealType, dishType: "素", limit: 2 }),
    getCandidates({ familyId: input.familyId, mealType: input.mealType, dishType: "汤", limit: 2 }),
  ]);

  const first = [meat[0], veg[0], soup[0]].filter(Boolean);
  const second = [meat[1], veg[1], soup[1]].filter(Boolean);

  return {
    plans: [
      {
        plan_id: "A",
        name: "经典搭配",
        dish_ids: first.map((dish) => dish.id),
        dishes: first,
        total_time_minutes: Math.max(0, ...first.map((dish) => dish.time_minutes)),
        pairing_reason: "荤素汤搭配均衡",
      },
      {
        plan_id: "B",
        name: "备选搭配",
        dish_ids: second.map((dish) => dish.id),
        dishes: second,
        total_time_minutes: Math.max(0, ...second.map((dish) => dish.time_minutes)),
        pairing_reason: "按偏好权重生成",
      },
    ].filter((plan) => plan.dish_ids.length > 0),
  };
}

export async function replaceRecommendDish(input: RecommendReplaceInput): Promise<RecommendReplaceResult> {
  const candidates = await getCandidates({
    familyId: input.familyId,
    mealType: input.mealType,
    dishType: input.dishType,
    limit: 30,
  });
  const currentDishIdSet = new Set(input.currentDishIds);

  return {
    item: candidates.find((candidate) => !currentDishIdSet.has(candidate.id)) ?? null,
  };
}
