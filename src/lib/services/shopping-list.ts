import type { ShoppingListItem } from "@/lib/domain";
import { supabaseServer } from "@/lib/supabase";

export type ShoppingListQuery = {
  familyId: string;
  includeChecked: boolean;
  includeArchived: boolean;
};

export type ShoppingListResult = {
  items: ShoppingListItem[];
};

export type UpdateShoppingListItemInput = {
  itemId: string;
  familyId: string;
  isChecked: boolean;
};

export type UpdateShoppingListItemResult = {
  item: ShoppingListItem;
};

export type ArchiveShoppingListInput = {
  familyId: string;
  checkedOnly: boolean;
};

export type ArchiveShoppingListResult = {
  archived_count: number;
};

export class ShoppingListError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShoppingListError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseBoolean(value: string | null) {
  return value === "true";
}

export function parseShoppingListQuery(searchParams: URLSearchParams): ShoppingListQuery {
  const familyId = (searchParams.get("familyId") ?? searchParams.get("family_id"))?.trim() ?? "";

  if (!familyId) {
    throw new ShoppingListError("家庭 ID 不能为空");
  }

  return {
    familyId,
    includeChecked: parseBoolean(searchParams.get("includeChecked")),
    includeArchived: parseBoolean(searchParams.get("includeArchived")),
  };
}

export function parseUpdateShoppingListItemInput(payload: unknown): UpdateShoppingListItemInput {
  if (!isRecord(payload)) {
    throw new ShoppingListError("请求体必须是 JSON 对象");
  }

  const itemId = typeof payload.itemId === "string" ? payload.itemId.trim() : "";
  const familyId = typeof payload.familyId === "string" ? payload.familyId.trim() : "";

  if (!itemId) {
    throw new ShoppingListError("清单项 ID 不能为空");
  }

  if (!familyId) {
    throw new ShoppingListError("家庭 ID 不能为空");
  }

  if (typeof payload.isChecked !== "boolean") {
    throw new ShoppingListError("isChecked 必须是布尔值");
  }

  return {
    itemId,
    familyId,
    isChecked: payload.isChecked,
  };
}

export function parseArchiveShoppingListInput(payload: unknown): ArchiveShoppingListInput {
  if (!isRecord(payload)) {
    throw new ShoppingListError("请求体必须是 JSON 对象");
  }

  const familyId = typeof payload.familyId === "string" ? payload.familyId.trim() : "";

  if (!familyId) {
    throw new ShoppingListError("家庭 ID 不能为空");
  }

  return {
    familyId,
    checkedOnly: typeof payload.checkedOnly === "boolean" ? payload.checkedOnly : true,
  };
}

export async function getShoppingList(query: ShoppingListQuery): Promise<ShoppingListResult> {
  let request = supabaseServer
    .from("shopping_list_items")
    .select("*")
    .eq("family_id", query.familyId)
    .order("is_checked", { ascending: true })
    .order("created_at", { ascending: false });

  if (!query.includeChecked) {
    request = request.eq("is_checked", false);
  }

  if (!query.includeArchived) {
    request = request.is("archived_at", null);
  }

  const { data, error } = await request;

  if (error) {
    throw new Error(error.message);
  }

  return {
    items: (data ?? []) as ShoppingListItem[],
  };
}

export async function archiveShoppingList(
  input: ArchiveShoppingListInput,
): Promise<ArchiveShoppingListResult> {
  const archivedAt = new Date().toISOString();
  let selectRequest = supabaseServer
    .from("shopping_list_items")
    .select("id")
    .eq("family_id", input.familyId)
    .is("archived_at", null);

  if (input.checkedOnly) {
    selectRequest = selectRequest.eq("is_checked", true);
  }

  const { data: items, error: selectError } = await selectRequest;

  if (selectError) {
    throw new Error(selectError.message);
  }

  const itemIds = ((items ?? []) as Pick<ShoppingListItem, "id">[]).map((item) => item.id);

  if (itemIds.length === 0) {
    return {
      archived_count: 0,
    };
  }

  const { error: updateError } = await supabaseServer
    .from("shopping_list_items")
    .update({ archived_at: archivedAt })
    .in("id", itemIds);

  if (updateError) {
    throw new Error(updateError.message);
  }

  return {
    archived_count: itemIds.length,
  };
}

export async function updateShoppingListItem(
  input: UpdateShoppingListItemInput,
): Promise<UpdateShoppingListItemResult> {
  const { data: existingItem, error: existingError } = await supabaseServer
    .from("shopping_list_items")
    .select("id")
    .eq("id", input.itemId)
    .eq("family_id", input.familyId)
    .maybeSingle();

  if (existingError) {
    throw new Error(existingError.message);
  }

  if (!existingItem) {
    throw new ShoppingListError("清单项不存在");
  }

  const { data: item, error: updateError } = await supabaseServer
    .from("shopping_list_items")
    .update({ is_checked: input.isChecked })
    .eq("id", input.itemId)
    .eq("family_id", input.familyId)
    .select("*")
    .single();

  if (updateError || !item) {
    throw new Error(updateError?.message ?? "更新清单项失败");
  }

  return {
    item: item as ShoppingListItem,
  };
}
