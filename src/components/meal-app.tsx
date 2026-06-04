"use client";

import { useEffect, useMemo, useState } from "react";
import {
  archiveShoppingList,
  confirmMealPlan,
  getDishDetail,
  getFamilyDishes,
  getFamilyMembers,
  getPresetDishes,
  getRecommendPlans,
  getShoppingList,
  getTodayMealPlans,
  initFamily,
  type DishDetail,
  type DishType,
  type FeedbackRating,
  type FamilyDishListItem,
  type InitFamilyMemberInput,
  type MealType,
  type Member,
  type PresetDish,
  type RecommendCandidate,
  type RecommendPlan,
  replaceRecommendDish,
  saveColdStartSelection,
  settleMealPlan,
  submitFeedback,
  type ShoppingListItem,
  type TodayMealPlanItem,
  updateFamilyDish,
  updateShoppingListItem,
} from "@/lib/client-api";

type AppView = "setup" | "cold-start" | "app";
type AppTab = "order" | "menu" | "dishes" | "shopping" | "profile";
type SceneTag = "日常" | "快手" | "清淡" | "下饭" | "待客";
type LibraryFilter = "全部" | "荤" | "素" | "汤" | "早餐" | "收藏";

type MemberDraft = InitFamilyMemberInput;

const FAMILY_ID_STORAGE_KEY = "meal-app-family-id";
const COLD_START_DONE_STORAGE_KEY = "meal-app-cold-start-done";
const REQUIRED_COLD_START_COUNT = 20;
const SCENE_TAGS: SceneTag[] = ["日常", "快手", "清淡", "下饭", "待客"];
const LIBRARY_FILTERS: LibraryFilter[] = ["全部", "荤", "素", "汤", "早餐", "收藏"];
const SHOPPING_CATEGORY_ORDER: ShoppingListItem["category"][] = ["蔬果", "肉禽蛋", "调料", "主食"];

const dishTypeStyles: Record<DishType, string> = {
  荤: "bg-[var(--color-meat)] text-[var(--color-meat-text)]",
  素: "bg-[var(--color-veg)] text-[var(--color-veg-text)]",
  汤: "bg-[var(--color-soup)] text-[var(--color-soup-text)]",
  主食: "bg-[var(--color-staple)] text-[var(--color-staple-text)]",
  早餐组合: "bg-[var(--color-staple)] text-[var(--color-staple-text)]",
};

const defaultMembers: MemberDraft[] = [
  {
    name: "主厨",
    role: "主厨",
    spicyTolerance: 2,
    allergies: [],
    dislikes: [],
  },
  {
    name: "家人",
    role: "家人",
    spicyTolerance: 1,
    allergies: [],
    dislikes: [],
  },
];

function splitTextList(value: string) {
  return value
    .split(/[，,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function joinTextList(value: string[]) {
  return value.join("，");
}

function getDefaultAppTab(): AppTab {
  const hour = new Date().getHours();
  return hour >= 19 || hour < 5 ? "order" : "menu";
}

export function MealApp() {
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [view, setView] = useState<AppView>("setup");
  const [activeTab, setActiveTab] = useState<AppTab>("order");
  const [familyName, setFamilyName] = useState("我的家庭");
  const [members, setMembers] = useState<MemberDraft[]>(defaultMembers);
  const [presetDishes, setPresetDishes] = useState<PresetDish[]>([]);
  const [selectedDishIds, setSelectedDishIds] = useState<string[]>([]);
  const [mealType, setMealType] = useState<MealType>("晚餐");
  const [sceneTag, setSceneTag] = useState<SceneTag>("日常");
  const [recommendPlans, setRecommendPlans] = useState<RecommendPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [planDishDetails, setPlanDishDetails] = useState<Record<string, RecommendCandidate>>({});
  const [shoppingListItems, setShoppingListItems] = useState<ShoppingListItem[]>([]);
  const [todayMealPlans, setTodayMealPlans] = useState<TodayMealPlanItem[]>([]);
  const [familyMembers, setFamilyMembers] = useState<Member[]>([]);
  const [libraryDishes, setLibraryDishes] = useState<FamilyDishListItem[]>([]);
  const [libraryKeyword, setLibraryKeyword] = useState("");
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>("全部");
  const [feedbackMemberId, setFeedbackMemberId] = useState<string | null>(null);
  const [feedbackPlanId, setFeedbackPlanId] = useState<string | null>(null);
  const [selectedDishDetail, setSelectedDishDetail] = useState<DishDetail | null>(null);
  const [recipeSourceTab, setRecipeSourceTab] = useState<AppTab | null>(null);
  const [isCookingMode, setIsCookingMode] = useState(false);
  const [cookingStepIndex, setCookingStepIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("欢迎使用家庭点餐系统");
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [pendingBlockedDish, setPendingBlockedDish] = useState<FamilyDishListItem | null>(null);

  useEffect(() => {
    const storedFamilyId = window.localStorage.getItem(FAMILY_ID_STORAGE_KEY);
    const coldStartDone = window.localStorage.getItem(COLD_START_DONE_STORAGE_KEY) === "true";

    if (storedFamilyId) {
      queueMicrotask(() => {
        setFamilyId(storedFamilyId);
        setActiveTab(coldStartDone ? getDefaultAppTab() : "order");
        setView(coldStartDone ? "app" : "cold-start");
      });
    }
  }, []);

  useEffect(() => {
    if (view !== "cold-start" || presetDishes.length > 0) {
      return;
    }

    let ignore = false;
    queueMicrotask(() => {
      if (!ignore) {
        setIsLoading(true);
      }
    });
    getPresetDishes()
      .then((result) => {
        if (!ignore) {
          setPresetDishes(result.items);
          setMessage("请选择 20 个家里常吃的菜");
        }
      })
      .catch((error) => {
        if (!ignore) {
          setMessage(error instanceof Error ? error.message : "获取预置菜失败");
        }
      })
      .finally(() => {
        if (!ignore) {
          setIsLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [presetDishes.length, view]);

  useEffect(() => {
    if (!message) {
      return;
    }

    const timer = window.setTimeout(() => {
      setMessage("");
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (view !== "app" || !familyId) {
      return;
    }

    let ignore = false;

    if (activeTab === "menu" && todayMealPlans.length === 0) {
      queueMicrotask(() => {
        if (!ignore) {
          setIsLoading(true);
        }
      });
      Promise.all([
        getTodayMealPlans({ familyId }),
        getFamilyMembers(familyId),
      ])
        .then(([plansResult, membersResult]) => {
          if (!ignore) {
            setTodayMealPlans(plansResult.items);
            setFamilyMembers(membersResult.items);
            setFeedbackMemberId((current) => current ?? membersResult.items[0]?.id ?? null);
          }
        })
        .catch((error) => {
          if (!ignore) {
            setMessage(error instanceof Error ? error.message : "加载今日菜单失败");
          }
        })
        .finally(() => {
          if (!ignore) {
            setIsLoading(false);
          }
        });
    }

    if (activeTab === "shopping" && shoppingListItems.length === 0) {
      queueMicrotask(() => {
        if (!ignore) {
          setIsLoading(true);
        }
      });
      getShoppingList(familyId)
        .then((result) => {
          if (!ignore) {
            setShoppingListItems(result.items);
          }
        })
        .catch((error) => {
          if (!ignore) {
            setMessage(error instanceof Error ? error.message : "加载买菜清单失败");
          }
        })
        .finally(() => {
          if (!ignore) {
            setIsLoading(false);
          }
        });
    }

    if (activeTab === "dishes" && libraryDishes.length === 0) {
      queueMicrotask(() => {
        if (!ignore) {
          setIsLoading(true);
        }
      });
      getFamilyDishes({
        familyId,
        keyword: libraryKeyword.trim() || undefined,
        dishType: ["荤", "素", "汤"].includes(libraryFilter) ? libraryFilter as DishType : undefined,
        favoriteOnly: libraryFilter === "收藏",
        limit: 100,
      })
        .then((result) => {
          if (!ignore) {
            setLibraryDishes(libraryFilter === "早餐" ? result.items.filter((dish) => dish.category === "早餐" || dish.dish_type === "早餐组合") : result.items);
          }
        })
        .catch((error) => {
          if (!ignore) {
            setMessage(error instanceof Error ? error.message : "加载家庭菜库失败");
          }
        })
        .finally(() => {
          if (!ignore) {
            setIsLoading(false);
          }
        });
    }

    return () => {
      ignore = true;
    };
  }, [activeTab, familyId, libraryDishes.length, libraryFilter, libraryKeyword, shoppingListItems.length, todayMealPlans.length, view]);

  const selectedCount = selectedDishIds.length;
  const canSubmitSetup = familyName.trim() && members.length > 0 && members.some((member) => member.role === "主厨");
  const canSubmitColdStart = familyId && selectedCount === REQUIRED_COLD_START_COUNT;
  const selectedPlan = recommendPlans.find((plan) => plan.plan_id === selectedPlanId) ?? recommendPlans[0] ?? null;
  const tomorrowLabel = useMemo(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toLocaleDateString("zh-CN", {
      month: "long",
      day: "numeric",
      weekday: "short",
    });
  }, []);
  const todayLabel = useMemo(() => new Date().toLocaleDateString("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "short",
  }), []);

  const selectedDishIdSet = useMemo(() => new Set(selectedDishIds), [selectedDishIds]);

  function updateMember(index: number, nextMember: MemberDraft) {
    setMembers((current) => current.map((member, currentIndex) => (currentIndex === index ? nextMember : member)));
  }

  function addMember() {
    setMembers((current) => [
      ...current,
      {
        name: "",
        role: "家人",
        spicyTolerance: 1,
        allergies: [],
        dislikes: [],
      },
    ]);
  }

  function removeMember(index: number) {
    setMembers((current) => current.filter((_, currentIndex) => currentIndex !== index));
  }

  async function submitSetup() {
    if (!canSubmitSetup) {
      setMessage("请填写家庭名称，并至少保留一位主厨");
      return;
    }

    setIsLoading(true);
    try {
      const result = await initFamily({
        familyName: familyName.trim(),
        members: members.map((member) => ({
          ...member,
          name: member.name.trim(),
        })),
      });
      window.localStorage.setItem(FAMILY_ID_STORAGE_KEY, result.family.id);
      setFamilyId(result.family.id);
      setView("cold-start");
      setMessage("家庭创建成功，请完成冷启动选菜");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "家庭初始化失败");
    } finally {
      setIsLoading(false);
    }
  }

  function toggleDish(dishId: string) {
    setSelectedDishIds((current) => {
      if (current.includes(dishId)) {
        return current.filter((id) => id !== dishId);
      }

      if (current.length >= REQUIRED_COLD_START_COUNT) {
        setMessage("已经选择 20 个菜，提交或取消一个后再选择");
        return current;
      }

      return [...current, dishId];
    });
  }

  async function submitColdStart() {
    if (!familyId || !canSubmitColdStart) {
      setMessage("必须选择恰好 20 个菜");
      return;
    }

    setIsLoading(true);
    try {
      await saveColdStartSelection({ familyId, selectedDishIds });
      window.localStorage.setItem(COLD_START_DONE_STORAGE_KEY, "true");
      setActiveTab(getDefaultAppTab());
      setView("app");
      setMessage("冷启动完成，可以开始点餐了");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "保存冷启动选择失败");
    } finally {
      setIsLoading(false);
    }
  }

  function resetLocalState() {
    window.localStorage.removeItem(FAMILY_ID_STORAGE_KEY);
    window.localStorage.removeItem(COLD_START_DONE_STORAGE_KEY);
    setFamilyId(null);
    setSelectedDishIds([]);
    setPresetDishes([]);
    setRecommendPlans([]);
    setSelectedPlanId(null);
    setPlanDishDetails({});
    setShoppingListItems([]);
    setTodayMealPlans([]);
    setLibraryDishes([]);
    setLibraryKeyword("");
    setLibraryFilter("全部");
    setFamilyMembers([]);
    setFeedbackMemberId(null);
    setFeedbackPlanId(null);
    setPendingBlockedDish(null);
    setSelectedDishDetail(null);
    setRecipeSourceTab(null);
    setIsCookingMode(false);
    setCookingStepIndex(0);
    setView("setup");
    setActiveTab("order");
    setMessage("已重置本地状态，请重新开始配置");
  }

  function confirmResetLocalState() {
    setShowResetConfirm(true);
  }

  async function generateRecommendPlans() {
    if (!familyId) {
      setMessage("请先完成家庭初始化");
      return;
    }

    setIsLoading(true);
    try {
      const result = await getRecommendPlans({ familyId, mealType });
      setRecommendPlans(result.plans);
      setSelectedPlanId(result.plans[0]?.plan_id ?? null);
      setPlanDishDetails(
        Object.fromEntries(result.plans.flatMap((plan) => plan.dishes.map((dish) => [dish.id, dish]))),
      );
      setMessage(result.plans.length > 0 ? "已生成推荐方案" : "暂无可推荐方案，请先补充菜库");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "生成推荐方案失败");
    } finally {
      setIsLoading(false);
    }
  }

  async function replaceDish(plan: RecommendPlan, dishId: string, dishType: DishType) {
    if (!familyId) {
      setMessage("请先完成家庭初始化");
      return;
    }

    setIsLoading(true);
    try {
      const result = await replaceRecommendDish({
        familyId,
        mealType,
        dishType,
        currentDishIds: plan.dish_ids,
      });

      if (!result.item) {
        setMessage("没有可替换的菜品");
        return;
      }

      const replacement = result.item;

      setRecommendPlans((current) =>
        current.map((currentPlan) =>
          currentPlan.plan_id === plan.plan_id
            ? {
                ...currentPlan,
                dish_ids: currentPlan.dish_ids.map((currentDishId) =>
                  currentDishId === dishId ? replacement.id : currentDishId,
                ),
              }
            : currentPlan,
        ),
      );
      setPlanDishDetails((current) => ({
        ...current,
        [replacement.id]: replacement,
      }));
      setMessage(`已替换为 ${replacement.name}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "替换菜品失败");
    } finally {
      setIsLoading(false);
    }
  }

  async function submitMealPlan(plan: RecommendPlan) {
    if (!familyId) {
      setMessage("请先完成家庭初始化");
      return;
    }

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const date = tomorrow.toISOString().slice(0, 10);

    setIsLoading(true);
    try {
      const result = await confirmMealPlan({
        familyId,
        date,
        mealType,
        dishIds: plan.dish_ids,
      });
      setActiveTab("menu");
      setMessage(`已落单 ${result.meal_plan.meal_type}，买菜清单新增 ${result.shopping_list.inserted_count} 项`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "落单失败");
    } finally {
      setIsLoading(false);
    }
  }

  function getDishLabel(dishId: string) {
    return planDishDetails[dishId]?.name ?? dishId;
  }

  function getDishType(dishId: string): DishType {
    return planDishDetails[dishId]?.dish_type ?? (mealType === "早餐" ? "早餐组合" : "荤");
  }

  function getDishTypeClass(dishType: DishType) {
    return dishTypeStyles[dishType] ?? "bg-[var(--color-card-sub)] text-[var(--color-text-sub)]";
  }

  function handleUnavailableAction(label: string) {
    setMessage(`${label}将在后续版本接入`);
  }

  function renderEmptyState(messageText: string, actionLabel?: string, onAction?: () => void) {
    return (
      <div className="rounded-[var(--radius-card)] border border-dashed border-[var(--color-border)] bg-[var(--color-card)] p-8 text-center text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-card-sub)] text-[length:var(--font-title-size)] text-[var(--color-text-disabled)]">—</div>
        <p className="mt-3">{messageText}</p>
        {actionLabel && onAction ? (
          <button className="mt-4 h-11 rounded-[var(--radius-btn)] bg-[var(--color-primary)] px-5 font-semibold text-white" onClick={onAction}>{actionLabel}</button>
        ) : null}
      </div>
    );
  }

  async function loadShoppingList() {
    if (!familyId) {
      setMessage("请先完成家庭初始化");
      return;
    }

    setIsLoading(true);
    try {
      const result = await getShoppingList(familyId);
      setShoppingListItems(result.items);
      setMessage(result.items.length > 0 ? "买菜清单已更新" : "当前没有待买食材");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "加载买菜清单失败");
    } finally {
      setIsLoading(false);
    }
  }

  async function loadLibraryDishes(nextFilter = libraryFilter, nextKeyword = libraryKeyword) {
    if (!familyId) {
      setMessage("请先完成家庭初始化");
      return;
    }

    setIsLoading(true);
    try {
      const result = await getFamilyDishes({
        familyId,
        keyword: nextKeyword.trim() || undefined,
        dishType: ["荤", "素", "汤"].includes(nextFilter) ? nextFilter as DishType : undefined,
        favoriteOnly: nextFilter === "收藏",
        limit: 100,
      });
      setLibraryDishes(nextFilter === "早餐" ? result.items.filter((dish) => dish.category === "早餐" || dish.dish_type === "早餐组合") : result.items);
      setMessage(result.items.length > 0 ? "家庭菜库已更新" : "没有找到匹配菜品");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "加载家庭菜库失败");
    } finally {
      setIsLoading(false);
    }
  }

  async function toggleLibraryFavorite(dish: FamilyDishListItem) {
    if (!familyId) {
      setMessage("请先完成家庭初始化");
      return;
    }

    setIsLoading(true);
    try {
      const nextFavorite = !dish.family_dish?.is_favorite;
      const result = await updateFamilyDish({ familyId, dishId: dish.id, isFavorite: nextFavorite });
      setLibraryDishes((current) => current.map((item) => item.id === dish.id ? { ...item, family_dish: result.family_dish } : item));
      setMessage(nextFavorite ? "已收藏" : "已取消收藏");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "更新收藏失败");
    } finally {
      setIsLoading(false);
    }
  }

  function requestBlockLibraryDish(dish: FamilyDishListItem) {
    if (!familyId) {
      setMessage("请先完成家庭初始化");
      return;
    }

    setPendingBlockedDish(dish);
  }

  async function confirmBlockLibraryDish() {
    if (!familyId || !pendingBlockedDish) {
      return;
    }

    const dish = pendingBlockedDish;
    setIsLoading(true);
    try {
      await updateFamilyDish({ familyId, dishId: dish.id, isBlocked: true });
      setLibraryDishes((current) => current.filter((item) => item.id !== dish.id));
      setPendingBlockedDish(null);
      setMessage("已拉黑该菜");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "拉黑菜品失败");
    } finally {
      setIsLoading(false);
    }
  }

  function changeLibraryFilter(filter: LibraryFilter) {
    setLibraryFilter(filter);
    queueMicrotask(() => {
      void loadLibraryDishes(filter, libraryKeyword);
    });
  }

  async function toggleShoppingItem(item: ShoppingListItem) {
    if (!familyId) {
      setMessage("请先完成家庭初始化");
      return;
    }

    setIsLoading(true);
    try {
      const result = await updateShoppingListItem({
        familyId,
        itemId: item.id,
        isChecked: !item.is_checked,
      });
      setShoppingListItems((current) => current.map((currentItem) => (currentItem.id === item.id ? result.item : currentItem)));
      setMessage(result.item.is_checked ? "已标记为买到" : "已取消勾选");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "更新买菜清单失败");
    } finally {
      setIsLoading(false);
    }
  }

  async function archiveCheckedShoppingItems() {
    if (!familyId) {
      setMessage("请先完成家庭初始化");
      return;
    }

    setIsLoading(true);
    try {
      const result = await archiveShoppingList({ familyId, checkedOnly: true });
      setShoppingListItems((current) => current.filter((item) => !item.is_checked));
      setMessage(`已归档 ${result.archived_count} 个已买食材`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "归档买菜清单失败");
    } finally {
      setIsLoading(false);
    }
  }

  async function loadTodayMenu() {
    if (!familyId) {
      setMessage("请先完成家庭初始化");
      return;
    }

    setIsLoading(true);
    try {
      const [plansResult, membersResult] = await Promise.all([
        getTodayMealPlans({ familyId }),
        getFamilyMembers(familyId),
      ]);
      setTodayMealPlans(plansResult.items);
      setFamilyMembers(membersResult.items);
      setFeedbackMemberId((current) => current ?? membersResult.items[0]?.id ?? null);
      setMessage(plansResult.items.length > 0 ? "今日菜单已更新" : "今天还没有已落单菜单");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "加载今日菜单失败");
    } finally {
      setIsLoading(false);
    }
  }

  async function settleTodayPlan(planId: string) {
    if (!familyId) {
      setMessage("请先完成家庭初始化");
      return null;
    }

    setIsLoading(true);
    try {
      const result = await settleMealPlan({ familyId, mealPlanId: planId });
      setTodayMealPlans((current) =>
        current.map((plan) =>
          plan.id === planId
            ? {
                ...plan,
                settled_at: result.meal_plan.settled_at,
              }
            : plan,
        ),
      );
      setMessage("已结单，可继续提交用餐反馈");
      return result.meal_plan;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "结单失败");
      return null;
    } finally {
      setIsLoading(false);
    }
  }

  async function loadDishRecipe(dishId: string, sourceTab: AppTab) {
    if (!familyId) {
      setMessage("请先完成家庭初始化");
      return;
    }

    setIsLoading(true);
    try {
      const result = await getDishDetail({ dishId, familyId });
      setSelectedDishDetail(result.dish);
      setRecipeSourceTab(sourceTab);
      setActiveTab(sourceTab);
      setIsCookingMode(false);
      setCookingStepIndex(0);
      setMessage("菜谱详情已打开");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "加载菜谱详情失败");
    } finally {
      setIsLoading(false);
    }
  }

  function closeRecipeDetail() {
    setSelectedDishDetail(null);
    if (recipeSourceTab) {
      setActiveTab(recipeSourceTab);
    }
    setRecipeSourceTab(null);
    setIsCookingMode(false);
    setCookingStepIndex(0);
  }

  function confirmResetAndCloseDialog() {
    setShowResetConfirm(false);
    resetLocalState();
  }

  function renderToast() {
    if (!message && !isLoading) {
      return null;
    }

    return (
      <div className="fixed inset-x-0 top-[calc(var(--safe-top)+72px)] z-50 mx-auto w-fit max-w-[calc(100%-32px)] rounded-[var(--radius-btn)] bg-black/75 px-4 py-2 text-center text-[length:var(--font-sub-size)] text-white shadow-lg">
        {isLoading ? "处理中…" : message}
      </div>
    );
  }

  function renderResetConfirmDialog() {
    if (!showResetConfirm) {
      return null;
    }

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4">
        <div className="w-full max-w-[360px] rounded-[var(--radius-card)] bg-[var(--color-card)] p-4 shadow-xl">
          <h3 className="text-[length:var(--font-card-title-size)] font-semibold">重新设置</h3>
          <p className="mt-2 text-[length:var(--font-sub-size)] leading-6 text-[var(--color-text-sub)]">这会清除本地家庭状态并重新进入引导流程，已有数据库餐单和清单不受本地重置影响。</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button className="h-11 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text)]" onClick={() => setShowResetConfirm(false)}>取消</button>
            <button className="h-11 rounded-[var(--radius-btn)] bg-[var(--color-danger)] font-semibold text-white" onClick={confirmResetAndCloseDialog}>确定重置</button>
          </div>
        </div>
      </div>
    );
  }

  function renderBlockDishDialog() {
    if (!pendingBlockedDish) {
      return null;
    }

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4">
        <div className="w-full max-w-[360px] rounded-[var(--radius-card)] bg-[var(--color-card)] p-4 shadow-xl">
          <h3 className="text-[length:var(--font-card-title-size)] font-semibold">拉黑菜品</h3>
          <p className="mt-2 text-[length:var(--font-sub-size)] leading-6 text-[var(--color-text-sub)]">确定拉黑「{pendingBlockedDish.name}」吗？拉黑后推荐和菜库默认不再显示。</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button className="h-11 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text)]" disabled={isLoading} onClick={() => setPendingBlockedDish(null)}>取消</button>
            <button className="h-11 rounded-[var(--radius-btn)] bg-[var(--color-danger)] font-semibold text-white disabled:bg-[var(--color-border)] disabled:text-[var(--color-text-disabled)]" disabled={isLoading} onClick={confirmBlockLibraryDish}>确定拉黑</button>
          </div>
        </div>
      </div>
    );
  }

  async function openFeedbackPanel(plan: TodayMealPlanItem) {
    if (!familyId) {
      setMessage("请先完成家庭初始化");
      return;
    }

    if (!plan.settled_at) {
      const settledPlan = await settleTodayPlan(plan.id);

      if (!settledPlan) {
        return;
      }
    }

    setFeedbackPlanId(plan.id);
    setMessage("请选择成员并提交本餐反馈");
  }

  async function submitDishFeedback(mealPlanId: string, dishId: string, rating: FeedbackRating) {
    if (!familyId) {
      setMessage("请先完成家庭初始化");
      return;
    }

    if (!feedbackMemberId) {
      setMessage("请先选择反馈成员");
      return;
    }

    setIsLoading(true);
    try {
      await submitFeedback({ familyId, mealPlanId, memberId: feedbackMemberId, dishId, rating });
      setFeedbackPlanId(mealPlanId);
      setMessage("反馈已提交，后续推荐会参考家人偏好");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "提交反馈失败");
    } finally {
      setIsLoading(false);
    }
  }

  function renderRecipeDetail() {
    if (!selectedDishDetail) {
      return null;
    }

    const currentStep = selectedDishDetail.steps[cookingStepIndex] ?? null;

    if (isCookingMode) {
      return (
        <div className="fixed inset-0 z-40 bg-[var(--color-bg)] text-[var(--color-text)]">
          <div className="mx-auto flex h-full w-full max-w-[480px] flex-col px-4 pb-4 pt-[calc(var(--safe-top)+12px)]">
            <div className="flex h-12 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-bg)]">
              <button className="flex h-11 min-h-11 w-11 items-center justify-center text-[var(--color-text)]" onClick={() => setIsCookingMode(false)}>←</button>
              <h3 className="truncate text-[length:var(--font-card-title-size)] font-semibold">做饭模式</h3>
              <span className="w-11" />
            </div>

            <div className="flex flex-1 flex-col justify-center py-6">
              <section className="rounded-[var(--radius-card)] bg-[var(--color-card)] p-5 shadow-[var(--shadow-card)]">
                {currentStep ? (
                  <>
                    <p className="text-[length:var(--font-sub-size)] text-[var(--color-primary)]">步骤 {currentStep.step_no} / {selectedDishDetail.steps.length}</p>
                    <p className="mt-5 text-[length:var(--font-title-size)] font-semibold leading-relaxed">{currentStep.content}</p>
                    <div className="mt-5 flex flex-wrap gap-2 text-[length:var(--font-tag-size)] text-[var(--color-text-sub)]">
                      {currentStep.fire_level ? <span className="rounded-[var(--radius-pill)] bg-[var(--color-staple)] px-3 py-1 text-[var(--color-staple-text)]">{currentStep.fire_level}</span> : null}
                      {currentStep.timer_minutes ? <span className="rounded-[var(--radius-pill)] bg-[var(--color-card-sub)] px-3 py-1">{currentStep.timer_minutes} 分钟</span> : null}
                    </div>
                  </>
                ) : (
                  <p className="text-[length:var(--font-body-size)] text-[var(--color-text-sub)]">暂无烹饪步骤</p>
                )}
              </section>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button className="h-11 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] font-semibold disabled:opacity-40" disabled={cookingStepIndex <= 0} onClick={() => setCookingStepIndex((current) => Math.max(0, current - 1))}>上一步</button>
              <button className="h-11 rounded-[var(--radius-btn)] bg-[var(--color-primary)] font-semibold text-white disabled:bg-[var(--color-border)] disabled:text-[var(--color-text-disabled)]" disabled={cookingStepIndex >= selectedDishDetail.steps.length - 1} onClick={() => setCookingStepIndex((current) => Math.min(selectedDishDetail.steps.length - 1, current + 1))}>下一步</button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="fixed inset-0 z-30 bg-[var(--color-bg)] text-[var(--color-text)]">
        <div className="mx-auto flex h-full w-full max-w-[480px] flex-col">
          <div className="fixed inset-x-0 top-0 z-10 mx-auto flex h-[calc(48px+var(--safe-top))] w-full max-w-[480px] items-end justify-between border-b border-[var(--color-border)] bg-[var(--color-card)] px-4 pb-0 pt-[var(--safe-top)]">
            <button className="flex h-12 min-h-12 w-11 items-center justify-start text-[var(--color-text)]" onClick={closeRecipeDetail}>←</button>
            <h3 className="flex h-12 max-w-[320px] items-center truncate text-center text-[length:var(--font-card-title-size)] font-semibold">{selectedDishDetail.name}</h3>
            <button className="flex h-12 min-h-12 w-11 items-center justify-end text-[var(--color-primary)]" onClick={() => handleUnavailableAction("菜谱收藏")}>♡</button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pb-[calc(76px+var(--safe-bottom))] pt-[calc(64px+var(--safe-top))]">
            <section className="rounded-[var(--radius-card)] bg-[var(--color-staple)] p-4">
              <h2 className="text-[length:var(--font-title-size)] font-semibold">{selectedDishDetail.name}</h2>
              <p className="mt-2 text-[length:var(--font-sub-size)] text-[var(--color-staple-text)]">难度 {selectedDishDetail.difficulty} · {selectedDishDetail.time_minutes} 分钟 · 辣度 {selectedDishDetail.spicy_level}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className={`rounded-[var(--radius-pill)] px-2 py-1 text-[length:var(--font-tag-size)] ${getDishTypeClass(selectedDishDetail.dish_type)}`}>{selectedDishDetail.dish_type}</span>
                {selectedDishDetail.cuisine ? <span className="rounded-[var(--radius-pill)] bg-[var(--color-card)] px-2 py-1 text-[length:var(--font-tag-size)] text-[var(--color-text-sub)]">{selectedDishDetail.cuisine}</span> : null}
                {selectedDishDetail.tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="rounded-[var(--radius-pill)] bg-[var(--color-card)] px-2 py-1 text-[length:var(--font-tag-size)] text-[var(--color-text-sub)]">{tag}</span>
                ))}
              </div>
            </section>

            <section className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-card)] p-4 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between">
                <h4 className="text-[length:var(--font-card-title-size)] font-semibold">食材清单</h4>
                <span className="text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">共 {selectedDishDetail.ingredients.length} 项</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {selectedDishDetail.ingredients.length > 0 ? selectedDishDetail.ingredients.map((ingredient) => (
                  <div key={`${ingredient.name}-${ingredient.quantity}`} className="rounded-[var(--radius-btn)] bg-[var(--color-card-sub)] px-3 py-2 text-[length:var(--font-sub-size)]">
                    <p className="font-medium">{ingredient.name}</p>
                    <p className="mt-1 text-[var(--color-text-sub)]">{ingredient.quantity}</p>
                  </div>
                )) : <p className="col-span-2 text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">暂无食材清单</p>}
              </div>
            </section>

            <section className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-card)] p-4 shadow-[var(--shadow-card)]">
              <h4 className="text-[length:var(--font-card-title-size)] font-semibold">烹饪步骤</h4>
              <div className="mt-4 grid gap-4">
                {selectedDishDetail.steps.length > 0 ? selectedDishDetail.steps.map((step) => (
                  <div key={step.step_no} className="grid grid-cols-[24px_1fr] gap-3">
                    <span className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-primary)] text-[length:var(--font-tag-size)] font-semibold text-white">{step.step_no}</span>
                    <div>
                      <p className="text-[length:var(--font-body-size)] leading-6">{step.content}</p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[length:var(--font-tag-size)] text-[var(--color-text-sub)]">
                        {step.fire_level ? <span className="rounded-[var(--radius-pill)] bg-[var(--color-meat)] px-2 py-1 text-[var(--color-meat-text)]">{step.fire_level}</span> : null}
                        {step.timer_minutes ? <span className="rounded-[var(--radius-pill)] bg-[var(--color-card-sub)] px-2 py-1">{step.timer_minutes} 分钟</span> : null}
                      </div>
                    </div>
                  </div>
                )) : <p className="text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">暂无烹饪步骤</p>}
              </div>
            </section>
          </div>

          <div className="fixed inset-x-0 bottom-0 z-10 mx-auto w-full max-w-[480px] border-t border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 safe-bottom shadow-[var(--shadow-bar)]">
            <button className="h-11 w-full rounded-[var(--radius-btn)] bg-[var(--color-primary)] font-semibold text-white disabled:bg-[var(--color-border)] disabled:text-[var(--color-text-disabled)]" disabled={selectedDishDetail.steps.length === 0} onClick={() => { setCookingStepIndex(0); setIsCookingMode(true); }}>开始做饭模式</button>
          </div>
        </div>
      </div>
    );
  }

  function renderMenuTab() {
    const feedbackOptions: Array<{ label: string; rating: FeedbackRating }> = [
      { label: "喜欢", rating: "喜欢" },
      { label: "一般", rating: "一般" },
      { label: "不爱", rating: "不爱" },
    ];
    const feedbackPlan = todayMealPlans.find((plan) => plan.id === feedbackPlanId) ?? null;
    const feedbackDishes = feedbackPlan
      ? feedbackPlan.dishes.length
        ? feedbackPlan.dishes.map((dish) => ({ id: dish.id, name: dish.name }))
        : feedbackPlan.dish_ids.map((dishId) => ({ id: dishId, name: getDishLabel(dishId) }))
      : [];
    const totalDishes = todayMealPlans.reduce((sum, plan) => sum + (plan.dishes.length || plan.dish_ids.length), 0);
    const favoriteDish = todayMealPlans.flatMap((plan) => plan.dishes.map((dish) => dish.name))[0] ?? "待积累";
    const recentMenuItems = todayMealPlans.map((plan) => {
      const dishNames = plan.dishes.length
        ? plan.dishes.map((dish) => dish.name)
        : plan.dish_ids.map((dishId) => getDishLabel(dishId));

      return {
        id: plan.id,
        title: `${plan.date} · ${plan.meal_type}`,
        summary: dishNames.slice(0, 2).join("、") || "暂无菜品",
        count: dishNames.length,
      };
    });

    return (
      <div className="space-y-4 pb-6 pt-[96px]">
        <section className="fixed inset-x-0 top-0 z-10 mx-auto w-full max-w-[480px] bg-[var(--color-bg)] px-4 pt-[calc(var(--safe-top)+12px)] shadow-[0_1px_0_var(--color-border)]">
          <div className="flex items-start justify-between gap-3 pb-3">
            <div>
              <h2 className="text-[length:var(--font-title-size)] font-semibold">今日菜单</h2>
              <p className="mt-1 text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">{todayLabel}</p>
            </div>
            <div className="flex items-center gap-2">
              {todayMealPlans.length > 0 ? <span className="rounded-[var(--radius-pill)] bg-[var(--color-veg)] px-3 py-1 text-[length:var(--font-tag-size)] font-medium text-[var(--color-veg-text)]">已确认</span> : null}
              <button className="min-h-8 rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-card)] px-3 text-[length:var(--font-tag-size)] font-semibold text-[var(--color-primary)] disabled:opacity-50" disabled={isLoading} onClick={loadTodayMenu}>刷新</button>
            </div>
          </div>
        </section>

        {todayMealPlans.length > 0 ? (
          <section className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-card)] p-4 shadow-[var(--shadow-card)]">
            <h3 className="text-[length:var(--font-card-title-size)] font-semibold">今日菜单</h3>
            <div className="mt-3 divide-y divide-[var(--color-border)]">
              {todayMealPlans.map((plan) => {
                const planId = plan.id;
                const dishes = plan.dishes.length
                  ? plan.dishes.map((dish) => ({ id: dish.id, name: dish.name, dishType: dish.dish_type }))
                  : plan.dish_ids.map((dishId) => ({ id: dishId, name: getDishLabel(dishId), dishType: getDishType(dishId) }));

                return (
                  <div key={planId} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-semibold">{plan.meal_type} · 约 {Math.max(0, ...dishes.map((dish) => planDishDetails[dish.id]?.time_minutes ?? 0)) || "--"} 分钟</h4>
                        <p className="mt-1 text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">{plan.date}</p>
                      </div>
                      <button className="min-h-0 text-[length:var(--font-sub-size)] font-semibold text-[var(--color-primary)]" disabled={isLoading || !planId} onClick={() => openFeedbackPanel(plan)}>结单反馈</button>
                    </div>
                    <div className="mt-2 divide-y divide-[var(--color-border)]">
                      {dishes.map((dish) => (
                        <button key={`${planId}-${dish.id}`} className="flex min-h-[52px] w-full items-center justify-between gap-3 py-3 text-left" disabled={isLoading || !dish.id} onClick={() => loadDishRecipe(dish.id, "menu")}>
                          <div className="flex min-w-0 items-center gap-2">
                            <span className={`rounded-[var(--radius-pill)] px-2 py-1 text-[length:var(--font-tag-size)] ${getDishTypeClass(dish.dishType)}`}>{dish.dishType === "早餐组合" ? "早" : dish.dishType}</span>
                            <span className="truncate text-[length:var(--font-body-size)]">{dish.name}</span>
                          </div>
                          <span className="text-[var(--color-text-sub)]">›</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : renderEmptyState("今天还没点餐", "去点餐", () => setActiveTab("order"))}

        <section className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-card)] p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">最近记录</h3>
            <button className="min-h-0 text-[length:var(--font-sub-size)] font-semibold text-[var(--color-primary)]" onClick={() => handleUnavailableAction("历史日历")}>查看完整历史 →</button>
          </div>
          {recentMenuItems.length > 0 ? (
            <div className="mt-3 flex gap-3 overflow-x-auto pb-1 pr-4 no-scrollbar">
              {recentMenuItems.map((item) => (
                <div key={item.id} className="min-w-32 rounded-[var(--radius-card)] bg-[var(--color-card-sub)] px-3 py-3 text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">
                  <p className="font-semibold text-[var(--color-text)]">{item.title}</p>
                  <p className="mt-2 line-clamp-2">{item.summary}</p>
                  <p className="mt-2 text-[length:var(--font-tag-size)] text-[var(--color-text-disabled)]">共 {item.count} 道菜</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 rounded-[var(--radius-card)] bg-[var(--color-card-sub)] px-3 py-4 text-center text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">暂无历史记录，落单后会在这里展示。</p>
          )}
        </section>

        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-[var(--radius-card)] bg-[var(--color-card-sub)] p-4">
            <p className="text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">当前已加载</p>
            <p className="mt-2 text-[length:var(--font-card-title-size)] font-semibold">{totalDishes} 道菜</p>
          </div>
          <div className="rounded-[var(--radius-card)] bg-[var(--color-card-sub)] p-4">
            <p className="text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">最近菜品</p>
            <p className="mt-2 truncate text-[length:var(--font-card-title-size)] font-semibold">{favoriteDish}</p>
          </div>
        </section>

        {renderRecipeDetail()}

        {feedbackPlan && feedbackDishes.length > 0 ? (
          <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/30">
            <div className="w-full max-w-[480px] rounded-t-[var(--radius-card)] bg-[var(--color-card)] px-4 pb-[calc(var(--safe-bottom)+16px)] pt-3 shadow-xl">
              <div className="mx-auto h-1 w-10 rounded-[var(--radius-pill)] bg-[var(--color-border)]" />
              <div className="mt-4 flex items-start justify-between gap-4">
                <div>
                  <p className="text-[length:var(--font-sub-size)] font-semibold text-[var(--color-primary)]">结单反馈</p>
                  <h3 className="mt-1 text-[length:var(--font-card-title-size)] font-semibold">{feedbackPlan.date} · {feedbackPlan.meal_type}</h3>
                  <p className="mt-2 text-[length:var(--font-sub-size)] leading-5 text-[var(--color-text-sub)]">请选择本次反馈成员，并对吃过的菜记录偏好。</p>
                </div>
                <button className="min-h-8 rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-card)] px-3 text-[length:var(--font-tag-size)] font-semibold text-[var(--color-text-sub)]" onClick={() => setFeedbackPlanId(null)}>关闭</button>
              </div>

              <select className="mt-4 h-11 w-full rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] px-3 text-[var(--color-text)]" value={feedbackMemberId ?? ""} onChange={(event) => setFeedbackMemberId(event.target.value || null)}>
                <option value="">选择反馈成员</option>
                {familyMembers.map((member) => (
                  <option key={member.id} value={member.id}>{member.name}</option>
                ))}
              </select>

              <div className="mt-4 max-h-[45vh] space-y-3 overflow-y-auto pb-1">
                {feedbackDishes.map((dish) => (
                  <div key={`${feedbackPlan.id}-${dish.id}`} className="rounded-[var(--radius-card)] bg-[var(--color-card-sub)] px-4 py-3">
                    <p className="font-medium">{dish.name}</p>
                    <div className="mt-3 flex gap-2">
                      {feedbackOptions.map((option) => (
                        <button key={option.label} className="min-h-8 rounded-[var(--radius-pill)] border border-[var(--color-primary)] px-3 text-[length:var(--font-tag-size)] font-semibold text-[var(--color-primary)] disabled:border-[var(--color-border)] disabled:text-[var(--color-text-disabled)]" disabled={isLoading || !dish.id || !feedbackMemberId} onClick={() => submitDishFeedback(feedbackPlan.id, dish.id, option.rating)}>{option.label}</button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  function renderShoppingTab() {
    const activeItems = shoppingListItems.filter((item) => !item.archived_at);
    const checkedCount = activeItems.filter((item) => item.is_checked).length;
    const pendingCount = activeItems.length - checkedCount;
    const groupedItems = SHOPPING_CATEGORY_ORDER.map((category) => ({
      category,
      items: activeItems.filter((item) => item.category === category),
    })).filter((group) => group.items.length > 0);

    return (
      <div className="space-y-4 pb-24 pt-[96px]">
        <section className="fixed inset-x-0 top-0 z-10 mx-auto w-full max-w-[480px] bg-[var(--color-bg)] px-4 pt-[calc(var(--safe-top)+12px)] shadow-[0_1px_0_var(--color-border)]">
          <div className="flex items-start justify-between gap-3 pb-3">
            <div>
              <h2 className="text-[length:var(--font-title-size)] font-semibold">待买清单</h2>
              <p className="mt-1 text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">待买 {pendingCount} · 已买 {checkedCount} · 共 {activeItems.length} 项</p>
            </div>
            <div className="flex gap-2">
              <button className="min-h-8 rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-card)] px-3 text-[length:var(--font-tag-size)] font-semibold text-[var(--color-primary)] disabled:text-[var(--color-text-disabled)]" disabled={isLoading} onClick={loadShoppingList}>刷新</button>
              <button className={`min-h-8 rounded-[var(--radius-pill)] px-3 text-[length:var(--font-tag-size)] font-semibold ${checkedCount > 0 ? "bg-[var(--color-primary-light)] text-[var(--color-primary)]" : "border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text-disabled)]"}`} disabled={isLoading || checkedCount === 0} onClick={archiveCheckedShoppingItems}>归档已买</button>
            </div>
          </div>
        </section>

        <div className="space-y-3">
          {groupedItems.map((group) => (
            <section key={group.category} className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-card)] p-4 shadow-[var(--shadow-card)]">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-[length:var(--font-card-title-size)] font-semibold">{group.category}</h3>
                <span className="rounded-[var(--radius-pill)] bg-[var(--color-card-sub)] px-3 py-1 text-[length:var(--font-tag-size)] text-[var(--color-text-sub)]">{group.items.length} 项</span>
              </div>
              <div className="divide-y divide-[var(--color-border)]">
                {group.items.map((item) => (
                  <button key={item.id} className={`flex min-h-[52px] w-full items-center justify-between gap-4 py-3 text-left ${item.is_checked ? "opacity-70" : ""}`} onClick={() => toggleShoppingItem(item)}>
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[var(--radius-btn)] border text-[length:var(--font-tag-size)] ${item.is_checked ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white" : "border-[var(--color-border)] bg-[var(--color-card)] text-transparent"}`}>✓</span>
                      <span className={`truncate ${item.is_checked ? "text-[var(--color-text-disabled)] line-through" : "text-[var(--color-text)]"}`}>{item.ingredient}</span>
                    </div>
                    <span className={`shrink-0 rounded-[var(--radius-pill)] px-2 py-1 text-[length:var(--font-tag-size)] ${item.is_checked ? "bg-[var(--color-card-sub)] text-[var(--color-text-disabled)] line-through" : "bg-[var(--color-card-sub)] text-[var(--color-text-sub)]"}`}>{item.quantity}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>

        {activeItems.length === 0 ? renderEmptyState("暂无待买食材", "去点餐", () => setActiveTab("order")) : null}

        <div className="fixed inset-x-0 bottom-[calc(56px+var(--safe-bottom))] z-20 mx-auto grid w-full max-w-[480px] grid-cols-[1fr_1.4fr] gap-3 border-t border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 shadow-[var(--shadow-bar)]">
          <button className="h-11 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text)]" onClick={() => handleUnavailableAction("手动添加")}>+ 添加</button>
          <button className="h-11 rounded-[var(--radius-btn)] bg-[var(--color-primary)] font-semibold text-white" onClick={() => handleUnavailableAction("清单导出")}>导出 →</button>
        </div>
      </div>
    );
  }

  function renderOrderSkeleton() {
    return (
      <div className="grid gap-3">
        {[0, 1].map((item) => (
          <div key={item} className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-card)] p-4 shadow-[var(--shadow-card)]">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="h-5 w-32 rounded-[var(--radius-pill)] bg-[var(--color-card-sub)]" />
                <div className="mt-3 h-4 w-full rounded-[var(--radius-pill)] bg-[var(--color-card-sub)]" />
              </div>
              <div className="h-7 w-14 rounded-[var(--radius-pill)] bg-[var(--color-card-sub)]" />
            </div>
            <div className="mt-4 space-y-3">
              {[0, 1, 2].map((row) => (
                <div key={row} className="flex min-h-[44px] items-center justify-between gap-3">
                  <div className="flex flex-1 items-center gap-2">
                    <div className="h-6 w-8 rounded-[var(--radius-pill)] bg-[var(--color-card-sub)]" />
                    <div className="h-4 flex-1 rounded-[var(--radius-pill)] bg-[var(--color-card-sub)]" />
                  </div>
                  <div className="h-4 w-8 rounded-[var(--radius-pill)] bg-[var(--color-card-sub)]" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  function renderLibrarySkeleton() {
    return (
      <div className="grid grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-card)] p-3 shadow-[var(--shadow-card)]">
            <div className="h-5 w-24 rounded-[var(--radius-pill)] bg-[var(--color-card-sub)]" />
            <div className="mt-4 flex items-center gap-2">
              <div className="h-6 w-8 rounded-[var(--radius-pill)] bg-[var(--color-card-sub)]" />
              <div className="h-4 w-14 rounded-[var(--radius-pill)] bg-[var(--color-card-sub)]" />
            </div>
            <div className="mt-3 h-4 w-20 rounded-[var(--radius-pill)] bg-[var(--color-card-sub)]" />
          </div>
        ))}
      </div>
    );
  }

  function renderOrderTab() {
    return (
      <div className="space-y-4 pb-20 pt-[112px]">
        <section className="fixed inset-x-0 top-0 z-10 mx-auto w-full max-w-[480px] bg-[var(--color-bg)] px-4 pt-[calc(var(--safe-top)+12px)] shadow-[0_1px_0_var(--color-border)]">
          <p className="text-[length:var(--font-body-size)] font-semibold text-[var(--color-text)]">明天 · <span className="text-[length:var(--font-sub-size)] font-normal text-[var(--color-text-sub)]">{tomorrowLabel}</span></p>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-3 pr-4 no-scrollbar">
            {SCENE_TAGS.map((tag) => (
              <button key={tag} className={`min-h-7 shrink-0 rounded-[var(--radius-pill)] px-3 text-[length:var(--font-sub-size)] ${sceneTag === tag ? "bg-[var(--color-primary)] text-white" : "border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text-sub)]"}`} onClick={() => setSceneTag(tag)}>{tag}</button>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-[1fr_auto] gap-3">
          <select className="h-11 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-[var(--color-text)]" value={mealType} onChange={(event) => setMealType(event.target.value as MealType)}>
            <option value="早餐">早餐</option>
            <option value="午餐">午餐</option>
            <option value="晚餐">晚餐</option>
          </select>
          <button className="h-11 rounded-[var(--radius-btn)] bg-[var(--color-primary)] px-5 font-semibold text-white disabled:bg-[var(--color-border)] disabled:text-[var(--color-text-disabled)]" disabled={isLoading} onClick={generateRecommendPlans}>{isLoading ? "处理中…" : "生成推荐"}</button>
        </section>

        {isLoading && recommendPlans.length === 0 ? renderOrderSkeleton() : null}

        <div className="grid gap-3">
          {recommendPlans.map((plan) => (
            <div key={plan.plan_id} className={`rounded-[var(--radius-card)] border bg-[var(--color-card)] p-4 shadow-[var(--shadow-card)] ${selectedPlanId === plan.plan_id ? "border-2 border-[var(--color-primary)]" : "border-[var(--color-border)]"}`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-[length:var(--font-card-title-size)] font-semibold">方案 {plan.plan_id} · {plan.name}</h3>
                  <p className="mt-1 text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">{plan.pairing_reason}</p>
                </div>
                <button className={`min-h-7 rounded-[var(--radius-pill)] px-3 text-[length:var(--font-tag-size)] font-medium ${selectedPlanId === plan.plan_id ? "bg-[var(--color-primary)] text-white" : "border border-[var(--color-border)] text-[var(--color-text-sub)]"}`} onClick={() => setSelectedPlanId(plan.plan_id)}>{selectedPlanId === plan.plan_id ? "已选" : "选这套"}</button>
              </div>

              <div className="mt-3 divide-y divide-[var(--color-border)]">
                {plan.dish_ids.map((dishId) => {
                  const dishType = getDishType(dishId);
                  return (
                    <div key={dishId} className="flex min-h-[52px] items-center justify-between gap-3 py-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className={`rounded-[var(--radius-pill)] px-2 py-1 text-[length:var(--font-tag-size)] ${getDishTypeClass(dishType)}`}>{dishType === "早餐组合" ? "早" : dishType}</span>
                        <p className="truncate text-[length:var(--font-body-size)]">{getDishLabel(dishId)}</p>
                      </div>
                      <button className="min-h-0 shrink-0 text-[length:var(--font-sub-size)] font-semibold text-[var(--color-primary)]" onClick={() => replaceDish(plan, dishId, dishType)}>换</button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-1 flex items-center justify-between text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">
                <span>约 {plan.total_time_minutes} 分钟</span>
                <button className="min-h-0 font-semibold text-[var(--color-primary)]" onClick={generateRecommendPlans}>换整套</button>
              </div>
            </div>
          ))}
        </div>

        {!isLoading && recommendPlans.length === 0 ? renderEmptyState("点击“生成推荐”开始点餐") : null}

        <div className="fixed inset-x-0 bottom-[calc(56px+var(--safe-bottom))] z-20 mx-auto grid w-full max-w-[480px] grid-cols-[0.9fr_1.4fr] gap-3 border-t border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 shadow-[var(--shadow-bar)]">
          <button className="h-11 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text)]" onClick={() => handleUnavailableAction("自由搭配")}>我自己搭配</button>
          <button className="h-11 rounded-[var(--radius-btn)] bg-[var(--color-primary)] font-semibold text-white disabled:bg-[var(--color-border)] disabled:text-[var(--color-text-disabled)]" disabled={isLoading || !selectedPlan || selectedPlan.dish_ids.length === 0} onClick={() => selectedPlan ? submitMealPlan(selectedPlan) : undefined}>{isLoading ? "处理中…" : "落单 →"}</button>
        </div>
      </div>
    );
  }

  function renderLibraryTab() {
    return (
      <div className="space-y-4 pb-20 pt-[132px]">
        <section className="fixed inset-x-0 top-0 z-10 mx-auto w-full max-w-[480px] bg-[var(--color-bg)] px-4 pt-[calc(var(--safe-top)+12px)] shadow-[0_1px_0_var(--color-border)]">
          <div className="pb-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[length:var(--font-title-size)] font-semibold">菜库</h2>
              <button className="min-h-8 rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-card)] px-3 text-[length:var(--font-tag-size)] font-semibold text-[var(--color-primary)] disabled:opacity-50" disabled={isLoading} onClick={() => loadLibraryDishes()}>刷新</button>
            </div>
            <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
              <input className="h-11 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] px-3 outline-none focus:border-[var(--color-primary)]" placeholder="搜菜名或食材" value={libraryKeyword} onChange={(event) => setLibraryKeyword(event.target.value)} />
              <button className="h-11 rounded-[var(--radius-btn)] bg-[var(--color-primary)] px-4 font-semibold text-white disabled:bg-[var(--color-border)]" disabled={isLoading} onClick={() => loadLibraryDishes()}>搜索</button>
            </div>
            <div className="mt-3 flex gap-2 overflow-x-auto pr-4 no-scrollbar">
              {LIBRARY_FILTERS.map((filter) => (
                <button key={filter} className={`min-h-7 shrink-0 rounded-[var(--radius-pill)] px-3 text-[length:var(--font-sub-size)] ${libraryFilter === filter ? "bg-[var(--color-primary)] text-white" : "border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text-sub)]"}`} onClick={() => changeLibraryFilter(filter)}>{filter}</button>
              ))}
            </div>
          </div>
        </section>

        {isLoading && libraryDishes.length === 0 ? renderLibrarySkeleton() : null}

        <div className="grid grid-cols-2 gap-3">
          {libraryDishes.map((dish) => (
            <button key={dish.id} className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-card)] p-3 text-left shadow-[var(--shadow-card)]" onClick={() => loadDishRecipe(dish.id, "dishes")}>
              <div className="flex items-start justify-between gap-2">
                <h3 className="line-clamp-2 text-[length:var(--font-card-title-size)] font-semibold">{dish.name}</h3>
                <span className="flex gap-2">
                  <span className="text-[var(--color-primary)]" onClick={(event) => { event.stopPropagation(); void toggleLibraryFavorite(dish); }}>{dish.family_dish?.is_favorite ? "♥" : "♡"}</span>
                  <span className="text-[length:var(--font-tag-size)] text-[var(--color-text-sub)]" onClick={(event) => { event.stopPropagation(); requestBlockLibraryDish(dish); }}>•••</span>
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className={`rounded-[var(--radius-pill)] px-2 py-1 text-[length:var(--font-tag-size)] ${getDishTypeClass(dish.dish_type)}`}>{dish.dish_type === "早餐组合" ? "早" : dish.dish_type}</span>
                <span className="text-[length:var(--font-tag-size)] text-[var(--color-text-sub)]">{dish.time_minutes} 分钟</span>
              </div>
              <p className="mt-2 text-[length:var(--font-tag-size)] text-[var(--color-text-sub)]">难度 {dish.difficulty} · {dish.source}</p>
            </button>
          ))}
        </div>

        {!isLoading && libraryDishes.length === 0 ? renderEmptyState("暂无匹配菜品", "重新加载", () => loadLibraryDishes()) : null}

        <div className="fixed inset-x-0 bottom-[calc(56px+var(--safe-bottom))] z-20 mx-auto w-full max-w-[480px] border-t border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 shadow-[var(--shadow-bar)]">
          <button className="h-11 w-full rounded-[var(--radius-btn)] bg-[var(--color-primary)] font-semibold text-white" onClick={() => handleUnavailableAction("AI 生成新菜")}>+ AI 生成新菜</button>
        </div>
      </div>
    );
  }

  function renderProfileTab() {
    return (
      <div className="space-y-4 pb-6 pt-[96px]">
        <section className="fixed inset-x-0 top-0 z-10 mx-auto w-full max-w-[480px] bg-[var(--color-bg)] px-4 pt-[calc(var(--safe-top)+12px)] shadow-[0_1px_0_var(--color-border)]">
          <div className="pb-3">
            <h2 className="text-[length:var(--font-title-size)] font-semibold">我的</h2>
            <p className="mt-1 text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">家庭配置与系统设置</p>
          </div>
        </section>

        <section className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-card)] shadow-[var(--shadow-card)]">
          <div className="px-4 py-3 text-[length:var(--font-sub-size)] font-semibold text-[var(--color-text-sub)]">家庭配置</div>
          {[
            ["家庭信息", "查看和编辑家庭成员"],
            ["口味档案", "维护辣度、过敏和忌口"],
          ].map(([title, desc]) => (
            <button key={title} className="flex min-h-[52px] w-full items-center justify-between border-t border-[var(--color-border)] px-4 py-3 text-left" onClick={() => handleUnavailableAction(title)}>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="mt-1 block text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">{desc}</span>
              </span>
              <span className="text-[var(--color-text-sub)]">›</span>
            </button>
          ))}
        </section>

        <section className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-card)] shadow-[var(--shadow-card)]">
          <div className="px-4 py-3 text-[length:var(--font-sub-size)] font-semibold text-[var(--color-text-sub)]">其他</div>
          <button className="flex min-h-[52px] w-full items-center justify-between border-t border-[var(--color-border)] px-4 py-3 text-left" onClick={() => handleUnavailableAction("关于")}>
            <span>
              <span className="block font-semibold">关于</span>
              <span className="mt-1 block text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">家庭点餐系统 MVP</span>
            </span>
            <span className="text-[var(--color-text-sub)]">›</span>
          </button>
          <button className="flex min-h-[52px] w-full items-center justify-between border-t border-[var(--color-border)] px-4 py-3 text-left text-[var(--color-danger)]" onClick={confirmResetLocalState}>
            <span>
              <span className="block font-semibold">重新设置</span>
              <span className="mt-1 block text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">清除本地状态并重新走引导流程</span>
            </span>
            <span>›</span>
          </button>
        </section>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] safe-top">
      <section className="mx-auto flex min-h-screen w-full max-w-[480px] flex-col bg-[var(--color-bg)] px-4 pb-28 shadow-none">
        {view !== "app" ? (
          <header className="mt-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-card)] p-4 shadow-[var(--shadow-card)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[length:var(--font-sub-size)] font-semibold text-[var(--color-primary)]">家庭点餐系统</p>
                <h1 className="mt-2 text-[length:var(--font-title-size)] font-semibold tracking-tight">先完成家庭配置</h1>
                <p className="mt-2 text-[length:var(--font-sub-size)] leading-6 text-[var(--color-text-sub)]">完成引导后进入点餐、菜单、菜库、清单、我的。</p>
              </div>
              <span className="shrink-0 rounded-[var(--radius-pill)] bg-[var(--color-veg)] px-3 py-1 text-[length:var(--font-tag-size)] font-medium text-[var(--color-veg-text)]">{view === "setup" ? "首次配置" : "冷启动"}</span>
            </div>
          </header>
        ) : null}

        {renderToast()}
        {renderResetConfirmDialog()}
        {renderBlockDishDialog()}

        {view === "setup" ? (
          <section className="mt-6 grid gap-4">
            <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-card)] p-4 shadow-[var(--shadow-card)]">
              <h2 className="text-[length:var(--font-card-title-size)] font-semibold">家庭信息</h2>
              <label className="mt-4 block text-[length:var(--font-sub-size)] font-medium text-[var(--color-text-sub)]">家庭名称</label>
              <input className="mt-2 h-11 w-full rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] px-3 outline-none focus:border-[var(--color-primary)]" value={familyName} onChange={(event) => setFamilyName(event.target.value)} />
              <button className="mt-4 h-11 w-full rounded-[var(--radius-btn)] bg-[var(--color-primary)] font-semibold text-white disabled:bg-[var(--color-border)] disabled:text-[var(--color-text-disabled)]" disabled={isLoading || !canSubmitSetup} onClick={submitSetup}>创建家庭并进入冷启动</button>
            </div>

            <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-card)] p-4 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-[length:var(--font-card-title-size)] font-semibold">家庭成员</h2>
                <button className="min-h-8 rounded-[var(--radius-pill)] border border-[var(--color-border)] px-3 text-[length:var(--font-tag-size)] font-semibold text-[var(--color-primary)]" onClick={addMember}>新增成员</button>
              </div>
              <div className="mt-4 grid gap-3">
                {members.map((member, index) => (
                  <div key={index} className="rounded-[var(--radius-card)] bg-[var(--color-card-sub)] p-3">
                    <div className="grid gap-3">
                      <input className="h-11 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] px-3" placeholder="成员名称" value={member.name} onChange={(event) => updateMember(index, { ...member, name: event.target.value })} />
                      <select className="h-11 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] px-3" value={member.role} onChange={(event) => updateMember(index, { ...member, role: event.target.value as MemberDraft["role"] })}>
                        <option value="主厨">主厨</option>
                        <option value="家人">家人</option>
                        <option value="孩子">孩子</option>
                      </select>
                      <input className="h-11 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] px-3" type="number" min={0} max={5} value={member.spicyTolerance} onChange={(event) => updateMember(index, { ...member, spicyTolerance: Number(event.target.value) })} />
                      <button className="h-11 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] text-[length:var(--font-sub-size)] text-[var(--color-danger)] disabled:opacity-40" disabled={members.length <= 1} onClick={() => removeMember(index)}>删除成员</button>
                    </div>
                    <div className="mt-3 grid gap-3">
                      <input className="h-11 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] px-3" placeholder="过敏，逗号分隔" value={joinTextList(member.allergies)} onChange={(event) => updateMember(index, { ...member, allergies: splitTextList(event.target.value) })} />
                      <input className="h-11 rounded-[var(--radius-btn)] border border-[var(--color-border)] bg-[var(--color-card)] px-3" placeholder="忌口，逗号分隔" value={joinTextList(member.dislikes)} onChange={(event) => updateMember(index, { ...member, dislikes: splitTextList(event.target.value) })} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {view === "cold-start" ? (
          <section className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-card)] p-4 shadow-[var(--shadow-card)]">
            <div className="flex flex-col gap-3">
              <div>
                <h2 className="text-[length:var(--font-title-size)] font-semibold">选择 20 个常吃菜</h2>
                <p className="mt-2 text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">已选 {selectedCount}/{REQUIRED_COLD_START_COUNT}</p>
              </div>
              <button className="h-11 rounded-[var(--radius-btn)] bg-[var(--color-primary)] font-semibold text-white disabled:bg-[var(--color-border)] disabled:text-[var(--color-text-disabled)]" disabled={isLoading || !canSubmitColdStart} onClick={submitColdStart}>保存并进入主应用</button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              {presetDishes.map((dish) => {
                const selected = selectedDishIdSet.has(dish.id);
                return (
                  <button key={dish.id} className={`rounded-[var(--radius-card)] border p-3 text-left transition ${selected ? "border-2 border-[var(--color-primary)] bg-[var(--color-primary-light)]" : "border-[var(--color-border)] bg-[var(--color-card)]"}`} onClick={() => toggleDish(dish.id)}>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="line-clamp-2 text-[length:var(--font-card-title-size)] font-semibold">{dish.name}</h3>
                      <span className="shrink-0 rounded-[var(--radius-pill)] bg-[var(--color-card-sub)] px-2 py-1 text-[length:var(--font-tag-size)] text-[var(--color-text-sub)]">{dish.category}</span>
                    </div>
                    <p className="mt-3 text-[length:var(--font-sub-size)] text-[var(--color-text-sub)]">{dish.dish_type} · {dish.time_minutes} 分钟 · 辣度 {dish.spicy_level}</p>
                    <p className="mt-2 line-clamp-1 text-[length:var(--font-tag-size)] text-[var(--color-text-disabled)]">{dish.tags.join(" / ") || "暂无标签"}</p>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {view === "app" ? (
          <section className="mt-0">
            {activeTab === "order" ? (
              renderOrderTab()
            ) : activeTab === "menu" ? (
              renderMenuTab()
            ) : activeTab === "shopping" ? (
              renderShoppingTab()
            ) : activeTab === "dishes" ? (
              renderLibraryTab()
            ) : activeTab === "profile" ? (
              renderProfileTab()
            ) : null}
            <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[480px] border-t border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2 safe-bottom shadow-[var(--shadow-bar)]">
              <div className="grid grid-cols-5 gap-1">
                {[
                  ["order", "点餐", "⌁"],
                  ["menu", "菜单", "▤"],
                  ["dishes", "菜库", "◇"],
                  ["shopping", "清单", "✓"],
                  ["profile", "我的", "○"],
                ].map(([tab, label, icon]) => (
                  <button key={tab} className={`flex min-h-14 flex-col items-center justify-center rounded-[var(--radius-btn)] px-2 text-[length:var(--font-tag-size)] ${activeTab === tab ? "text-[var(--color-primary)]" : "text-[var(--color-text-sub)]"}`} onClick={() => setActiveTab(tab as AppTab)}>
                    <span className={`flex h-6 w-6 items-center justify-center text-[length:var(--font-card-title-size)] leading-none ${activeTab === tab ? "font-semibold" : "font-normal"}`}>{icon}</span>
                    <span className="mt-1">{label}</span>
                  </button>
                ))}
              </div>
            </nav>
          </section>
        ) : null}
      </section>
    </main>
  );
}
