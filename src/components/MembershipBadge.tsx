import { formatMembershipRemainingLabel } from '../utils/membership';

type Props = {
  user: Record<string, unknown> | null | undefined;
};

function labelFromUser(user: Props['user']): string | null {
  return formatMembershipRemainingLabel(
    user as Parameters<typeof formatMembershipRemainingLabel>[0],
  );
}

/** Üye adının yanında kalan süre. Oturum yenilemesi App içindeki dakikalık kontroldedir. */
export function MembershipBadge({ user }: Props) {
  const label = labelFromUser(user);
  if (!label) return null;

  return (
    <span className="ilsa-membership-badge" title="Üyelik süresi">
      {label}
    </span>
  );
}
