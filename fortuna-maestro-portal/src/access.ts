import { computeAccess } from '@/services/domainRules';
import type { CurrentUserContext } from '@/types/domain';

export default function access(initialState: { currentUser?: CurrentUserContext } | undefined) {
  return computeAccess(initialState?.currentUser);
}
