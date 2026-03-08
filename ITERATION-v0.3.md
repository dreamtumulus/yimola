# Yimola v0.3 — 逻辑重构需求（确认版）

## 系统名称
伊莫拉星球 — 一个由AI驱动的情绪陪伴智能体

## 一、聊天模块（核心）

### 1.1 基本交互
- 用户打开 App → 进入聊天界面 → 面对"主对象"（Host Bot）
- 主对象是唯一的主要对话伙伴
- 通过自然语言指挥一切操作

### 1.2 角色召唤后的对话逻辑
- 召唤角色后，用户的每条消息只发给**角色**回复
- 主对象自动生成旁白评论（独立区域展示）
- 用户想跟主对象说话，可以说"我跟你说"或@主对象，临时切回
- **v0.3 限制单角色**，同一时间只能召唤一个角色

### 1.3 消息显示
- **用户消息**：右侧气泡
- **主对象消息**：左侧气泡，带星形头像，紫色调
- **角色消息**：左侧气泡，带角色名+彩色头像
- **主对象旁白**：聊天区域顶部或底部的半透明悬浮条，不占消息流位置，自动淡出（toast风格）

### 1.4 角色上下文
- 角色被召唤时，只带入召唤后的对话记录
- 角色的 personality/scenario/firstMessage 作为 system prompt

### 1.5 对话持久化
- 关闭 App 重新打开，对话继续
- 已召唤的角色仍然在场（activeCharacterId 存数据库）

### 1.6 主对象性格（soul.md）
- 用户可在设置页编辑主对象的性格描述
- 修改后立即生效
- 默认性格：温暖、有趣、关心用户、会主动聊天

### 1.7 主对象主动聊天（简单版）
- 后端定时任务，通过 WebSocket 推送
- 用户可设置：开关、频率（低/中/高）、安静时段
- v0.3 仅当用户在线时主动聊天

## 二、角色模块
- 保持现有 CRUD 不变，暂不改动

## 三、剧本模块
- SillyTavern 角色卡导入放在"剧本"栏目
- 导入角色卡 → 创建 Scenario，角色自动关联
- 剧本页增加"导入角色卡"按钮
- 剧本启动 = 创建特殊对话

## 四、前端改动
- 系统名称改为"伊莫拉星球"，副标题"一个由AI驱动的情绪陪伴智能体"
- 登录页 Logo 文字更新
- 聊天页去掉 QuickActions，输入框始终可用
- 旁白用悬浮条/toast，不占消息流
- 聊天头部：无角色→"伊莫拉"；有角色→"伊莫拉 · 王语嫣"
- 设置页增加：编辑主对象性格、主动聊天设置
- 剧本页增加导入角色卡按钮
- 删除 QuickActions 组件

## 五、后端改动
- Prisma: Conversation 加 activeCharacterId (String?, 单角色)
- API: POST /conversations/:id/summon, /dismiss
- API: GET/PUT /settings/host-soul
- API: GET/PUT /settings/proactive-chat
- 聊天引擎: 有角色时消息发给角色，主对象生成旁白
- 旁白: role='narrator' 独立消息
- 定时任务: 主动聊天调度（简单版）

## 技术约束
- AI 客户端: Anthropic Messages API (ai-client.ts)
- API URL: https://node-hk.sssaicode.com/api/v1/messages
- Model: claude-opus-4-6
- 认证: x-api-key + anthropic-version: 2023-06-01
- 前端 API: http://localhost:3001
