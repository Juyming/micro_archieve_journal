import json
from unittest.mock import patch

from django.test import Client, TestCase


class WeChatLoginTests(TestCase):
    def setUp(self):
        self.client = Client()

    @patch('api.views.exchange_wechat_code')
    def test_wx_login_creates_real_user_from_wechat_identity(self, exchange_mock):
        exchange_mock.return_value = {
            'openid': 'openid-real-user',
            'unionid': 'unionid-real-user',
            'session_key': 'session-key',
        }

        response = self.client.post(
            '/api/v1/auth/wx-login',
            data=json.dumps(
                {
                    'code': 'real-code',
                    'nickname': 'Test User',
                    'avatar_url': 'https://example.com/avatar.png',
                }
            ),
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body['code'], 0)
        self.assertEqual(body['data']['user']['wechat_openid'], 'openid-real-user')
        self.assertEqual(body['data']['user']['nickname'], 'Test User')
        self.assertTrue(body['data']['token'])

    def test_current_user_requires_login(self):
        response = self.client.get('/api/v1/users/me')
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json()['code'], 401)

    def test_legacy_token_without_version_is_rejected(self):
        from django.core import signing

        legacy_token = signing.dumps({'user_id': 1}, salt='micro-achievement-auth')
        response = self.client.get(
            '/api/v1/users/me',
            HTTP_AUTHORIZATION=f'Bearer {legacy_token}',
        )
        self.assertEqual(response.status_code, 401)
