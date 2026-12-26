"""Django settings for ERP backend modular monolith."""
from datetime import timedelta
import os
from pathlib import Path
import environ

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env(
    DEBUG=(bool, True),
    SECRET_KEY=(str, 'django-insecure-erp-dev-key-change-in-production-!@#$12345'),
    DATABASE_URL=(str, 'postgres://postgres:12345@localhost:5432/mdparoma_app'),
    ALLOWED_HOSTS=(list, ['*']),
    CORS_ALLOWED_ORIGINS=(list, [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'https://mdp-app-one.vercel.app',
    ]),
    CSRF_TRUSTED_ORIGINS=(list, [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'https://mdp-app-one.vercel.app',
        'https://mdp-backend-7qvc.onrender.com',
    ]),
)

env_file = BASE_DIR / '.env'
if env_file.exists():
    environ.Env.read_env(env_file)

SECRET_KEY = env('SECRET_KEY')
DEBUG = env('DEBUG')
_env_hosts = [h.strip() for h in env('ALLOWED_HOSTS') if h.strip()]
if '*' in _env_hosts:
    ALLOWED_HOSTS = ['*']
else:
    ALLOWED_HOSTS = list(dict.fromkeys(_env_hosts + [
        'localhost',
        '127.0.0.1',
        '.onrender.com',
        'mdp-backend-7qvc.onrender.com',
    ]))

INSTALLED_APPS = [
    # Django core apps
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # Third party packages
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    'django_filters',
    'drf_spectacular',

    # ERP Foundation & Common
    'common.apps.CommonConfig',

    # ERP Domain Apps
    'apps.accounts.apps.AccountsConfig',
    'apps.employees.apps.EmployeesConfig',
    'apps.masters.apps.MastersConfig',
    'apps.planning.apps.PlanningConfig',
    'apps.purchasing.apps.PurchasingConfig',
    'apps.shipping.apps.ShippingConfig',
    'apps.inward.apps.InwardConfig',
    'apps.inventory.apps.InventoryConfig',
    'apps.production.apps.ProductionConfig',
    'apps.sales.apps.SalesConfig',
    'apps.reports.apps.ReportsConfig',
    'apps.notifications.apps.NotificationsConfig',
    'apps.audit.apps.AuditConfig',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'apps.audit.middleware.AuditLogMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'
ASGI_APPLICATION = 'config.asgi.application'

# Database configuration
if env('DATABASE_URL', default=''):
    db_config = env.db('DATABASE_URL')
    # Windows libpq workaround for Neon/CNAME DNS failures: resolve IPv4 via Python
    # while keeping HOST intact for TLS SNI endpoint routing.
    host = db_config.get('HOST')
    if (
        db_config.get('ENGINE') == 'django.db.backends.postgresql'
        and host
        and host not in ('localhost', '127.0.0.1', '::1')
        and 'hostaddr' not in db_config.get('OPTIONS', {})
    ):
        try:
            import socket
            ipv4 = socket.getaddrinfo(host, int(db_config.get('PORT') or 5432), socket.AF_INET)[0][4][0]
            db_config.setdefault('OPTIONS', {})['hostaddr'] = ipv4
        except OSError:
            pass
    DATABASES = {
        'default': db_config
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': env('DB_ENGINE', default='django.db.backends.postgresql'),
            'NAME': env('DB_NAME', default='mdparoma_app'),
            'USER': env('DB_USER', default='postgres'),
            'PASSWORD': env('DB_PASSWORD', default='12345'),
            'HOST': env('DB_HOST', default='localhost'),
            'PORT': env('DB_PORT', default='5432'),
        }
    }

# Custom User Model
AUTH_USER_MODEL = 'accounts.User'

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator', 'OPTIONS': {'min_length': 8}},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STORAGES = {
    'default': {
        'BACKEND': 'django.core.files.storage.FileSystemStorage',
    },
    'staticfiles': {
        'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage',
    },
}

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# REST Framework
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'DEFAULT_PAGINATION_CLASS': 'common.pagination.StandardResultsSetPagination',
    'PAGE_SIZE': 20,
    'DEFAULT_FILTER_BACKENDS': (
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ),
    'EXCEPTION_HANDLER': 'common.exceptions.custom_exception_handler',
    'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema',
}

# Simple JWT
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=120),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'UPDATE_LAST_LOGIN': True,
    'ALGORITHM': 'HS256',
    'SIGNING_KEY': SECRET_KEY,
    'AUTH_HEADER_TYPES': ('Bearer',),
    'USER_ID_FIELD': 'id',
    'USER_ID_CLAIM': 'user_id',
}

# CORS configuration
CORS_ALLOW_ALL_ORIGINS = DEBUG
_default_cors_origins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://mdp-app-one.vercel.app',
]
_env_cors_origins = [o.strip().rstrip('/') for o in env('CORS_ALLOWED_ORIGINS') if o.strip()]
CORS_ALLOWED_ORIGINS = list(dict.fromkeys(_default_cors_origins + _env_cors_origins))
CORS_ALLOWED_ORIGIN_REGEXES = [
    r'^https://.*\.vercel\.app$',
]

_default_csrf_origins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://mdp-app-one.vercel.app',
    'https://mdp-backend-7qvc.onrender.com',
]
_env_csrf_origins = [o.strip().rstrip('/') for o in env('CSRF_TRUSTED_ORIGINS') if o.strip()]
CSRF_TRUSTED_ORIGINS = list(dict.fromkeys(_default_csrf_origins + _env_csrf_origins))
CORS_ALLOW_CREDENTIALS = True

# OpenAPI / Swagger
SPECTACULAR_SETTINGS = {
    'TITLE': 'Startup ERP REST API',
    'DESCRIPTION': 'Production-ready Inventory, Purchase, Production, Sales & ERP API for Incense & Fragrance Manufacturing',
    'VERSION': '1.0.0',
    'SERVE_INCLUDE_SCHEMA': False,
    'COMPONENT_SPLIT_REQUEST': True,
}

# Email & Low-Stock Admin Alerts Configuration
EMAIL_HOST = env('EMAIL_HOST', default='')
EMAIL_PORT = env.int('EMAIL_PORT', default=587)
EMAIL_USE_TLS = env.bool('EMAIL_USE_TLS', default=True)
EMAIL_HOST_USER = env('EMAIL_HOST_USER', default='')
EMAIL_HOST_PASSWORD = env('EMAIL_HOST_PASSWORD', default='')
DEFAULT_FROM_EMAIL = env('DEFAULT_FROM_EMAIL', default='alerts@mdparoma.com')
EMAIL_BACKEND = env(
    'EMAIL_BACKEND',
    default='django.core.mail.backends.smtp.EmailBackend'
    if EMAIL_HOST
    else 'django.core.mail.backends.console.EmailBackend',
)
ADMIN_ALERT_EMAILS = env.list('ADMIN_ALERT_EMAILS', default=[])

