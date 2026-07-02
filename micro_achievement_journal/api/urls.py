from django.urls import path

from . import views


urlpatterns = [
    path('auth/wx-login', views.wx_login),
    path('users/me', views.current_user),
    path('users/me/profile', views.update_profile),
    path('home/overview', views.home_overview),
    path('home/calendar', views.home_calendar),
    path('task-templates', views.task_templates),
    path('user-tasks', views.user_tasks_collection),
    path('user-tasks/from-template', views.create_task_from_template),
    path('user-tasks/<int:task_id>', views.user_task_detail),
    path('user-tasks/<int:task_id>/archive', views.archive_user_task),
    path('records', views.records_collection),
    path('records/<int:record_id>', views.record_detail),
    path('diaries', views.diary_collection),
    path('diaries/<str:date_str>', views.diary_detail),
    path('reports', views.report_view),
    path('achievements', views.achievements_view),
    path('achievements/<int:achievement_id>', views.achievement_detail_view),
    path('sync/batch', views.sync_batch_view),
]
