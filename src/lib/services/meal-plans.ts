import { MEAL_TYPES, type MealType, type ShoppingItemCategory } from "@/lib/domain";
import type { Dish, DishIngredient, FamilyDish, MealPlan, ShoppingListItem } from "@/lib/domain";
import { supabaseServer } from "@/lib/supabase";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_SHOPPING_ITEM_CATEGORY: ShoppingItemCategory = "蔬果";

export type ConfirmMealPlanInput = {
  familyId: string;
  date: string;
  mealType: MealType;
  dishIds: string[];
};

export type ConfirmMealPlanResult = {
  meal_plan: Pick<
    MealPlan,
    "id" | "family_id" | "date" | "meal_type" | "dish_ids" | "confirmed_at" | "settled_at"
  >;
  shopping_list: {
    inserted_count: number;
    merged_count: number;
  };
};

export type TodayMealPlansQuery = {
  familyId: string;
  date: string;
};

export type TodayMealPlanItem = Pick<
  MealPlan,
  "id" | "family_id" | "date" | "meal_type" | "dish_ids" | "confirmed_at" | "settled_at"
> & {
  dishes: Pick<Dish, "id" | "name" | "category" | "dish_type" | "time_minutes" | "image_url">[];
};

export type TodayMealPlansResult = {
  date: string;
  items: TodayMealPlanItem[];
};

export type SettleMealPlanInput = {
  familyId: string;
  mealPlanId: string;
};

export type SettleMealPlanResult = {
  meal_plan: Pick<
    MealPlan,
    "id" | "family_id" | "date" | "meal_type" | "dish_ids" | "confirmed_at" | "settled_at"
  >;
  updated_family_dishes_count: number;
};

export class ConfirmMealPlanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfirmMealPlanError";
  }
}

export class TodayMealPlansError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TodayMealPlansError";
  }
}

export class SettleMealPlanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SettleMealPlanError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isMealType(value: unknown): value is MealType {
  return typeof value === "string" && MEAL_TYPES.includes(value as MealType);
}

function validateDishCount(mealType: MealType, dishCount: number) {
  if (mealType === "早餐" && (dishCount < 1 || dishCount > 3)) {
    throw new ConfirmMealPlanError("早餐需要选择 1 到 3 个菜品");
  }

  if ((mealType === "午餐" || mealType === "晚餐") && (dishCount < 1 || dishCount > 6)) {
    throw new ConfirmMealPlanError(`${mealType}需要选择 1 到 6 个菜品`);
  }
}

function mergeQuantity(existingQuantity: string, incomingQuantity: string) {
  const existing = existingQuantity.trim();
  const incoming = incomingQuantity.trim();

  if (!existing) {
    return incoming;
  }

  if (!incoming) {
    return existing;
  }

  return `${existing} + ${incoming}`;
}

export function parseTodayMealPlansQuery(searchParams: URLSearchParams): TodayMealPlansQuery {
  const familyId = (searchParams.get("familyId") ?? searchParams.get("family_id"))?.trim() ?? "";
  const date = searchParams.get("date")?.trim() ?? new Date().toISOString().slice(0, 10);

  if (!familyId) {
    throw new TodayMealPlansError("家庭 ID 不能为空");
  }

  if (!DATE_PATTERN.test(date)) {
    throw new TodayMealPlansError("日期格式必须是 YYYY-MM-DD");
  }

  return {
    familyId,
    date,
  };
}

export function parseSettleMealPlanInput(payload: unknown): SettleMealPlanInput {
  if (!isRecord(payload)) {
    throw new SettleMealPlanError("请求体必须是 JSON 对象");
  }

  const familyId = typeof payload.familyId === "string" ? payload.familyId.trim() : "";
  const mealPlanId = typeof payload.mealPlanId === "string" ? payload.mealPlanId.trim() : "";

  if (!familyId) {
    throw new SettleMealPlanError("家庭 ID 不能为空");
  }

  if (!mealPlanId) {
    throw new SettleMealPlanError("餐单 ID 不能为空");
  }

  return {
    familyId,
    mealPlanId,
  };
}

export function parseConfirmMealPlanInput(payload: unknown): ConfirmMealPlanInput {
  if (!isRecord(payload)) {
    throw new ConfirmMealPlanError("请求体必须是 JSON 对象");
  }

  const familyId = typeof payload.familyId === "string" ? payload.familyId.trim() : "";
  const date = typeof payload.date === "string" ? payload.date.trim() : "";
  const mealType = payload.mealType;

  if (!familyId) {
    throw new ConfirmMealPlanError("家庭 ID 不能为空");
  }

  if (!DATE_PATTERN.test(date)) {
    throw new ConfirmMealPlanError("日期格式必须是 YYYY-MM-DD");
  }

  if (!isMealType(mealType)) {
    throw new ConfirmMealPlanError("餐次不正确");
  }

  if (!isStringArray(payload.dishIds)) {
    throw new ConfirmMealPlanError("菜品 ID 必须是字符串数组");
  }

  const dishIds = payload.dishIds.map((dishId) => dishId.trim()).filter(Boolean);
  const uniqueDishIds = Array.from(new Set(dishIds));

  if (uniqueDishIds.length === 0) {
    throw new ConfirmMealPlanError("至少需要选择一个菜品");
  }

  validateDishCount(mealType, uniqueDishIds.length);

  return {
    familyId,
    date,
    mealType,
    dishIds: uniqueDishIds,
  };
}

async function assertFamilyExists(familyId: string) {
  const { data: family, error } = await supabaseServer
    .from("families")
    .select("id")
    .eq("id", familyId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!family) {
    throw new ConfirmMealPlanError("家庭不存在");
  }
}

async function assertNoActiveMealPlan(input: ConfirmMealPlanInput) {
  const { data, error } = await supabaseServer
    .from("meal_plans")
    .select("id")
    .eq("family_id", input.familyId)
    .eq("date", input.date)
    .eq("meal_type", input.mealType)
    .is("settled_at", null)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (data) {
    throw new ConfirmMealPlanError("该餐次已落单");
  }
}

async function getVisibleDishes(input: ConfirmMealPlanInput) {
  const { data, error } = await supabaseServer
    .from("dishes")
    .select("id, family_id, ingredients")
    .in("id", input.dishIds);

  if (error) {
    throw new Error(error.message);
  }

  const dishes = (data ?? []) as Pick<Dish, "id" | "family_id" | "ingredients">[];

  if (dishes.length !== input.dishIds.length) {
    throw new ConfirmMealPlanError("存在无效的菜品 ID");
  }

  if (dishes.some((dish) => dish.family_id !== null && dish.family_id !== input.familyId)) {
    throw new ConfirmMealPlanError("存在不可用的菜品");
  }

  return dishes;
}

async function appendShoppingListItems(
  familyId: string,
  mealPlanId: string,
  ingredients: DishIngredient[],
) {
  let insertedCount = 0;
  let mergedCount = 0;

  for (const ingredient of ingredients) {
    const ingredientName = ingredient.name.trim();
    const quantity = ingredient.quantity.trim();

    if (!ingredientName) {
      continue;
    }

    const { data: existingItem, error: existingError } = await supabaseServer
      .from("shopping_list_items")
      .select("id, quantity")
      .eq("family_id", familyId)
      .eq("ingredient", ingredientName)
      .eq("is_checked", false)
      .is("archived_at", null)
      .maybeSingle();

    if (existingError) {
      throw new Error(existingError.message);
    }

    if (existingItem) {
      const typedExistingItem = existingItem as Pick<ShoppingListItem, "id" | "quantity">;
      const { error: updateError } = await supabaseServer
        .from("shopping_list_items")
        .update({
          quantity: mergeQuantity(typedExistingItem.quantity, quantity),
          from_meal_plan_id: mealPlanId,
        })
        .eq("id", typedExistingItem.id);

      if (updateError) {
        throw new Error(updateError.message);
      }

      mergedCount += 1;
      continue;
    }

    const { error: insertError } = await supabaseServer.from("shopping_list_items").insert({
      family_id: familyId,
      ingredient: ingredientName,
      quantity,
      category: ingredient.category ?? DEFAULT_SHOPPING_ITEM_CATEGORY,
      from_meal_plan_id: mealPlanId,
      is_checked: false,
      archived_at: null,
    });

    if (insertError) {
      throw new Error(insertError.message);
    }

    insertedCount += 1;
  }

  return {
    inserted_count: insertedCount,
    merged_count: mergedCount,
  };
}

export async function getTodayMealPlans(query: TodayMealPlansQuery): Promise<TodayMealPlansResult> {
  const { data, error } = await supabaseServer
    .from("meal_plans")
    .select("id, family_id, date, meal_type, dish_ids, confirmed_at, settled_at")
    .eq("family_id", query.familyId)
    .eq("date", query.date);

  if (error) {
    throw new Error(error.message);
  }

  const mealPlans = (data ?? []) as TodayMealPlanItem[];
  const dishIds = Array.from(new Set(mealPlans.flatMap((mealPlan) => mealPlan.dish_ids ?? [])));
  const dishesById = new Map<
    string,
    Pick<Dish, "id" | "name" | "category" | "dish_type" | "time_minutes" | "image_url">
  >();

  if (dishIds.length > 0) {
    const { data: dishes, error: dishesError } = await supabaseServer
      .from("dishes")
      .select("id, name, category, dish_type, time_minutes, image_url")
      .in("id", dishIds);

    if (dishesError) {
      throw new Error(dishesError.message);
    }

    for (const dish of (dishes ?? []) as Pick<
      Dish,
      "id" | "name" | "category" | "dish_type" | "time_minutes" | "image_url"
    >[]) {
      dishesById.set(dish.id, dish);
    }
  }

  const items = mealPlans
    .sort((left, right) => MEAL_TYPES.indexOf(left.meal_type) - MEAL_TYPES.indexOf(right.meal_type))
    .map((mealPlan) => ({
      ...mealPlan,
      dishes: (mealPlan.dish_ids ?? [])
        .map((dishId) => dishesById.get(dishId))
        .filter(
          (
            dish,
          ): dish is Pick<
            Dish,
            "id" | "name" | "category" | "dish_type" | "time_minutes" | "image_url"
          > => Boolean(dish),
        ),
    }));

  return {
    date: query.date,
    items,
  };
}

export async function settleMealPlan(input: SettleMealPlanInput): Promise<SettleMealPlanResult> {
  const settledAt = new Date().toISOString();

  const { data: existingMealPlan, error: existingMealPlanError } = await supabaseServer
    .from("meal_plans")
    .select("id, family_id, date, meal_type, dish_ids, confirmed_at, settled_at")
    .eq("id", input.mealPlanId)
    .eq("family_id", input.familyId)
    .is("settled_at", null)
    .maybeSingle();

  if (existingMealPlanError) {
    throw new Error(existingMealPlanError.message);
  }

  if (!existingMealPlan) {
    throw new SettleMealPlanError("餐单不存在或已结算");
  }

  const { data: mealPlan, error: mealPlanError } = await supabaseServer
    .from("meal_plans")
    .update({ settled_at: settledAt })
    .eq("id", input.mealPlanId)
    .eq("family_id", input.familyId)
    .select("id, family_id, date, meal_type, dish_ids, confirmed_at, settled_at")
    .single();

  if (mealPlanError || !mealPlan) {
    throw new Error(mealPlanError?.message ?? "结算餐单失败");
  }

  const dishIds = Array.from(new Set(((mealPlan as MealPlan).dish_ids ?? []).filter(Boolean)));

  if (dishIds.length === 0) {
    return {
      meal_plan: mealPlan as SettleMealPlanResult["meal_plan"],
      updated_family_dishes_count: 0,
    };
  }

  const { data: existingFamilyDishes, error: existingFamilyDishesError } = await supabaseServer
    .from("family_dishes")
    .select("dish_id, weight, is_favorite, is_blocked, last_eaten_at, eat_count")
    .eq("family_id", input.familyId)
    .in("dish_id", dishIds);

  if (existingFamilyDishesError) {
    throw new Error(existingFamilyDishesError.message);
  }

  const existingFamilyDishMap = new Map(
    ((existingFamilyDishes ?? []) as (Pick<FamilyDish, "dish_id"> &
      Pick<FamilyDish, "weight" | "is_favorite" | "is_blocked" | "last_eaten_at" | "eat_count">)[]).map(
      (familyDish) => [familyDish.dish_id, familyDish],
    ),
  );

  const familyDishes = dishIds.map((dishId) => {
    const existingFamilyDish = existingFamilyDishMap.get(dishId);

    return {
      family_id: input.familyId,
      dish_id: dishId,
      weight: existingFamilyDish?.weight ?? 1,
      is_favorite: existingFamilyDish?.is_favorite ?? false,
      is_blocked: existingFamilyDish?.is_blocked ?? false,
      last_eaten_at: settledAt,
      eat_count: (existingFamilyDish?.eat_count ?? 0) + 1,
    };
  });

  const { error: familyDishesError } = await supabaseServer
    .from("family_dishes")
    .upsert(familyDishes, { onConflict: "family_id,dish_id" });

  if (familyDishesError) {
    throw new Error(familyDishesError.message);
  }

  return {
    meal_plan: mealPlan as SettleMealPlanResult["meal_plan"],
    updated_family_dishes_count: dishIds.length,
  };
}

export async function confirmMealPlan(input: ConfirmMealPlanInput): Promise<ConfirmMealPlanResult> {
  await assertFamilyExists(input.familyId);
  await assertNoActiveMealPlan(input);

  const dishes = await getVisibleDishes(input);
  const confirmedAt = new Date().toISOString();

  const { data: mealPlan, error: mealPlanError } = await supabaseServer
    .from("meal_plans")
    .insert({
      family_id: input.familyId,
      date: input.date,
      meal_type: input.mealType,
      dish_ids: input.dishIds,
      feedback: null,
      confirmed_at: confirmedAt,
      settled_at: null,
    })
    .select("id, family_id, date, meal_type, dish_ids, confirmed_at, settled_at")
    .single();

  if (mealPlanError || !mealPlan) {
    throw new Error(mealPlanError?.message ?? "落单失败");
  }

  const ingredients = dishes.flatMap((dish) => dish.ingredients ?? []);
  const shoppingList = await appendShoppingListItems(input.familyId, mealPlan.id, ingredients);

  return {
    meal_plan: mealPlan as ConfirmMealPlanResult["meal_plan"],
    shopping_list: shoppingList,
  };
}
