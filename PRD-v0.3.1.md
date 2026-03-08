# 伊莫拉星球 v0.3.1 修复与优化需求文档

> 版本：v0.3.1-hotfix  
> 日期：2026-03-08  
> 状态：待确认

---

## 一、需求背景

v0.3 基础架构已完成，但实际使用中发现以下问题：
1. 首页缺少内容导航，登录后直接进入空白聊天页
2. AI 大管家名称固定为"伊莫拉"，不可自定义
3. 角色创建逻辑混乱，创建后未载入设定，对话使用默认回复
4. 角色创建流程繁琐，用户需手动填写所有字段
5. 在大管家界面召唤角色的功能未真正打通

---

## 二、需求详情

### 需求 1：首页改版——Dashboard 模式

**现状**：登录后直接进入空白 ChatScreen，用户不知道干什么。

**目标**：登录后进入「首页 Dashboard」，展示三大板块。

**具体方案**：

新增 `HomeScreen` 作为默认首页（替代 Chat 作为 Drawer 第一项）：

| 板块 | 内容 | 交互 |
|------|------|------|
| 🤖 AI 大管家 | 显示大管家自定义名称 + 头像 + 最近一条对话摘要 + 在线状态 | 点击进入大管家聊天 |
| 🎭 我的角色 | 横向滚动卡片列表，展示已创建角色（头像+名字），末尾有"+"按钮 | 点击角色进入该角色详情/对话；点击"+"创建新角色 |
| 📖 我的剧本 | 纵向列表，展示已导入的剧本/角色卡，末尾有"导入"按钮 | 点击进入剧本详情；点击"导入"触发导入流程 |

**Sidebar 联动**：
- 第一项改为「首页」(🏠)
- 第二项「聊天」改为显示大管家自定义名称（如「小莫」），icon 用 ✦
- 其余不变

---

### 需求 2：AI 大管家名称可自定义

**现状**：大管家名字硬编码为"伊莫拉"，Sidebar 和 ChatScreen 标题固定。

**目标**：用户可给大管家起名，名称保存在后端，全局生效。

**具体方案**：

**后端**：
- `HostSoulConfig` 新增 `hostName` 字段（String, 默认"伊莫拉"）
- `GET /api/settings/host-soul` 返回 `{ soulText, hostName }`
- `PUT /api/settings/host-soul` 接受 `{ soulText?, hostName? }`

**前端**：
- SettingsScreen「主对象性格设置」区域新增「名称」输入框，位于 soul 文本框上方
- ChatScreen header：无角色时显示大管家名称（而非固定"伊莫拉"）
- Sidebar：「聊天」导航项的 label 动态读取大管家名称
- HomeScreen 大管家卡片：显示自定义名称

**默认值**：新用户未设置时，名称默认为"伊莫拉"。

---

### 需求 3：修复角色创建→对话的完整链路

**现状**：
- 创建角色后，点击角色进入聊天，但对话并未加载角色设定
- AI 使用默认回复（Host 模式），而不是按角色的性格/场景/开场白回应
- `activeCharacter` 只存在前端 store，后端 `conversation.activeCharacterId` 未被正确设置

**目标**：用户创建角色 → 点击角色 → 自动创建对话并绑定角色 → 角色按自身设定回复。

**具体方案**：

**前端**：
- CharacterListScreen：点击角色卡 → 调用 `POST /api/conversations` 创建对话（传 characterId） → 然后调用 `POST /api/conversations/:id/summon` 绑定角色 → 跳转 ChatScreen
- ChatScreen：首条消息优先展示角色的 `firstMessage`（开场白）
- 如果角色有 `firstMessage`，进入对话时前端发送一个特殊请求获取开场白，而非等用户先说话

**后端**：
- `createConversation`：当传入 `characterId` 时，自动设置 `activeCharacterId = characterId`
- `invokeCharacterAgent`：确保从 DB 加载角色的 `description`、`personality`、`scenario` 作为 system prompt
- `character-agent.ts`：构建 system prompt 时，将角色的完整设定（description + personality + scenario）拼入，而非使用通用模板

**关键验证点**：
- 创建角色 A（设定为"傲娇女仆"）→ 点击 A 进入对话 → A 的开场白出现 → 用户说"你好" → A 按傲娇女仆的风格回复（而非默认 Host 回复）

---

### 需求 4：角色创建——AI 自动补全

**现状**：用户需手动填写 名称、描述、性格、场景、开场白 五个字段，门槛高。

**目标**：用户只需输入角色名称，AI 自动生成其余所有设定，用户可修改。

**具体方案**：

**前端 CharacterCreateScreen 改造**：
1. 第一步：仅显示「角色名称」输入框 + 「AI 自动生成」按钮
2. 用户输入名称后，点击按钮 → 调用 `POST /api/characters/auto-complete`
3. 返回 AI 生成的 description、personality、scenario、firstMessage
4. 自动填入各字段，用户可逐项修改
5. 确认后点「创建」提交

**后端新增接口**：
```
POST /api/characters/auto-complete
Body: { name: string }
Response: {
  description: string,
  personality: string,
  scenario: string,
  firstMessage: string
}
```

**AI prompt 设计**：
- 根据名字推断角色类型（中文名→可能是古风/现代/动漫角色，英文名→可能是西方角色）
- 生成 200-400 字的 description（外貌+身份+背景）
- 生成 100-200 字的 personality（性格+说话风格+行为模式）
- 生成 50-100 字的 scenario（场景设定）
- 生成 50-150 字的 firstMessage（符合角色设定的开场白）

**交互细节**：
- AI 生成过程中显示 loading + "AI 正在构思角色设定..."
- 生成完成后，各字段高亮提示"AI 已生成，可修改"
- 如果用户先手动填了某些字段再点生成，AI 应参考已填内容（将已有字段传给 API）

---

### 需求 5：大管家界面召唤角色——功能打通

**现状**：
- 后端 `engine.ts` 有 summon 逻辑（通过自然语言解析意图）
- 前端 ChatScreen 有 `handleSummonCharacter` 但使用 Alert 弹窗选角色
- `socketService.summonCharacter()` 方法存在但可能未与后端 ws handler 联通
- 整体流程未 E2E 打通

**目标**：用户在大管家聊天中，可以通过自然语言或按钮召唤/解散角色。

**具体方案**：

**方式一：自然语言召唤（已有后端逻辑，需验证打通）**
- 用户对大管家说"叫桃桃来" → orchestrator 解析 summon_character intent → 绑定角色 → 角色发送首条消息
- 用户说"让她走吧" / "退下" → 解析 dismiss_character intent → 解绑角色 → 回到 Host 模式
- 前端需处理返回的 `characterResponse` + `narratorComment`，正确渲染

**方式二：UI 按钮召唤（补充方案）**
- ChatScreen 输入栏左侧增加「召唤角色」按钮（🎭 图标）
- 点击弹出底部 Sheet（而非 Alert），展示角色列表（带头像和名字）
- 选择角色后调用 `POST /api/conversations/:id/summon`
- 已有角色在场时，按钮变为「解散角色」(❌)，点击调用 dismiss

**旁白显示方案：内嵌 + 浮动头像双模式**

**模式 A：内嵌式旁白（消息流内）**
- 大管家旁白作为消息内嵌在对话流中，样式区别于普通消息：
  - 居中显示，不靠左也不靠右
  - 小字号 + 斜体 + 低透明度文字色
  - 上下各有细分隔线（类似小说旁白段落）
  - 左侧紫色竖条装饰
  - 可带大管家名字前缀
- 持久化在消息记录中，可回看

**模式 B：右下角浮动头像 + 气泡（角色对话时激活）**
- 当用户在跟角色聊天时，右下角常驻一个大管家小头像（圆形，紫色背景 + ✦）
- 有新旁白时，头像上出现红点/呼吸动画提示
- 点击头像 → 弹出浮动气泡（深色半透明背景，圆角，类似图片中的效果）
  - 显示大管家最新一条评论
  - 气泡可上下滑动查看历史评论
  - 点击气泡外部或再次点击头像收起
- 没有角色在场时（纯 Host 模式），浮动头像隐藏

**两种模式关系**：旁白同时存在于消息流（内嵌）和浮动气泡中，内嵌是持久记录，浮动气泡是快捷查看入口

**前端状态同步**：
- 召唤成功后：header 标题变为「大管家名 · 角色名」
- chatStore 更新 `activeCharacterId` / `activeCharacterName`
- 消息渲染：角色消息用 CharacterMessage 组件（金色调），Host 消息用 HostMessage（紫色调），旁白用新的 NarratorInline 组件

**后端验证**：
- ws handler 的 `summon_character` / `dismiss_character` 事件需正确处理
- HTTP 回退路径 `POST /api/conversations/:id/summon` 和 `/dismiss` 需工作正常

---

## 三、优先级排序

| 优先级 | 需求 | 理由 |
|--------|------|------|
| P0 | 需求 3：角色对话链路修复 | 核心功能不可用，阻塞一切 |
| P0 | 需求 5：召唤角色打通 | v0.3 核心设计，未实现等于白做 |
| P1 | 需求 4：AI 自动补全 | 大幅降低使用门槛 |
| P1 | 需求 2：大管家名称自定义 | 用户个性化基础 |
| P2 | 需求 1：首页 Dashboard | 体验优化，不阻塞功能 |

---

## 四、修改建议（我的看法）

1. **需求 3 和 5 应该一起做**——它们本质是同一条链路（角色绑定→角色回复），分开做会有重复工作

2. **需求 4 的 AI 自动补全可以更智能**——建议支持传入额外 hint（如"古风"/"现代"/"游戏"），让生成更精准。也可以考虑"一键重新生成"按钮

3. **需求 1 的 Dashboard 建议简化**——v0.3.1 先做一个轻量版（大管家入口 + 角色列表 + 剧本入口），不要太复杂，后面迭代优化

4. **建议新增**：角色编辑功能。现在只能创建不能改，AI 自动生成后如果效果不好，用户只能删了重建

---

## 五、任务分配方案（待确认后执行）

- **Codex（后端）**：需求 2 后端 + 需求 3 后端 + 需求 4 API + 需求 5 后端验证
- **Claude Code（前端）**：需求 1 HomeScreen + 需求 2 前端 + 需求 3 前端 + 需求 4 前端 + 需求 5 前端

---

*等你确认或修改后，我立即下发任务。*
