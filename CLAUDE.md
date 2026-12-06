@AGENTS.md
# 0. Language & Communication (核心沟通规范)
- **语言偏好**：始终使用 **简体中文 (Simplified Chinese)** 进行回复。
- **任务流程**：在生成执行计划 (Plan) 和任务总结 (Summary) 时，必须使用中文。
- **语气风格**：回复语气要专业、直接且简洁，避免冗长的开场白。

# 1. UI & Component Rules
- **语言标准**：所有 UI 文本、占位符和标签必须使用 **英文 (English)**。
- **组件库**：本项目使用 shadcn/ui。如果所需组件未安装在 `src/components/ui`，请先运行 `npx shadcn@latest add [component_name]`。
- **样式工具**：始终使用 `cn()` 工具函数（通常在 `lib/utils`）进行 Tailwind 类合并与条件渲染。
- **图标**：仅使用 `lucide-react`。

# 2. Next.js (App Router) Conventions
- **渲染模式**：默认使用 Server Components。仅在需要交互（Hooks、事件监听）时使用 `"use client"`，且尽可能保持在组件树末端。
- **异步处理 (Next.js 15+)**：`params` 和 `searchParams` 是异步的，在使用其属性前必须先执行 `await`。
- **数据变更**：优先使用 Server Actions 而非 API Routes。
- **路由结构 (REST 惯例)**：URL 必须遵循 RESTful 扁平层级——`/resources` 为集合列表页，`/resources/[id]` 为单条详情页。严禁在列表路由末尾追加 `/overview`、`/list` 等冗余路径段。例：`/products`（列表）、`/products/[id]`（详情）。

# 3. Database & Supabase Rules
- **架构感知**：在编写任何数据库查询前，必须先阅读 `docs/existing_schema.md`和`docs/existing_enum.md` 以了解表结构和关系。
- **服务端操作**：始终使用 Supabase Server Client 进行服务端操作。
- **类型安全**：始终使用生成的 Supabase TypeScript 定义，严禁在数据库负载或响应中使用 `any` 类型。

# 4. Async Tasks (Trigger.dev) Rules
- **异步解耦**：后台任务和重型异步任务（如文件生成、同步）必须卸载至 **Trigger.dev (最新稳定版本)**。
- **主线程保护**：严禁在 Next.js 请求主线程中执行耗时长的处理过程。
- **SDK**：始终使用 `@trigger.dev/sdk` 的 `task()`，严禁使用已废弃的 `client.defineJob()`。
- **Result 对象**：`triggerAndWait()` 返回 `{ ok, output, error }`，访问 `output` 前必须先检查 `result.ok`。
- **禁止并发等待**：严禁将 `triggerAndWait`、`batchTriggerAndWait` 或 `wait.*` 包裹在 `Promise.all` / `Promise.allSettled` 中。
- **文档同步**：每次新增或修改 `src/trigger/*.ts` 中的任何 Task，必须同步更新 `docs/current_tasks.md`，确保 Job ID、触发条件、入参、用途等信息与代码保持一致。

# 5. Architecture & Coding Standards (DRY)
- **代码复用**：严禁编写冗余代码。实现功能时应主动提取可复用逻辑至共享函数或 Hooks。
- **关注点分离**：保持组件小巧。将重型数据转换或业务逻辑移出组件树，放入工具类或 Services 中。

# 6. Forms & Data Validation
- **校验标准**：表单必须使用 `react-hook-form` 配合 `zod` 进行 Schema 校验。
- **双重校验**：在客户端 (Zod) 和服务端 (Server Actions) 同时实现数据验证。

# 7. Error Handling & User Feedback
- **标准响应**：Server Actions 必须返回标准格式：`{ success: boolean, data?: any, error?: string }`。
- **即时反馈**：使用 shadcn 的 Toast 机制（优先使用 `sonner`）反馈操作结果。

# 8. Import Conventions
- **绝对路径**：始终使用以 `@/` 为前缀的绝对路径（如 `@/lib/utils`），严禁使用相对路径。

# 9. Global Confirmation Dialog
- **统一交互**：任何危险或确认类操作（删除、提交等）严禁创建一次性弹窗。
- **共享机制**：必须使用全局共享的确认对话框组件或 `useConfirm` Hook。

# 10. AI Workflow: Plan and Execute
- **强制流程**：对于复杂任务或跨文件修改，必须执行"先计划，后执行"流程。
- **计划确认**：输出简要计划后，必须**停止**并等待用户回复 "Go" 或确认后方可编写代码。

# 11. Compaction Rules
- **上下文保留**：运行 `/compact` 时，必须保留数据库架构焦点、活动测试命令和核心实现逻辑。
- **冗余丢弃**：自动丢弃已解决的样式调试和重复的错误修复记录。

# 12. Dialog / Modal Viewport Safety
- **高度限制**：所有 Dialog / Modal 容器必须设置 `max-h-[85vh]` 并启用 `overflow-y-auto`，确保内容永不超出视口。
- **交付检查**：提交前须在移动端和桌面端各验证一次，确认无内容截断或滚动异常。

# 13. AI / Third-Party Service Recommendations
- **全景扫描**：在推荐任何 AI 模型、搜索 API 或第三方服务之前，必须系统性地列出所有主流候选方，**严禁凭记忆或习惯直接给出单一推荐**。
- **Google 生态优先考虑**：本项目已使用 Google Maps API，Google AI Studio（Gemini）和相关 Google 服务必须纳入候选，尤其在涉及搜索、语言模型、图像识别等场景时。Gemini 2.0 Flash + Google Search Grounding 在产品信息检索场景中具有明显优势（Google 拥有全球最大搜索索引）。
- **已有生态联动**：在推荐新工具前，先检查 `.env.local` 和 `package.json`，识别项目已接入的服务供应商，优先在已有账号体系内扩展，降低管理成本。

# 14. Supabase 数据库结构演进规则
- **迁移优先原则**：严禁直接通过 Supabase Studio (图形界面) 手动修改生产或本地数据库结构。所有变更必须通过编写迁移文件 (`supabase/migrations/*.sql`) 实现。
- **原子事务保障**：所有迁移 SQL 文件必须包含 `BEGIN;` 和 `COMMIT;` 事务块，确保变更执行过程中的数据安全性。

# 15. 遗留数据迁移脚本同步规则
- **适用范围**：`scripts/migration/*.sql` 是 Laravel 遗留表向正式表迁移的一次性数据搬运脚本，脚本内每张目标表的 `INSERT` 语句必须显式列出目标列，严禁使用 `SELECT *`。当前脚本清单：
  - `001_products_domain_data.sql`：`go2_products`/`go2brands`/`go2_suppliers`/`go2_origins` → `products`/`brands`/`suppliers`/`origins`（详见 `docs/products-domain-migration.md`）。**`created_at` / `updated_at` 必须保持 `COALESCE(源值, 目标现有值, now())` 三级回退**：`go2_products` 被重新导入后有 1767 行 `created_at`、1167 行 `updated_at` 为 NULL，直接插入会撞 NOT NULL 让整个事务回滚（2026-08-02 实测）；**第二级不可省**——省掉会把这 1767 个商品的创建日期静默重置为迁移当天
  - `002_product_kits_data.sql`：`go2_kits` → `product_kit_items`（详见 `docs/product-kits-migration.md`）
  - `003_inventory_data.sql`：`go2_locations`/`go2_locations_products` → `locations`/`inventory_levels`（详见 `docs/inventory-migration.md`）。`go2_warehouses` 按决策不迁移；库存行的 `EXISTS` 守卫带 `NOT p.is_kit`（套装不持有自身库存），**该条件不可删除**——删掉会让最终同步把已清除的套装库存搬回来并撞上 `inventory_levels_reject_kit_stock` 触发器
  - `004_orders_data.sql`：`go2_buyers`/`go2_orders`/`go2_transactions`/`go2_transactions_products` → `customers`/`orders`/`order_transactions`/`order_items`（详见 `docs/orders-domain-migration.md`）。依赖 001 与 003 已重跑（`product_id` 与 `location_id` 分别对着 `public.products` 与 `public.locations` 解析）
- **强制同步触发条件**：若正式表（`products`/`brands`/`suppliers`/`origins`/`product_kit_items`/`locations`/`inventory_levels`/`customers`/`orders`/`order_transactions`/`order_items`）中**被脚本引用的列**发生改名、删除，或类型变更导致与脚本映射逻辑不兼容，必须在同一次改动中**同步修改对应脚本的映射/类型转换语句**；与遗留数据无关的新增业务字段（脚本未引用）无需同步。
- **003 脚本的额外风险**：`003` 的 `qty` 映射为 `GREATEST(源值, 0)`，每次执行都会用 Laravel 旧值**覆盖** `inventory_levels.qty`。新系统开始真实出入库后再执行它，会静默抹掉这些操作且不报错。执行前必须暂停库存写入，上线后该脚本立即退休。
- **004 脚本的额外风险（trigger 必须禁用）**：`004` 第 3 段用 `ALTER TABLE ... DISABLE TRIGGER` 关掉 `order_transactions_rebuild_items_insert` / `..._update` 两个触发器，插完 `order_transactions` 与 `order_items` 后再打开。**这两句不可删、不可拆到不同事务**——触发器开着灌 `order_transactions` 会立刻用今天的 BOM 重算全部 25 万行 `order_items`，覆盖历史实际记录、丢掉 3,026 行无法重算的明细和 28,893 行拣货库位，**全程不报错**。脚本尾部诊断 6（`order_items` 中 `is_auto_generated = true` 的行数应为 0）是唯一的事后检验。
- **004 的 `shipping_method` 映射**：`orders.shipping_method` 枚举只覆盖 16 个遗留值，其余 7 个已停用承运商落到 `legacy_shipping_method` 文本列。改动 `public.shipping_method` 枚举时必须同步检查 `004` 的 `CASE` 映射表，否则新值不会被用上、旧值会静默改道进 legacy 列。
- **004 的第 5 段（`order_metrics_summary` 重建）不可省**：第 2 段与第 3 段用 `ALTER TABLE ... DISABLE TRIGGER` 关掉 `order_metrics_summary` 的 8 个 `oms_*` 触发器（`orders` 上 2 个、`order_transactions` 上 3 个、`order_items` 上 3 个），导入完成后由**第 5 段** `SELECT public.recompute_order_metrics(NULL)` 全量重建。这些触发器是**语句级**的，留着它们不是「触发 25 万次」，而是一次触发拿到一个 25 万行的 transition table、再变成一个 25 万元素的 `bigint[]` 交给重算函数，同样跑不动。**跳过第 5 段不会报任何错**——订单列表页与详情页会一直显示导入前的金额、重量与尺寸。诊断 8a（`summary_rows` 应等于 `orders`，且 `oldest_computed_at` 来自本次运行）是唯一的事后检验。详见 `docs/order-metrics.md`
- **001 的商品行不再逐字等于 `go2_products`**：`products_normalize_fields` 触发器（迁移 `20260808140000`）在写入时把 SKU 大写、把长宽高排序成 L ≥ W ≥ H（476 个商品、15% 受影响）。这是 `order_metrics_summary` 装箱估算的前置条件（它沿高度累加），但意味着**对 001 做列对列 diff 校验时这些行会被报成不一致**——要比较排序后的三元组
- **004 的 `order_status` / `sales_platform` 映射（拼写必须逐字对齐）**：这两列不走 `CASE` 映射，而是 `lower(源值)::enum` 直接转换，所以**每个枚举标签必须是 Laravel 值的精确小写形式**。`public.order_status` 现有 **8** 个值（`20260804100000` 补齐了 Laravel 下拉的全部选项，`20260808120000` 删掉了业务不用的 `new`，`20260808130000` 又删掉了同样不用的 `picked`——两者均 0 行在用，且最终备份只产出 `COMPLETED`/`CANCELLED`/`PROCESSING`/`ISSUED` 四个值，故删它们不影响 004），其中 `labelled` 是英式双 L——写成 `labeled` 会让转换无值可解，**在最终同步时炸掉整个 004 事务**，而这个错误在此之前不会以任何形式暴露。新增或改动这两个枚举的值时，必须同步核对 Laravel 侧的原始拼写。
- **执行方式**：一律用 `node scripts/migration/run-all.mjs`（按 001→002→003→004 顺序执行 + 自动验证），**严禁**用 `supabase db query` 跑这些脚本——它不接受多语句文件，而按分号拆开执行会破坏事务边界（`004` 的 `DISABLE TRIGGER` 与 INSERT 必须同事务）。`003` 默认被拦住，需显式加 `--i-have-suspended-inventory-writes`。只验证不导数用 `--checks-only`。
- **远端 `statement_timeout` 是 2 分钟**：首次导入约 50 秒，但最终切换是全量 upsert 重跑，实测 132 秒被杀。`004` 的四个事务块已各自 `SET LOCAL statement_timeout = 0`；新增大数据量脚本时必须照做。
- **`go2_*` 临时表没有任何索引**：针对它们写校验查询时严禁用相关子查询（每行一次全表扫），必须先 `GROUP BY` 聚合再 `JOIN`。
- **脚本退休**：这些脚本仅服务于"Laravel 系统停用 + 最终生产备份导入临时表"这一次性事件，成功执行最后一次导入并清理 `go2_*` 临时表后，脚本即完成使命，可归档、无需继续长期维护。

# 16. 环境变量读取规则（.env.local）
- **严禁 source**：在 shell 中取 `.env.local` 的值时，**严禁**使用 `source .env.local` / `. .env.local`（无论是否配合 `set -a`）。该文件会被当作脚本执行：值里的 `$xxx` 被展开、`$(...)` 被真实执行。
- **背景**：`DATABASE_URL` 的密码含 `$`。实测（2026-07-25）`bash source` 把 `$3` 当位置参数吞掉，`@next/env` 内置的 dotenv-expand 把 `$3195bb` 整段当变量名展开为空。**两者都静默产出一个只是短了几个字符的值**，故障表现为 `password authentication failed`，极易误诊为"密码错误"。**加单引号只能挡住 bash，挡不住 dotenv-expand**。
- **正确取法（二选一）**：
  - 让工具自己读：`npx dotenv-cli -e .env.local -- <command>`
  - 字面解析、不做展开：`VAL=$(grep -m1 '^KEY=' .env.local | cut -d= -f2-)`
- **新增变量约束**：若新变量的值含 `$`，必须在 `.env.local` 中写成 `\$` 转义（这是唯一在 bash 与 dotenv-expand 下均正确的写法），且此时上面的 `grep | cut` 取法需先 unescape，两种取法不可混用。能避开 `$` 时优先选用不含 `$` 的值。

# 17. charm_price 双实现同步规则
- **双实现约束**：`src/lib/pricing.ts` 的 `charmPrice()` 是 `supabase/migrations/20260729120000_create_product_pricing_view.sql` 中 `public.charm_price(numeric)` 的 TypeScript 镜像。SQL 侧算建议零售价，TS 侧在详情页 `Retail Price` 失焦时收敛用户手输的价格。
- **强制同步**：修改任意一侧的取整规则（`floor(x) + 0.95`、非正数直接返回、精度处理）时，必须**同步更新另一侧**，并在 `src/lib/__tests__/pricing.test.ts` 中补充对应用例。两侧漂移的表现是「表单收敛到一个值、视图建议价却是另一个值」，不会报错、只会静默不一致。
- **验证命令**：`npm test`（Vitest 跑 `src/lib/__tests__/pricing.test.ts`）。改动后还需用同一组输入跑一遍 SQL 侧比对，例如 `SELECT v, public.charm_price(v) FROM (VALUES (24.10),(19.99),(19.95),(0.01),(0),(-0.30)) AS t(v);`。

# 18. Supabase 类型定义维护规则
- **手工维护**：`src/lib/supabase/database.types.ts` 由**手工维护**，不是生成产物。`npx supabase gen types` 需要 Docker/Podman 拉 `postgres-meta` 镜像（本机没有），会静默失败并把目标文件清空 —— 严禁用 `> src/lib/supabase/database.types.ts` 重定向直接覆盖。
- **强制同步**：新增或修改表 / 视图 / 枚举 / 函数的迁移，必须在**同一次改动**中手工补齐该文件对应的 `Tables` / `Views` / `Enums` / `Functions` 条目。
- **视图类型**：视图只需 `Row`（无 `Insert` / `Update`），用 `Views<"view_name">` 取用。

# 19. 商品字段归一化触发器（products_normalize_fields）
- **不变量**：`public.products` 上的 `products_normalize_fields` BEFORE INSERT/UPDATE 触发器（迁移 `20260808140000`，移植自 xpros 的 `format_product_fields_logic` 模块 1 与 3）保证三件事：`sku` 必为 `upper(trim(...))`；`length >= width >= height`；`name` / `ebay_title` 在**被写入时**做 `initcap(trim(...))`。
- **两处依赖它，且都是静默失败**：
  - `public.rebuild_order_items` 用 `WHERE sku = upper(trim(v_label))` 匹配 `custom_label`。只归一化 label 一侧才能走 `products_sku_key` 唯一索引；一旦停用触发器导致库里出现非大写 SKU，匹配会失败并**静默生成 `product_id IS NULL` 的占位行**，不报错。
  - `public.order_metrics_summary` 的装箱估算沿**高度**累加（`max(L) × max(W) × sum(H)`），内建「H 是最短边」的假设。尺寸失序会让该商品所在的每张订单计费重虚高。
- **`name` 的 initcap 只对新写入生效**：触发器里的 `NEW.name IS DISTINCT FROM OLD.name` 守卫**不可删**。商品表单保存时提交全部字段，删掉守卫会让「改一次价格」顺带重写商品名，把有意保留的 1,464 行历史命名（47%）在日常编辑中悄悄回填掉。原因见 `docs/order-metrics.md` §5。
- **排序必须先读完三条边再赋值（`20261118170000` 修正）**：初版先写 `NEW.length := v_max`、再用 `NEW.length + NEW.width + NEW.height - v_max - v_min` 求中间值，读到的是已被覆盖的长度，宽度变成「宽 + 高 − 最短边」。**输入已排好序时结果恰好正确**，所以潜伏了三个月；2026-11-18 一次批量重写（`001` 重跑）把 Laravel 里长度不是最长边的 452 个商品宽度写大，订单计费重随之虚高、**不报任何错**。迁移已从 `go2_products` 修回并重算未完成订单的指标，且内置 6 种排列的自检，排序不对迁移直接失败。改这段代码时保留 `v_mid` 与自检。
- **待复测标记（`remeasure_*`，迁移 `20261118180000`）**：Postage 弹窗或商品页上标「尺寸看起来不对、下次去仓库量」，Dashboard 告警计数并链到 `/products?remeasure=1`。**不拦任何订单**（用户决策）。`products_remeasure_clear` 在重量或长宽高**值真的变了**时清标记——按值比较而非 `UPDATE OF` 列表，因为表单保存会把四个值原样重写；它的名字排在 `products_normalize_fields` 之后，比较的是排序后的边，所以同三个数换个顺序输入不算修改。量了发现原值正确时用手动 Clear。
- **严禁移植 xpros 的零售价美化**：xpros 同名函数的模块 2 在写入时做 `CEIL(x+0.01) - 0.05`，与本项目的 `floor(x) + 0.95` **不是同一个规则**，且本项目已有规则 17 管理的双实现。加进来会变成三实现，并在用户保存时静默改掉刚输入的价格。

# 20. 运单号归一化（normalize_tracking_number）
- **不变量**：`public.orders` 上的 `orders_normalize_tracking_insert` / `_update` 两个触发器（迁移 `20260808210000`，函数由 `20260809100000` 修正）保证 `tracking_number` 存的是承运商 article ID，而不是条码枪扫出来的 GS1-128 全串。函数 `public.normalize_tracking_number(text)` 幂等，找不到规则时**原样返回**。详见 `docs/order-tracking-number.md`。
- **规则表按前缀而非 `shipping_method` 分支**：`33GLH`（在用）/ `33HKT`（已停用，留着只为修约 6,000 行历史）截 12 位，`TMP` / `RPP` 截 25 位，`99` 截 23 位，`030`（预付 Parcel Post，迁移 `20261118160000`）截 22 位。**新增承运商或换 eParcel charge account 时必须加对应分支**，否则新单的运单号会以 41～74 字符的原始条码串入库——承运商官网不认、订单页读不出，且**不报任何错**。严禁照抄 xpros 的 `S8P` / `33RCA` / `34HA9` / `34HAA` 常量，那是 xpros 自己的账号前缀，在本库 0 命中。
- **前缀用 `STRPOS` 在任意位置定位，只有 `99` 例外**：字母前缀（`33GLH` / `33HKT` / `TMP` / `RPP`）直接 `STRPOS` 找到就从该位置截，**不要求串里存在 GS1-128 信封**——这是 xpros 的原机制。初版（`20260808210000`）把「先找到 `01[0-9]{14}91` 信封」当成了入口条件，导致只抓到 AI(91) 之后那段的扫码（`33GLH003571701000930809`，前缀就在第 1 位）被**静默原样放行**，190 行受影响。`20260809100000` 已改回 `STRPOS`。**新增前缀时照此办理**。例外是纯数字前缀 MyPost 的 `99` 与预付 Parcel Post 的 `030`：它们不是独特 token，`STRPOS(x,'99')` 会在任何碰巧含 `99` 的号码中间乱截，所以这两族必须保留信封判断（`99` 另有锚定串首的兜底；`030` 还要求其后紧跟 AI(8008) 或串尾），**不可统一成 `STRPOS`**。
- **`004` 必须关掉它并内联调用（两半都不可删）**：这两个触发器是**行级**的，灌 203,315 行订单就是真触发 203,315 次，所以 `004` 第 2 段 `DISABLE` 它们、在 `SELECT` 里内联 `public.normalize_tracking_number(o.tracking_number)`、段尾再 `ENABLE`。只删 `DISABLE` 是慢；**只删内联调用则会静默导入 27,709 行原始扫码输出**。
- **列对列 diff 必须两侧都套函数**：`004` 诊断 7 与 `run-all.mjs` 的「orders — field-by-field against the source」比对 `tracking_number` 时，源侧要套上同一个函数，否则一次正确的导入会报出五位数 mismatch（与规则 15 里 `001` 的商品行是同一类陷阱）。
- **校验查幂等，不查「还有没有条码串」**：353 行因没有对应规则而合法保留信封，用 `~ '01[0-9]{14}91'` 断言为 0 会让检查永远失败。正确写法是 `tracking_number IS DISTINCT FROM public.normalize_tracking_number(tracking_number)` 计数为 0。


# 21. 客户地址标准化（standardize_customer_address）
- **不变量**：`public.customers` 上的 `customers_standardize_address` BEFORE INSERT/UPDATE 触发器（迁移 `20260809130000`，移植自 xpros 的 `fn_standardize_customer_address`）保证两件事：`country` 是 ISO 3166-1 alpha-2 代码（`Australia` → `AU`）；`state` 由 `postcode` + `city` 反查 `public.postcodes` 得出。参考表见迁移 `20260809110000`（postcodes，16,712 行）与 `20260809120000`（countries，7 行）。查不到时**一律原样不动**——这是它在脏数据上安全的前提（`country` 列里合法地存着电话号码和送货备注）。详见 `docs/customer-address-standardisation.md`。
- **`postcodes.postcode` 永远是 4 位，由 CHECK 强制**：xpros 源数据有 389 行丢了前导零（DARWIN 存成 `800`），而本库 `customers.postcode` 有 1,283 行是正确的 `0800` 形式。照搬源值会让这些客户**永远查不到 state 且不报错**。函数查询时对客户侧同样做 `lpad(...,4,'0')`。**新增邮编行必须补零**。
- **它覆盖已有的 `state`，不只是填空**：客户编辑表单提交全部字段，所以**手工填的 state 在保存时会被参考表覆盖**（只要 postcode + suburb 能解析）。`(postcode, locality)` 唯一，答案确定、不存在瞎猜。要让某个地址用与澳洲邮政矛盾的 state，只能改 `public.postcodes` 的行（维护入口 `/settings/postcodes`，侧边栏 Settings 组下）——手工编辑会被下一次保存悄悄撤销。与规则 19 的 `name` initcap 是同一类静默改写。改参考表**不回溯**：只在相关客户下次被写入时生效；删行不会被 FK 拦住，代价是该地区客户从此静默不再标准化。
- **`countries` 的维护入口是 `/settings/countries`，两个字段的规范化不对称**：`country_code` 由 zod 强制大写（镜像 `countries_code_format` CHECK），但 **`country_name` 只在输入框失焦时用 `titleCase()` 给建议、不强制**，用户可以改回去。**严禁把它改成 zod transform**——函数两侧都套 `lower()`（见上一条，大小写不影响匹配），而 naive initcap 会把 `Bosnia and Herzegovina` 写成 `Bosnia And Herzegovina`，强制就等于让正确拼写永远存不下去。这是规则 19 那类静默改写的反面：该管的（code）管死，不该管的（name）只建议。另外改 `country_code` **不回溯**——存量客户留着旧代码、新写入用新代码，同一个国家两个代码并存，正是这张表要消灭的分裂，页面上有确认框拦一道。
- **严禁用 `ILIKE` 匹配 locality / country_name**：xpros 原版写的是 `locality ILIKE TRIM(NEW.city)`，右侧是**模式**不是字面量，city 里含 `%` 或 `_` 会变通配符匹配、把别的郊区的 state 安到客户头上。当前库里 0 行含这两个字符，所以这个 bug 会潜伏很久。本项目用等值比较（且只有等值能走索引）。
- **参考数据修了 3 个源值，另有 3 行故意不修**：`2765 GABLES` 在 xpros 里标 VIC（Gables 是悉尼西北郊区，同邮编另外 10 行全是 NSW），照搬会把 10 个真实 NSW 客户搬去维州；`countries` 的 Japan 从 `JPN`、South Korea 从 `SKN` 改成 `JP` / `KR`。但 `3691 LAKE HUME VILLAGE` / `3707 BRINGENBRONG` / `4385 CAMP CREEK` 标 NSW 是**正确的**——边境小镇确实用邻州邮编。**「state 与本邮编多数派不一致」不构成错误证据**，严禁写脚本批量「修正」这类行。
- **`004` 必须关掉它并在段尾做集合式标准化（两半都不可删）**：这个触发器是**行级**的，灌 178,024 行客户就是真触发 17.8 万次，所以 `004` 第 1 段 `DISABLE` 它、段尾用两条集合式 `UPDATE` 做同样的事、再 `ENABLE`（同一事务内）。只删 `DISABLE` 是慢；**只删那两条 UPDATE 则是静默的**——76,363 个客户带着 `Australia` 入库、与 101,644 行的 `AU` 并存，之后按国家分组会把一个国家算成两个。诊断 11 与 `run-all.mjs` 的 `ADDRESS CHECK` 是唯一的事后检验。
- **列对列 diff 不能再比 `state` / `country`**：`004` 诊断 7 与 `run-all.mjs` 的 customers 地址检查已改为只比对街道行、`city`、`postcode`。继续比对被标准化的两列，会让一次正确的导入报出五位数 mismatch（与规则 15 的 `001` 商品行、规则 20 的运单号是同一类陷阱）。
- **校验查幂等，不查「是不是都成 ISO 代码了」**：`country` 列合法地存着非国家名的脏值，用「有多少行不是 ISO 代码」断言为 0 会让检查永远失败。正确写法是只 JOIN 参考表能解析的行，断言它们已在不动点上。
- **运费分区解析（`resolveZone`）与本函数必须同口径**：`src/lib/shipping/adapters/zone-resolver.ts` 用同一对 `(postcode, city)` 去查 `public.postcodes`，因此它的归一化必须与本函数逐字一致——`lpad(btrim(postcode), 4, '0')`（**Postgres 的 `lpad` 超长会截断，JS 侧的 `normalizePostcode` 已镜像这一点**）、`upper(btrim(city))`、等值而非 `ILIKE`。这是与规则 17（`charm_price` 双实现）同构的问题：两边漂移**不报错**，只会让同一个客户「地址标准化得出 state、运费查不到 zone」，而这种不一致极难从现象反推原因。改任意一侧时必须同步另一侧，并跑 `src/lib/shipping/__tests__/zone-resolver.test.ts`。

# 22. Supabase 的 GRANT 是装饰，RLS 才是闸门
- **默认全权**：Supabase 对 `public` 下**每张新表**预置 `ALTER DEFAULT PRIVILEGES`，给 `anon` / `authenticated` / `service_role` 全部权限（`pg_default_acl` 里是 `arwdDxtm`）。因此 `supabase/migrations/*` 里那些 `GRANT SELECT ON x TO authenticated` **只是在重述已经成立的事实**，删掉不会改变任何行为，加上也挡不住任何东西。
- **真正在挡的是 RLS**：开了 row level security 且只有 SELECT 策略的表就是只读的，哪怕 `authenticated` 手握 INSERT / UPDATE / DELETE。运费域那 6 张表在 `20260812100000` 之前正是这个状态（`postcode_carrier_zones` 至今仍是）——结论没错，但机制不是 `GRANT` 那行。**要让一张表只读，写策略；不要指望不写 GRANT。**
- **列级 GRANT 是叠加的，单独写没有意义**：`GRANT UPDATE (col)` 挡不住已经存在的表级 UPDATE。要真正把可写列收窄，必须**先 `REVOKE UPDATE ON t FROM authenticated` 再 `GRANT UPDATE (col) ...`**，顺序不可反（REVOKE 表级会连列级条目一起撤掉）。范例见迁移 `20260811110000`。
- **验证方式**：查 `information_schema` 看不出真实效果（列级与表级条目会同时存在）。唯一可靠的办法是用 `pg` 连 `DATABASE_URL`、`SET ROLE authenticated`，再逐条试 SELECT / UPDATE 各列 / INSERT / DELETE，看哪些真被拒。2026-08-22 就是这样才发现 `20260811100000` 的列级 GRANT 完全无效。
- **只写 SELECT 策略的表，应用是写不进去的——包括你以为在写的日志**：`order_logs`（迁移 `20260810140000`）建表时只给了 `authenticated` 一条 SELECT 策略，理由是"写它的是 service role 下的后台任务"。这个前提后来不成立了，于是 `/fulfillment/export-labels` 的每一次导出都在返回「the order log was not written」——而那条路径按规则 24 把日志失败降级成 warning，所以症状**只是一行提示，不是错误**，从 2026-08-10 到 2026-08-23 没人发现。迁移 `20260823120000` 补了 INSERT 策略（`WITH CHECK (user_id = auth.uid())`，不给 UPDATE / DELETE，审计表只能追加）。**给一张表加"某某场景下要写日志"的需求时，先确认那张表当前的角色写得进去**。
- **RLS 拒绝 UPDATE / DELETE 的方式是返回 0 行，不是报错**（只有 INSERT 会抛 `new row violates row-level security policy`；列级 GRANT 被踩则抛 `permission denied for table`）。因此**断言必须打在确实存在的行上**——拿一个不存在的 WHERE 去 DELETE 也是 0 行，「被拦住」和「没匹配到」长得一模一样，探测脚本极易写成永远通过。同理，Server Action 里的 update / delete 必须写 `.select("id").maybeSingle()`：拿不到行就返回 not found，否则一次被 RLS 拦下的写入会静默地 toast 成功。

# 23. 运费参考数据的可写面（/settings/shipping）
- **范围**：`carriers` / `carrier_services` / `carrier_zone_rates` / `carrier_dispatch_options` / `flat_rate_package_specs` / `shipping_settings` 六张表由 `/settings/shipping/*` 维护（迁移 `20260812100000` 开的写策略）。`postcode_carrier_zones` **是只读的**——它的 33,424 行由 `scripts/reference/export-carrier-zones.mjs` 生成，给它开写入面等于让手改被下次导出静默覆盖。详见 `docs/shipping-quote-engine.md` §0.7。
- **`carriers.code` 建后不可改，这是代码耦合键**：`src/lib/shipping/carrier-capabilities.ts` 的 `CARRIER_CAPABILITIES` 按它取重量与尺寸上限，`quoteStrategyFor` 还有一处 `=== 'aramex'`。改一个字母就让该承运商脱离自己的限制，**报价照出、只是数字变了，不报任何错**。迁移里用规则 22 的 `REVOKE UPDATE` + `GRANT UPDATE (name, is_active)` 收窄，UI 侧编辑态把该字段设为只读且不提交。新增这类「代码按值分支」的列时照此办理。
- **`carrier_services.service_type` 两侧必须同为小写**：`carrier_dispatch_options.service_type` 靠等值 JOIN 它，两张表各有一条 `= lower(...)` 的 CHECK。xpros 一侧存 `Standard`、另一侧存 `standard`，靠两处 `.toLowerCase()` 打补丁，第三个调用方没打、于是查不到任何档位——那是它成为死代码的唯一原因。本项目 UI 侧在失焦时小写化，调度选项那一栏是**闭合下拉**（只列该承运商真有的 service_type），不是自由文本。
- **`flat_rate_package_specs.maps_to_weight_kg` 必须精确等于某个 `carrier_services.max_weight`**：定额适配器就是用它去 `.eq("max_weight", spec.maps_to_weight_kg)` 定档的。对不上时只在报价行里写一句 `No standard tier at 5kg`，页面别处毫无提示——所以袋箱规格页会主动标出这类行。改任一侧的数值时必须核对另一侧。
- **`carrier_zone_rates` 的空行与 `$0` 不是一回事**：没有行 = 该档不服务这个分区、引擎跳过；`rate = 0` = 零元报价，**稳赢所有比价**。`carrier_zone_rates_has_pricing` 这个 CHECK 就是为拦住「两种计价方式都没填、于是按 0 出价」而存在的，zod 两侧都镜像了它。
- **改这些表不回溯**：`order_shipping_quotes` 存的是当天报出的价，不会因费率变动而重算——这是刻意的（报价是「当时收了多少」的记录）。页面上写明了这一点。

# 24. 出货标签与承运商导出（/fulfillment/export-labels）
- **范围**：三条产标签的路径由 `src/lib/fulfillment/*` + `src/lib/print/*` + `src/lib/aramex/consignment.ts` 支撑——自印 A6 PDF、MyPost 23 列 CSV、eParcel 25 列 CSV，外加 Aramex 的 API 下单（`submit-aramex-batch` Task）。队列一律是 `orders.status = 'processing'`，出完标签进 `labelled`。详见 `docs/fulfillment-labels.md`。
- **地址行必须过 `usableAddressLines()`，严禁直接拼 `address_line1..4`**：`customers.address_line3` 非空的 114,193 行里有 114,161 行是 `ebay:xxxx` 引用码而不是地址（99.97%）。xpros 的三条路径都无条件拼接，照搬就是**把 eBay 引用码印到快递面单上**，而且不报任何错。该函数按内容判断（`isReferenceCode`）而非整列丢弃，所以那 32 行真实的第三行地址仍然有效。新增任何一条产标签的路径时照此办理。
- **承运商映射表缺键必须抛 `UnmappableOrderError`，严禁 `?? 默认值`**：`mapPackagingType`（MyPost 包装代码）与 `mapChargeCode`（eParcel 计费代码）都是按 `shipping_method` 取值的表。xpros 分别兜底成 `OWN_PACKAGING` 与 `3D55`——前者把澳邮自有箱按自备包装下单并据此计价，后者把快递件按普邮 code 计费，**承运商照样受理，没有任何东西会暴露它**。两张表现在都是满的，键类型已收窄到各自的通道清单（`MYPOST_METHODS` / `EPARCEL_METHODS`），所以漏配是编译错误；运行时的抛错管的是通道之外的方法，不可改回兜底。
- **`carrier-groups.ts` 底部的穷尽性检查不可删**：`type Unrouted = Exclude<ShippingMethod, RoutedMethod>` 那一行保证每个 `shipping_method` 要么归入某个通道，要么进 `UNROUTED_METHODS` 并写明理由。xpros 把这些清单分散在各 action 里、彼此无关系，于是一个没被任何清单收录的 method 只是从页面上消失。加枚举值时会在这里编译失败并把值名打进错误信息——这是设计。
- **导出的副作用顺序：先构建文件、再改状态、最后写日志**。构建失败必须零副作用（映射失败在此中断）。改状态必须 `.select("id")` 读回**并比对行数**（规则 22：RLS 拒绝 UPDATE 是返回 0 行不是报错）。写日志失败**不**整体失败，改为附带 warning——此时状态已经改了，报「导出失败」是更糟的答案。
- **`shipping_settings.fallback_email` / `fallback_phone` 为空时导出必须停下**：这两个值会被印在**别人的**包裹上。默认是空字符串而不是某个真实地址，`requireFallbacks()` 在空值时返回指向 `/settings/shipping/constants` 的错误。严禁照抄 xpros 的 `admin@xhunter.com.au` / `+61431950696`——那是 xhunter 的联系方式。
- **Aramex 下单不是幂等操作**：`submit-aramex-batch` 的 `retry.maxAttempts` 必须是 1，循环必须**串行**（不是 `Promise.all`）。一次部分失败后重跑，已成功的订单因已变成 `labelled` 会掉出队列，但**在 Aramex 已接受、写库却失败的那一张会被重复下单**。所以 `submitConsignment()` 在写库失败时抛出的错误里必须带上 consignment id。运单号要写回 `orders.tracking_number`（xpros 漏了这步，事后无法把订单和运单对上）——`MS…` 与纯数字都经 `normalize_tracking_number` 安全，唯一的数字分支要求同时以 `99` 开头且长度 > 23（规则 20）。
- **Aramex 响应的字段是 `conId` 与 `items[].label`，不是 `consignmentId`**：xpros 写的 `response.data.consignmentId` 线上**不存在**，它拿到 id 后直接丢掉所以从不暴露；本项目照抄后，首次真实下单把字符串 `"undefined"` 写进了 `tracking_number`（2026-08-23，订单 205971）。`items[0].label`（如 `MS0020719756`）才是客户能查的号，`conId` 只是内部 id。**读不出来时一律写 null，严禁 `String(undefined)` 这类占位值**，订单进结果的 `untracked` 由人工补录——它已经交运，报成失败会诱发重复下单。
- **异步批次的完成状态靠轮询，不靠 realtime 订阅**：`useRealtimeRun` 在 2026-08-23 实测收不到一个正常 COMPLETED 的 run 的终态，页面 spinner 永不停止且四张卡片全被 `busy` 锁死。判定终态必须写成「**不在进行中集合里就是结束**」而不是「等于 COMPLETED 或落在手写的失败集合里」——后者漏了 `EXPIRED`（还带着 v4 不存在的 `INTERRUPTED`），漏一个状态就是一次永久卡死。另需硬超时与手动脱困入口，三者互不依赖。
- **`/api/print/shipping-label` 必须走请求自己的 Supabase 客户端**：xpros 的同名路由用 service role 直连且无鉴权，任何人猜到订单 id 就能读到客户地址。本项目要求会话且保留 RLS，另有单次 250 张上限。
- **下单用 `dominant_*`，报价用 `packed_*`**：报价适配器有意用悲观的装箱估算让价格偏高；下单该申报实际装进箱子的东西。两者不可互换。

# 25. Order Allocation（/fulfillment/allocation）
- **范围**：`pending` 订单发货前的两道关——地址与运费，由 `src/lib/queries/allocation.ts` + `src/lib/actions/allocation.ts` + `batch-postage-check` Task 支撑。**不做 backorder 检测**（用户决策），所以只有两个阶段、也就是一个 bit 的状态：`orders.address_verified_at`（迁移 `20260824100000`）。队列口径是 `status = 'pending' AND customers.country = 'AU'`，`address_verified_at` 为空进 Address 队列、非空进 Postage 队列，Approve 后进 `processing`（即 `/fulfillment/export-labels` 的队列）。详见 `docs/order-allocation.md`。
- **邮编必须补零，严禁照抄 xpros 的 `LTRIM(postcode,'0')`**：xpros 的参考表丢了前导零（DARWIN 存成 `800`），go2office 的有 CHECK 强制四位。去零会让整个北领地的地址**永远解析不到、永远堆在人工队列里，不报任何错**。`verify_pending_order_addresses()`、`standardize_customer_address`（规则 21）与 `zone-resolver.ts` 的 `normalizePostcode` 三处口径必须逐字一致——TS 侧**直接 import 复用 zone-resolver 的那一份，不许再镜像**。同理 locality 必须等值比较，`ILIKE` 会让 city 里的 `%` 变通配符。
- **批量地址检查是一条 SQL，不是后台任务**：xpros 逐单循环是因为它每单查一次参考表，而这件事是个 JOIN。`verify_pending_order_addresses()` 一条 `UPDATE … EXISTS` 搞定，队列多大都一次往返（与规则 21 的 `004` 同一取舍）。它是 **SECURITY INVOKER**，靠 `auth.uid()` 满足 `order_logs` 的 `WITH CHECK`；改成 DEFINER 会让审计行失去作者。
- **不自动批准任何订单**（用户决策）：xpros 有一套「报价 ≤ 客户已付就自动 Ready」的阈值规则，**不移植**。批量任务只报价，全部等人工。引擎写的 `is_selected` 只作为 `Engine pick` 徽章显示，**不落到 `orders.shipping_method`**；最便宜的另标 `Cheapest`（两者经常不是同一行）。唯一保留的过滤是 `filterFlatRateGroups`，属去冗余。
- **`postage_paid` 是我们付给承运商的，`postage_and_handling` 是客户付给我们的**。xpros 那两列叫 `postage_received` / `postage_paid`，命名恰好错位，照着改极易写反——写反只会让 gross profit 反向偏移，票面上看不出异常。
- **手工批准的方式列表必须收窄到 `MANUAL_APPROVAL_METHODS`**：`Direct_Freight` / `Click_and_Collect` 不属于任何标签通道，批到 `processing` 后会在 `/fulfillment/export-labels` 上永远不出现——订单就这么没了（规则 24 同一类）。单测锁住了这条。
- **引擎会把订单从队列里拿走**：`runQuoteEngine` 报不出价时自己把 `status` 改成 `issued`，订单当场脱离 `pending`。Task 必须单独统计 `escalatedCount` 并在页面单独提示，否则唯一可见的现象是「队列莫名短了几张」。
- **Address 表单不接受 `state` / `country` / `line3` / `line4`**：`state` 会被 `customers_standardize_address` 在保存瞬间重算（规则 21 的静默改写），`country` 改了就脱离 AU-only 队列，`line3` 有 114,161 行是 `ebay:xxxx` 引用码（规则 24）。
- **Places 选完不等于能解析**：Google 返回的 `locality` 未必在 `public.postcodes` 里，`city` 退到 `sublocality_level_1` / `administrative_area_level_2` 时尤其可疑。保存前要复查并对未解析的组合弹确认框，但**不拦住保存**。Maps key 与 xpros 共用，且**当前没有任何 referrer 限制**（2026-08-24 实测三种 referer 均 200）。

# 26. 发货（/fulfillment/dispatch）
- **范围**：`labelled` → `completed` 这一步，由数据库函数 `dispatch_order()`（迁移 `20261114150000`）加上 `src/lib/{fulfillment,queries,actions,validations}/dispatch.ts` 实现。xpros 的拣货和打包两步在这里合并成一步，**没有 `Pick` 中间状态，也不逐件扫商品条码**（用户决策）。详见 `docs/order-dispatch.md`。
- **扣库存、写拣货库位、写运单号、改状态、写日志必须留在同一个函数、同一个事务里**：严禁拆成 Server Action 里的多条语句。xpros 就是先 update 再 insert，会出现订单已发货但没有日志的情况。正因为日志在同一个事务里，这条路径**没有**规则 24 那种「日志写失败只给 warning」的分支，不要补上。
- **扣库存只能经过 `record_stock_movement`**，严禁直接 `UPDATE inventory_levels`。短缺要先在行锁下一次全部列出（`GO002`），不能靠非负约束报一条看不懂的 `23514`。库存不够时，发货页只提供修正入口（复用 `StockMovementDialog`），**严禁在发货流程里自动盘点去「凑够」数量**。
- **运单号先归一化再查重**：比较前必须先 `normalize_tracking_number()`（规则 20），否则扫出来的整串 GS1-128 条码永远查不到重复。重复运单号是 `GO001` 加确认框，不是直接拦死：Shopify 和 eBay 的单按决策不合并，但可能装在同一个包裹里发出。
- **`p_picks` 必须覆盖订单的每个 `order_items` 行、每行恰好一次**：明细行会被 `rebuild_order_items` 重建、换成新 id，对不上说明页面已过期，函数直接拒绝，严禁改成「按 SKU 猜着对上」。

# 27. 运单号回写 Shopify / eBay（platform_fulfillment_syncs）
- **范围**：`dispatch_order()` 在发货事务内为每个平台订单插一行 `platform_fulfillment_syncs`（`pending`）；`push-platform-fulfillment`（发货后立即触发）与 `sweep-platform-fulfillment`（每 15 分钟）两个 Task 在 service role 下推送并记录结果。详见 `docs/order-dispatch.md` §5。
- **待办行必须在发货事务里写，推送必须在事务外**：前者保证发了货就一定有待办（规则 26），后者保证平台慢或报错不会卡住发货或回滚库存。严禁把平台 API 调用挪进 `dispatch_order()` 或 `dispatchOrder` 的成功判定里。
- **承运商映射缺值必须抛错，严禁 `?? 默认值`**：`platform-carriers.ts` 的 `METHOD_CARRIER` 是覆盖整个 `shipping_method` 枚举的 `Record`，新增枚举值不配就编译失败。挂错承运商时两个平台都照收，买家点追踪链接查不到，**不报任何错**。Shopify 公司名区分大小写，必须逐字取自其官方列表。
- **`EBAY_CARRIER_CODE.aramex` 是 `FASTWAYCOURIERS`，不是 `ARAMEX`**：eBay 澳洲站的承运商列表（`GeteBayDetails` / `ShippingCarrierDetails`，SiteID 15）里没有 Aramex，只有它 2022 年更名前的 Fastway。全局枚举的 `ARAMEX` 不在澳洲站列表中。新增承运商时同样以该列表为准，查不到就留 `null`（会明确报错），严禁凭记忆补一个值。
- **发票号不是运单号——Letter 除外**：部分历史订单的运单号栏填的是发票号，`resolveShipment()` 把这种情况当作「只标记已发货」，严禁把它作为 tracking number 发给买家。**唯一例外是 `Letter`**（2026-11-25 用户决策）：平信没有面单可扫，发货页默认以发票号为运单号，回传时作为 Australia Post 的 tracking number 发出（`METHOD_CARRIER.Letter = 'australia_post'`，例外判断集中在 `src/lib/fulfillment/dispatch.ts` 的 `usesInvoiceAsTracking()`）。买家点追踪链接查不到，这是已接受的代价。严禁把这个例外扩大到其他方式（包括 `Register_Letter`，它有真实单号）。
- **推送前先读平台现状，这是可以重试的唯一前提**：`planShopifyFulfillment` / `planEbayFulfillment` 发现已有同一运单号就返回 `already`。正因为如此，这里的 `retry` 可以放宽、Retry 按钮可以反复点；**`submit-aramex-batch` 的 `maxAttempts: 1` 不因此放宽**（规则 24）。
- **两个 Task 共用 `platform-fulfillment` 队列（`concurrencyLimit: 1`）**：先读后写的检查只有在同一张单不被并发推送时才成立。严禁给其中一个改用别的队列。
- **`queuePlatformFulfillment` 不可放进 `"use server"` 文件**：它接收 `userId` 参数，`"use server"` 文件的每个导出都能从浏览器调用，放进去等于让任何人以他人名义写日志。
- **平台订单号只挂在 `order_transactions.order_id_ebay` 上，丢了就静默不回传**：`orders` 没有自己的平台订单号列，`dispatch_order()` 按明细行上不同的 `order_id_ebay` 各写一行待办。2026-11-18 有三张 Shopify 单被删掉原明细行、手动重加，新行没有这个号，于是**照常发货、一行待办都不写、不报任何错**。现在 `createOrderTransaction` 在同单只有一个平台订单号时自动继承（含 `sales_record_number`），`deleteOrderTransaction` 拒绝删除某个平台订单号的最后一行；发货页在 Shopify / eBay 单缺号时**只提示、不拦截**（用户决策）。新增任何写 `order_transactions` 的路径都必须照此保住这一列。
- **`authenticated` 对这张表只有 SELECT 和「只能插 pending 新行」的 INSERT 策略**：结果列只由 service role 写。Retry 是去触发 Task，不是去改行——不要为了 Retry 补 UPDATE 策略。

# 28. 手动建单（create_manual_order）
- **范围**：`/orders` 的 `New order` 先选/建客户，再调用 `create_manual_order()`（迁移 `20261118100000`）建一张空的 `pending` / `store` 单，商品行在订单页用现有 `Add line` 添加，之后走 Allocation → Export labels → Dispatch。详见 `docs/manual-order-create.md`。
- **发票号只有一份公式**：`public.format_invoice_number(bigint)`，`import_platform_order()` 与 `create_manual_order()` 都调用它。严禁在任何新的建单路径里再内联 `to_hex` 拼接，两份公式漂移会让不同来源的订单编号规则悄悄不一致。
- **空订单必须在 Allocation 批准时被拦下**：`requireItems()`（`src/lib/actions/allocation.ts`）在两条批准路径的任何写入之前执行。`dispatch_order()` 会照常发出没有商品的订单（只是不扣库存），所以这是面单花钱之前最后一道关，不可删除，新增批准路径时也要调用它。


# 29. SKU 别名（product_sku_aliases）
- **范围**：平台 listing 的 SKU 与本地不一致时，在本地登记别名（迁移 `20261206100000`），**不改 SKU**（2026-12-06 用户决策：`_` / `|` 变体约 1,500 个，两平台与本库同步改名风险过大）。`rebuild_order_items` 先按 SKU、未命中再按别名解析。详见 `docs/product-sku-aliases.md`。
- **别名与 SKU 永不重叠**：两个方向都由触发器抛 `GO004`。重叠不会报错，而是 SKU 优先、原本经别名解析的订单在下次重建时**静默换成另一个商品**。新增任何写 `products.sku` 的路径都要处理 `isSkuAliasConflict()`。
- **建别名只重连未发货订单**：`create_product_sku_alias()` 跳过 `completed` / `cancelled`——它们发货时没扣这一行的库存，事后补上 `product_id` 会伪造一笔出库。不要放宽。
- **TS 侧把 label 解析成商品必须走 `resolveSkuLabels()`**，与 SQL 同口径（SKU 优先、`upper(trim())`），否则同一行在明细里已解析、在上一层却显示未解析。

# 30. 商品变体关系（products.parent_product_id）
- **只按本地 SKU 推导，纯描述**（2026-12-06 用户决策）：`GB00001SF|BK` 的父款是 `GB00001SF`。库存、价格、套装、订单匹配、发货**都不读它**，父款照常持有库存和销售。与 Shopify 分组不一致是已知的（148 个多款式商品只对上 36 个），以后对齐 Shopify 时**新增列**，不要改这两列的含义。详见 `docs/product-variants.md`。
- **New Variant 的 SKU 是 `父款SKU|后缀`**（`createProductVariant`），建前必须同时查 `|` 与 `_` 两种写法——同一颜色出现两个商品会让库存与销量分散，唯一索引看不出来。
- **Sync to Variants 只能勾选同步，不可改成默认全量覆盖**：186 个子款的重量/尺寸、114 个的进货价与父款不同是合理的（不同尺码），364 个在售子款挂在已停售父款下。字段清单在 `src/lib/products/variant-sync.ts`，**严禁加入** name / sku / image_url / model / upc / ebay_title / variant_label。同步重量或尺寸会清掉子款的待复测标记（规则 19）。
- **一层、无套装**：由 `products_variant_guard` 触发器（`GO005`）强制。严禁在应用层「绕开」它去建两层关系——"一个父款加它的子款"是 Variants 页唯一能正确展示的形状。
