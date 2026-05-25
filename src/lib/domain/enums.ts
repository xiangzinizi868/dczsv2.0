export const MEMBER_ROLES = ["主厨", "家人", "孩子"] as const;
export const DISH_CATEGORIES = ["早餐", "午餐", "晚餐", "通用"] as const;
export const DISH_TYPES = ["荤", "素", "汤", "主食", "早餐组合"] as const;
export const DISH_SOURCES = ["预置", "私家", "AI生成"] as const;
export const MEAL_TYPES = ["早餐", "午餐", "晚餐"] as const;
export const SHOPPING_ITEM_CATEGORIES = ["蔬果", "肉禽蛋", "调料", "主食"] as const;
export const FEEDBACK_RATINGS = ["喜欢", "一般", "不爱"] as const;

export type MemberRole = (typeof MEMBER_ROLES)[number];
export type DishCategory = (typeof DISH_CATEGORIES)[number];
export type DishType = (typeof DISH_TYPES)[number];
export type DishSource = (typeof DISH_SOURCES)[number];
export type MealType = (typeof MEAL_TYPES)[number];
export type ShoppingItemCategory = (typeof SHOPPING_ITEM_CATEGORIES)[number];
export type FeedbackRating = (typeof FEEDBACK_RATINGS)[number];
