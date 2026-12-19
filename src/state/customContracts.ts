// Ofisin kendi sözleşme şablonlarının saklanması.
// Sunucuda contract_templates tablosu varsa oradan okunur ve yazılır (ofisteki herkes görür, yalnızca ofis sahibi değiştirir).
// Tablo yoksa ya da ortak ofis kullanılmıyorsa şablonlar bu telefonda saklanır; tablo eklenince telefondakiler
// ofis sahibinin telefonundan bir kez sunucuya taşınır.
import { useCallback, useEffect, useState } from 'react';

import { cleanTemplate, type CustomTemplate } from '../lib/customContracts';
import { supabase } from '../lib/supabase';
import { usePref } from './prefs';
import { useStore } from './Store';

type Mode = 'loading' | 'server' | 'local';

export function useCustomTemplates() {
  const { cloud, me } = useStore();
  const office = me?.officeId ?? 'yerel';
  const [local, setLocal, localReady] = usePref<CustomTemplate[]>(`custom-contracts-v1:${office}`, []);
  const [server, setServer] = useState<CustomTemplate[]>([]);
  const [mode, setMode] = useState<Mode>(cloud && supabase ? 'loading' : 'local');
  const [error, setError] = useState('');
  const owner = !cloud || me?.role === 'owner';

  const load = useCallback(async () => {
    if (!cloud || !supabase) return setMode('local');
    const { data, error: e } = await supabase.from('contract_templates').select('id, title, body, signs').order('updated_at', { ascending: false }).limit(200);
    if (e) return setMode('local');
    setServer((data ?? []).map((r) => ({ id: String(r.id), title: String(r.title ?? ''), body: String(r.body ?? ''), signs: String(r.signs ?? '') })));
    setMode('server');
  }, [cloud]);

  useEffect(() => {
    load();
  }, [load, office]);

  // Tablo sonradan eklendiyse ofis sahibinin telefonundaki şablonlar bir kez sunucuya taşınır.
  useEffect(() => {
    if (mode !== 'server' || !owner || !localReady || !local.length || !supabase) return;
    const rows = local.filter((t) => !server.some((x) => x.id === t.id)).map((t) => ({ id: t.id, title: t.title, body: t.body, signs: t.signs }));
    if (!rows.length) {
      setLocal([]);
      return;
    }
    supabase
      .from('contract_templates')
      .upsert(rows, { onConflict: 'id' })
      .then(({ error: e }) => {
        if (e) return;
        setLocal([]);
        load();
      });
  }, [mode, owner, localReady, local, server, setLocal, load]);

  const list = mode === 'server' ? server : local;

  const save = useCallback(
    async (t: CustomTemplate): Promise<boolean> => {
      const c = cleanTemplate(t);
      if (!c) return false;
      setError('');
      if (mode === 'server' && supabase) {
        const { error: e } = await supabase.from('contract_templates').upsert({ ...c, updated_at: new Date().toISOString() }, { onConflict: 'id' });
        if (e) {
          setError('Şablon kaydedilemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.');
          return false;
        }
        await load();
        return true;
      }
      setLocal((old) => [c, ...old.filter((x) => x.id !== c.id)]);
      return true;
    },
    [mode, load, setLocal],
  );

  const remove = useCallback(
    async (id: string) => {
      setError('');
      if (mode === 'server' && supabase) {
        const { error: e } = await supabase.from('contract_templates').delete().eq('id', id);
        if (e) return setError('Şablon silinemedi. Tekrar deneyin.');
        await load();
        return;
      }
      setLocal((old) => old.filter((x) => x.id !== id));
    },
    [mode, load, setLocal],
  );

  return { list, mode, owner, save, remove, error, ready: mode !== 'loading' && localReady };
}
