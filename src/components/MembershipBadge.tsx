import { formatMembershipRemainingLabel } from '../utils/membership';
import { useI18n } from '../i18n';

type Props = {
  user: { role?: string; plan?: string; expiresAt?: string | null } | null | undefined;
};

export function MembershipBadge({ user }: Props) {
  const { t } = useI18n();
  const label = formatMembershipRemainingLabel(
    user as Parameters<typeof formatMembershipRemainingLabel>[0],
    t,
  );
  if (!label) return null;
  return (
    <span
      className="ilsa-membership-badge text-[11px] font-semibold text-emerald-400"
      title={t('membership.tooltip')}
    >
      {label}
    </span>
  );
}
