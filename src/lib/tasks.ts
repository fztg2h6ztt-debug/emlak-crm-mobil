import type { Task } from '../data/types';

export interface TeamMember { userId: string; name: string }

/** Ekip seçicisi için seçenekler: önce siz, sonra diğerleri. Tek kişilik ofiste boş döner. */
export function teamChoices(members: TeamMember[], meId: string | undefined): { ids: string[]; labels: Record<string, string> } {
  if (!meId || members.length < 2) return { ids: [], labels: {} };
  const sorted = [...members].sort((a, b) => (a.userId === meId ? -1 : b.userId === meId ? 1 : 0));
  const labels: Record<string, string> = {};
  for (const m of sorted) labels[m.userId] = m.userId === meId ? 'Ben' : m.name || 'İsimsiz';
  return { ids: sorted.map((m) => m.userId), labels };
}

/** Kişinin görevleri: kendisine atananlar ve kimseye atanmamış ofis görevleri. */
export function myTasks(tasks: Task[], meId: string | undefined): Task[] {
  if (!meId) return tasks;
  return tasks.filter((t) => !t.to || t.to === meId);
}

/** Satırda gösterilecek kısa atama bilgisi. Siz ya da kimse değilse boş. */
export function assigneeLabel(t: Task, members: TeamMember[], meId: string | undefined): string {
  if (!t.to) return '';
  if (t.to === meId) return 'Size atandı';
  const m = members.find((x) => x.userId === t.to);
  return m ? `${m.name || 'İsimsiz'} yapacak` : 'Ofisten ayrılan biri yapacaktı';
}
