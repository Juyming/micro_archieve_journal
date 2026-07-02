# micro_achievement_journal backend

这是 `micro_archieve_journal` 的 Django 后端目录。

它负责提供以下能力：

- 微信登录接口
- 用户资料接口
- 任务模板与用户任务接口
- 每日打卡记录接口
- 日记接口
- 成长报表接口
- 成就系统接口

## 快速启动

```powershell
cd micro_achievement_journal
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python manage.py migrate
python manage.py runserver 0.0.0.0:8000
```

更完整的项目说明、前端联调方式、MySQL 与微信开发者工具的安装说明，请查看仓库根目录的 [README.md](../README.md)。
