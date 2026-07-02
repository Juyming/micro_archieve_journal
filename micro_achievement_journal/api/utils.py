import json
from decimal import Decimal

from django.http import JsonResponse


def api_success(data=None, message='ok', status=200):
    return JsonResponse(
        {
            'code': 0,
            'message': message,
            'data': data if data is not None else {},
        },
        status=status,
        json_dumps_params={'ensure_ascii': False},
    )


def api_error(message='error', code=4000, status=400, errors=None):
    payload = {
        'code': code,
        'message': message,
    }
    if errors is not None:
        payload['errors'] = errors
    return JsonResponse(payload, status=status, json_dumps_params={'ensure_ascii': False})


def parse_json(request):
    if not request.body:
        return {}
    return json.loads(request.body.decode('utf-8'))


def to_decimal(value, default='0'):
    if value in (None, ''):
        return Decimal(default)
    return Decimal(str(value))


def to_float(value):
    if value is None:
        return 0.0
    return float(value)
