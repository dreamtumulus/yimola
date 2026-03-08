# Yimola - AI Chat & Companion System

## 项目概述
基于 OpenClaw 编排的 AI 聊天陪伴系统，集成 SillyTavern 角色卡生态。
用户通过手机 APP（iOS/Android）与 AI 角色互动，主机器人作为主持人/指挥官。

## 技术栈

### Backend
- **Runtime**: Node.js + TypeScript
- **Framework**: Fastify（高性能 REST API）
- **WebSocket**: Socket.io（实时聊天）
- **Database**: SQLite（开发阶段）→ PostgreSQL（生产）
- **ORM**: Prisma
- **Auth**: JWT + bcrypt
- **AI Orchestration**: OpenClaw SDK

### Mobile App (跨平台)
- **Framework**: React Native + Expo
- **UI Library**: React Native Paper（Material Design）
- **Navigation**: React Navigation（侧边抽屉 + 标签页）
- **State**: Zustand
- **Theme**: 紫色调自定义主题
- **WebSocket Client**: Socket.io-client

### AI 层
- **Orchestrator**: OpenClaw main agent（主持人角色）
- **Sub-agents**: OpenClaw sub-agents（角色扮演）
- **Character Cards**: SillyTavern V2 格式兼容（PNG metadata + JSON）
- **World Info**: Lorebook 解析与注入

## 核心架构

```
┌─────────────────────────────────────────────────┐
│                  Mobile App                      │
│  ┌──────────┐  ┌──────────────────────────────┐ │
│  │ 侧边菜单  │  │      主聊天界面              │ │
│  │ - 角色列表 │  │  主机器人（主持人/指挥官）     │ │
│  │ - 剧本演绎 │  │  ↕ 子Agent对话转发           │ │
│  │ - 设置    │  │  ↕ 角色卡游戏                │ │
│  └──────────┘  └──────────────────────────────┘ │
└─────────────────┬───────────────────────────────┘
                  │ WebSocket + REST
                  ▼
┌─────────────────────────────────────────────────┐
│              Backend API Server                  │
│  ┌────────┐ ┌─────────┐ ┌───────────────────┐  │
│  │ Auth   │ │ Chat    │ │ Character Card    │  │
│  │ Module │ │ Engine  │ │ Parser (ST V2)    │  │
│  └────────┘ └────┬────┘ └───────────────────┘  │
│                  │                               │
│           ┌──────▼──────┐                        │
│           │  OpenClaw   │                        │
│           │ Integration │                        │
│           └──────┬──────┘                        │
│                  │                               │
│     ┌────────────┼────────────┐                  │
│     ▼            ▼            ▼                  │
│  ┌──────┐  ┌──────────┐  ┌──────────┐          │
│  │ Main │  │ Sub-Agent│  │ Sub-Agent│          │
│  │ Host │  │ 王语嫣   │  │ 段誉     │          │
│  └──────┘  └──────────┘  └──────────┘          │
└─────────────────────────────────────────────────┘
```

## 目录结构

```
yimola/
├── packages/
│   ├── server/              # Backend API
│   │   ├── src/
│   │   │   ├── auth/        # 注册登录
│   │   │   ├── chat/        # 聊天引擎
│   │   │   ├── agents/      # OpenClaw agent 管理
│   │   │   ├── characters/  # 角色卡解析 (SillyTavern)
│   │   │   ├── scenarios/   # 剧本演绎
│   │   │   ├── db/          # Prisma schema & migrations
│   │   │   └── ws/          # WebSocket handlers
│   │   ├── prisma/
│   │   │   └── schema.prisma
│   │   └── package.json
│   │
│   └── mobile/              # React Native App
│       ├── src/
│       │   ├── screens/     # 页面
│       │   ├── components/  # UI 组件
│       │   ├── navigation/  # 导航配置
│       │   ├── theme/       # 紫色主题
│       │   ├── stores/      # Zustand stores
│       │   ├── services/    # API & WebSocket
│       │   └── types/       # TypeScript types
│       ├── app.json
│       └── package.json
│
├── .clawdbot/               # Agent swarm 管理
│   ├── active-tasks.json
│   └── check-agents.ps1
├── ARCHITECTURE.md
└── package.json             # Monorepo root
```

## 数据模型

### Users
- id, email, password_hash, display_name, avatar, created_at

### Characters (角色)
- id, user_id, name, description, personality, scenario
- first_message, avatar, card_data (SillyTavern JSON)
- world_info (lorebook), is_builtin

### Conversations
- id, user_id, character_id, title, created_at, updated_at

### Messages
- id, conversation_id, role (user/assistant/system/narrator)
- content, character_name, created_at

### Scenarios (剧本)
- id, user_id, title, description, characters[], world_info
- status (active/paused/completed)

## 主机器人行为规范

主机器人 = 主持人 + 指挥官，不是普通聊天机器人。

### 核心能力：
1. **角色创建**: 用户说"我想要一个王语嫣"→ 搜索信息 → 引导用户补充细节 → 创建子Agent
2. **角色调用**: 用户说"让王语嫣出来"→ 激活子Agent → 转发对话 → 添加主持人评论
3. **剧本主持**: 导入角色卡 → 解析世界书 → 按剧本推进 → 描述场景 → 协调角色
4. **上下文管理**: 记住所有角色关系、剧情进展、用户偏好

### 消息格式：
- 主机器人：直接说话
- 转发子Agent：「主人，王语嫣说："语嫣在这里了。"」
- 旁白/评论：「（我觉得她有点害羞呢）」

## API 端点

### Auth
- POST /api/auth/register
- POST /api/auth/login
- GET /api/auth/me

### Characters
- GET /api/characters
- POST /api/characters
- POST /api/characters/import (SillyTavern card)
- PUT /api/characters/:id
- DELETE /api/characters/:id

### Chat
- WebSocket /ws (实时聊天)
- GET /api/conversations
- GET /api/conversations/:id/messages

### Scenarios
- GET /api/scenarios
- POST /api/scenarios
- POST /api/scenarios/:id/start
- POST /api/scenarios/:id/action
