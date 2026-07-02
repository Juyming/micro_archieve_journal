# 微成就手账前后端交互文档

## 1. 文档目的

本文档根据《微成就手账》开题报告要求，以及当前项目的页面结构和数据库设计，整理前端与 Django 后端之间的接口交互约定，主要包含：

- 前端请求路径
- 请求方法
- 请求参数
- 后端返回数据格式

本文档适合作为：

- 微信小程序前端调用接口的依据
- Django REST API 设计草案
- 联调阶段接口验收标准

## 2. 基础约定

### 2.1 接口基础路径

建议统一使用：

```text
/api/v1
```

示例：

```text
/api/v1/auth/wx-login
/api/v1/home/overview
/api/v1/records
```

### 2.2 请求头

除登录接口外，其他接口建议统一携带：

```http
Content-Type: application/json
Authorization: Bearer <token>
```

### 2.3 通用成功返回格式

```json
{
  "code": 0,
  "message": "ok",
  "data": {}
}
```

### 2.4 通用失败返回格式

```json
{
  "code": 4001,
  "message": "参数错误",
  "errors": {
    "field_name": [
      "This field is required."
    ]
  }
}
```

### 2.5 时间与日期格式

- 日期：`YYYY-MM-DD`
- 时间：`YYYY-MM-DD HH:mm:ss`
- 时间戳字段统一由后端返回格式化字符串或 ISO 8601 字符串

### 2.6 分页格式

列表接口建议统一采用：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "count": 100,
    "next": "/api/v1/records?page=2",
    "previous": null,
    "results": []
  }
}
```

## 3. 鉴权与用户模块

### 3.1 微信登录

用于小程序首次登录，前端通过 `wx.login()` 获取 `code` 后发送给后端。

- 路径：`POST /api/v1/auth/wx-login`

请求参数：

```json
{
  "code": "wx_login_code",
  "nickname": "小芽",
  "avatar_url": "https://example.com/avatar.png"
}
```

返回示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "token": "jwt_token_here",
    "user": {
      "id": 1,
      "wechat_openid": "openid_xxx",
      "nickname": "小芽",
      "avatar_url": "https://example.com/avatar.png",
      "status": "active"
    },
    "profile": {
      "tagline": "把微小坚持整理成看得见的成长",
      "focus_line": "今天先把一件小事做完",
      "sync_enabled": true,
      "timezone": "Asia/Shanghai"
    }
  }
}
```

### 3.2 获取当前用户信息

- 路径：`GET /api/v1/users/me`

返回示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": 1,
    "nickname": "小芽",
    "avatar_url": "https://example.com/avatar.png",
    "status": "active",
    "profile": {
      "tagline": "把微小坚持整理成看得见的成长",
      "focus_line": "今天先把一件小事做完",
      "sync_enabled": true,
      "timezone": "Asia/Shanghai"
    }
  }
}
```

### 3.3 更新个人资料

- 路径：`PUT /api/v1/users/me/profile`

请求参数：

```json
{
  "nickname": "小芽",
  "tagline": "把微小坚持整理成看得见的成长",
  "focus_line": "今天先把一件小事做完",
  "sync_enabled": true,
  "timezone": "Asia/Shanghai"
}
```

返回示例：

```json
{
  "code": 0,
  "message": "profile updated",
  "data": {
    "id": 1,
    "nickname": "小芽",
    "profile": {
      "tagline": "把微小坚持整理成看得见的成长",
      "focus_line": "今天先把一件小事做完",
      "sync_enabled": true,
      "timezone": "Asia/Shanghai"
    }
  }
}
```

## 4. 首页模块

首页需要展示：

- 今日微任务概览
- 今日积分
- 连续打卡天数
- 本周足迹
- 最近日记
- 快捷入口

### 4.1 获取首页总览

- 路径：`GET /api/v1/home/overview`

请求参数：

- `date`：可选，查询指定日期首页数据，格式 `YYYY-MM-DD`

示例：

```text
GET /api/v1/home/overview?date=2026-05-09
```

返回示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "date": "2026-05-09",
    "today_score": 28,
    "streak_days": 4,
    "task_count": 5,
    "completed_count": 2,
    "today_tasks": [
      {
        "user_task_id": 11,
        "title": "喝一杯水",
        "subtitle": "慢慢喝满今天的 3 杯水",
        "scope": "micro",
        "level": "L1",
        "icon": "💧",
        "target_value": 3,
        "actual_value": 2,
        "unit": "杯",
        "status": "partial",
        "completion_rate": 0.6667,
        "button_text": "继续打卡"
      }
    ],
    "week_track": [
      {
        "date": "2026-05-05",
        "weekday": "一",
        "done_count": 3,
        "has_diary": false
      },
      {
        "date": "2026-05-09",
        "weekday": "五",
        "done_count": 2,
        "has_diary": true
      }
    ],
    "latest_diary": {
      "entry_date": "2026-05-09",
      "content": "今天虽然只推进了一点点，但状态在往前走。"
    },
    "quick_links": [
      {
        "name": "checkin",
        "path": "/pages/checkin/index"
      },
      {
        "name": "goal",
        "path": "/pages/checkin/index?tab=goal"
      },
      {
        "name": "footprint",
        "path": "/pages/footprint/index"
      }
    ]
  }
}
```

### 4.2 获取日历足迹明细

- 路径：`GET /api/v1/home/calendar`

请求参数：

- `month`：必填，格式 `YYYY-MM`
- `selected_date`：可选，格式 `YYYY-MM-DD`

示例：

```text
GET /api/v1/home/calendar?month=2026-05&selected_date=2026-05-09
```

返回示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "month": "2026-05",
    "days": [
      {
        "date": "2026-05-09",
        "day": 9,
        "current_month": true,
        "has_record": true,
        "has_diary": true,
        "done_count": 2
      }
    ],
    "selected_date": "2026-05-09",
    "selected_records": [
      {
        "record_id": 101,
        "task_title": "学习时长",
        "scope": "goal",
        "status": "partial",
        "actual_value": 30,
        "target_value": 60,
        "unit": "分钟",
        "note": "下午先推进了一半"
      }
    ],
    "selected_diary": {
      "entry_date": "2026-05-09",
      "content": "今天虽然只推进了一点点，但状态在往前走。"
    }
  }
}
```

## 5. 任务模板模块

用于新增微任务和目标记录时读取模板库。

### 5.1 获取系统任务模板

- 路径：`GET /api/v1/task-templates`

请求参数：

- `scope`：可选，`micro` 或 `goal`
- `is_default`：可选，`true` / `false`

示例：

```text
GET /api/v1/task-templates?scope=micro
```

返回示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": [
    {
      "id": 1,
      "template_code": "water_daily",
      "scope": "micro",
      "title": "喝一杯水",
      "subtitle": "慢慢喝满今天的 3 杯水",
      "category": "健康",
      "level": {
        "code": "L1",
        "name": "轻量激活",
        "base_score": 5
      },
      "unit": "杯",
      "target_value": 3,
      "suggested_target": 3,
      "quick_mode": "increment",
      "quick_step": 1,
      "evidence_key": "hydration",
      "icon": "💧",
      "accent_color": "#7ec8ff",
      "is_default": true
    }
  ]
}
```

## 6. 用户任务模块

用户任务对应数据库中的 `user_tasks`，用于“我的任务列表”“添加任务”“查看当前任务”。

### 6.1 获取用户任务列表

- 路径：`GET /api/v1/user-tasks`

请求参数：

- `scope`：可选，`micro` 或 `goal`
- `archived`：可选，默认 `false`

示例：

```text
GET /api/v1/user-tasks?scope=goal
```

返回示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": [
    {
      "id": 11,
      "template_id": 1,
      "source_type": "default",
      "scope": "micro",
      "title": "喝一杯水",
      "subtitle": "慢慢喝满今天的 3 杯水",
      "category": "健康",
      "level": "L1",
      "unit": "杯",
      "target_value": 3,
      "quick_mode": "increment",
      "quick_step": 1,
      "icon": "💧",
      "show_on_home": true,
      "display_order": 1,
      "is_archived": false
    }
  ]
}
```

### 6.2 从模板添加任务

- 路径：`POST /api/v1/user-tasks/from-template`

请求参数：

```json
{
  "template_id": 1,
  "title": "喝一杯水",
  "subtitle": "慢慢喝满今天的 3 杯水",
  "category": "健康",
  "level_code": "L1",
  "unit": "杯",
  "target_value": 3,
  "quick_mode": "increment",
  "quick_step": 1,
  "show_on_home": true
}
```

返回示例：

```json
{
  "code": 0,
  "message": "task created",
  "data": {
    "id": 11,
    "scope": "micro",
    "source_type": "library",
    "title": "喝一杯水"
  }
}
```

### 6.3 新建自定义任务

- 路径：`POST /api/v1/user-tasks`

请求参数：

```json
{
  "scope": "goal",
  "title": "背单词",
  "subtitle": "今天先背 20 个",
  "category": "学习",
  "level_code": "L2",
  "unit": "个",
  "target_value": 20,
  "quick_mode": "increment",
  "quick_step": 5,
  "evidence_key": "custom",
  "icon": "📝",
  "show_on_home": false
}
```

返回示例：

```json
{
  "code": 0,
  "message": "task created",
  "data": {
    "id": 25,
    "scope": "goal",
    "source_type": "custom",
    "title": "背单词"
  }
}
```

### 6.4 更新用户任务

- 路径：`PUT /api/v1/user-tasks/{task_id}`

请求参数：

```json
{
  "title": "喝够 4 杯水",
  "target_value": 4,
  "quick_step": 1,
  "display_order": 2,
  "show_on_home": true
}
```

返回示例：

```json
{
  "code": 0,
  "message": "task updated",
  "data": {
    "id": 11,
    "title": "喝够 4 杯水",
    "target_value": 4
  }
}
```

### 6.5 归档用户任务

- 路径：`PATCH /api/v1/user-tasks/{task_id}/archive`

请求参数：

```json
{
  "is_archived": true
}
```

返回示例：

```json
{
  "code": 0,
  "message": "task archived",
  "data": {
    "id": 11,
    "is_archived": true
  }
}
```

## 7. 打卡与目标记录模块

这是核心模块，对应开题报告中的：

- 微任务打卡
- 目标记录
- 难度等级
- 积分计算
- 依据型反馈

### 7.1 提交打卡/目标记录

- 路径：`POST /api/v1/records`

请求参数：

```json
{
  "user_task_id": 11,
  "event_date": "2026-05-09",
  "actual_value": 2,
  "target_value": 3,
  "status": "partial",
  "note": "上午先完成两杯",
  "source_client": "wx-miniapp"
}
```

说明：

- `status` 可传 `done`、`partial`、`missed`
- 如果前端不传 `completion_rate`，建议由后端根据 `actual_value / target_value` 自动计算
- 后端需要同步计算分数和反馈

返回示例：

```json
{
  "code": 0,
  "message": "record saved",
  "data": {
    "record": {
      "id": 101,
      "user_task_id": 11,
      "event_date": "2026-05-09",
      "status": "partial",
      "completion_rate": 0.6667,
      "actual_value": 2,
      "target_value": 3,
      "unit": "杯",
      "level_code": "L1",
      "note": "上午先完成两杯"
    },
    "score": {
      "base_score": 5,
      "completion_rate": 0.6667,
      "streak_bonus": 0,
      "recovery_bonus": 0,
      "total_score": 3.3,
      "streak_count": 0,
      "is_recovery": false
    },
    "feedback": {
      "title": "本次获得 3.3 分",
      "body": "你推进了“喝一杯水”，这一步已经被认真记下来了。稳定补水通常比一次性大量饮水更容易坚持，也更温和。请结合自身情况调整。",
      "short": "你推进了“喝一杯水”。稳定补水通常比一次性大量饮水更容易坚持。"
    }
  }
}
```

### 7.2 更新单条记录

- 路径：`PUT /api/v1/records/{record_id}`

请求参数：

```json
{
  "actual_value": 3,
  "status": "done",
  "note": "晚上补齐了"
}
```

返回示例：

```json
{
  "code": 0,
  "message": "record updated",
  "data": {
    "record_id": 101,
    "status": "done",
    "total_score": 5
  }
}
```

### 7.3 删除单条记录

- 路径：`DELETE /api/v1/records/{record_id}`

返回示例：

```json
{
  "code": 0,
  "message": "record deleted",
  "data": {
    "record_id": 101
  }
}
```

### 7.4 获取某日记录列表

- 路径：`GET /api/v1/records`

请求参数：

- `date`：必填，`YYYY-MM-DD`
- `scope`：可选，`micro` 或 `goal`

示例：

```text
GET /api/v1/records?date=2026-05-09
```

返回示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": [
    {
      "record_id": 101,
      "task_title": "喝一杯水",
      "scope": "micro",
      "status": "partial",
      "actual_value": 2,
      "target_value": 3,
      "unit": "杯",
      "total_score": 3.3,
      "feedback_short": "你推进了“喝一杯水”。稳定补水通常比一次性大量饮水更容易坚持。",
      "note": "上午先完成两杯",
      "created_at": "2026-05-09 10:21:00"
    }
  ]
}
```

## 8. 日记模块

### 8.1 获取指定日期日记

- 路径：`GET /api/v1/diaries/{date}`

示例：

```text
GET /api/v1/diaries/2026-05-09
```

返回示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": 9,
    "entry_date": "2026-05-09",
    "content": "今天虽然只推进了一点点，但状态在往前走。",
    "mood_tag": null,
    "updated_at": "2026-05-09 20:26:00"
  }
}
```

### 8.2 新增或更新日记

- 路径：`POST /api/v1/diaries`

请求参数：

```json
{
  "entry_date": "2026-05-09",
  "content": "今天虽然只推进了一点点，但状态在往前走。",
  "mood_tag": "平静"
}
```

返回示例：

```json
{
  "code": 0,
  "message": "diary saved",
  "data": {
    "id": 9,
    "entry_date": "2026-05-09",
    "content": "今天虽然只推进了一点点，但状态在往前走。",
    "mood_tag": "平静"
  }
}
```

### 8.3 删除日记

- 路径：`DELETE /api/v1/diaries/{date}`

返回示例：

```json
{
  "code": 0,
  "message": "diary deleted",
  "data": {
    "entry_date": "2026-05-09"
  }
}
```

## 9. 报告模块

开题报告要求支持日报、周报、月报。数据库中也预留了年报快照，可作为后续扩展。

### 9.1 获取成长报告

- 路径：`GET /api/v1/reports`

请求参数：

- `period_type`：必填，`day`、`week`、`month`
- `date`：可选，默认今天；用于定位某天所在周/月

示例：

```text
GET /api/v1/reports?period_type=week&date=2026-05-09
```

返回示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "period_type": "week",
    "period_start": "2026-05-04",
    "period_end": "2026-05-10",
    "title": "本周成长报告",
    "summary_text": "你正在把那些微小但真实的努力，慢慢变成稳定的力量。",
    "completed_count": 12,
    "active_days": 5,
    "total_score": 86.5,
    "overview_cards": [
      {
        "task_title": "喝一杯水",
        "count": 5,
        "icon": "💧"
      },
      {
        "task_title": "学习时长",
        "count": 3,
        "icon": "📚"
      }
    ],
    "highlights": [
      {
        "label": "最长连续",
        "value": "4 天"
      },
      {
        "label": "回归次数",
        "value": "1 次"
      }
    ],
    "trend": [
      {
        "date": "2026-05-04",
        "score": 12
      },
      {
        "date": "2026-05-05",
        "score": 18
      }
    ]
  }
}
```

## 10. 成就模块

### 10.1 获取成就列表

- 路径：`GET /api/v1/achievements`

请求参数：

- `filter`：可选，`all`、`unlocked`、`ongoing`

示例：

```text
GET /api/v1/achievements?filter=all
```

返回示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "stats": {
      "unlocked": 2,
      "ongoing": 3
    },
    "results": [
      {
        "id": 1,
        "achievement_code": "welcome",
        "title": "微光初现",
        "description": "完成第 1 条记录",
        "icon": "🌟",
        "theme": "gold",
        "metric_type": "records",
        "target_value": 1,
        "progress_value": 1,
        "progress_percent": 1,
        "is_unlocked": true,
        "unlocked_at": "2026-05-01 09:10:00"
      }
    ]
  }
}
```

### 10.2 获取单个成就详情

- 路径：`GET /api/v1/achievements/{achievement_id}`

返回示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": 2,
    "achievement_code": "hydration_week",
    "title": "滋润自己一周",
    "description": "连续 7 天完成饮水任务",
    "task_template_code": "water_daily",
    "target_value": 7,
    "progress_value": 4,
    "progress_percent": 0.5714,
    "is_unlocked": false
  }
}
```

## 11. 同步模块

开题报告强调“本地优先、云端补充”，因此建议保留同步接口。

### 11.1 主动同步本地待上传数据

- 路径：`POST /api/v1/sync/batch`

请求参数：

```json
{
  "records": [
    {
      "local_id": "evt_001",
      "user_task_id": 11,
      "event_date": "2026-05-09",
      "actual_value": 2,
      "target_value": 3,
      "status": "partial",
      "note": "上午先完成两杯"
    }
  ],
  "diaries": [
    {
      "local_id": "diary_001",
      "entry_date": "2026-05-09",
      "content": "今天虽然只推进了一点点，但状态在往前走。"
    }
  ]
}
```

返回示例：

```json
{
  "code": 0,
  "message": "sync success",
  "data": {
    "record_mappings": [
      {
        "local_id": "evt_001",
        "server_id": 101
      }
    ],
    "diary_mappings": [
      {
        "local_id": "diary_001",
        "server_id": 9
      }
    ]
  }
}
```

## 12. 页面与接口对应关系

### 12.1 首页 `pages/home`

- `GET /api/v1/home/overview`
- `GET /api/v1/home/calendar`
- `GET /api/v1/diaries/{date}`
- `POST /api/v1/diaries`

### 12.2 打卡页 `pages/checkin`

- `GET /api/v1/user-tasks?scope=micro`
- `GET /api/v1/user-tasks?scope=goal`
- `GET /api/v1/task-templates?scope=micro`
- `GET /api/v1/task-templates?scope=goal`
- `POST /api/v1/user-tasks/from-template`
- `POST /api/v1/user-tasks`
- `PUT /api/v1/user-tasks/{task_id}`
- `POST /api/v1/records`
- `PUT /api/v1/records/{record_id}`
- `DELETE /api/v1/records/{record_id}`
- `GET /api/v1/records?date=YYYY-MM-DD`

### 12.3 足迹页 `pages/footprint`

- `GET /api/v1/reports?period_type=day`
- `GET /api/v1/reports?period_type=week`
- `GET /api/v1/reports?period_type=month`
- `GET /api/v1/achievements`
- `GET /api/v1/achievements/{achievement_id}`

### 12.4 我的页 `pages/profile`

- `GET /api/v1/users/me`
- `PUT /api/v1/users/me/profile`
- `GET /api/v1/user-tasks`
- `POST /api/v1/sync/batch`

## 13. Django 后端建议

建议后端按以下 app 拆分：

- `apps.users`
- `apps.tasks`
- `apps.records`
- `apps.diaries`
- `apps.reports`
- `apps.achievements`
- `apps.sync`

建议技术选型：

- Django 4.x
- Django REST Framework
- MySQL 8.x
- JWT 鉴权

## 14. 说明

- 本文档是“接口设计稿”，适合在后端开发前先统一前后端约定。
- 当前文档优先满足开题报告中的核心功能：微任务、目标记录、积分反馈、日报/周报/月报、成就、个人中心、同步。
- 如果后续你要我继续做，我可以直接下一步帮你生成：
  - Django `urls.py`
  - Django REST Framework `serializers.py`
  - Django `views.py` / `viewsets.py`
  - 对应的 `models.py`
