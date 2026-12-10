import { ProfileForm } from '@/components/profile-form';
import { Screen } from '@/components/ui';
import { useSession } from '@/context/session';

export default function OnboardingScreen() {
  const { profile, saveProfile } = useSession();
  return (
    <Screen scroll>
      <ProfileForm initial={profile} submitLabel="See roommates" onSubmit={saveProfile} />
    </Screen>
  );
}
