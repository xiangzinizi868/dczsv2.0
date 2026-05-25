# PROJECT HANDOFF

这是家庭点餐系统项目的新会话交接文档。新会话请先阅读本文件，再继续开发。

## 1. 项目文档

项目根目录已有三份核心文档：

- `01_家庭点餐系统_需求文档_PRD_V1.1.md`
- `02_家庭点餐系统_设计文档_DRD_V1.1.md`
- `03_家庭点餐系统_LLM_Prompt模板_V1.1.md`

后续实现必须严格以 PRD / DRD 为准，不允许脱离文档自行发挥核心业务逻辑。

核心产品定位：

- 面向中国家庭的智能点餐 H5 应用
- 解决“明天吃什么、怎么做、买什么”
- 主厨决定制，不做多人投票
- MVP 为单账号家庭共用
- 微信 H5 移动端优先

## 2. 技术栈

最终确认技术栈：

- 前端：Next.js + TypeScript + Tailwind CSS
- 后端：Next.js Route Handlers
- 数据库：Supabase PostgreSQL
- 部署：Vercel

前后端只是运行载体，业务规则以文档为准。

## 3. 数据库状态

Supabase 数据库 schema 已执行成功。

核心表：

- `families`
- `members`
- `dishes`
- `family_dishes`
- `meal_plans`
- `shopping_list_items`
- `feedback`

关键工程决议：

- `meal_plans.dish_ids` 使用 `TEXT[]`
- 不拆 `meal_plan_dish` 中间表
- “待落单”只在前端 state 管理，不写数据库
- `meal_plans` 不保留 `status`
- 正式落单时才 INSERT `meal_plans`
- 已结单用 `settled_at IS NOT NULL` 表达
- `feedback` 使用部分唯一索引支持 UPSERT
  - `member_id IS NOT NULL` 时唯一：`meal_plan_id + dish_id + member_id`
  - `member_id IS NULL` 时唯一：`meal_plan_id + dish_id`
- 清单不加数据库唯一约束
- 落单追加食材时，后端应用层合并：
  - 同家庭
  - 同名食材
  - 未勾选
  - 未归档
  - 单位相同则相加
  - 单位不同则文字拼接

## 4. 当前代码状态

项目已初始化：

- Next.js 16.2.6
- TypeScript
- Tailwind CSS
- App Router
- Supabase JS SDK

已安装依赖：

- `@supabase/supabase-js`

已创建目录与文件：

- `src/lib/supabase/client.ts`
- `src/lib/supabase/server.ts`
- `src/lib/supabase/index.ts`
- `src/lib/domain/enums.ts`
- `src/lib/domain/types.ts`
- `src/lib/domain/rules.ts`
- `src/lib/domain/index.ts`
- `src/lib/services/index.ts`
- `src/lib/utils/env.ts`

已实现首页：

- 文件：`src/app/page.tsx`
- 展示家庭点餐系统欢迎页
- 使用 Supabase anon key 读取 `families` 表
- 显示连接状态、家庭数量、最新家庭名称

已更新：

- `src/app/layout.tsx`
- `src/app/globals.css`

校验已通过：

- `npm run lint`
- `npm run build`
- `npm run dev` 可以正常启动

## 5. 环境变量

`.env.local` 已有：

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

后续服务端写操作需要新增：

- `SUPABASE_SERVICE_ROLE_KEY`

注意：

- `SUPABASE_SERVICE_ROLE_KEY` 只能用于服务端
- 不能加 `NEXT_PUBLIC_`
- 不能暴露到浏览器

## 6. Supabase RLS

首页读取 `families` 表需要 anon select policy：

```sql
ALTER TABLE families ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anon read families" ON families;

CREATE POLICY "Allow anon read families"
ON families
FOR SELECT
TO anon
USING (true);
```

服务端 Route Handlers 后续使用 service role key，可绕过 RLS 执行业务写入。

## 7. 当前重要文件说明

### `src/lib/supabase/client.ts`

前端 Supabase client，使用：

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### `src/lib/supabase/server.ts`

服务端 Supabase client，使用：

- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

该文件用于 Next.js Route Handlers / 服务端业务逻辑。

### `src/lib/domain/enums.ts`

定义数据库枚举对应的 TypeScript 类型，包括：

- 成员角色
- 菜品分类
- 菜品类型
- 菜品来源
- 餐型
- 清单分类
- 反馈评分

### `src/lib/domain/types.ts`

定义核心领域类型：

- `Family`
- `Member`
- `Dish`
- `FamilyDish`
- `MealPlan`
- `ShoppingListItem`
- `Feedback`

### `src/lib/domain/rules.ts`

定义业务规则常量：

- 默认 7 天去重规则
- 反馈调权规则
- 被换掉菜品的弱负反馈规则

## 8. 后续开发建议

下一步建议实现：

`/api/family/init`

功能：

- 创建家庭
- 创建家庭成员
- 写入 `families`
- 写入 `members`
- 返回 `family_id`

开发原则：

- 不要把核心业务写在前端页面里
- 写操作走 Next.js Route Handler
- 服务端使用 `src/lib/supabase/server.ts`
- 遵守 PRD / DRD，不允许简化核心业务模型
- 开发前先检查当前代码结构，不要覆盖已有文件

## 9. 新会话建议开场

新会话可直接发送：

```md
请先阅读 `PROJECT_HANDOFF.md`，继承项目上下文，继续开发家庭点餐系统。下一步请实现 `/api/family/init`，但实现前先检查当前代码结构，不要覆盖已有文件。
```
