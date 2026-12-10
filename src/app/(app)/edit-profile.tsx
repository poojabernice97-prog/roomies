import { router } from 'expo-router';

import { ProfileForm } from '@/components/profile-form';
import { Screen } from '@/components/ui';
import { useSession } from '@/context/session';

export default function EditProfileScreen() {
  const { profile, saveProfile } = useSession();
  return (
    <Screen scroll>
      <ProfileForm
        initial={profile}
        submitLabel="Save profile"
        onSubmit={async (input) => {
          await saveProfile(input);
          router.back();
        }}
      />
    </Screen>
  );
}
