# 拾页图书馆 · 图书管理系统

一个已上线的图书借阅系统。同一个站点包含两个端：

- **读者端**：馆藏检索、在线借阅与归还、读者账户。
- **馆务台**：图书管理、借阅管理、读者管理、统计分析，仅馆员账号可进入。

## 在线地址

<https://shiyue-library-wons32g0w5u.qoder.website>

## 技术栈

- 前端：Vite + React 19 + TypeScript + Tailwind CSS 4 + Zustand
- 账号与数据：Supabase Postgres + RPC
- 安全：密码哈希、数据库会话令牌、固定窗口限流、RLS + security definer RPC
- 界面：纸墨底色、墨绿主色与朱印标识；信息优先，动效克制并尊重 `prefers-reduced-motion`
- 馆藏专题：GSAP + Lenis 按需加载的滚动叙事页

## 账号体系

- **读者注册**：使用姓名、学号、电话和密码注册，登录名即学号；注册后立即可借阅。
- **馆员开户**：馆员可在「读者管理」中新增读者并设置初始密码，也可为已有读者开通账号。
- **重置密码**：馆员可为读者重置密码；密码修改后，该读者其他设备的会话会失效。
- **读者自助**：可修改姓名/电话、修改密码、退出登录。
- **权限**：`/admin/*` 仅馆员可访问；未登录访问借阅/账户页会回到登录页；读者进入馆务台会看到权限提示。
- **按账号进入界面**：登录后系统根据账号角色自动进入读者端或馆务台，不提供手动切换入口；馆员账号不会进入读者端。
- **初始馆员**：由 `supabase/setup.sql` 创建，用户名 `admin`；运行种子前先将其中的 `CHANGE_ME_ADMIN_PASSWORD` 替换为强密码，**首次登录后请立即在馆务台修改**。

会话令牌有效期为 7 天；明文密码不会入库，数据库只保存密码哈希。业务表启用 RLS 且撤销 anon 表权限，浏览器只通过受控 RPC 访问。

## 功能清单

### 读者端

- 首页：馆藏检索、今日服务信息、馆藏专题入口、可借馆藏、分类索引、借阅规则。
- 到期提醒：首页与「我的借阅」标出 7 天内到期的图书，按应还日期排序。
- 馆藏专题：`/reader/story` 滚动叙事页，三本馆藏分镜、遮罩开合、动效开关与减少动效模式。
- 年度阅读报告：`/reader/report` 按年份统计真实借阅次数、分类、月度节奏、年度书单和当前在借，不推断阅读时长或完成度。
- 馆藏目录：按书名 / 作者 / ISBN 检索，分类与「仅看可借」筛选，筛选状态同步到 URL。
- 图书详情：馆藏与可借数量、内容简介、同类馆藏；登录后借阅，借期 30 天。
- 我的借阅：借阅中 / 已归还 / 逾期三栏，逾期标红；支持在线归还。
- 我的账户：读者证、借阅统计、借阅规则、数据说明、修改资料、修改密码、退出登录。
- 未登录只能浏览与搜索，借阅操作会引导登录。

### 馆务台

- 图书管理：新增 / 编辑 / 删除、搜索、分类与状态筛选、上架 / 下架、馆藏数量维护。
- 借阅管理：借出登记、归还登记、逾期清单置顶、筛选与搜索。
- 读者管理：新增读者与账号、开通账号、重置密码、删除读者（有未归还图书时不可删）。
- 统计分析：馆藏总量、当前在借、逾期未还、注册读者；热门借阅 Top 5 与分类馆藏分布。
- 馆员账号：刷新数据、修改自己的密码、退出登录、返回前台网站。

### 业务规则

- 每位读者同时最多借阅 **5 本**，借期 **30 天**。
- 逾期 = 借阅中且今天超过应还日期，自动标红并置顶。
- 可借数为 0、已达上限、重复借阅时不能借书。
- 有未归还借阅的图书 / 读者不能删除。

## 数据模型

| 模型 | 主要字段 |
| --- | --- |
| `Book` | `title`、`author`、`isbn`、`category`、`publisher`、`totalCopies`、`availableCopies`、`coverColor`、`summary`、`active` |
| `Reader` | `name`、`studentId`、`phone` |
| `Account` | `username`（学号/馆员名）、`role`（reader/admin）、`readerId`、密码哈希 |
| `Loan` | `readerId`、`bookId`、`borrowDate`、`dueDate`、`returnDate`、`status` |
| `Session` | 会话令牌摘要、账号 ID、过期/撤销时间 |

Supabase 表：`lib_readers`、`lib_accounts`、`lib_sessions`、`lib_auth_attempts`、`lib_books`、`lib_loans`。

## 初始数据

- **30 本图书**：文学、计算机、历史、艺术、科学、哲学各 5 本，含 1 本已下架、1 本已借完。
- **6 位读者**：含完整联系方式与借阅记录，读者可自行注册账号，或由馆员开通。
- **20 条借阅记录**：12 条借阅中（含 3 条逾期）、8 条已归还，日期随当前日期滚动。

## 使用路径

### 读者端

1. 打开 `/reader` 浏览馆藏，或直接检索。
2. 注册读者证后登录；已有读者档案的，可请馆员开通账号。
3. 打开图书详情借阅，在「我的借阅」中归还。
4. 「我的账户」可修改资料、修改密码、退出登录。

### 馆务台

1. 使用馆员账号登录，系统会自动进入馆务台。
2. 「图书管理」维护馆藏；「借阅管理」登记借出/归还；「读者管理」新增读者并开户/重置密码。
3. 「统计分析」查看指标与热门借阅。
4. 左侧栏底部可刷新数据、修改馆员密码、退出或返回前台。

## 本地运行

要求 Node.js `^22.13.0 || >=24.0.0`。

```bash
npm ci
npm run dev
npm run build
npm run preview
```

Supabase 项目地址与 publishable key 配置在 `src/lib/supabase.ts`，无需额外的本地后端；账号接口是 Supabase RPC。

## Supabase 初始化

`supabase/` 内保存了数据库初始化 SQL：

- `setup.sql`：可读的完整版本（表、函数、权限、种子）。
- `setup_tables.sql`：表结构与 RLS。
- `setup_functions_ascii.sql`：鉴权与业务 RPC（使用 Unicode 转义，兼容 SQL Editor 编码）。
- `seed_ascii.sql`：初始数据与馆员账号。

当前线上项目已按顺序执行这些脚本。若需要重建一个新项目，建议在 Supabase SQL Editor 中依次运行：`setup_tables.sql` → `setup_functions_ascii.sql` → `seed_ascii.sql`。`setup_schema.sql` 保留用于结构对照，不参与当前执行顺序。脚本可重复执行，种子使用冲突忽略，不会覆盖已修改的数据；**不要对生产库重复执行种子**，先在独立测试库验证。

首次部署前，请把 `setup.sql` / `seed_ascii.sql` 中的 `CHANGE_ME_ADMIN_PASSWORD` 替换成你自己的强密码，不要直接使用占位符或公开密码。

## 项目结构

```
src/
  types.ts                  数据模型（图书、读者、账号、借阅）
  lib/supabase.ts           Supabase RPC 客户端与会话令牌
  lib/library.ts            日期、逾期、借期等规则
  store/library.ts          Zustand 状态与异步操作
  components/Brand.tsx      朱印标识与馆名
  pages/auth/               登录、注册
  pages/reader/             读者端页面
  pages/admin/              馆务台页面
  components/AuthGuards.tsx 读者/馆员路由守卫与登录后去向
  pages/reader/ReaderReport.tsx 年度阅读报告
supabase/                   数据库初始化与种子 SQL
docs/                       微信小程序上线计划
miniprogram/                微信小程序开屏原型与浏览器预览
scripts/                    构建检查与隔离浏览器回归脚本
```

小程序原型：直接打开 `miniprogram/preview/index.html` 查看开屏动效；接入微信开发者工具的方式与后续计划见 `miniprogram/README.md` 和 `docs/wechat-mini-program-plan.md`。

## 验证

生产构建：

```bash
npm run build
```

隔离浏览器回归（不会请求 Supabase 或生产接口，需要本机 Chrome 与 `puppeteer-core` 测试夹具）：

```bash
BROWSER_HARNESS="C:/path/to/puppeteer-harness" CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" node scripts/check-reader-home.mjs
BROWSER_HARNESS="C:/path/to/puppeteer-harness" CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" node scripts/check-refresh.mjs
```

脚本覆盖读者搜索与借阅、到期提醒、年度报告、馆员借还、刷新失败反馈和角色路由；所有外部请求会由测试夹具拦截。

## 部署

前端为纯静态构建（`dist/`），部署在 Qoder Sites；账号与借阅数据保存在 Supabase。浏览与搜索无需登录，注册/借阅/馆务台依赖云端 RPC。History 路由在 Qoder Sites 发布时启用 SPA 回退。

## 安全说明

- 馆员初始密码只用于首次上线，请在馆务台立即修改；不要在公开渠道传播。
- 站点开放读者注册；如需正式运营，建议增加邮箱验证、找回密码、审计和更严格的风控。
- 会话令牌保存在当前浏览器；修改密码会让其他设备的旧会话失效。
