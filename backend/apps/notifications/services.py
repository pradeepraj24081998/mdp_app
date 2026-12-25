import logging
from decimal import Decimal
from django.conf import settings
from django.core.mail import send_mail
from django.db.models import Sum
from django.utils import timezone
from datetime import timedelta

logger = logging.getLogger(__name__)


class NotificationService:
    """
    Centralized service for in-app notifications and automatic admin email alerts.
    """

    @classmethod
    def get_admin_alert_emails(cls) -> list[str]:
        """
        Collects unique admin email IDs from settings.ADMIN_ALERT_EMAILS
        and all active admin/superuser accounts.
        """
        from apps.accounts.models import User

        emails = set()

        # 1. Configured alert email IDs in environment/settings
        configured = getattr(settings, 'ADMIN_ALERT_EMAILS', []) or []
        for email in configured:
            cleaned = (email or '').strip()
            if cleaned and '@' in cleaned:
                emails.add(cleaned.lower())

        # 2. Active superusers & staff
        admin_users = User.objects.filter(
            is_active=True
        ).filter(
            is_superuser=True
        ).values_list('email', flat=True)
        for email in admin_users:
            cleaned = (email or '').strip()
            if cleaned and '@' in cleaned:
                emails.add(cleaned.lower())

        # 3. Users with ADMIN / SUPER_ADMIN role
        role_emails = User.objects.filter(
            is_active=True,
            user_roles__role__code__in=['SUPER_ADMIN', 'ADMIN', 'MANAGER'],
            user_roles__is_deleted=False,
        ).values_list('email', flat=True)
        for email in role_emails:
            cleaned = (email or '').strip()
            if cleaned and '@' in cleaned:
                emails.add(cleaned.lower())

        return sorted(emails)

    @classmethod
    def send_admin_email(cls, subject: str, message: str, recipients: list[str] | None = None) -> bool:
        """
        Sends an email to admin email IDs. Never crashes the main stock transaction.
        """
        to_list = recipients if recipients is not None else cls.get_admin_alert_emails()
        if not to_list:
            logger.warning("Low stock email skipped: no admin email IDs configured.")
            return False

        from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', 'alerts@mdparoma.com')
        try:
            send_mail(
                subject=subject,
                message=message,
                from_email=from_email,
                recipient_list=to_list,
                fail_silently=False,
            )
            logger.info("Sent admin alert email '%s' to %s", subject, to_list)
            return True
        except Exception as exc:
            logger.warning("Failed to send admin alert email '%s': %s", subject, exc)
            return False

    @classmethod
    def check_and_alert_low_stock(cls, *, material=None, product=None, force_email: bool = False) -> bool:
        """
        Checks total usable stock across all locations for a material or product.
        If usable stock <= minimum_stock (and minimum_stock > 0):
          1. Creates an in-app Notification (deduplicated for 6 hours if unread).
          2. Automatically sends an email to all admin email IDs.
        Returns True if an alert was created/sent.
        """
        from apps.inventory.models import StockBalance
        from .models import Notification

        if not material and not product:
            return False

        if material:
            min_stock = Decimal(str(material.minimum_stock or 0))
            if min_stock <= Decimal('0'):
                return False
            total_usable = (
                StockBalance.objects.filter(material=material)
                .aggregate(total=Sum('usable_quantity'))['total']
                or Decimal('0')
            )
            item_name = material.name
            item_code = material.material_code
            item_type = 'Raw Material'
            unit_code = material.unit.code if material.unit else ''
            ref_id = material.id
            ref_module = 'MATERIAL'
        else:
            min_stock = Decimal(str(product.minimum_stock or 0))
            if min_stock <= Decimal('0'):
                return False
            total_usable = (
                StockBalance.objects.filter(product=product)
                .aggregate(total=Sum('usable_quantity'))['total']
                or Decimal('0')
            )
            item_name = product.product_name
            item_code = product.product_code
            item_type = 'Product'
            unit_code = product.unit.code if product.unit else ''
            ref_id = product.id
            ref_module = 'PRODUCT'

        if total_usable > min_stock:
            return False

        # Avoid duplicate spam notifications within 6 hours unless forced
        if not force_email:
            recent_cutoff = timezone.now() - timedelta(hours=6)
            exists = Notification.objects.filter(
                is_deleted=False,
                notification_type='LOW_STOCK',
                reference_module=ref_module,
                reference_id=ref_id,
                created_at__gte=recent_cutoff,
            ).exists()
            if exists:
                return False

        status_word = 'OUT OF STOCK' if total_usable <= Decimal('0') else 'LOW STOCK'
        title = f"{status_word}: {item_name} ({item_code})"
        msg = (
            f"{item_type} '{item_name}' ({item_code}) is low on stock. "
            f"Current Stock: {total_usable:.2f} {unit_code} | Minimum Stock: {min_stock:.2f} {unit_code}. "
            f"Please restock immediately."
        )

        # 1. Create broadcast in-app notification for admins/managers
        Notification.objects.create(
            recipient=None,
            title=title,
            message=msg,
            notification_type='LOW_STOCK',
            reference_module=ref_module,
            reference_id=ref_id,
        )

        # 2. Send automatic email to admin email IDs
        email_subject = f"[MDP Aroma] {title}"
        email_body = (
            f"Low Stock Alert - MDP Aroma ERP\n\n"
            f"Item Type: {item_type}\n"
            f"Item Name: {item_name}\n"
            f"Item Code: {item_code}\n"
            f"Current Stock: {total_usable:.2f} {unit_code}\n"
            f"Minimum Stock: {min_stock:.2f} {unit_code}\n"
            f"Status: {status_word}\n\n"
            f"Please log in to the system to replenish stock."
        )
        cls.send_admin_email(email_subject, email_body)
        return True

    @classmethod
    def check_all_low_stock(cls, force_email: bool = False) -> dict:
        """
        Scans all active materials and products and sends low-stock alerts where needed.
        """
        from apps.masters.models import Material, Product

        alerts_sent = 0
        for mat in Material.objects.filter(is_deleted=False, minimum_stock__gt=0).select_related('unit'):
            if cls.check_and_alert_low_stock(material=mat, force_email=force_email):
                alerts_sent += 1

        for prod in Product.objects.filter(is_deleted=False, minimum_stock__gt=0).select_related('unit'):
            if cls.check_and_alert_low_stock(product=prod, force_email=force_email):
                alerts_sent += 1

        return {
            'alerts_triggered': alerts_sent,
            'admin_emails': cls.get_admin_alert_emails(),
        }
