# micro_archieve_journal

微成就手账，一个由 **Django 后端** 和 **微信小程序前端** 组成的轻量级成长记录项目。

项目围绕“把微小但真实的进步记录下来”这个目标展开，提供任务管理、每日打卡、日记记录、成长报表、成就系统，以及适合微信小程序联调的接口层。

## 项目组成

- `micro_achievement_journal/`
  Django 后端，负责登录、用户资料、任务、记录、日记、报表、成就等 API。
- `wx_small_code_micro_archieve_journal/`
  微信小程序前端。
- `database/mysql_schema.sql`
  MySQL 初始化脚本。
- `docs/API_INTERACTION_SPEC.md`
  前后端接口约定说明。
- `start_django_dev.ps1`
  Windows 下快速启动 Django 开发服务。
- `start_https_tunnel.ps1`
  为微信真机调试生成 HTTPS 隧道。

## 主要功能

### 1. 微信登录与用户资料

- 支持小程序端通过 `wx.login` 调用后端登录接口。
- 后端基于微信 `code -> openid` 建立用户身份。
- 支持获取当前用户资料、修改昵称、同步开关和个性化信息。
- 开发环境下支持本地测试登录兜底，方便没有正式微信配置时联调。

### 2. 任务中心

- 内置默认微任务与目标任务模板。
- 支持从模板创建任务。
- 支持创建自定义任务。
- 支持修改、归档、删除任务。
- 支持区分 `micro` 与 `goal` 两类任务。

### 3. 每日打卡与反馈

- 支持按任务提交每日记录。
- 支持增量式打卡和一次完成式打卡。
- 自动计算完成率、基础积分、连续奖励、回归奖励和总分。
- 每次记录后生成反馈文案，便于前端直接展示。

### 4. 日记与首页概览

- 支持按日期写日记、查看日记、删除日记。
- 首页返回今日任务概览、连续天数、本周足迹、最近日记等信息。
- 支持按月查看日历记录和对应的打卡/日记数据。

### 5. 成长报告与成就系统

- 支持日 / 周 / 月 / 年四类成长报表。
- 返回趋势图、亮点信息、完成统计等数据。
- 支持成就定义、用户成就进度、解锁状态与详情查询。

## 技术栈

### 后端

- Python 3.12+
- Django 6.0.5
- PyMySQL
- python-dotenv
- SQLite / MySQL 8.x

### 前端

- 微信小程序原生开发
- 自定义请求封装与 API 层

## 目录结构

```text
micro_archieve_journal/
├─ micro_achievement_journal/              # Django backend
│  ├─ api/
│  ├─ micro_achievement_journal/
│  ├─ manage.py
│  ├─ requirements.txt
│  └─ .env.example
├─ wx_small_code_micro_archieve_journal/   # WeChat mini program
├─ database/
│  └─ mysql_schema.sql
├─ docs/
│  └─ API_INTERACTION_SPEC.md
├─ start_django_dev.ps1
├─ start_https_tunnel.ps1
├─ stop_https_tunnel.ps1
└─ README.md
```

## 快速开始

### 方案 A：只启动后端，最快跑通

适合先验证接口、数据库、后端逻辑。

#### 1. 克隆仓库

```bash
git clone https://github.com/Juyming/micro_archieve_journal.git
cd micro_archieve_journal
```

#### 2. 进入后端目录并创建虚拟环境

Windows PowerShell:

```powershell
cd .\micro_achievement_journal
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
```

macOS / Linux:

```bash
cd micro_achievement_journal
python3.12 -m venv .venv
source .venv/bin/activate
```

#### 3. 安装依赖

```bash
pip install -r requirements.txt
```

#### 4. 复制环境变量文件

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

macOS / Linux:

```bash
cp .env.example .env
```

#### 5. 选择数据库

本项目支持两种本地开发方式：

##### 方式 1：SQLite，最省事

把 `.env` 修改为：

```env
DJANGO_SECRET_KEY=replace-with-a-long-random-secret
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost
DJANGO_CSRF_TRUSTED_ORIGINS=

DB_ENGINE=django.db.backends.sqlite3
DB_NAME=db.sqlite3

WECHAT_APP_ID=
WECHAT_APP_SECRET=
WECHAT_JSCODE2SESSION_URL=https://api.weixin.qq.com/sns/jscode2session
WECHAT_REQUEST_TIMEOUT=5

AUTH_TOKEN_VERSION=2
ALLOW_DEV_LOGIN=True
DEV_LOGIN_OPENID=dev-local-user
DEV_LOGIN_NICKNAME=Local Test User
```

说明：
- 这是本地开发最推荐的方式。
- 不需要额外安装 MySQL。
- 在 `DEBUG=True` 且 `ALLOW_DEV_LOGIN=True` 时，可以不填微信正式密钥，直接走开发测试登录兜底。

##### 方式 2：MySQL，更接近生产环境

先创建数据库：

```sql
CREATE DATABASE micro_achievement_ledger CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

或者直接导入：

```bash
mysql -u root -p < database/mysql_schema.sql
```

然后将 `.env` 中数据库相关项改为：

```env
DB_ENGINE=django.db.backends.mysql
DB_NAME=micro_achievement_ledger
DB_USER=root
DB_PASSWORD=your-db-password
DB_HOST=127.0.0.1
DB_PORT=3306
```

#### 6. 执行迁移

```bash
python manage.py migrate
```

#### 7. 启动开发服务

```bash
python manage.py runserver 0.0.0.0:8000
```

启动后访问：

- `http://127.0.0.1:8000/admin/`
- API 前缀：`http://127.0.0.1:8000/api/v1/`

#### 8. 可选：创建管理员

```bash
python manage.py createsuperuser
```

#### 9. 运行检查与测试

```bash
python manage.py check
python manage.py test api.tests
```

## 小程序联调

### 1. 打开微信开发者工具

导入目录：

```text
wx_small_code_micro_archieve_journal
```

### 2. 默认本地 API 地址

当前前端默认请求：

```text
http://127.0.0.1:8000/api/v1
```

如果你要改成其他地址：

- 修改 `wx_small_code_micro_archieve_journal/utils/config.js`
- 或者使用 `utils/local-dev-config.js` 覆盖本地地址

### 3. 游客模式与开发登录说明

如果你在微信开发者工具中使用游客模式：

- `wx.login` 返回的是模拟结果。
- 当前项目已提供开发环境登录兜底。
- 只要后端 `.env` 中开启 `ALLOW_DEV_LOGIN=True`，就可以不依赖真实微信配置完成本地联调。

### 4. 真机调试 HTTPS

微信真机调试通常需要 HTTPS 域名。项目提供了基于 `cloudflared` 的临时隧道脚本。

先启动 Django：

```powershell
cd E:\micro_arrchieve_journal_new
.\start_django_dev.ps1
```

再启动 HTTPS 隧道：

```powershell
cd E:\micro_arrchieve_journal_new
.\start_https_tunnel.ps1
```

脚本会把生成的 HTTPS 地址写入：

```text
wx_small_code_micro_archieve_journal/utils/local-dev-config.js
```

停止隧道：

```powershell
.\stop_https_tunnel.ps1
```

## 核心 API 一览

所有接口挂载在：

```text
/api/v1/
```

### 登录与用户

- `POST /api/v1/auth/wx-login`
- `GET /api/v1/users/me`
- `PUT /api/v1/users/me/profile`

### 首页与日历

- `GET /api/v1/home/overview`
- `GET /api/v1/home/calendar`

### 任务

- `GET /api/v1/task-templates`
- `GET /api/v1/user-tasks`
- `POST /api/v1/user-tasks`
- `POST /api/v1/user-tasks/from-template`
- `PUT /api/v1/user-tasks/<task_id>`
- `DELETE /api/v1/user-tasks/<task_id>`
- `PATCH /api/v1/user-tasks/<task_id>/archive`

### 记录与日记

- `GET /api/v1/records`
- `POST /api/v1/records`
- `PUT /api/v1/records/<record_id>`
- `DELETE /api/v1/records/<record_id>`
- `POST /api/v1/diaries`
- `GET /api/v1/diaries/<date>`
- `DELETE /api/v1/diaries/<date>`

### 报表与成就

- `GET /api/v1/reports`
- `GET /api/v1/achievements`
- `GET /api/v1/achievements/<achievement_id>`
- `POST /api/v1/sync/batch`

## 面向其他开发者的安装建议

如果你只是想快速体验：

- 用 `SQLite`
- 启动 Django
- 用浏览器或 Postman 直接调接口

如果你想联调小程序：

- 用 `SQLite + ALLOW_DEV_LOGIN=True`
- 打开微信开发者工具
- 使用本机 `127.0.0.1:8000`

如果你想接近正式环境：

- 用 `MySQL`
- 填写真实 `WECHAT_APP_ID` / `WECHAT_APP_SECRET`
- 配置合法请求域名与 HTTPS

## 生产部署建议

推荐标准部署方式：

- Python venv
- Gunicorn
- Nginx
- MySQL 8.x
- HTTPS

生产环境至少需要完成以下配置：

- `DJANGO_DEBUG=False`
- 设置安全的 `DJANGO_SECRET_KEY`
- 配置 `DJANGO_ALLOWED_HOSTS`
- 配置 `DJANGO_CSRF_TRUSTED_ORIGINS`
- 配置真实数据库连接
- 配置真实微信小程序凭证
- 关闭 `ALLOW_DEV_LOGIN`

## 不建议上传到仓库的内容

- `.env`
- `.venv/`
- `db.sqlite3`
- 日志文件
- 本地 IDE 配置
- 微信开发者工具生成的私有配置文件
- 任何真实的数据库密码、微信密钥、隧道地址

## 已知说明

- 当前仓库同时包含后端与微信小程序，默认优先面向开发调试与课程/作品演示场景。
- 后端默认提供开发友好的本地登录兜底，但上线前必须关闭。
- `docs/API_INTERACTION_SPEC.md` 和 `database/mysql_schema.sql` 中部分历史说明可能早于当前代码，请以实际代码实现为准。
