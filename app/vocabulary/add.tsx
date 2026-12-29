import { router } from 'expo-router';

import { VocabularyForm } from '@/src/components/vocabulary/VocabularyForm';

export default function AddVocabularyScreen() {
  return (
    <VocabularyForm
      submitLabel="Add word"
      onSaved={() => router.back()}
      onCancel={() => router.back()}
    />
  );
}
