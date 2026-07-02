from django.db import models


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class AppUser(TimeStampedModel):
    STATUS_CHOICES = [
        ('active', 'active'),
        ('inactive', 'inactive'),
        ('blocked', 'blocked'),
    ]

    wechat_openid = models.CharField(max_length=64, unique=True)
    wechat_unionid = models.CharField(max_length=64, null=True, blank=True, unique=True)
    username = models.CharField(max_length=64, null=True, blank=True)
    nickname = models.CharField(max_length=64, null=True, blank=True)
    avatar_url = models.CharField(max_length=255, null=True, blank=True)
    phone = models.CharField(max_length=32, null=True, blank=True)
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default='active')
    last_login_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'users'


class UserProfile(TimeStampedModel):
    user = models.OneToOneField(AppUser, on_delete=models.CASCADE, related_name='profile')
    tagline = models.CharField(max_length=255, null=True, blank=True)
    focus_line = models.CharField(max_length=255, null=True, blank=True)
    sync_enabled = models.BooleanField(default=True)
    timezone = models.CharField(max_length=64, default='Asia/Shanghai')
    preferences_json = models.JSONField(null=True, blank=True)

    class Meta:
        db_table = 'user_profiles'


class TaskLevel(TimeStampedModel):
    code = models.CharField(max_length=8, unique=True)
    name = models.CharField(max_length=64)
    base_score = models.DecimalField(max_digits=10, decimal_places=2)
    tone = models.CharField(max_length=32, null=True, blank=True)
    description = models.CharField(max_length=255, null=True, blank=True)
    sort_order = models.IntegerField(default=0)

    class Meta:
        db_table = 'task_levels'
        ordering = ['sort_order', 'id']


class EvidenceTemplate(TimeStampedModel):
    evidence_key = models.CharField(max_length=64, unique=True)
    title = models.CharField(max_length=128, null=True, blank=True)
    explain_text = models.TextField()
    reminder_text = models.TextField(null=True, blank=True)
    source_name = models.CharField(max_length=255, null=True, blank=True)
    source_url = models.CharField(max_length=500, null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'evidence_templates'


class TaskTemplate(TimeStampedModel):
    SCOPE_CHOICES = [('micro', 'micro'), ('goal', 'goal')]
    QUICK_MODE_CHOICES = [('increment', 'increment'), ('complete', 'complete')]

    template_code = models.CharField(max_length=64, unique=True)
    scope = models.CharField(max_length=16, choices=SCOPE_CHOICES)
    title = models.CharField(max_length=128)
    subtitle = models.CharField(max_length=255, null=True, blank=True)
    category = models.CharField(max_length=64, null=True, blank=True)
    level = models.ForeignKey(TaskLevel, on_delete=models.RESTRICT, related_name='templates')
    unit = models.CharField(max_length=32)
    target_value = models.DecimalField(max_digits=10, decimal_places=2)
    suggested_target = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    quick_mode = models.CharField(max_length=16, choices=QUICK_MODE_CHOICES, default='increment')
    quick_step = models.DecimalField(max_digits=10, decimal_places=2, default=1)
    evidence_template = models.ForeignKey(
        EvidenceTemplate,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='task_templates',
    )
    icon = models.CharField(max_length=32, null=True, blank=True)
    accent_color = models.CharField(max_length=32, null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    is_default = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    sort_order = models.IntegerField(default=0)

    class Meta:
        db_table = 'task_templates'
        ordering = ['sort_order', 'id']


class UserTask(TimeStampedModel):
    SOURCE_CHOICES = [('default', 'default'), ('library', 'library'), ('custom', 'custom')]
    SCOPE_CHOICES = [('micro', 'micro'), ('goal', 'goal')]
    QUICK_MODE_CHOICES = [('increment', 'increment'), ('complete', 'complete')]

    user = models.ForeignKey(AppUser, on_delete=models.CASCADE, related_name='tasks')
    template = models.ForeignKey(TaskTemplate, null=True, blank=True, on_delete=models.SET_NULL, related_name='user_tasks')
    source_type = models.CharField(max_length=16, choices=SOURCE_CHOICES, default='custom')
    scope = models.CharField(max_length=16, choices=SCOPE_CHOICES)
    title = models.CharField(max_length=128)
    subtitle = models.CharField(max_length=255, null=True, blank=True)
    category = models.CharField(max_length=64, null=True, blank=True)
    level = models.ForeignKey(TaskLevel, on_delete=models.RESTRICT, related_name='user_tasks')
    unit = models.CharField(max_length=32)
    target_value = models.DecimalField(max_digits=10, decimal_places=2)
    suggested_target = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    quick_mode = models.CharField(max_length=16, choices=QUICK_MODE_CHOICES, default='increment')
    quick_step = models.DecimalField(max_digits=10, decimal_places=2, default=1)
    evidence_template = models.ForeignKey(
        EvidenceTemplate,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='user_tasks',
    )
    icon = models.CharField(max_length=32, null=True, blank=True)
    accent_color = models.CharField(max_length=32, null=True, blank=True)
    show_on_home = models.BooleanField(default=False)
    display_order = models.IntegerField(default=0)
    is_archived = models.BooleanField(default=False)

    class Meta:
        db_table = 'user_tasks'
        ordering = ['display_order', 'id']


class RecordEvent(TimeStampedModel):
    STATUS_CHOICES = [('done', 'done'), ('partial', 'partial'), ('missed', 'missed')]
    SYNC_STATUS_CHOICES = [('pending', 'pending'), ('synced', 'synced'), ('failed', 'failed')]

    user = models.ForeignKey(AppUser, on_delete=models.CASCADE, related_name='records')
    user_task = models.ForeignKey(UserTask, on_delete=models.CASCADE, related_name='records')
    event_date = models.DateField()
    status = models.CharField(max_length=16, choices=STATUS_CHOICES)
    completion_rate = models.DecimalField(max_digits=5, decimal_places=4, default=0)
    actual_value = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    target_value = models.DecimalField(max_digits=10, decimal_places=2)
    unit = models.CharField(max_length=32)
    level_code = models.CharField(max_length=8)
    evidence_key = models.CharField(max_length=64, null=True, blank=True)
    note = models.CharField(max_length=500, null=True, blank=True)
    base_score = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    streak_bonus = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    recovery_bonus = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total_score = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    streak_count = models.IntegerField(default=0)
    is_recovery = models.BooleanField(default=False)
    source_client = models.CharField(max_length=64, null=True, blank=True)
    sync_status = models.CharField(max_length=16, choices=SYNC_STATUS_CHOICES, default='synced')

    class Meta:
        db_table = 'record_events'
        constraints = [
            models.UniqueConstraint(fields=['user', 'user_task', 'event_date'], name='uniq_user_task_date')
        ]
        ordering = ['-event_date', '-created_at']


class RecordFeedback(models.Model):
    record_event = models.OneToOneField(RecordEvent, on_delete=models.CASCADE, related_name='feedback')
    feedback_title = models.CharField(max_length=255)
    feedback_body = models.TextField()
    feedback_short = models.CharField(max_length=500, null=True, blank=True)
    evidence_template = models.ForeignKey(
        EvidenceTemplate,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='record_feedbacks',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'record_feedback'


class DiaryEntry(TimeStampedModel):
    user = models.ForeignKey(AppUser, on_delete=models.CASCADE, related_name='diaries')
    entry_date = models.DateField()
    content = models.TextField()
    mood_tag = models.CharField(max_length=64, null=True, blank=True)
    source_client = models.CharField(max_length=64, null=True, blank=True)

    class Meta:
        db_table = 'diary_entries'
        constraints = [
            models.UniqueConstraint(fields=['user', 'entry_date'], name='uniq_user_diary_date')
        ]
        ordering = ['-entry_date']


class AchievementDefinition(TimeStampedModel):
    METRIC_CHOICES = [
        ('records', 'records'),
        ('task_streak', 'task_streak'),
        ('task_count', 'task_count'),
        ('score', 'score'),
        ('recovery_count', 'recovery_count'),
    ]
    SCOPE_CHOICES = [('global', 'global'), ('micro', 'micro'), ('goal', 'goal')]

    achievement_code = models.CharField(max_length=64, unique=True)
    title = models.CharField(max_length=128)
    description = models.CharField(max_length=255)
    icon = models.CharField(max_length=32, null=True, blank=True)
    theme = models.CharField(max_length=32, null=True, blank=True)
    metric_type = models.CharField(max_length=32, choices=METRIC_CHOICES)
    target_value = models.DecimalField(max_digits=10, decimal_places=2)
    task_template = models.ForeignKey(TaskTemplate, null=True, blank=True, on_delete=models.SET_NULL, related_name='achievement_definitions')
    scope = models.CharField(max_length=16, choices=SCOPE_CHOICES, default='global')
    is_active = models.BooleanField(default=True)
    sort_order = models.IntegerField(default=0)

    class Meta:
        db_table = 'achievement_definitions'
        ordering = ['sort_order', 'id']


class UserAchievement(TimeStampedModel):
    user = models.ForeignKey(AppUser, on_delete=models.CASCADE, related_name='achievements')
    achievement_definition = models.ForeignKey(
        AchievementDefinition,
        on_delete=models.CASCADE,
        related_name='user_achievements',
    )
    progress_value = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    progress_percent = models.DecimalField(max_digits=5, decimal_places=4, default=0)
    is_unlocked = models.BooleanField(default=False)
    unlocked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'user_achievements'
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'achievement_definition'],
                name='uniq_user_achievement_definition',
            )
        ]


class ReportSnapshot(models.Model):
    PERIOD_CHOICES = [('day', 'day'), ('week', 'week'), ('month', 'month'), ('year', 'year')]

    user = models.ForeignKey(AppUser, on_delete=models.CASCADE, related_name='report_snapshots')
    period_type = models.CharField(max_length=16, choices=PERIOD_CHOICES)
    period_start = models.DateField()
    period_end = models.DateField()
    title = models.CharField(max_length=255)
    summary_text = models.TextField(null=True, blank=True)
    completed_count = models.IntegerField(default=0)
    active_days = models.IntegerField(default=0)
    total_score = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    payload_json = models.JSONField(null=True, blank=True)
    generated_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'report_snapshots'
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'period_type', 'period_start', 'period_end'],
                name='uniq_user_report_period',
            )
        ]
