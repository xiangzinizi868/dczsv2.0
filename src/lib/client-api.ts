async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message = data && typeof data.message === "string" ? data.message : "请求失败";
    throw new Error(message);
  }

  return data as T;
}

export type InitFamilyMemberInput = {
  name: string;
  role: "主厨" | "家人" | "孩子";
  spicyTolerance: number;
  allergies: string[];
  dislikes: string[];
};

export type InitFamilyResult = {
  family: {
    id: string;
    name: string;
  };
  members: {
    id: string;
    family_id: string;
    name: string;
    role: string;
  }[];
};

export type PresetDish = {
  id: string;
  name: string;
  category: string;
  dish_type: string;
  cuisine: string | null;
  difficulty: number;
  time_minutes: number;
  spicy_level: number;
  tags: string[];
};

export type PresetDishesResult = {
  items: PresetDish[];
  pagination: {
    limit: number;
    offset: number;
    total: number;
  };
};

export type ColdStartResult = {
  family_id: string;
  selected_count: number;
  inserted_count: number;
  skipped_existing_count: number;
  dish_ids: string[];
};

export type MealType = "早餐" | "午餐" | "晚餐";
export type DishType = "荤" | "素" | "汤" | "主食" | "早餐组合";

export type RecommendPlan = {
  plan_id: string;
  name: string;
  dish_ids: string[];
  dishes: RecommendCandidate[];
  total_time_minutes: number;
  pairing_reason: string;
};

export type RecommendPlansResult = {
  plans: RecommendPlan[];
};

export type RecommendCandidate = {
  id: string;
  name: string;
  category: string;
  dish_type: DishType;
  time_minutes: number;
  spicy_level: number;
  tags: string[];
  family_dish: {
    weight: number;
    is_favorite: boolean;
    last_eaten_at: string | null;
    eat_count: number;
  } | null;
};

export type RecommendReplaceResult = {
  item: RecommendCandidate | null;
};

export type ConfirmMealPlanResult = {
  meal_plan: {
    id: string;
    family_id: string;
    date: string;
    meal_type: MealType;
    dish_ids: string[];
    confirmed_at: string;
    settled_at: string | null;
  };
  shopping_list: {
    inserted_count: number;
    merged_count: number;
  };
};

export type ShoppingListItem = {
  id: string;
  family_id: string;
  ingredient: string;
  quantity: string;
  category: "蔬果" | "肉禽蛋" | "调料" | "主食";
  from_meal_plan_id: string | null;
  is_checked: boolean;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
};

export type ShoppingListResult = {
  items: ShoppingListItem[];
};

export type UpdateShoppingListItemResult = {
  item: ShoppingListItem;
};

export type ArchiveShoppingListResult = {
  archived_count: number;
};

export type Member = {
  id: string;
  family_id: string;
  name: string;
  role: "主厨" | "家人" | "孩子";
  spicy_tolerance: number;
  allergies: string[];
  dislikes: string[];
  created_at: string;
  updated_at: string;
};

export type FamilyMembersResult = {
  items: Member[];
};

export type TodayMealPlanItem = {
  id: string;
  family_id: string;
  date: string;
  meal_type: MealType;
  dish_ids: string[];
  confirmed_at: string;
  settled_at: string | null;
  dishes: {
    id: string;
    name: string;
    category: string;
    dish_type: DishType;
    time_minutes: number;
    image_url: string | null;
  }[];
};

export type TodayMealPlansResult = {
  date: string;
  items: TodayMealPlanItem[];
};

export type SettleMealPlanResult = {
  meal_plan: {
    id: string;
    family_id: string;
    date: string;
    meal_type: MealType;
    dish_ids: string[];
    confirmed_at: string;
    settled_at: string | null;
  };
  updated_family_dishes_count: number;
};

export type FeedbackRating = "喜欢" | "一般" | "不爱";

export type SubmitFeedbackResult = {
  feedback: {
    id: string;
    family_id: string;
    dish_id: string;
    member_id: string | null;
    rating: FeedbackRating;
    meal_plan_id: string;
    created_at: string;
    updated_at: string;
  };
};

export type DishIngredient = {
  name: string;
  quantity: string;
  category?: "蔬果" | "肉禽蛋" | "调料" | "主食";
};

export type DishStep = {
  step_no: number;
  content: string;
  fire_level?: string;
  timer_minutes?: number;
};

export type DishDetail = {
  id: string;
  family_id: string | null;
  name: string;
  category: string;
  cuisine: string | null;
  dish_type: DishType;
  difficulty: number;
  time_minutes: number;
  spicy_level: number;
  tags: string[];
  ingredients: DishIngredient[];
  steps: DishStep[];
  image_url: string | null;
  source: string;
  created_at: string;
  updated_at: string;
};

export type DishDetailResult = {
  dish: DishDetail;
  family_dish: {
    weight: number;
    is_favorite: boolean;
    is_blocked: boolean;
    last_eaten_at: string | null;
    eat_count: number;
  } | null;
};

export type FamilyDishListItem = {
  id: string;
  name: string;
  category: string;
  dish_type: DishType;
  cuisine: string | null;
  difficulty: number;
  time_minutes: number;
  spicy_level: number;
  tags: string[];
  source: string;
  family_dish: {
    weight: number;
    is_favorite: boolean;
    is_blocked: boolean;
    last_eaten_at: string | null;
    eat_count: number;
  } | null;
};

export type FamilyDishesResult = {
  items: FamilyDishListItem[];
  pagination: {
    limit: number;
    offset: number;
    total: number;
  };
};

export type UpdateFamilyDishResult = {
  family_dish: {
    family_id: string;
    dish_id: string;
    weight: number;
    is_favorite: boolean;
    is_blocked: boolean;
    last_eaten_at: string | null;
    eat_count: number;
  };
};

export async function initFamily(input: {
  familyName: string;
  members: InitFamilyMemberInput[];
}) {
  return requestJson<InitFamilyResult>("/api/family/init", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getPresetDishes() {
  return requestJson<PresetDishesResult>("/api/dishes/preset?limit=100");
}

export async function saveColdStartSelection(input: {
  familyId: string;
  selectedDishIds: string[];
}) {
  return requestJson<ColdStartResult>("/api/family/cold-start", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getRecommendPlans(input: {
  familyId: string;
  mealType: MealType;
}) {
  return requestJson<RecommendPlansResult>("/api/recommend/plans", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function replaceRecommendDish(input: {
  familyId: string;
  mealType: MealType;
  dishType: DishType;
  currentDishIds: string[];
}) {
  return requestJson<RecommendReplaceResult>("/api/recommend/replace", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function confirmMealPlan(input: {
  familyId: string;
  date: string;
  mealType: MealType;
  dishIds: string[];
}) {
  return requestJson<ConfirmMealPlanResult>("/api/meal-plans/confirm", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getShoppingList(familyId: string) {
  return requestJson<ShoppingListResult>(`/api/shopping-list?familyId=${encodeURIComponent(familyId)}`);
}

export async function updateShoppingListItem(input: {
  familyId: string;
  itemId: string;
  isChecked: boolean;
}) {
  return requestJson<UpdateShoppingListItemResult>("/api/shopping-list/item", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function archiveShoppingList(input: {
  familyId: string;
  checkedOnly?: boolean;
}) {
  return requestJson<ArchiveShoppingListResult>("/api/shopping-list/archive", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getFamilyMembers(familyId: string) {
  return requestJson<FamilyMembersResult>(`/api/family/members?familyId=${encodeURIComponent(familyId)}`);
}

export async function getTodayMealPlans(input: {
  familyId: string;
  date?: string;
}) {
  const params = new URLSearchParams({ familyId: input.familyId });

  if (input.date) {
    params.set("date", input.date);
  }

  return requestJson<TodayMealPlansResult>(`/api/meal-plans/today?${params.toString()}`);
}

export async function settleMealPlan(input: {
  familyId: string;
  mealPlanId: string;
}) {
  return requestJson<SettleMealPlanResult>("/api/meal-plans/settle", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function submitFeedback(input: {
  familyId: string;
  mealPlanId: string;
  dishId: string;
  memberId: string | null;
  rating: FeedbackRating;
}) {
  return requestJson<SubmitFeedbackResult>("/api/feedback", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getFamilyDishes(input: {
  familyId: string;
  dishType?: DishType;
  keyword?: string;
  favoriteOnly?: boolean;
  limit?: number;
}) {
  const params = new URLSearchParams({
    familyId: input.familyId,
    limit: String(input.limit ?? 100),
  });

  if (input.dishType) {
    params.set("dishType", input.dishType);
  }

  if (input.keyword) {
    params.set("keyword", input.keyword);
  }

  if (input.favoriteOnly) {
    params.set("favoriteOnly", "true");
  }

  return requestJson<FamilyDishesResult>(`/api/family/dishes?${params.toString()}`);
}

export async function updateFamilyDish(input: {
  familyId: string;
  dishId: string;
  isFavorite?: boolean;
  isBlocked?: boolean;
  weight?: number;
}) {
  return requestJson<UpdateFamilyDishResult>("/api/family/dishes/item", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function getDishDetail(input: {
  dishId: string;
  familyId?: string;
}) {
  const params = new URLSearchParams({ dishId: input.dishId });

  if (input.familyId) {
    params.set("familyId", input.familyId);
  }

  return requestJson<DishDetailResult>(`/api/dishes/detail?${params.toString()}`);
}
