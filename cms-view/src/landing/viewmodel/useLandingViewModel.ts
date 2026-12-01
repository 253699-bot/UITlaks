import { useEffect, useState } from 'react';
import type { LandingContent } from '@landing/model/landing.model';
import { DEFAULT_LANDING, MANAGED_PIECES, landingService } from '@landing/service/landing.service';

export function useLandingViewModel() {
  const [content, setContent] = useState<LandingContent>(DEFAULT_LANDING);
  const [fromCms, setFromCms] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    landingService
      .load(controller.signal)
      .then((result) => {
        setContent(result.content);
        setFromCms(result.fromCms);
      })
      .catch(() => undefined);
    landingService.installBeacon();
    document.title = 'UI Talks CMS';
    return () => controller.abort();
  }, []);

  return { content, fromCms, pieces: MANAGED_PIECES };
}
