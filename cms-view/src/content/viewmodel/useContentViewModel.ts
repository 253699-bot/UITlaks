import { useState } from 'react';
import type { ContentSection } from '@content/model/content.model';
import { SECTIONS } from '@content/service/content-schema.service';

export function useContentViewModel() {
  const [section, setSection] = useState<ContentSection>('posts');
  return { sections: SECTIONS, section, setSection };
}
