from datetime import datetime

from django.conf import settings
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from .auth import create_token, exchange_wechat_code, login_required
from .models import AppUser, DiaryEntry, RecordEvent, ReportSnapshot, TaskLevel, TaskTemplate, UserTask
from .services import (
    build_calendar_data,
    build_home_overview,
    build_report,
    ensure_seed_data,
    ensure_user_default_tasks,
    ensure_user_profile,
    get_profile_stats,
    save_record,
    serialize_record,
    serialize_task_template,
    serialize_user_achievement,
    serialize_user_task,
    update_user_achievements,
)
from .utils import api_error, api_success, parse_json, to_decimal


def parse_date(value, default_now=True):
    if value:
        return datetime.strptime(value, '%Y-%m-%d').date()
    return timezone.localdate() if default_now else None


def build_user_payload(user):
    profile = ensure_user_profile(user)
    return {
        'id': user.id,
        'wechat_openid': user.wechat_openid,
        'nickname': user.nickname,
        'avatar_url': user.avatar_url,
        'status': user.status,
        'profile': {
            'tagline': profile.tagline,
            'focus_line': profile.focus_line,
            'sync_enabled': profile.sync_enabled,
            'timezone': profile.timezone,
        },
        'stats': get_profile_stats(user),
        'sync_text': 'Backend connected',
    }

def login_dev_user(payload):
    user, _ = AppUser.objects.get_or_create(
        wechat_openid=settings.DEV_LOGIN_OPENID,
        defaults={
            'nickname': settings.DEV_LOGIN_NICKNAME,
            'avatar_url': '',
            'status': 'active',
        },
    )
    if payload.get('nickname'):
        user.nickname = payload['nickname']
    elif not user.nickname:
        user.nickname = settings.DEV_LOGIN_NICKNAME
    if payload.get('avatar_url'):
        user.avatar_url = payload['avatar_url']
    user.status = 'active'
    user.last_login_at = timezone.now()
    user.save()

    ensure_user_profile(user)
    ensure_user_default_tasks(user)
    update_user_achievements(user)

    return api_success(
        {
            'token': create_token(user),
            'user': {
                'id': user.id,
                'wechat_openid': user.wechat_openid,
                'nickname': user.nickname,
                'avatar_url': user.avatar_url,
                'status': user.status,
            },
            'profile': build_user_payload(user)['profile'],
            'dev_login': True,
        }
    )


@csrf_exempt
@require_http_methods(['POST'])
def wx_login(request):
    ensure_seed_data()
    payload = parse_json(request)
    code = payload.get('code')
    if not code:
        if settings.ALLOW_DEV_LOGIN:
            return login_dev_user(payload)
        return api_error('code is required', code=4001)

    try:
        session = exchange_wechat_code(code)
    except ValueError as exc:
        if settings.ALLOW_DEV_LOGIN:
            return login_dev_user(payload)
        return api_error(str(exc), code=5001, status=503)
    except RuntimeError as exc:
        if settings.ALLOW_DEV_LOGIN:
            return login_dev_user(payload)
        return api_error(str(exc), code=4002, status=502)

    user, _ = AppUser.objects.get_or_create(
        wechat_openid=session['openid'],
        defaults={
            'nickname': payload.get('nickname') or 'wechat_user',
            'avatar_url': payload.get('avatar_url') or '',
            'wechat_unionid': session.get('unionid') or None,
            'status': 'active',
        },
    )
    if session.get('unionid'):
        user.wechat_unionid = session['unionid']
    if payload.get('nickname'):
        user.nickname = payload['nickname']
    if payload.get('avatar_url'):
        user.avatar_url = payload['avatar_url']
    user.last_login_at = timezone.now()
    user.save()

    ensure_user_profile(user)
    ensure_user_default_tasks(user)
    update_user_achievements(user)

    return api_success(
        {
            'token': create_token(user),
            'user': {
                'id': user.id,
                'wechat_openid': user.wechat_openid,
                'nickname': user.nickname,
                'avatar_url': user.avatar_url,
                'status': user.status,
            },
            'profile': build_user_payload(user)['profile'],
        }
    )


@login_required
@require_http_methods(['GET'])
def current_user(request):
    ensure_seed_data()
    ensure_user_default_tasks(request.app_user)
    update_user_achievements(request.app_user)
    return api_success(build_user_payload(request.app_user))


@csrf_exempt
@login_required
@require_http_methods(['PUT'])
def update_profile(request):
    payload = parse_json(request)
    user = request.app_user
    profile = ensure_user_profile(user)

    if 'nickname' in payload:
        user.nickname = payload.get('nickname') or user.nickname
        user.save()

    profile.tagline = payload.get('tagline', profile.tagline)
    profile.focus_line = payload.get('focus_line', profile.focus_line)
    profile.sync_enabled = payload.get('sync_enabled', profile.sync_enabled)
    profile.timezone = payload.get('timezone', profile.timezone)
    profile.save()

    return api_success(build_user_payload(user), message='profile updated')


@login_required
@require_http_methods(['GET'])
def home_overview(request):
    anchor_day = parse_date(request.GET.get('date'))
    return api_success(build_home_overview(request.app_user, anchor_day))


@login_required
@require_http_methods(['GET'])
def home_calendar(request):
    month = request.GET.get('month')
    selected_date = request.GET.get('selected_date')
    if not month:
        return api_error('month is required', code=4001)

    month_anchor = datetime.strptime(f'{month}-01', '%Y-%m-%d').date()
    selected_day = parse_date(selected_date) if selected_date else month_anchor
    return api_success(build_calendar_data(request.app_user, month_anchor, selected_day))


@login_required
@require_http_methods(['GET'])
def task_templates(request):
    ensure_seed_data()
    scope = request.GET.get('scope')
    queryset = TaskTemplate.objects.filter(is_active=True).select_related('level', 'evidence_template')
    if scope:
        queryset = queryset.filter(scope=scope)
    return api_success([serialize_task_template(item) for item in queryset])


@login_required
def list_user_tasks(request):
    ensure_user_default_tasks(request.app_user)
    scope = request.GET.get('scope')
    archived = request.GET.get('archived')
    queryset = UserTask.objects.filter(user=request.app_user).select_related('level', 'template', 'evidence_template')
    if scope:
        queryset = queryset.filter(scope=scope)
    if archived is not None:
        queryset = queryset.filter(is_archived=archived.lower() == 'true')
    return api_success([serialize_user_task(item) for item in queryset])


@login_required
def create_user_task_logic(request):
    payload = parse_json(request)
    level_code = payload.get('level_code', 'L2')
    try:
        level = TaskLevel.objects.get(code=level_code)
    except TaskLevel.DoesNotExist:
        return api_error('invalid level code', code=4001)

    display_order = UserTask.objects.filter(user=request.app_user).count() + 1
    task = UserTask.objects.create(
        user=request.app_user,
        template=None,
        source_type='custom',
        scope=payload.get('scope', 'micro'),
        title=payload.get('title', ''),
        subtitle=payload.get('subtitle', ''),
        category=payload.get('category', ''),
        level=level,
        unit=payload.get('unit', ''),
        target_value=to_decimal(payload.get('target_value')),
        suggested_target=to_decimal(payload.get('target_value')),
        quick_mode=payload.get('quick_mode', 'increment'),
        quick_step=to_decimal(payload.get('quick_step', 1)),
        evidence_template=None,
        icon=payload.get('icon', ''),
        accent_color=payload.get('accent_color', ''),
        show_on_home=payload.get('show_on_home', False),
        display_order=display_order,
        is_archived=False,
    )
    return api_success(
        {'id': task.id, 'scope': task.scope, 'source_type': task.source_type, 'title': task.title},
        message='task created',
    )


@csrf_exempt
@login_required
@require_http_methods(['GET', 'POST'])
def user_tasks_collection(request):
    if request.method == 'GET':
        return list_user_tasks(request)
    return create_user_task_logic(request)


@csrf_exempt
@login_required
@require_http_methods(['POST'])
def create_task_from_template(request):
    payload = parse_json(request)
    try:
        template = TaskTemplate.objects.select_related('level', 'evidence_template').get(id=payload.get('template_id'))
    except TaskTemplate.DoesNotExist:
        return api_error('template not found', code=4040, status=404)

    level = template.level
    if payload.get('level_code'):
        try:
            level = TaskLevel.objects.get(code=payload['level_code'])
        except TaskLevel.DoesNotExist:
            return api_error('invalid level code', code=4001)

    display_order = UserTask.objects.filter(user=request.app_user).count() + 1
    task = UserTask.objects.create(
        user=request.app_user,
        template=template,
        source_type='library',
        scope=template.scope,
        title=payload.get('title') or template.title,
        subtitle=payload.get('subtitle') or template.subtitle,
        category=payload.get('category') or template.category,
        level=level,
        unit=payload.get('unit') or template.unit,
        target_value=to_decimal(payload.get('target_value') or template.target_value),
        suggested_target=to_decimal(payload.get('target_value') or template.target_value),
        quick_mode=payload.get('quick_mode') or template.quick_mode,
        quick_step=to_decimal(payload.get('quick_step') or template.quick_step),
        evidence_template=template.evidence_template,
        icon=payload.get('icon') or template.icon,
        accent_color=payload.get('accent_color') or template.accent_color,
        show_on_home=payload.get('show_on_home', template.scope == 'micro'),
        display_order=display_order,
        is_archived=False,
    )
    return api_success(
        {'id': task.id, 'scope': task.scope, 'source_type': task.source_type, 'title': task.title},
        message='task created',
    )


@csrf_exempt
@login_required
@require_http_methods(['PUT', 'DELETE'])
def user_task_detail(request, task_id):
    try:
        task = UserTask.objects.get(id=task_id, user=request.app_user)
    except UserTask.DoesNotExist:
        return api_error('task not found', code=4040, status=404)

    if request.method == 'DELETE':
        task_title = task.title
        deleted_record_count = task.records.count()
        task.delete()
        update_user_achievements(request.app_user)
        ReportSnapshot.objects.filter(user=request.app_user).delete()
        return api_success(
            {
                'id': task_id,
                'title': task_title,
                'deleted_record_count': deleted_record_count,
            },
            message='task deleted',
        )

    payload = parse_json(request)
    if 'level_code' in payload:
        try:
            task.level = TaskLevel.objects.get(code=payload['level_code'])
        except TaskLevel.DoesNotExist:
            return api_error('invalid level code', code=4001)
    if 'title' in payload:
        task.title = payload['title']
    if 'subtitle' in payload:
        task.subtitle = payload['subtitle']
    if 'category' in payload:
        task.category = payload['category']
    if 'unit' in payload:
        task.unit = payload['unit']
    if 'target_value' in payload:
        task.target_value = to_decimal(payload['target_value'])
        task.suggested_target = to_decimal(payload['target_value'])
    if 'quick_mode' in payload:
        task.quick_mode = payload['quick_mode']
    if 'quick_step' in payload:
        task.quick_step = to_decimal(payload['quick_step'])
    if 'display_order' in payload:
        task.display_order = int(payload['display_order'])
    if 'show_on_home' in payload:
        task.show_on_home = bool(payload['show_on_home'])
    task.save()

    return api_success(serialize_user_task(task), message='task updated')


@csrf_exempt
@login_required
@require_http_methods(['PATCH'])
def archive_user_task(request, task_id):
    try:
        task = UserTask.objects.get(id=task_id, user=request.app_user)
    except UserTask.DoesNotExist:
        return api_error('task not found', code=4040, status=404)

    payload = parse_json(request)
    task.is_archived = bool(payload.get('is_archived', True))
    task.save()
    return api_success({'id': task.id, 'is_archived': task.is_archived}, message='task archived')


@login_required
def list_records(request):
    query_date = parse_date(request.GET.get('date'))
    scope = request.GET.get('scope')
    queryset = RecordEvent.objects.filter(user=request.app_user, event_date=query_date).select_related('user_task', 'feedback')
    if scope:
        queryset = queryset.filter(user_task__scope=scope)
    return api_success([serialize_record(item) for item in queryset])


@login_required
def create_record_logic(request):
    payload = parse_json(request)
    try:
        user_task = UserTask.objects.select_related('level', 'evidence_template').get(
            id=payload.get('user_task_id'),
            user=request.app_user,
        )
    except UserTask.DoesNotExist:
        return api_error('task not found', code=4040, status=404)

    record_date = parse_date(payload.get('event_date'))
    record, feedback = save_record(
        user=request.app_user,
        user_task=user_task,
        event_date=record_date,
        actual_value=payload.get('actual_value'),
        target_value=payload.get('target_value') or user_task.target_value,
        status=payload.get('status'),
        note=payload.get('note', ''),
        source_client=payload.get('source_client', 'wx-miniapp'),
    )

    return api_success(
        {
            'record': {
                'id': record.id,
                'user_task_id': record.user_task_id,
                'event_date': record.event_date.strftime('%Y-%m-%d'),
                'status': record.status,
                'completion_rate': float(record.completion_rate),
                'actual_value': float(record.actual_value),
                'target_value': float(record.target_value),
                'unit': record.unit,
                'level_code': record.level_code,
                'note': record.note or '',
            },
            'score': {
                'base_score': float(record.base_score),
                'completion_rate': float(record.completion_rate),
                'streak_bonus': float(record.streak_bonus),
                'recovery_bonus': float(record.recovery_bonus),
                'total_score': float(record.total_score),
                'streak_count': record.streak_count,
                'is_recovery': record.is_recovery,
            },
            'feedback': {
                'title': feedback.feedback_title,
                'body': feedback.feedback_body,
                'short': feedback.feedback_short,
            },
        },
        message='record saved',
    )


@csrf_exempt
@login_required
@require_http_methods(['GET', 'POST'])
def records_collection(request):
    if request.method == 'GET':
        return list_records(request)
    return create_record_logic(request)


@csrf_exempt
@login_required
@require_http_methods(['PUT', 'DELETE'])
def record_detail(request, record_id):
    try:
        record = RecordEvent.objects.select_related('user_task__level', 'user_task__evidence_template').get(
            id=record_id,
            user=request.app_user,
        )
    except RecordEvent.DoesNotExist:
        return api_error('record not found', code=4040, status=404)

    if request.method == 'DELETE':
        record.delete()
        update_user_achievements(request.app_user)
        return api_success({'record_id': record_id}, message='record deleted')

    payload = parse_json(request)
    updated_record, feedback = save_record(
        user=request.app_user,
        user_task=record.user_task,
        event_date=record.event_date,
        actual_value=payload.get('actual_value', record.actual_value),
        target_value=payload.get('target_value', record.target_value),
        status=payload.get('status', record.status),
        note=payload.get('note', record.note or ''),
        source_client=payload.get('source_client', record.source_client or 'wx-miniapp'),
    )
    return api_success(
        {
            'record_id': updated_record.id,
            'record': {
                'id': updated_record.id,
                'user_task_id': updated_record.user_task_id,
                'event_date': updated_record.event_date.strftime('%Y-%m-%d'),
                'status': updated_record.status,
                'completion_rate': float(updated_record.completion_rate),
                'actual_value': float(updated_record.actual_value),
                'target_value': float(updated_record.target_value),
                'unit': updated_record.unit,
                'level_code': updated_record.level_code,
                'note': updated_record.note or '',
            },
            'status': updated_record.status,
            'total_score': float(updated_record.total_score),
            'score': {
                'base_score': float(updated_record.base_score),
                'completion_rate': float(updated_record.completion_rate),
                'streak_bonus': float(updated_record.streak_bonus),
                'recovery_bonus': float(updated_record.recovery_bonus),
                'total_score': float(updated_record.total_score),
                'streak_count': updated_record.streak_count,
                'is_recovery': updated_record.is_recovery,
            },
            'feedback': {
                'title': feedback.feedback_title,
                'body': feedback.feedback_body,
                'short': feedback.feedback_short,
            },
        },
        message='record updated',
    )


@login_required
def get_diary_logic(request, date_str):
    entry_date = parse_date(date_str, default_now=False)
    diary = DiaryEntry.objects.filter(user=request.app_user, entry_date=entry_date).first()
    if not diary:
        return api_success({})
    return api_success(
        {
            'id': diary.id,
            'entry_date': diary.entry_date.strftime('%Y-%m-%d'),
            'content': diary.content,
            'mood_tag': diary.mood_tag,
            'updated_at': diary.updated_at.strftime('%Y-%m-%d %H:%M:%S'),
        }
    )


@csrf_exempt
@login_required
@require_http_methods(['POST'])
def diary_collection(request):
    payload = parse_json(request)
    entry_date = parse_date(payload.get('entry_date'))
    diary, _ = DiaryEntry.objects.update_or_create(
        user=request.app_user,
        entry_date=entry_date,
        defaults={
            'content': payload.get('content', ''),
            'mood_tag': payload.get('mood_tag'),
            'source_client': payload.get('source_client', 'wx-miniapp'),
        },
    )
    return api_success(
        {
            'id': diary.id,
            'entry_date': diary.entry_date.strftime('%Y-%m-%d'),
            'content': diary.content,
            'mood_tag': diary.mood_tag,
        },
        message='diary saved',
    )


@csrf_exempt
@login_required
@require_http_methods(['GET', 'DELETE'])
def diary_detail(request, date_str):
    if request.method == 'GET':
        return get_diary_logic(request, date_str)

    entry_date = parse_date(date_str, default_now=False)
    DiaryEntry.objects.filter(user=request.app_user, entry_date=entry_date).delete()
    return api_success({'entry_date': entry_date.strftime('%Y-%m-%d')}, message='diary deleted')


@login_required
@require_http_methods(['GET'])
def report_view(request):
    period_type = request.GET.get('period_type')
    if period_type not in {'day', 'week', 'month', 'year'}:
        return api_error('invalid period_type', code=4001)
    anchor_day = parse_date(request.GET.get('date'))
    return api_success(build_report(request.app_user, period_type, anchor_day))


@login_required
@require_http_methods(['GET'])
def achievements_view(request):
    ensure_seed_data()
    update_user_achievements(request.app_user)
    filter_value = request.GET.get('filter', 'all')
    queryset = request.app_user.achievements.select_related('achievement_definition').order_by(
        'achievement_definition__sort_order',
        'achievement_definition__id',
    )
    if filter_value == 'unlocked':
        queryset = queryset.filter(is_unlocked=True)
    elif filter_value == 'ongoing':
        queryset = queryset.filter(is_unlocked=False)
    results = [serialize_user_achievement(item) for item in queryset]
    stats = {
        'unlocked': request.app_user.achievements.filter(is_unlocked=True).count(),
        'ongoing': request.app_user.achievements.filter(is_unlocked=False).count(),
    }
    return api_success({'stats': stats, 'results': results})


@login_required
@require_http_methods(['GET'])
def achievement_detail_view(request, achievement_id):
    try:
        item = request.app_user.achievements.select_related('achievement_definition__task_template').get(
            achievement_definition_id=achievement_id
        )
    except Exception:
        return api_error('achievement not found', code=4040, status=404)

    definition = item.achievement_definition
    return api_success(
        {
            'id': definition.id,
            'achievement_code': definition.achievement_code,
            'title': definition.title,
            'description': definition.description,
            'task_template_code': definition.task_template.template_code if definition.task_template else None,
            'target_value': float(definition.target_value),
            'progress_value': float(item.progress_value),
            'progress_percent': float(item.progress_percent),
            'is_unlocked': item.is_unlocked,
        }
    )


@csrf_exempt
@login_required
@require_http_methods(['POST'])
def sync_batch_view(request):
    payload = parse_json(request)
    record_mappings = []
    diary_mappings = []

    for item in payload.get('records', []):
        try:
            user_task = UserTask.objects.select_related('level', 'evidence_template').get(
                id=item.get('user_task_id'),
                user=request.app_user,
            )
        except UserTask.DoesNotExist:
            continue
        record, _ = save_record(
            user=request.app_user,
            user_task=user_task,
            event_date=parse_date(item.get('event_date')),
            actual_value=item.get('actual_value'),
            target_value=item.get('target_value') or user_task.target_value,
            status=item.get('status'),
            note=item.get('note', ''),
            source_client='wx-miniapp',
        )
        record_mappings.append({'local_id': item.get('local_id'), 'server_id': record.id})

    for item in payload.get('diaries', []):
        diary, _ = DiaryEntry.objects.update_or_create(
            user=request.app_user,
            entry_date=parse_date(item.get('entry_date')),
            defaults={'content': item.get('content', ''), 'source_client': 'wx-miniapp'},
        )
        diary_mappings.append({'local_id': item.get('local_id'), 'server_id': diary.id})

    return api_success({'record_mappings': record_mappings, 'diary_mappings': diary_mappings}, message='sync success')

