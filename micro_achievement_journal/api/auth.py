import json
from functools import wraps
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import urlopen

from django.conf import settings
from django.core import signing
from django.http import JsonResponse

from .models import AppUser


TOKEN_SALT = 'micro-achievement-auth'
TOKEN_MAX_AGE = 60 * 60 * 24 * 30


def create_token(user):
    return signing.dumps(
        {
            'user_id': user.id,
            'token_version': settings.AUTH_TOKEN_VERSION,
        },
        salt=TOKEN_SALT,
    )


def exchange_wechat_code(code):
    app_id = settings.WECHAT_APP_ID
    app_secret = settings.WECHAT_APP_SECRET

    if not app_id or not app_secret:
        raise ValueError('WECHAT_APP_ID or WECHAT_APP_SECRET is not configured')

    query = urlencode(
        {
            'appid': app_id,
            'secret': app_secret,
            'js_code': code,
            'grant_type': 'authorization_code',
        }
    )
    request_url = f'{settings.WECHAT_JSCODE2SESSION_URL}?{query}'

    try:
        with urlopen(request_url, timeout=settings.WECHAT_REQUEST_TIMEOUT) as response:
            payload = json.loads(response.read().decode('utf-8'))
    except URLError as exc:
        raise RuntimeError('failed to reach WeChat login service') from exc

    if payload.get('errcode'):
        raise RuntimeError(payload.get('errmsg') or 'WeChat login failed')

    if not payload.get('openid'):
        raise RuntimeError('openid missing in WeChat login response')

    return payload


def parse_token(token):
    data = signing.loads(token, salt=TOKEN_SALT, max_age=TOKEN_MAX_AGE)
    if data.get('token_version') != settings.AUTH_TOKEN_VERSION:
        raise signing.BadSignature('token version mismatch')
    return AppUser.objects.get(id=data['user_id'], status='active')


def get_bearer_token(request):
    auth_header = request.headers.get('Authorization', '')
    if not auth_header.startswith('Bearer '):
        return ''
    return auth_header.split(' ', 1)[1].strip()


def get_request_user(request):
    token = get_bearer_token(request)
    if not token:
        return None
    try:
        return parse_token(token)
    except Exception:
        return None


def login_required(view_func):
    @wraps(view_func)
    def wrapper(request, *args, **kwargs):
        user = get_request_user(request)
        if not user:
            return JsonResponse(
                {'code': 401, 'message': 'Unauthorized'},
                status=401,
                json_dumps_params={'ensure_ascii': False},
            )
        request.app_user = user
        return view_func(request, *args, **kwargs)

    return wrapper
