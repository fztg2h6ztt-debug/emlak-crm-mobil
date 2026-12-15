import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';
import { st as ui } from './ui';
import { tx } from '../lib/i18n';

/** Seçili öğe üstte; dokununca liste açılır. Seçim kaldırılabilir. */
export function Picker({ items, value, onChange, empty }: { items: { id: string; title: string; sub: string }[]; value: string; onChange: (id: string) => void; empty: string }) {
  const [open, setOpen] = useState(false);
  const cur = items.find((i) => i.id === value);
  return (
    <View style={{ marginBottom: 14 }}>
      <Pressable onPress={() => setOpen((o) => !o)} style={[s.sel, open && { borderColor: colors.ink }]} accessibilityRole="button">
        <Text style={[cur ? ui.bold : ui.meta, { flex: 1, fontSize: 16 }]} numberOfLines={1}>{cur ? cur.title : tx('Seçilmedi')}</Text>
        <Text style={ui.meta}>{open ? tx('Kapat') : tx('Seç')}</Text>
      </Pressable>
      {open && (
        <View style={s.list}>
          {value ? (
            <Pressable onPress={() => { onChange(''); setOpen(false); }} style={s.item}>
              <Text style={[ui.meta, { color: colors.brick }]}>{tx('Seçimi kaldır')}</Text>
            </Pressable>
          ) : null}
          {items.length === 0 && <Text style={[ui.meta, { padding: 12 }]}>{empty}</Text>}
          {items.map((i) => (
            <Pressable key={i.id} onPress={() => { onChange(i.id); setOpen(false); }} style={[s.item, i.id === value && { backgroundColor: colors.lineSoft }]}>
              <Text style={[ui.bold, { fontSize: 15 }]} numberOfLines={1}>{i.title}</Text>
              <Text style={ui.meta} numberOfLines={1}>{i.sub}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  sel: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 8, backgroundColor: colors.surface },
  list: { marginTop: 6, borderWidth: 1, borderColor: colors.line, borderRadius: 8, backgroundColor: colors.surface, overflow: 'hidden' },
  item: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
});
