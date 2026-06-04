import {
  DISH_CATEGORIES,
  DISH_TYPES,
  MEAL_TYPES,
  type DishCategory,
  type DishType,
  type MealType,
  type ShoppingItemCategory,
} from "@/lib/domain";
import type { Dish, FamilyDish } from "@/lib/domain";
import { supabaseServer } from "@/lib/supabase";

const DEFAULT_PRESET_DISHES_LIMIT = 50;
const MAX_PRESET_DISHES_LIMIT = 100;
const DEFAULT_FAMILY_DISHES_LIMIT = 50;
const MAX_FAMILY_DISHES_LIMIT = 100;

type DishListBaseItem = Pick<
  Dish,
  | "id"
  | "name"
  | "category"
  | "dish_type"
  | "cuisine"
  | "difficulty"
  | "time_minutes"
  | "spicy_level"
  | "tags"
>;

export type PresetDishesQuery = {
  category?: DishCategory;
  dishType?: DishType;
  keyword?: string;
  limit: number;
  offset: number;
};

export type PresetDishListItem = DishListBaseItem;

export type PresetDishesResult = {
  items: PresetDishListItem[];
  pagination: {
    limit: number;
    offset: number;
    total: number;
  };
};

export type FamilyDishesQuery = {
  familyId: string;
  category?: DishCategory;
  mealType?: MealType;
  dishType?: DishType;
  sceneTag?: string;
  keyword?: string;
  favoriteOnly: boolean;
  limit: number;
  offset: number;
};

export type FamilyDishMeta = Pick<
  FamilyDish,
  "weight" | "is_favorite" | "is_blocked" | "last_eaten_at" | "eat_count"
>;

export type FamilyDishListItem = DishListBaseItem &
  Pick<Dish, "source"> & {
    family_dish: FamilyDishMeta | null;
  };

export type FamilyDishesResult = {
  items: FamilyDishListItem[];
  pagination: {
    limit: number;
    offset: number;
    total: number;
  };
};

export type DishDetailQuery = {
  dishId: string;
  familyId?: string;
};

export type DishDetailResult = {
  dish: Dish;
  family_dish: FamilyDishMeta | null;
};

export type CreateFamilyDishInput = {
  familyId: string;
  name: string;
  category: DishCategory;
  cuisine: string | null;
  dishType: DishType;
  difficulty: number;
  timeMinutes: number;
  spicyLevel: number;
  tags: string[];
  ingredients: Dish["ingredients"];
  steps: Dish["steps"];
  imageUrl: string | null;
};

export type CreateFamilyDishResult = {
  dish: Dish;
  family_dish: FamilyDishMeta;
};

export type UpdateFamilyDishInput = {
  familyId: string;
  dishId: string;
  isFavorite?: boolean;
  isBlocked?: boolean;
  weight?: number;
};

export type UpdateFamilyDishResult = {
  family_dish: Pick<FamilyDish, "family_id" | "dish_id"> & FamilyDishMeta;
};

export class PresetDishesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PresetDishesError";
  }
}

export class FamilyDishesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FamilyDishesError";
  }
}

export class DishDetailError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DishDetailError";
  }
}

export class FamilyDishMutationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FamilyDishMutationError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isDishCategory(value: string): value is DishCategory {
  return DISH_CATEGORIES.includes(value as DishCategory);
}

function isDishType(value: string): value is DishType {
  return DISH_TYPES.includes(value as DishType);
}

function isMealType(value: string): value is MealType {
  return MEAL_TYPES.includes(value as MealType);
}

function parseBoolean(value: string | null) {
  return value === "true";
}

function parsePositiveInteger(value: string | null, fallback: number) {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 0) {
    return fallback;
  }

  return parsed;
}

export function parsePresetDishesQuery(searchParams: URLSearchParams): PresetDishesQuery {
  const category = searchParams.get("category")?.trim();
  const dishType = searchParams.get("dishType")?.trim();
  const keyword = searchParams.get("keyword")?.trim();
  const offset = parsePositiveInteger(searchParams.get("offset"), 0);
  const rawLimit = parsePositiveInteger(searchParams.get("limit"), DEFAULT_PRESET_DISHES_LIMIT);
  const limit = Math.min(rawLimit || DEFAULT_PRESET_DISHES_LIMIT, MAX_PRESET_DISHES_LIMIT);

  if (category && !isDishCategory(category)) {
    throw new PresetDishesError("菜品分类不正确");
  }

  if (dishType && !isDishType(dishType)) {
    throw new PresetDishesError("菜品类型不正确");
  }

  return {
    category: category && isDishCategory(category) ? category : undefined,
    dishType: dishType && isDishType(dishType) ? dishType : undefined,
    keyword: keyword || undefined,
    limit,
    offset,
  };
}

export function parseFamilyDishesQuery(searchParams: URLSearchParams): FamilyDishesQuery {
  const familyId = (searchParams.get("familyId") ?? searchParams.get("family_id"))?.trim() ?? "";
  const category = searchParams.get("category")?.trim();
  const mealType = searchParams.get("mealType")?.trim();
  const dishType = searchParams.get("dishType")?.trim();
  const sceneTag = searchParams.get("sceneTag")?.trim();
  const keyword = searchParams.get("keyword")?.trim();
  const favoriteOnly = parseBoolean(searchParams.get("favoriteOnly"));
  const offset = parsePositiveInteger(searchParams.get("offset"), 0);
  const rawLimit = parsePositiveInteger(searchParams.get("limit"), DEFAULT_FAMILY_DISHES_LIMIT);
  const limit = Math.min(rawLimit || DEFAULT_FAMILY_DISHES_LIMIT, MAX_FAMILY_DISHES_LIMIT);

  if (!familyId) {
    throw new FamilyDishesError("家庭 ID 不能为空");
  }

  if (category && mealType) {
    throw new FamilyDishesError("category 与 mealType 不能同时使用");
  }

  if (category && !isDishCategory(category)) {
    throw new FamilyDishesError("菜品分类不正确");
  }

  if (mealType && !isMealType(mealType)) {
    throw new FamilyDishesError("餐次不正确");
  }

  if (dishType && !isDishType(dishType)) {
    throw new FamilyDishesError("菜品类型不正确");
  }

  return {
    familyId,
    category: category && isDishCategory(category) ? category : undefined,
    mealType: mealType && isMealType(mealType) ? mealType : undefined,
    dishType: dishType && isDishType(dishType) ? dishType : undefined,
    sceneTag: sceneTag || undefined,
    keyword: keyword || undefined,
    favoriteOnly,
    limit,
    offset,
  };
}

export function parseDishDetailQuery(searchParams: URLSearchParams): DishDetailQuery {
  const dishId = (searchParams.get("dishId") ?? searchParams.get("dish_id"))?.trim() ?? "";
  const familyId = (searchParams.get("familyId") ?? searchParams.get("family_id"))?.trim();

  if (!dishId) {
    throw new DishDetailError("菜品 ID 不能为空");
  }

  return {
    dishId,
    familyId: familyId || undefined,
  };
}

function parseIngredients(value: unknown): Dish["ingredients"] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item) => {
    if (!isRecord(item)) {
      throw new FamilyDishMutationError("食材格式不正确");
    }

    const name = typeof item.name === "string" ? item.name.trim() : "";
    const quantity = typeof item.quantity === "string" ? item.quantity.trim() : "";
    const category = typeof item.category === "string" ? item.category.trim() : undefined;

    if (!name || !quantity) {
      throw new FamilyDishMutationError("食材名称和数量不能为空");
    }

    return {
      name,
      quantity,
      category: category as ShoppingItemCategory | undefined,
    };
  });
}

function parseSteps(value: unknown): Dish["steps"] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item, index) => {
    if (!isRecord(item)) {
      throw new FamilyDishMutationError("步骤格式不正确");
    }

    const stepNo = typeof item.step_no === "number" ? item.step_no : index + 1;
    const content = typeof item.content === "string" ? item.content.trim() : "";
    const fireLevel = typeof item.fire_level === "string" ? item.fire_level.trim() : undefined;
    const timerMinutes = typeof item.timer_minutes === "number" ? item.timer_minutes : undefined;

    if (!content) {
      throw new FamilyDishMutationError("步骤内容不能为空");
    }

    return {
      step_no: stepNo,
      content,
      fire_level: fireLevel,
      timer_minutes: timerMinutes,
    };
  });
}

export function parseCreateFamilyDishInput(payload: unknown): CreateFamilyDishInput {
  if (!isRecord(payload)) {
    throw new FamilyDishMutationError("请求体必须是 JSON 对象");
  }

  const familyId = typeof payload.familyId === "string" ? payload.familyId.trim() : "";
  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  const category = typeof payload.category === "string" ? payload.category.trim() : "";
  const dishType = typeof payload.dishType === "string" ? payload.dishType.trim() : "";
  const cuisine = typeof payload.cuisine === "string" && payload.cuisine.trim() ? payload.cuisine.trim() : null;
  const imageUrl = typeof payload.imageUrl === "string" && payload.imageUrl.trim() ? payload.imageUrl.trim() : null;
  const tags = isStringArray(payload.tags) ? payload.tags.map((tag) => tag.trim()).filter(Boolean) : [];

  if (!familyId) {
    throw new FamilyDishMutationError("家庭 ID 不能为空");
  }

  if (!name) {
    throw new FamilyDishMutationError("菜品名称不能为空");
  }

  if (!isDishCategory(category)) {
    throw new FamilyDishMutationError("菜品分类不正确");
  }

  if (!isDishType(dishType)) {
    throw new FamilyDishMutationError("菜品类型不正确");
  }

  if (typeof payload.difficulty !== "number" || !Number.isFinite(payload.difficulty)) {
    throw new FamilyDishMutationError("难度必须是数字");
  }

  if (typeof payload.timeMinutes !== "number" || !Number.isFinite(payload.timeMinutes)) {
    throw new FamilyDishMutationError("制作时间必须是数字");
  }

  if (typeof payload.spicyLevel !== "number" || !Number.isFinite(payload.spicyLevel)) {
    throw new FamilyDishMutationError("辣度必须是数字");
  }

  return {
    familyId,
    name,
    category,
    cuisine,
    dishType,
    difficulty: payload.difficulty,
    timeMinutes: payload.timeMinutes,
    spicyLevel: payload.spicyLevel,
    tags,
    ingredients: parseIngredients(payload.ingredients),
    steps: parseSteps(payload.steps),
    imageUrl,
  };
}

export function parseUpdateFamilyDishInput(payload: unknown): UpdateFamilyDishInput {
  if (!isRecord(payload)) {
    throw new FamilyDishMutationError("请求体必须是 JSON 对象");
  }

  const familyId = typeof payload.familyId === "string" ? payload.familyId.trim() : "";
  const dishId = typeof payload.dishId === "string" ? payload.dishId.trim() : "";

  if (!familyId) {
    throw new FamilyDishMutationError("家庭 ID 不能为空");
  }

  if (!dishId) {
    throw new FamilyDishMutationError("菜品 ID 不能为空");
  }

  const input: UpdateFamilyDishInput = { familyId, dishId };

  if (typeof payload.isFavorite === "boolean") {
    input.isFavorite = payload.isFavorite;
  }

  if (typeof payload.isBlocked === "boolean") {
    input.isBlocked = payload.isBlocked;
  }

  if (typeof payload.weight === "number" && Number.isFinite(payload.weight)) {
    input.weight = payload.weight;
  }

  if (input.isFavorite === undefined && input.isBlocked === undefined && input.weight === undefined) {
    throw new FamilyDishMutationError("至少需要更新一个字段");
  }

  return input;
}

export async function getPresetDishes(query: PresetDishesQuery): Promise<PresetDishesResult> {
  let request = supabaseServer
    .from("dishes")
    .select(
      "id, name, category, dish_type, cuisine, difficulty, time_minutes, spicy_level, tags",
      { count: "exact" },
    )
    .eq("source", "预置")
    .is("family_id", null)
    .order("created_at", { ascending: false })
    .range(query.offset, query.offset + query.limit - 1);

  if (query.category) {
    request = request.eq("category", query.category);
  }

  if (query.dishType) {
    request = request.eq("dish_type", query.dishType);
  }

  if (query.keyword) {
    request = request.ilike("name", `%${query.keyword}%`);
  }

  const { data, count, error } = await request;

  if (error) {
    throw new Error(error.message);
  }

  return {
    items: (data ?? []) as PresetDishListItem[],
    pagination: {
      limit: query.limit,
      offset: query.offset,
      total: count ?? 0,
    },
  };
}

export async function getFamilyDishes(query: FamilyDishesQuery): Promise<FamilyDishesResult> {
  const { data: family, error: familyError } = await supabaseServer
    .from("families")
    .select("id")
    .eq("id", query.familyId)
    .maybeSingle();

  if (familyError) {
    throw new Error(familyError.message);
  }

  if (!family) {
    throw new FamilyDishesError("家庭不存在");
  }

  const { data: familyDishes, error: familyDishesError } = await supabaseServer
    .from("family_dishes")
    .select("dish_id, weight, is_favorite, is_blocked, last_eaten_at, eat_count")
    .eq("family_id", query.familyId);

  if (familyDishesError) {
    throw new Error(familyDishesError.message);
  }

  const familyDishMap = new Map<string, FamilyDishMeta>();

  for (const familyDish of (familyDishes ?? []) as (Pick<FamilyDish, "dish_id"> & FamilyDishMeta)[]) {
    familyDishMap.set(familyDish.dish_id, {
      weight: familyDish.weight,
      is_favorite: familyDish.is_favorite,
      is_blocked: familyDish.is_blocked,
      last_eaten_at: familyDish.last_eaten_at,
      eat_count: familyDish.eat_count,
    });
  }

  let dishesRequest = supabaseServer
    .from("dishes")
    .select(
      "id, name, category, dish_type, cuisine, difficulty, time_minutes, spicy_level, tags, source, family_id",
    )
    .or(`family_id.is.null,family_id.eq.${query.familyId}`)
    .order("created_at", { ascending: false });

  if (query.dishType) {
    dishesRequest = dishesRequest.eq("dish_type", query.dishType);
  }

  if (query.keyword) {
    dishesRequest = dishesRequest.ilike("name", `%${query.keyword}%`);
  }

  const categoryFilter = query.mealType ?? query.category;

  if (categoryFilter) {
    dishesRequest = query.mealType
      ? dishesRequest.in("category", [query.mealType, "通用"])
      : dishesRequest.eq("category", categoryFilter);
  }

  const { data: dishes, error: dishesError } = await dishesRequest;

  if (dishesError) {
    throw new Error(dishesError.message);
  }

  const filteredItems = ((dishes ?? []) as (DishListBaseItem & Pick<Dish, "source" | "family_id">)[])
    .map((dish) => ({
      ...dish,
      family_dish: familyDishMap.get(dish.id) ?? null,
    }))
    .filter((dish) => !dish.family_dish?.is_blocked)
    .filter((dish) => !query.favoriteOnly || dish.family_dish?.is_favorite)
    .filter((dish) => !query.sceneTag || query.sceneTag === "日常" || dish.tags.includes(query.sceneTag));

  const total = filteredItems.length;
  const items = filteredItems.slice(query.offset, query.offset + query.limit).map((dish) => ({
    id: dish.id,
    name: dish.name,
    category: dish.category,
    dish_type: dish.dish_type,
    cuisine: dish.cuisine,
    difficulty: dish.difficulty,
    time_minutes: dish.time_minutes,
    spicy_level: dish.spicy_level,
    tags: dish.tags,
    source: dish.source,
    family_dish: dish.family_dish,
  }));

  return {
    items,
    pagination: {
      limit: query.limit,
      offset: query.offset,
      total,
    },
  };
}

export async function createFamilyDish(input: CreateFamilyDishInput): Promise<CreateFamilyDishResult> {
  const { data: family, error: familyError } = await supabaseServer
    .from("families")
    .select("id")
    .eq("id", input.familyId)
    .maybeSingle();

  if (familyError) {
    throw new Error(familyError.message);
  }

  if (!family) {
    throw new FamilyDishMutationError("家庭不存在");
  }

  const { data: dish, error: dishError } = await supabaseServer
    .from("dishes")
    .insert({
      family_id: input.familyId,
      name: input.name,
      category: input.category,
      cuisine: input.cuisine,
      dish_type: input.dishType,
      difficulty: input.difficulty,
      time_minutes: input.timeMinutes,
      spicy_level: input.spicyLevel,
      tags: input.tags,
      ingredients: input.ingredients,
      steps: input.steps,
      image_url: input.imageUrl,
      source: "私家",
    })
    .select("*")
    .single();

  if (dishError || !dish) {
    throw new Error(dishError?.message ?? "创建私家菜失败");
  }

  const { data: familyDish, error: familyDishError } = await supabaseServer
    .from("family_dishes")
    .insert({
      family_id: input.familyId,
      dish_id: dish.id,
      weight: 1,
      is_favorite: true,
      is_blocked: false,
      last_eaten_at: null,
      eat_count: 0,
    })
    .select("weight, is_favorite, is_blocked, last_eaten_at, eat_count")
    .single();

  if (familyDishError || !familyDish) {
    throw new Error(familyDishError?.message ?? "创建家庭菜品关系失败");
  }

  return {
    dish: dish as Dish,
    family_dish: familyDish as FamilyDishMeta,
  };
}

export async function updateFamilyDish(input: UpdateFamilyDishInput): Promise<UpdateFamilyDishResult> {
  const { data: dish, error: dishError } = await supabaseServer
    .from("dishes")
    .select("id, family_id")
    .eq("id", input.dishId)
    .maybeSingle();

  if (dishError) {
    throw new Error(dishError.message);
  }

  if (!dish) {
    throw new FamilyDishMutationError("菜品不存在");
  }

  const typedDish = dish as Pick<Dish, "id" | "family_id">;

  if (typedDish.family_id !== null && typedDish.family_id !== input.familyId) {
    throw new FamilyDishMutationError("菜品不存在");
  }

  const { data: existingFamilyDish, error: existingFamilyDishError } = await supabaseServer
    .from("family_dishes")
    .select("weight, is_favorite, is_blocked, last_eaten_at, eat_count")
    .eq("family_id", input.familyId)
    .eq("dish_id", input.dishId)
    .maybeSingle();

  if (existingFamilyDishError) {
    throw new Error(existingFamilyDishError.message);
  }

  const existing = existingFamilyDish as FamilyDishMeta | null;
  const row = {
    family_id: input.familyId,
    dish_id: input.dishId,
    weight: input.weight ?? existing?.weight ?? 1,
    is_favorite: input.isFavorite ?? existing?.is_favorite ?? false,
    is_blocked: input.isBlocked ?? existing?.is_blocked ?? false,
    last_eaten_at: existing?.last_eaten_at ?? null,
    eat_count: existing?.eat_count ?? 0,
  };

  const { data: familyDish, error: familyDishError } = await supabaseServer
    .from("family_dishes")
    .upsert(row, { onConflict: "family_id,dish_id" })
    .select("family_id, dish_id, weight, is_favorite, is_blocked, last_eaten_at, eat_count")
    .single();

  if (familyDishError || !familyDish) {
    throw new Error(familyDishError?.message ?? "更新家庭菜品失败");
  }

  return {
    family_dish: familyDish as UpdateFamilyDishResult["family_dish"],
  };
}

export async function getDishDetail(query: DishDetailQuery): Promise<DishDetailResult> {
  const { data: dish, error: dishError } = await supabaseServer
    .from("dishes")
    .select("*")
    .eq("id", query.dishId)
    .maybeSingle();

  if (dishError) {
    throw new Error(dishError.message);
  }

  if (!dish) {
    throw new DishDetailError("菜品不存在");
  }

  const typedDish = dish as Dish;

  if (typedDish.family_id !== null && typedDish.family_id !== query.familyId) {
    throw new DishDetailError("菜品不存在");
  }

  let familyDish: FamilyDishMeta | null = null;

  if (query.familyId) {
    const { data, error } = await supabaseServer
      .from("family_dishes")
      .select("weight, is_favorite, is_blocked, last_eaten_at, eat_count")
      .eq("family_id", query.familyId)
      .eq("dish_id", query.dishId)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    familyDish = (data as FamilyDishMeta | null) ?? null;
  }

  return {
    dish: typedDish,
    family_dish: familyDish,
  };
}
