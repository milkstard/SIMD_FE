import { hasResponderRole } from '@/shared/commentVisibility';
import { useCurrentUser } from './useCurrentUser';

/** True for Responder / TeamLead / Admin; false while `/me` loads or fails, so responder-only UI never flashes. */
export function useIsResponder(): boolean {
  const { data } = useCurrentUser();
  return hasResponderRole(data?.roles);
}
