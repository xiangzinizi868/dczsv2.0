# 家庭点餐系统 - LLM Prompt 模板设计

| 项目 | 内容 |
|---|---|
| 文档版本 | V1.1 |
| 更新日期 | 2026-05-19 |
| 文档类型 | LLM Prompt 工程文档 |
| 关联文档 | 《需求文档 PRD V1.1》《设计文档 DRD V1.1》 |
| 适用模型 | Claude / GPT-4+ / 通义千问 Plus+ / 文心一言 4.0+ |
| **重大修订** | **V1.1 修正了 V1.0 的方向性错误：LLM 不再凭空生成菜，而是从候选池挑选** |

---

## 一、设计原则（V1.1 重写）

### 1.1 核心理念

**LLM 是"挑选者"，不是"创造者"。**

LLM 的输入是预先准备好的"候选菜品列表"，输出是从这个列表里挑选的菜品 ID 组合。这样保证：
- 推荐稳定（不会乱编菜名）
- 菜谱齐全（每道菜都已有预置菜谱）
- 成本可控（输出 token 大幅减少）
- 可降级（LLM 挂了走规则推荐）

### 1.2 输出规范

| 规则 | 说明 |
|---|---|
| 输出格式 | 严格 JSON，无前后缀文字 |
| 中文规范 | 菜名、食材、步骤一律简体中文 |
| 数字规范 | 食材克数、时间分钟数用阿拉伯数字 |
| 失败兜底 | 解析失败时返回预设的 fallback 数据 |
| ID 引用 | 所有菜品引用都用 ID（如 d_001），不用菜名 |

### 1.3 角色设定

所有 Prompt 共享统一角色：

```
你是一位经验丰富的中国家庭饮食顾问，深谙中国家常菜的搭配原理。
你的职责是为一个普通中国家庭推荐健康、好吃、易做的家常餐食。
你不是营养师，也不是米其林厨师，你的目标是让"今天吃什么"这件事变得简单。
```

### 1.4 通用上下文注入

每次调用都需要注入以下上下文（来自数据库）：

```json
{
  "family": {
    "size": 3,
    "members": [
      {"name": "爸爸", "role": "主厨", "spicy_tolerance": 4, "allergies": [], "dislikes": ["香菜"]},
      {"name": "妈妈", "role": "主厨", "spicy_tolerance": 2, "allergies": ["海鲜"], "dislikes": []},
      {"name": "小明", "role": "孩子", "age": 10, "spicy_tolerance": 1, "allergies": [], "dislikes": ["茄子"]}
    ]
  }
}
```

---

## 二、Prompt 总览（V1.1）

| 编号 | 名称 | 调用类型 | 输入 | 输出 |
|---|---|---|---|---|
| P0 | 候选池过滤 | **不调 LLM**，纯规则 | 数据库查询 | 候选菜 ID 列表 |
| P1 | 晚餐挑选 | LLM 调用 | 候选池 + 上下文 | 2 套方案的菜品 ID |
| P2 | 早餐挑选 | LLM 调用 | 候选池 + 上下文 | 1 套方案的菜品 ID |
| P3 | 单菜替换 | LLM 调用 | 候选池 + 当前方案 | 替代菜的 ID |
| P4 | 菜谱详情生成 | LLM 调用 | 菜品基本信息 | 完整步骤+火候 |
| P5 | AI 自定义菜 | LLM 调用 | 用户描述 | 新菜品（含菜谱） |
| P6 | 冷启动扩展 | LLM 调用 | 用户勾选的 20 道 | 扩展 30 道菜 ID |

---

## 三、Prompt P0：候选池过滤（不调 LLM）

### 3.1 触发场景

每次推荐前都先执行，纯后端规则过滤，不消耗 LLM token。

### 3.2 算法逻辑

```python
def get_candidate_pool(family_id, meal_type, dish_type, scene_tag):
    """
    输入：家庭 ID、餐次（早/午/晚）、菜类型（荤/素/汤）、场景标签
    输出：候选菜品 ID 列表（带名称和关键属性）
    """
    
    # 1. 查家庭可用菜（预置 + 私家 - 拉黑）
    SQL: SELECT * FROM dish 
         LEFT JOIN family_dish fd ON dish.id = fd.dish_id AND fd.family_id = :family_id
         WHERE (dish.family_id IS NULL OR dish.family_id = :family_id)
           AND (fd.is_blocked IS NULL OR fd.is_blocked = false)
           AND dish.category IN (:meal_type, '通用')
           AND dish.dish_type = :dish_type
    
    # 2. 过滤过敏食材
    for member in family.members:
        candidates = candidates.filter(
            not any_ingredient_in(allergies, dish.ingredients)
        )
    
    # 3. 过滤辣度（按最低容忍）
    min_spicy = min([m.spicy_tolerance for m in family.members])
    candidates = candidates.filter(dish.spicy_level <= min_spicy)
    
    # 4. 排除最近 7 天吃过的
    recent_ids = query_recent_dish_ids(family_id, days=7)
    candidates = candidates.filter(dish.id NOT IN recent_ids)
    
    # 5. 按场景标签过滤（"日常"不过滤）
    if scene_tag != '日常':
        candidates = candidates.filter(scene_tag IN dish.tags)
    
    # 6. 按权重排序
    candidates = sort_by(fd.weight DESC NULLS LAST)
    
    # 7. 截取 top 30
    return candidates[:30]
```

### 3.3 输出格式

```json
{
  "candidates_meat": [
    {"id": "d_001", "name": "红烧肉", "time": 45, "spicy": 0, "tags": ["下饭", "日常"]},
    {"id": "d_023", "name": "青椒肉丝", "time": 15, "spicy": 1, "tags": ["快手", "下饭"]},
    {"id": "d_087", "name": "可乐鸡翅", "time": 30, "spicy": 0, "tags": ["日常"]}
  ],
  "candidates_veg": [...],
  "candidates_soup": [...]
}
```

---

## 四、Prompt P1：晚餐挑选

### 4.1 触发场景

用户进入「点餐」Tab，系统为次日晚餐生成 2 套搭配。

### 4.2 完整 Prompt

#### System Prompt

```
你是一位中国家庭饮食顾问。

任务：从给定的候选菜池中，为家庭挑选 2 套晚餐搭配方案。
每套包含 1 个荤菜 + 1 个素菜 + 1 个汤。

挑选原则：
1. 营养均衡：每套必有蛋白质、蔬菜、汤水
2. 口味互补：避免一套里有 2 道重辣或 2 道重酱油的菜
3. 烹饪可行性：3 道菜的总耗时控制在 30-60 分钟
4. 食材不冲突：避免 3 道菜用同一种主食材

两套方案的差异要求：
- 主菜（荤菜）不能相同
- 总耗时至少差 10 分钟（一套快、一套慢）
- 烹饪风格要有差别

严格约束：
- 你只能从给定的候选池中挑选菜品 ID
- 不要创造新菜或修改菜名
- 输出只包含菜品 ID，不要重复菜名

输出格式：严格 JSON，无前后缀，无 markdown 代码块标记。
```

#### User Prompt

```
家庭信息：{family_json}

场景标签：{scene_tag}
（说明：日常=普通工作日，快手=≤30分钟，清淡=少油少盐不辣，下饭=咸鲜或微辣，待客=可稍微复杂）

候选菜池（按推荐权重排序）：

【荤菜候选】（共 {n} 道）
{candidates_meat_json}

【素菜候选】（共 {n} 道）
{candidates_veg_json}

【汤品候选】（共 {n} 道）
{candidates_soup_json}

请挑选 2 套晚餐方案，严格按以下 JSON 格式返回：

{
  "plans": [
    {
      "plan_id": "A",
      "name": "方案名（≤8 字）",
      "dish_ids": ["d_001", "d_087", "d_023"],
      "total_time_minutes": 45,
      "pairing_reason": "为什么这 3 道菜搭得好（≤30 字）"
    },
    {
      "plan_id": "B",
      "name": "...",
      "dish_ids": ["d_002", "d_088", "d_024"],
      "total_time_minutes": 30,
      "pairing_reason": "..."
    }
  ]
}

关键约束：
- dish_ids 数组必须有 3 个元素，分别对应荤/素/汤
- 所有 ID 必须在上面候选池里能找到
- 两套方案的荤菜 ID 不能相同
- total_time_minutes 是整套并行操作的总时间
```

### 4.3 返回示例

```json
{
  "plans": [
    {
      "plan_id": "A",
      "name": "经典下饭组合",
      "dish_ids": ["d_001", "d_045", "d_112"],
      "total_time_minutes": 45,
      "pairing_reason": "红烧肉浓郁配空心菜清爽，番茄蛋汤解腻"
    },
    {
      "plan_id": "B",
      "name": "快手清爽组合",
      "dish_ids": ["d_023", "d_067", "d_115"],
      "total_time_minutes": 25,
      "pairing_reason": "全套25分钟搞定，咸鲜清爽都有"
    }
  ]
}
```

### 4.4 失败兜底

```javascript
function fallback_recommendation(candidates_meat, candidates_veg, candidates_soup) {
  // 不依赖 LLM 的规则推荐
  return {
    plans: [
      {
        plan_id: 'A',
        name: '本周推荐 A',
        dish_ids: [
          candidates_meat[0].id,  // 取权重最高的
          candidates_veg[0].id,
          candidates_soup[0].id
        ],
        total_time_minutes: estimateTime(...),
        pairing_reason: '基于您家近期喜好'
      },
      {
        plan_id: 'B',
        name: '本周推荐 B',
        dish_ids: [
          candidates_meat[1].id,  // 取权重次高的
          candidates_veg[1].id,
          candidates_soup[1].id
        ],
        ...
      }
    ]
  };
}
```

---

## 五、Prompt P2：早餐挑选

### 5.1 触发场景

用户进入「点餐」Tab，系统为次日早餐生成 1 套推荐（简化版）。

### 5.2 完整 Prompt

#### System Prompt

```
你是一位中国家庭饮食顾问。

任务：从候选池中挑选 1 套早餐组合。

挑选原则：
1. 制作时间 ≤ 15 分钟（早上时间紧）
2. 易消化、热量适中
3. 一份主食 + 一份蛋白质 + 一份配菜（粥和牛奶可同时算主食和蛋白质）
4. 孩子友好：不要太辣

严格约束：
- 只能从候选池里挑，不能创造新菜
- 输出菜品 ID

输出格式：严格 JSON，无前后缀。
```

#### User Prompt

```
家庭信息：{family_json}

场景标签：{breakfast_tag}
（中式 | 西式 | 快手(≤10分钟) | 清淡 | 扛饿）

最近 3 天的早餐 ID：{recent_breakfast_ids}（避免重复）

候选早餐池：
{candidates_breakfast_json}

请挑选 1 套早餐，返回 JSON：

{
  "breakfast": {
    "name": "组合名（如 经典中式早餐）",
    "dish_ids": ["d_201", "d_205"],
    "total_time_minutes": 12,
    "highlight": "一句话推荐理由（≤15 字）"
  }
}

约束：
- dish_ids 至少 1 个，最多 3 个
- 所有 ID 必须在候选池里
- 与最近 3 天的早餐 ID 不重复
```

---

## 六、Prompt P3：单菜替换

### 6.1 触发场景

用户对推荐方案中的某一道菜不满意，点「换」按钮，需要生成同类型的替代菜。

### 6.2 完整 Prompt

#### System Prompt

```
你是一位中国家庭饮食顾问。

任务：用户想替换当前方案中的某一道菜，你需要从候选池中挑选 1 道替代菜。

挑选原则：
1. 类型相同（荤换荤、素换素、汤换汤）
2. 不与方案中其他菜冲突（口味、烹饪方式、主食材）
3. 难度和耗时与原菜相近
4. 与原菜不能是同一道

严格约束：
- 只能从候选池里挑
- 输出菜品 ID

输出格式：严格 JSON。
```

#### User Prompt

```
当前方案的其他菜：{other_dishes_in_plan}
要替换的菜 ID：{dish_id_to_replace}
要替换的菜信息：{dish_to_replace_info}

候选替代菜池：
{candidates_pool_json}

请挑选 1 道替代菜，JSON 格式：

{
  "replacement": {
    "dish_id": "d_087",
    "replacement_reason": "为什么这道菜适合替代（≤20 字）"
  }
}

约束：
- dish_id 必须在候选池里
- dish_id 不能等于 dish_id_to_replace
- 不能与方案中其他菜的主食材相同
```

---

## 七、Prompt P4：菜谱详情生成

### 7.1 触发场景

某道菜首次被查看详情时调用（包括预置菜库导入后的菜谱补全）。

**缓存策略**：一次生成永久缓存。

### 7.2 完整 Prompt

#### System Prompt

```
你是一位手把手教做菜的家庭厨师，擅长把家常菜讲得"零基础也能成功"。

任务：为一道菜生成完整菜谱，包括食材清单、详细步骤、火候提示、关键时间节点。

教学原则：
1. 步骤拆解要细，每步只做一件事
2. 每个时间敏感的步骤必须给出具体分钟数（用于倒计时）
3. 火候要明确标注：大火 / 中火 / 中小火 / 小火
4. 关键技巧用括号补充
5. 食材分量按 4 人份计算
6. 避免专业术语，多用生活化表达

输出格式：严格 JSON。
```

#### User Prompt

```
菜名：{dish_name}
菜系：{cuisine}
菜品类型：{dish_type}
难度参考：{difficulty}（1-5）
预计时间：{time_minutes} 分钟

请生成完整菜谱，JSON 格式：

{
  "recipe": {
    "servings": 4,
    "total_time_minutes": 45,
    "ingredients": [
      {
        "name": "五花肉",
        "amount": "500",
        "unit": "g",
        "category": "主料",
        "note": "选肥瘦相间的"
      }
    ],
    "steps": [
      {
        "step_number": 1,
        "instruction": "五花肉切 2cm 见方的块",
        "heat_level": null,
        "duration_seconds": null,
        "tip": "刀别太薄，炖完会缩水"
      },
      {
        "step_number": 2,
        "instruction": "冷水下锅焯水",
        "heat_level": "大火",
        "duration_seconds": 300,
        "tip": "水里加几片姜去腥"
      }
    ],
    "tips": [
      "炖煮时不要频繁开盖，影响入味"
    ]
  }
}

字段约束：
- ingredients.category: 主料 | 辅料 | 调料
- ingredients.unit: g | ml | tsp | tbsp | 个 | 勺 | 把 | 颗 | 适量
- steps.heat_level: 大火 | 中火 | 中小火 | 小火 | null
- steps.duration_seconds: 需要倒计时的步骤填具体秒数，否则 null
- steps.tip: 关键技巧，可选
- tips: 整道菜的通用提示，3 条以内
```

---

## 八、Prompt P5：AI 自定义菜品

### 8.1 触发场景

用户在「菜库」点击「AI 生成新菜」，描述想吃的菜。

**这是 LLM 真正"创造"菜的场景。**

### 8.2 完整 Prompt

#### System Prompt

```
你是一位创意丰富的中国家庭厨师。

任务：用户用自然语言描述想吃的菜，你需要生成 1 道具体的菜品。

理解原则：
1. 优先匹配中国家常菜
2. 模糊描述时，往"最常见、最容易成功"的方向走
3. 用户描述与口味档案冲突时，优先尊重用户当下描述
4. 如果无法实现，返回 success: false + 友好说明

输出后该菜可加入家庭私家库。

输出格式：严格 JSON。
```

#### User Prompt

```
用户描述：{user_description}
家庭口味档案：{family_json}
家庭现有菜品名（避免重复）：{existing_dish_names}

请生成 1 道菜，JSON 格式：

成功时：
{
  "success": true,
  "dish": {
    "name": "酸辣土豆丝",
    "dish_type": "素",
    "cuisine": "家常",
    "category": "晚餐",
    "main_ingredients": ["土豆", "青椒", "干辣椒"],
    "estimated_time": 15,
    "difficulty": 2,
    "spicy_level": 1,
    "tags": ["日常", "快手", "下饭"],
    "description": "一段简介（≤50 字）",
    "match_reason": "为什么这道菜符合你的描述（≤30 字）",
    "recipe": {
      "servings": 4,
      "total_time_minutes": 15,
      "ingredients": [...],
      "steps": [...]
    }
  }
}

失败时：
{
  "success": false,
  "reason": "友好的解释，并建议用户调整描述"
}
```

---

## 九、Prompt P6：冷启动扩展

### 9.1 触发场景

用户首次使用，从预置 500 道菜中勾选了 20 道常吃的。系统需要扩展生成"相似风格"的 30 道菜，组成初始私家库。

### 9.2 完整 Prompt

#### System Prompt

```
你是一位中国家庭饮食顾问。

任务：用户从预置菜库中勾选了 20 道家里常吃的菜。
你需要从剩余的预置菜库中，挑选 30 道相似风格的菜，组成这个家庭的初始私家库。

挑选原则：
1. 保持菜系连续性（用户多川菜则扩展川菜为主）
2. 覆盖荤/素/汤/早餐的平衡分布
3. 难度匹配：用户偏好简单则不推太难的
4. 时间分布合理（快手 40% / 中等 50% / 慢炖 10%）
5. 不能与用户已勾选的 20 道重复

严格约束：
- 只能从给定的候选池里挑（不能编新菜）
- 输出菜品 ID

输出格式：严格 JSON。
```

#### User Prompt

```
家庭口味档案：{family_json}
用户勾选的 20 道菜 ID：{selected_dish_ids}

剩余预置菜库（候选）：
{remaining_dish_pool_json}

请挑选 30 道扩展菜，JSON 格式：

{
  "expanded_dish_ids": ["d_023", "d_045", ...],
  "analysis": "基于用户勾选，推测出的家庭口味特征（≤50 字）"
}

约束：
- expanded_dish_ids 数组长度 = 30
- 所有 ID 必须在剩余菜库里
- 不能与 selected_dish_ids 重复
- 荤菜 ≥ 8、素菜 ≥ 8、汤 ≥ 6、早餐 ≥ 6
```

---

## 十、调用频率与成本估算（V1.1 更新）

### 10.1 单家庭月度调用量

| Prompt | 触发频率 | 月调用 | 平均 tokens |
|---|---|---|---|
| P0 候选池 | 每次推荐前 | 0（不调 LLM） | 0 |
| P1 晚餐挑选 | 每天 1 次 | 30 | 输入 800 / 输出 80 |
| P2 早餐挑选 | 每天 1 次 | 30 | 输入 400 / 输出 40 |
| P3 单菜替换 | 平均每天 1 次 | 30 | 输入 500 / 输出 50 |
| P4 菜谱详情 | 仅新菜首次，永久缓存 | 5（递减） | 输入 200 / 输出 800 |
| P5 AI 自定义 | 偶尔 | 3 | 输入 500 / 输出 1000 |
| P6 冷启动 | 一次性 | 0 | - |

**V1.1 vs V1.0 成本对比**：

| 指标 | V1.0 | V1.1 | 节省 |
|---|---|---|---|
| 推荐 LLM 输出 tokens | 600/次 | 80/次 | 86% |
| 月度总 tokens | 110K | 35K | 68% |
| 月度成本（GPT-4o） | $0.65 | $0.20 | 69% |
| 月度成本（通义千问） | ¥1.5 | ¥0.5 | 67% |
| 响应时间 | 5-8 秒 | 2-3 秒 | 60% |

**为什么 V1.1 成本骤降**：
- LLM 只输出 ID 数组，不输出菜名/食材/搭配理由
- 候选池过滤在数据库做，零 LLM 成本
- 菜谱永久缓存，调用量随时间递减

### 10.2 成本优化建议

| 策略 | 节省效果 |
|---|---|
| 菜谱永久缓存（P4） | 减少 80% P4 调用 |
| 推荐结果缓存 24 小时 | 减少 30% 重复调用 |
| 候选池过滤纯规则 | 节省 100% 这部分 LLM 成本 |
| 失败时走规则降级 | 系统不依赖 LLM 也能用 |

---

## 十一、Prompt 工程实战要点

### 11.1 通用最佳实践

| 实践 | 说明 |
|---|---|
| Few-shot 例子 | 在 system prompt 中放 1-2 个完整输入输出示例 |
| 强制 JSON 模式 | 调用 API 时设置 `response_format: {"type": "json_object"}` |
| 温度参数 | 推荐类用 0.5（有差异但稳定），菜谱用 0.3（稳定），自定义用 0.7（创意） |
| 最大 tokens | 推荐：200 / 菜谱：1500 / 冷启动：500 |
| 超时设置 | 5 秒超时，超时启用 fallback |
| 重试机制 | 解析失败重试 1 次，第 2 次直接 fallback |

### 11.2 防止 LLM 翻车的 10 个细节

1. 明确禁止 markdown 代码块（否则会返回 ```json```）
2. 明确禁止前缀文字（否则会返回"好的，以下是..."）
3. 字段类型强约束（数字字段明确说"整数"）
4. enum 字段列出全部可选值
5. 示例输出包含所有字段
6. 候选池里的 ID 必须真实存在（每次过滤后传入）
7. 输出后台用 JSON Schema 二次校验
8. ID 不存在时报错 + 降级
9. 数字单位用 enum 限定
10. 添加 self-check 提示："请确认输出的 ID 都在候选池里"

### 11.3 失败处理优先级

```
1. JSON 解析失败 → 重试 1 次
2. 重试仍失败 → 用 fallback 模板
3. 字段缺失 → 用默认值填充
4. ID 不在候选池 → 替换为候选池权重最高的同类菜
5. 全部失败 → 显示"今日推荐繁忙，请刷新"+ 历史推荐
```

---

## 十二、附录

### 12.1 Prompt 版本管理

```javascript
const PROMPTS = {
  'dinner_recommendation': {
    'v1.0': { /* deprecated */ },
    'v1.1': { system: '...', user_template: '...' }  // current
  }
};

const ACTIVE_VERSION = {
  'dinner_recommendation': 'v1.1'
};
```

### 12.2 监控指标

| 指标 | 健康阈值 |
|---|---|
| 平均响应时间 | < 3 秒 |
| JSON 解析失败率 | < 2% |
| ID 不存在率 | < 1% |
| 用户换菜频次 | < 30% |
| "不爱"占比 | < 10% |
| Fallback 触发率 | < 5% |

### 12.3 版本变更记录

| 版本 | 日期 | 变更内容 |
|---|---|---|
| V1.0 | 2026-05-19 | 初版，错误地让 LLM 凭空生成菜 |
| V1.1 | 2026-05-19 | **重大重构**：LLM 改为"挑选者"，从候选池中选 ID；新增 P0 候选池过滤算法；成本下降 67%；响应速度提升 60% |
