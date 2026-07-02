from collections import defaultdict
from datetime import date, datetime, timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Count, Sum
from django.utils import timezone

from .models import (
    AchievementDefinition,
    AppUser,
    DiaryEntry,
    EvidenceTemplate,
    RecordEvent,
    RecordFeedback,
    ReportSnapshot,
    TaskLevel,
    TaskTemplate,
    UserAchievement,
    UserProfile,
    UserTask,
)
from .utils import to_decimal


LEVEL_SEEDS = [
    {'code': 'L1', 'name': '轻量激活', 'base_score': Decimal('5'), 'tone': 'mint', 'description': '1分钟内可完成，启动成本极低。', 'sort_order': 1},
    {'code': 'L2', 'name': '日常保持', 'base_score': Decimal('10'), 'tone': 'sage', 'description': '需要一定坚持，但完成难度较低。', 'sort_order': 2},
    {'code': 'L3', 'name': '进阶投入', 'base_score': Decimal('20'), 'tone': 'gold', 'description': '需要明确投入时间或精力。', 'sort_order': 3},
    {'code': 'L4', 'name': '挑战突破', 'base_score': Decimal('35'), 'tone': 'orange', 'description': '完成成本较高，不要求每天完成。', 'sort_order': 4},
]

EVIDENCE_SEEDS = [
    ('hydration', '饮水依据', '稳定补水通常比一次性大量饮水更容易坚持，也更温和。', '饮水需求会受体重、运动量、环境温度等因素影响，请结合自身情况调整。'),
    ('reading', '阅读依据', '哪怕只有几分钟阅读，也是在把注意力慢慢带回内容本身。', '今天读得少一点也没关系，关键是让习惯继续发芽。'),
    ('movement', '运动依据', '站起来活动一下，往往就能把久坐带来的迟钝感松开一点。', '动作不必复杂，能重新动起来就已经值得记录。'),
    ('tidy', '整理依据', '整理一个小范围环境，常常能让下一步更容易开始。', '先收拾一小块就够了，不必一次做到很满。'),
    ('joy', '愉悦依据', '把开心的小事写下来，会让那些容易被忽略的温柔时刻留下来。', '不需要写得很完整，能把感受接住就已经很好。'),
    ('focus', '专注依据', '专注的价值不只在时长，也在于你愿意一次次回来。', '今天只有一点点专注时间，也同样是在往前走。'),
    ('sleep', '睡眠依据', '更早一点休息，往往能给第二天留出更稳定的精力底盘。', '作息调整需要过程，今天有靠近目标就已经值得肯定。'),
    ('study', '学习依据', '把投入量化下来，会让看不见的积累慢慢变成看得见的曲线。', '学习节奏可以慢慢调，先保持连续比一次冲太猛更重要。'),
    ('custom', '通用依据', '把模糊的想法变成一次具体记录，本身就是很重要的一步。', '规则可以慢慢改，先让记录流动起来。'),
]

TASK_TEMPLATE_SEEDS = [
    {'template_code': 'water_daily', 'scope': 'micro', 'title': '喝一杯水', 'subtitle': '慢慢喝满今天的3杯水', 'category': '健康', 'level_code': 'L1', 'unit': '杯', 'target_value': Decimal('3'), 'suggested_target': Decimal('3'), 'quick_mode': 'increment', 'quick_step': Decimal('1'), 'evidence_key': 'hydration', 'icon': '💧', 'accent_color': '#7ec8ff', 'is_default': True, 'sort_order': 1},
    {'template_code': 'reading_5', 'scope': 'micro', 'title': '阅读5分钟', 'subtitle': '给自己留一小段安静', 'category': '阅读', 'level_code': 'L2', 'unit': '分钟', 'target_value': Decimal('5'), 'suggested_target': Decimal('5'), 'quick_mode': 'complete', 'quick_step': Decimal('5'), 'evidence_key': 'reading', 'icon': '📖', 'accent_color': '#ffc75b', 'is_default': True, 'sort_order': 2},
    {'template_code': 'stretch_once', 'scope': 'micro', 'title': '站起来活动1次', 'subtitle': '活动一下，身体会先谢谢你', 'category': '健康', 'level_code': 'L1', 'unit': '次', 'target_value': Decimal('1'), 'suggested_target': Decimal('1'), 'quick_mode': 'complete', 'quick_step': Decimal('1'), 'evidence_key': 'movement', 'icon': '🧍', 'accent_color': '#9ed36a', 'is_default': True, 'sort_order': 3},
    {'template_code': 'goal_study', 'scope': 'goal', 'title': '学习时长', 'subtitle': '把投入也认真记录下来', 'category': '学习', 'level_code': 'L3', 'unit': '分钟', 'target_value': Decimal('60'), 'suggested_target': Decimal('60'), 'quick_mode': 'increment', 'quick_step': Decimal('15'), 'evidence_key': 'study', 'icon': '📚', 'accent_color': '#97c466', 'is_default': True, 'sort_order': 101},
    {'template_code': 'goal_workout', 'scope': 'goal', 'title': '运动次数', 'subtitle': '每动一次，身体都会记得', 'category': '运动', 'level_code': 'L2', 'unit': '次', 'target_value': Decimal('3'), 'suggested_target': Decimal('3'), 'quick_mode': 'increment', 'quick_step': Decimal('1'), 'evidence_key': 'movement', 'icon': '🏃', 'accent_color': '#8dc4ff', 'is_default': True, 'sort_order': 102},
    {'template_code': 'goal_reading_pages', 'scope': 'goal', 'title': '阅读页数', 'subtitle': '页数慢慢长出来，也很有成就感', 'category': '阅读', 'level_code': 'L2', 'unit': '页', 'target_value': Decimal('20'), 'suggested_target': Decimal('20'), 'quick_mode': 'increment', 'quick_step': Decimal('5'), 'evidence_key': 'reading', 'icon': '📘', 'accent_color': '#ffc75b', 'is_default': True, 'sort_order': 103},
]

ACHIEVEMENT_SEEDS = [
    {'achievement_code': 'welcome', 'title': '微光初现', 'description': '完成第1条记录', 'icon': '🌟', 'theme': 'gold', 'metric_type': 'records', 'target_value': Decimal('1'), 'task_template_code': None, 'scope': 'global', 'sort_order': 1},
    {'achievement_code': 'hydration_week', 'title': '滋润自己一周', 'description': '连续7天完成饮水任务', 'icon': '💧', 'theme': 'blue', 'metric_type': 'task_streak', 'target_value': Decimal('7'), 'task_template_code': 'water_daily', 'scope': 'micro', 'sort_order': 2},
    {'achievement_code': 'morning_reader', 'title': '晨光阅读家', 'description': '阅读任务累计完成5次', 'icon': '📖', 'theme': 'gold', 'metric_type': 'task_count', 'target_value': Decimal('5'), 'task_template_code': 'reading_5', 'scope': 'micro', 'sort_order': 3},
    {'achievement_code': 'gentle_return', 'title': '温柔回归者', 'description': '完成1次中断后的重新开始', 'icon': '🌱', 'theme': 'sage', 'metric_type': 'recovery_count', 'target_value': Decimal('1'), 'task_template_code': None, 'scope': 'global', 'sort_order': 4},
    {'achievement_code': 'score_hundred', 'title': '稳稳发芽', 'description': '累计获得100分', 'icon': '🏅', 'theme': 'gold', 'metric_type': 'score', 'target_value': Decimal('100'), 'task_template_code': None, 'scope': 'global', 'sort_order': 5},
]


def ensure_seed_data():
    for seed in LEVEL_SEEDS:
        TaskLevel.objects.update_or_create(code=seed['code'], defaults=seed)

    for key, title, explain_text, reminder_text in EVIDENCE_SEEDS:
        EvidenceTemplate.objects.update_or_create(
            evidence_key=key,
            defaults={
                'title': title,
                'explain_text': explain_text,
                'reminder_text': reminder_text,
                'source_name': '本地依据库',
                'is_active': True,
            },
        )

    for seed in TASK_TEMPLATE_SEEDS:
        level = TaskLevel.objects.get(code=seed['level_code'])
        evidence_template = EvidenceTemplate.objects.get(evidence_key=seed['evidence_key'])
        defaults = seed.copy()
        defaults.pop('level_code')
        defaults.pop('evidence_key')
        defaults['level'] = level
        defaults['evidence_template'] = evidence_template
        TaskTemplate.objects.update_or_create(template_code=seed['template_code'], defaults=defaults)

    for seed in ACHIEVEMENT_SEEDS:
        template = None
        if seed['task_template_code']:
            template = TaskTemplate.objects.get(template_code=seed['task_template_code'])
        defaults = seed.copy()
        defaults.pop('task_template_code')
        defaults['task_template'] = template
        AchievementDefinition.objects.update_or_create(
            achievement_code=seed['achievement_code'],
            defaults=defaults,
        )


def ensure_user_profile(user):
    profile, _ = UserProfile.objects.get_or_create(
        user=user,
        defaults={
            'tagline': '把微小坚持整理成看得见的成长',
            'focus_line': '今天先把一件小事做完',
            'sync_enabled': True,
            'timezone': 'Asia/Shanghai',
        },
    )
    return profile


def ensure_user_default_tasks(user):
    existing_template_ids = set(UserTask.objects.filter(user=user).exclude(template=None).values_list('template_id', flat=True))
    defaults = TaskTemplate.objects.filter(is_default=True, is_active=True)
    next_order = UserTask.objects.filter(user=user).count()

    for template in defaults:
        if template.id in existing_template_ids:
            continue
        next_order += 1
        UserTask.objects.create(
            user=user,
            template=template,
            source_type='default',
            scope=template.scope,
            title=template.title,
            subtitle=template.subtitle,
            category=template.category,
            level=template.level,
            unit=template.unit,
            target_value=template.target_value,
            suggested_target=template.suggested_target,
            quick_mode=template.quick_mode,
            quick_step=template.quick_step,
            evidence_template=template.evidence_template,
            icon=template.icon,
            accent_color=template.accent_color,
            show_on_home=template.scope == 'micro',
            display_order=next_order,
            is_archived=False,
        )


def clamp(value, min_value, max_value):
    return max(min_value, min(value, max_value))


def get_completion_rate(actual_value, target_value, status):
    actual = to_decimal(actual_value)
    target = to_decimal(target_value)
    if target > 0:
        rate = actual / target
        return Decimal(str(clamp(float(rate), 0, 1)))
    if status == 'done':
        return Decimal('1')
    if status == 'partial':
        return Decimal('0.6')
    return Decimal('0')


def get_previous_done_record(user_task, event_date):
    return (
        RecordEvent.objects.filter(user_task=user_task, status='done', event_date__lt=event_date)
        .order_by('-event_date')
        .first()
    )


def count_streak_before(user_task, event_date):
    previous = get_previous_done_record(user_task, event_date)
    if not previous:
        return {'streak_count': 1, 'streak_bonus': Decimal('0'), 'recovery_bonus': Decimal('0'), 'is_recovery': False}

    gap = (event_date - previous.event_date).days
    if gap == 1:
        streak_count = 1
        cursor_date = previous.event_date
        successful_dates = set(
            RecordEvent.objects.filter(user_task=user_task, status='done').values_list('event_date', flat=True)
        )
        while cursor_date in successful_dates:
            streak_count += 1
            cursor_date = cursor_date - timedelta(days=1)
        streak_bonus = Decimal(min(8, max(0, (streak_count - 2) * 2)))
        return {'streak_count': streak_count, 'streak_bonus': streak_bonus, 'recovery_bonus': Decimal('0'), 'is_recovery': False}

    if gap > 1:
        return {'streak_count': 1, 'streak_bonus': Decimal('0'), 'recovery_bonus': Decimal('3'), 'is_recovery': True}

    return {'streak_count': 1, 'streak_bonus': Decimal('0'), 'recovery_bonus': Decimal('0'), 'is_recovery': False}


def build_feedback(task, status, total_score, streak_count, is_recovery):
    evidence = task.evidence_template or EvidenceTemplate.objects.get(evidence_key='custom')
    if status == 'done':
        confirm = f'你完成了“{task.title}”。'
    else:
        confirm = f'你推进了“{task.title}”，这一步已经被认真记下来了。'

    streak_line = (
        f'已经连续 {streak_count} 天在为这件小事留位置。'
        if streak_count >= 3
        else '保持低门槛，往往更容易让习惯留得住。'
    )
    reminder = '中断之后还能回来，这本身就很有力量。' if is_recovery else (evidence.reminder_text or '')
    body = ''.join([confirm, evidence.explain_text, streak_line, reminder])
    short = f'{confirm}{evidence.explain_text}'
    return {
        'title': f'本次获得 {total_score} 分',
        'body': body,
        'short': short,
    }


@transaction.atomic
def save_record(user, user_task, event_date, actual_value, target_value=None, status=None, note='', source_client='wx-miniapp'):
    actual_value = to_decimal(actual_value)
    target_value = to_decimal(target_value or user_task.target_value)
    completion_rate = get_completion_rate(actual_value, target_value, status)
    if completion_rate <= 0:
        final_status = 'missed'
    elif completion_rate >= 1:
        final_status = 'done'
    else:
        final_status = 'partial'

    streak_info = {'streak_count': 0, 'streak_bonus': Decimal('0'), 'recovery_bonus': Decimal('0'), 'is_recovery': False}
    if final_status == 'done':
        streak_info = count_streak_before(user_task, event_date)

    base_score = user_task.level.base_score
    total_score = (base_score * completion_rate) + streak_info['streak_bonus'] + streak_info['recovery_bonus']
    total_score = total_score.quantize(Decimal('0.1'))

    record, _ = RecordEvent.objects.update_or_create(
        user=user,
        user_task=user_task,
        event_date=event_date,
        defaults={
            'status': final_status,
            'completion_rate': completion_rate,
            'actual_value': actual_value,
            'target_value': target_value,
            'unit': user_task.unit,
            'level_code': user_task.level.code,
            'evidence_key': user_task.evidence_template.evidence_key if user_task.evidence_template else 'custom',
            'note': note,
            'base_score': base_score,
            'streak_bonus': streak_info['streak_bonus'],
            'recovery_bonus': streak_info['recovery_bonus'],
            'total_score': total_score,
            'streak_count': streak_info['streak_count'],
            'is_recovery': streak_info['is_recovery'],
            'source_client': source_client,
            'sync_status': 'synced',
        },
    )

    feedback_payload = build_feedback(user_task, final_status, total_score, streak_info['streak_count'], streak_info['is_recovery'])
    feedback, _ = RecordFeedback.objects.update_or_create(
        record_event=record,
        defaults={
            'feedback_title': feedback_payload['title'],
            'feedback_body': feedback_payload['body'],
            'feedback_short': feedback_payload['short'],
            'evidence_template': user_task.evidence_template,
        },
    )

    update_user_achievements(user)

    return record, feedback


def serialize_level(level):
    return {'code': level.code, 'name': level.name, 'base_score': float(level.base_score)}


def serialize_task_template(template):
    return {
        'id': template.id,
        'template_code': template.template_code,
        'scope': template.scope,
        'title': template.title,
        'subtitle': template.subtitle,
        'category': template.category,
        'level': serialize_level(template.level),
        'unit': template.unit,
        'target_value': float(template.target_value),
        'suggested_target': float(template.suggested_target or template.target_value),
        'quick_mode': template.quick_mode,
        'quick_step': float(template.quick_step),
        'evidence_key': template.evidence_template.evidence_key if template.evidence_template else 'custom',
        'icon': template.icon,
        'accent_color': template.accent_color,
        'is_default': template.is_default,
    }


def serialize_user_task(task):
    return {
        'id': task.id,
        'template_id': task.template_id,
        'source_type': task.source_type,
        'scope': task.scope,
        'title': task.title,
        'subtitle': task.subtitle,
        'category': task.category,
        'level': task.level.code,
        'level_code': task.level.code,
        'unit': task.unit,
        'target_value': float(task.target_value),
        'quick_mode': task.quick_mode,
        'quick_step': float(task.quick_step),
        'icon': task.icon,
        'show_on_home': task.show_on_home,
        'display_order': task.display_order,
        'is_archived': task.is_archived,
    }


def serialize_record(record):
    feedback_title = getattr(record.feedback, 'feedback_title', '')
    feedback_body = getattr(record.feedback, 'feedback_body', '')
    feedback_short = getattr(record.feedback, 'feedback_short', '')
    return {
        'record_id': record.id,
        'id': record.id,
        'user_task_id': record.user_task_id,
        'task_title': record.user_task.title,
        'title': record.user_task.title,
        'scope': record.user_task.scope,
        'status': record.status,
        'completion_rate': float(record.completion_rate),
        'actual_value': float(record.actual_value),
        'target_value': float(record.target_value),
        'unit': record.unit,
        'level_code': record.level_code,
        'icon': record.user_task.icon,
        'note': record.note or '',
        'total_score': float(record.total_score),
        'feedback_title': feedback_title,
        'feedback_body': feedback_body,
        'feedback_short': feedback_short,
        'feedback': {
            'title': feedback_title,
            'body': feedback_body,
            'short': feedback_short,
        }
        if feedback_title or feedback_body or feedback_short
        else None,
        'created_at': record.created_at.strftime('%Y-%m-%d %H:%M:%S'),
    }


def get_profile_stats(user):
    records = RecordEvent.objects.filter(user=user)
    total_score = records.aggregate(value=Sum('total_score'))['value'] or Decimal('0')
    total_records = records.exclude(status='missed').count()
    current_streak = calculate_global_current_streak(user)
    unlocked = UserAchievement.objects.filter(user=user, is_unlocked=True).count()
    return {
        'total_score': float(total_score),
        'total_records': total_records,
        'current_streak': current_streak,
        'unlocked': unlocked,
    }


def daterange(start_date, end_date):
    current = start_date
    while current <= end_date:
        yield current
        current += timedelta(days=1)


def build_report_trend(records, start_day, end_day, period_type):
    if period_type == 'year':
        month_score_map = defaultdict(lambda: Decimal('0'))
        for record in records:
            month_key = record.event_date.strftime('%Y-%m')
            month_score_map[month_key] += record.total_score

        return [
            {
                'date': date(start_day.year, month, 1).strftime('%Y-%m'),
                'score': float(month_score_map[date(start_day.year, month, 1).strftime('%Y-%m')]),
            }
            for month in range(1, 13)
        ]

    day_score_map = defaultdict(lambda: Decimal('0'))
    for record in records:
        day_score_map[record.event_date] += record.total_score

    return [{'date': day.strftime('%Y-%m-%d'), 'score': float(day_score_map[day])} for day in daterange(start_day, end_day)]


def start_of_week(day):
    return day - timedelta(days=day.weekday())


def end_of_week(day):
    return start_of_week(day) + timedelta(days=6)


def start_of_month(day):
    return day.replace(day=1)


def end_of_month(day):
    if day.month == 12:
        return day.replace(year=day.year + 1, month=1, day=1) - timedelta(days=1)
    return day.replace(month=day.month + 1, day=1) - timedelta(days=1)


def get_report_range(period_type, anchor_day):
    if period_type == 'day':
        return anchor_day, anchor_day
    if period_type == 'week':
        return start_of_week(anchor_day), end_of_week(anchor_day)
    if period_type == 'month':
        return start_of_month(anchor_day), end_of_month(anchor_day)
    return date(anchor_day.year, 1, 1), date(anchor_day.year, 12, 31)


def calculate_global_current_streak(user):
    done_dates = list(
        RecordEvent.objects.filter(user=user, status='done')
        .values_list('event_date', flat=True)
        .distinct()
        .order_by('-event_date')
    )
    if not done_dates:
        return 0
    streak = 1
    previous = done_dates[0]
    for current in done_dates[1:]:
        if (previous - current).days == 1:
            streak += 1
            previous = current
            continue
        break
    return streak


def get_longest_task_streak(user, task_template):
    dates = list(
        RecordEvent.objects.filter(user=user, user_task__template=task_template, status='done')
        .values_list('event_date', flat=True)
        .order_by('event_date')
    )
    if not dates:
        return 0
    longest = 1
    current = 1
    for index in range(1, len(dates)):
        if (dates[index] - dates[index - 1]).days == 1:
            current += 1
            longest = max(longest, current)
        else:
            current = 1
    return longest


def update_user_achievements(user):
    records = RecordEvent.objects.filter(user=user)
    progressed = records.exclude(status='missed')
    total_score = progressed.aggregate(value=Sum('total_score'))['value'] or Decimal('0')
    recovery_count = records.filter(is_recovery=True, status='done').count()

    for definition in AchievementDefinition.objects.filter(is_active=True):
        progress = Decimal('0')
        if definition.metric_type == 'records':
            progress = Decimal(progressed.count())
        elif definition.metric_type == 'task_streak' and definition.task_template:
            progress = Decimal(get_longest_task_streak(user, definition.task_template))
        elif definition.metric_type == 'task_count' and definition.task_template:
            progress = Decimal(
                records.filter(user_task__template=definition.task_template, status='done').count()
            )
        elif definition.metric_type == 'score':
            progress = Decimal(total_score)
        elif definition.metric_type == 'recovery_count':
            progress = Decimal(recovery_count)

        target = Decimal(definition.target_value)
        progress_percent = Decimal('0') if target <= 0 else min(progress / target, Decimal('1'))
        unlocked = progress >= target

        user_achievement, _ = UserAchievement.objects.get_or_create(
            user=user,
            achievement_definition=definition,
            defaults={
                'progress_value': progress,
                'progress_percent': progress_percent,
                'is_unlocked': unlocked,
                'unlocked_at': timezone.now() if unlocked else None,
            },
        )
        user_achievement.progress_value = progress
        user_achievement.progress_percent = progress_percent
        if unlocked and not user_achievement.is_unlocked:
            user_achievement.unlocked_at = timezone.now()
        user_achievement.is_unlocked = unlocked
        user_achievement.save()


def serialize_user_achievement(item):
    definition = item.achievement_definition
    return {
        'id': definition.id,
        'achievement_code': definition.achievement_code,
        'title': definition.title,
        'description': definition.description,
        'icon': definition.icon,
        'theme': definition.theme,
        'metric_type': definition.metric_type,
        'target_value': float(definition.target_value),
        'progress_value': float(item.progress_value),
        'progress_percent': float(item.progress_percent),
        'is_unlocked': item.is_unlocked,
        'unlocked_at': item.unlocked_at.strftime('%Y-%m-%d %H:%M:%S') if item.unlocked_at else None,
    }


def build_report(user, period_type, anchor_day):
    start_day, end_day = get_report_range(period_type, anchor_day)
    records = RecordEvent.objects.filter(user=user, event_date__range=(start_day, end_day))
    done_records = records.filter(status='done')
    active_days = records.values('event_date').distinct().count()
    total_score = records.aggregate(value=Sum('total_score'))['value'] or Decimal('0')
    overview_cards = list(
        done_records.values('user_task__title', 'user_task__icon')
        .annotate(count=Count('id'))
        .order_by('-count')[:4]
    )
    highlights = [
        {'label': '连续天数', 'value': f'{calculate_global_current_streak(user)} 天'},
        {'label': '回归次数', 'value': f'{records.filter(is_recovery=True, status="done").count()} 次'},
    ]
    trend = build_report_trend(records, start_day, end_day, period_type)
    title_map = {'day': '每日报告', 'week': '本周成长报告', 'month': '本月成长报告', 'year': '年度成长报告'}
    summary_text = '你正在把那些微小但真实的努力，慢慢变成稳定的力量。'

    payload = {
        'period_type': period_type,
        'period_start': start_day.strftime('%Y-%m-%d'),
        'period_end': end_day.strftime('%Y-%m-%d'),
        'title': title_map.get(period_type, '成长报告'),
        'summary_text': summary_text,
        'completed_count': done_records.count(),
        'active_days': active_days,
        'total_score': float(total_score),
        'overview_cards': [
            {
                'task_title': item['user_task__title'],
                'count': item['count'],
                'icon': item['user_task__icon'],
            }
            for item in overview_cards
        ],
        'highlights': highlights,
        'trend': trend,
    }

    ReportSnapshot.objects.update_or_create(
        user=user,
        period_type=period_type,
        period_start=start_day,
        period_end=end_day,
        defaults={
            'title': payload['title'],
            'summary_text': summary_text,
            'completed_count': payload['completed_count'],
            'active_days': active_days,
            'total_score': total_score,
            'payload_json': payload,
        },
    )
    return payload


def build_home_overview(user, anchor_day):
    ensure_user_default_tasks(user)
    today_records = {
        item.user_task_id: item
        for item in RecordEvent.objects.filter(user=user, event_date=anchor_day).select_related('feedback')
    }
    micro_tasks = list(
        UserTask.objects.filter(user=user, scope='micro', is_archived=False).select_related('level', 'evidence_template').order_by('display_order', 'id')
    )
    visible_tasks = [task for task in micro_tasks if task.show_on_home][:5] or micro_tasks[:5]
    completed_count = sum(1 for task in visible_tasks if task.id in today_records and today_records[task.id].status == 'done')
    today_score = sum(record.total_score for record in today_records.values())

    week_start = start_of_week(anchor_day)
    week_end = end_of_week(anchor_day)
    records_by_date = defaultdict(int)
    for record in RecordEvent.objects.filter(user=user, event_date__range=(week_start, week_end), status='done'):
        records_by_date[record.event_date] += 1
    diaries = set(
        DiaryEntry.objects.filter(user=user, entry_date__range=(week_start, week_end)).values_list('entry_date', flat=True)
    )
    latest_diary = DiaryEntry.objects.filter(user=user).order_by('-entry_date', '-updated_at').first()
    profile = ensure_user_profile(user)

    return {
        'date': anchor_day.strftime('%Y-%m-%d'),
        'today_score': float(today_score),
        'streak_days': calculate_global_current_streak(user),
        'task_count': len(visible_tasks),
        'completed_count': completed_count,
        'focus_line': profile.focus_line,
        'today_tasks': [
            {
                'user_task_id': task.id,
                'title': task.title,
                'subtitle': task.subtitle,
                'scope': task.scope,
                'level': task.level.code,
                'icon': task.icon,
                'target_value': float(task.target_value),
                'actual_value': float(today_records[task.id].actual_value) if task.id in today_records else 0,
                'unit': task.unit,
                'status': today_records[task.id].status if task.id in today_records else 'missed',
                'completion_rate': float(today_records[task.id].completion_rate) if task.id in today_records else 0,
                'button_text': '继续打卡',
                'quick_mode': task.quick_mode,
                'quick_step': float(task.quick_step),
            }
            for task in visible_tasks
        ],
        'week_track': [
            {
                'date': current.strftime('%Y-%m-%d'),
                'weekday': '一二三四五六日'[current.weekday()],
                'done_count': records_by_date[current],
                'has_diary': current in diaries,
            }
            for current in daterange(week_start, week_end)
        ],
        'latest_diary': None
        if not latest_diary
        else {
            'entry_date': latest_diary.entry_date.strftime('%Y-%m-%d'),
            'content': latest_diary.content,
        },
        'quick_links': [
            {'name': 'checkin', 'path': '/pages/checkin/index'},
            {'name': 'goal', 'path': '/pages/checkin/index?tab=goal'},
            {'name': 'footprint', 'path': '/pages/footprint/index'},
        ],
    }


def build_calendar_data(user, month_anchor, selected_day):
    month_start = month_anchor.replace(day=1)
    month_end = end_of_month(month_anchor)
    grid_start = month_start - timedelta(days=month_start.weekday())
    grid_end = grid_start + timedelta(days=41)

    record_counts = defaultdict(int)
    for record in RecordEvent.objects.filter(user=user, event_date__range=(grid_start, grid_end), status='done'):
        record_counts[record.event_date] += 1
    diary_dates = set(DiaryEntry.objects.filter(user=user, entry_date__range=(grid_start, grid_end)).values_list('entry_date', flat=True))

    selected_records = [
        serialize_record(item)
        for item in RecordEvent.objects.filter(user=user, event_date=selected_day).select_related('user_task', 'feedback')
    ]
    selected_diary = DiaryEntry.objects.filter(user=user, entry_date=selected_day).first()

    return {
        'month': month_anchor.strftime('%Y-%m'),
        'days': [
            {
                'date': current.strftime('%Y-%m-%d'),
                'day': current.day,
                'current_month': current.month == month_anchor.month,
                'has_record': current in record_counts,
                'has_diary': current in diary_dates,
                'done_count': record_counts[current],
            }
            for current in daterange(grid_start, grid_end)
        ],
        'selected_date': selected_day.strftime('%Y-%m-%d'),
        'selected_records': selected_records,
        'selected_diary': None
        if not selected_diary
        else {
            'entry_date': selected_diary.entry_date.strftime('%Y-%m-%d'),
            'content': selected_diary.content,
            'updated_at': selected_diary.updated_at.strftime('%Y-%m-%d %H:%M:%S'),
        },
    }
