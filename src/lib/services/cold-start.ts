import type { Dish, FamilyDish } from "@/lib/domain";
import { supabaseServer } from "@/lib/supabase";

const COLD_START_SELECTED_DISH_COUNT = 20;

export type ColdStartInput = {
  familyId: string;
  selectedDishIds: string[];
};

export type ColdStartResult = {
  family_id: string;
  selected_count: number;
  inserted_count: number;
  skipped_existing_count: number;
  dish_ids: string[];
};

export class ColdStartError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ColdStartError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

export function parseColdStartInput(payload: unknown): ColdStartInput {
  if (!isRecord(payload)) {
    throw new ColdStartError("请求体必须是 JSON 对象");
  }

  const familyId = typeof payload.familyId === "string" ? payload.familyId.trim() : "";

  if (!familyId) {
    throw new ColdStartError("家庭 ID 不能为空");
  }

  if (!isStringArray(payload.selectedDishIds)) {
    throw new ColdStartError("已选菜品 ID 必须是字符串数组");
  }

  const selectedDishIds = payload.selectedDishIds.map((dishId) => dishId.trim()).filter(Boolean);

  if (selectedDishIds.length !== COLD_START_SELECTED_DISH_COUNT) {
    throw new ColdStartError(`必须选择 ${COLD_START_SELECTED_DISH_COUNT} 道常吃菜`);
  }

  if (new Set(selectedDishIds).size !== COLD_START_SELECTED_DISH_COUNT) {
    throw new ColdStartError(`必须选择 ${COLD_START_SELECTED_DISH_COUNT} 道不重复的常吃菜`);
  }

  return {
    familyId,
    selectedDishIds,
  };
}

export async function saveColdStartSelection(input: ColdStartInput): Promise<ColdStartResult> {
  const { data: family, error: familyError } = await supabaseServer
    .from("families")
    .select("id")
    .eq("id", input.familyId)
    .maybeSingle();

  if (familyError) {
    throw new Error(familyError.message);
  }

  if (!family) {
    throw new ColdStartError("家庭不存在");
  }

  const { data: dishes, error: dishesError } = await supabaseServer
    .from("dishes")
    .select("id, family_id, source")
    .in("id", input.selectedDishIds);

  if (dishesError) {
    throw new Error(dishesError.message);
  }

  const presetDishes = (dishes ?? []) as Pick<Dish, "id" | "family_id" | "source">[];

  if (presetDishes.length !== input.selectedDishIds.length) {
    throw new ColdStartError("存在无效的菜品 ID");
  }

  if (presetDishes.some((dish) => dish.source !== "预置" || dish.family_id !== null)) {
    throw new ColdStartError("只能选择系统预置菜");
  }

  const { data: existingFamilyDishes, error: existingError } = await supabaseServer
    .from("family_dishes")
    .select("dish_id")
    .eq("family_id", input.familyId)
    .in("dish_id", input.selectedDishIds);

  if (existingError) {
    throw new Error(existingError.message);
  }

  const existingDishIds = new Set(
    ((existingFamilyDishes ?? []) as Pick<FamilyDish, "dish_id">[]).map((item) => item.dish_id),
  );
  const insertDishIds = input.selectedDishIds.filter((dishId) => !existingDishIds.has(dishId));

  if (insertDishIds.length > 0) {
    const rows = insertDishIds.map((dishId) => ({
      family_id: input.familyId,
      dish_id: dishId,
      weight: 1,
      is_favorite: true,
      is_blocked: false,
      last_eaten_at: null,
      eat_count: 0,
    }));

    const { error: insertError } = await supabaseServer.from("family_dishes").insert(rows);

    if (insertError) {
      throw new Error(insertError.message);
    }
  }

  return {
    family_id: input.familyId,
    selected_count: input.selectedDishIds.length,
    inserted_count: insertDishIds.length,
    skipped_existing_count: existingDishIds.size,
    dish_ids: input.selectedDishIds,
  };
}
