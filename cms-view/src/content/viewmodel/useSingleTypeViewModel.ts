import { useEffect, useState } from 'react';
import type { SingleTypeId, SingleTypeValues } from '@content/model/content.model';
import { contentService } from '@content/service/content.service';
import { SINGLE_TYPES } from '@content/service/content-schema.service';
import type { Notify } from '@shared/model/shared.model';

export function useSingleTypeViewModel(token: string, id: SingleTypeId, onNotify: Notify) {
  const [values, setValues] = useState<SingleTypeValues>({});
  const [initial, setInitial] = useState<SingleTypeValues>({});
  const [exists, setExists] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    contentService
      .loadSingle(token, id)
      .then((result) => {
        if (!active) return;
        setValues(result.values);
        setInitial(result.values);
        setExists(result.exists);
      })
      .catch((reason: Error) => active && setError(reason.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [token, id]);

  const save = async (publish: boolean) => {
    setSaving(true);
    try {
      await contentService.saveSingle(token, id, values, publish);
      setInitial(values);
      setExists(true);
      onNotify(publish ? `${SINGLE_TYPES[id].label}: publicado.` : `${SINGLE_TYPES[id].label}: borrador guardado.`);
    } catch (reason) {
      onNotify((reason as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const dirty = Object.keys(values).some((key) => values[key] !== initial[key]);

  return {
    def: SINGLE_TYPES[id],
    values,
    exists,
    loading,
    error,
    saving,
    dirty,
    setField: (name: string, value: string) => setValues((prev) => ({ ...prev, [name]: value })),
    save,
  };
}
