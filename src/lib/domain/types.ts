import type {
  DishCategory,
  DishSource,
  DishType,
  FeedbackRating,
  MealType,
  MemberRole,
  ShoppingItemCategory,
} from "./enums";

export type Family = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

export type Member = {
  id: string;
  family_id: string;
  name: string;
  role: MemberRole;
  spicy_tolerance: number;
  allergies: string[];
  dislikes: string[];
  created_at: string;
  updated_at: string;
};

export type DishIngredient = {
  name: string;
  quantity: string;
  category?: ShoppingItemCategory;
};

export type DishStep = {
  step_no: number;
  content: string;
  fire_level?: string;
  timer_minutes?: number;
};

export type Dish = {
  id: string;
  family_id: string | null;
  name: string;
  category: DishCategory;
  cuisine: string | null;
  dish_type: DishType;
  difficulty: number;
  time_minutes: number;
  spicy_level: number;
  tags: string[];
  ingredients: DishIngredient[];
  steps: DishStep[];
  image_url: string | null;
  source: DishSource;
  created_at: string;
  updated_at: string;
};

export type FamilyDish = {
  id: string;
  family_id: string;
  dish_id: string;
  weight: number;
  is_favorite: boolean;
  is_blocked: boolean;
  last_eaten_at: string | null;
  eat_count: number;
  created_at: string;
  updated_at: string;
};

export type MealPlan = {
  id: string;
  family_id: string;
  date: string;
  meal_type: MealType;
  dish_ids: string[];
  feedback: unknown | null;
  created_at: string;
  updated_at: string;
  confirmed_at: string;
  settled_at: string | null;
};

export type ShoppingListItem = {
  id: string;
  family_id: string;
  ingredient: string;
  quantity: string;
  category: ShoppingItemCategory;
  from_meal_plan_id: string | null;
  is_checked: boolean;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
};

export type Feedback = {
  id: string;
  family_id: string;
  dish_id: string;
  member_id: string | null;
  rating: FeedbackRating;
  meal_plan_id: string;
  created_at: string;
  updated_at: string;
};
