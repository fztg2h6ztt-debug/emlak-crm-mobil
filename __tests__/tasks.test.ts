import { rowToTask, taskToRow } from '../src/lib/rows';
import { assigneeLabel, myTasks, teamChoices } from '../src/lib/tasks';

const members = [{ userId: 'u1', name: 'Salih' }, { userId: 'u2', name: 'Ayşe' }, { userId: 'u3', name: 'Mert' }];
const T = (id: string, to?: string) => ({ id, text: id, due: '', done: false, ...(to ? { to } : {}) });

describe('görev atama', () => {
  it('tek kişilik ofiste ya da yerel kullanımda seçici çıkmaz', () => {
    expect(teamChoices([members[0]], 'u1').ids).toEqual([]);
    expect(teamChoices(members, undefined).ids).toEqual([]);
  });
  it('seçicide önce siz, "Ben" olarak', () => {
    const c = teamChoices(members, 'u2');
    expect(c.ids).toEqual(['u2', 'u1', 'u3']);
    expect(c.labels.u2).toBe('Ben');
    expect(c.labels.u1).toBe('Salih');
  });
  it('bana ait olanlar: bana atananlar ve kimseye atanmamışlar', () => {
    const ts = [T('a', 'u1'), T('b', 'u2'), T('c')];
    expect(myTasks(ts, 'u2').map((t) => t.id)).toEqual(['b', 'c']);
    expect(myTasks(ts, undefined)).toHaveLength(3);
  });
  it('satırdaki atama yazısı', () => {
    expect(assigneeLabel(T('a', 'u2'), members, 'u1')).toBe('Ayşe yapacak');
    expect(assigneeLabel(T('a', 'u1'), members, 'u1')).toBe('Size atandı');
    expect(assigneeLabel(T('a'), members, 'u1')).toBe('');
    expect(assigneeLabel(T('a', 'u9'), members, 'u1')).toBe('Ofisten ayrılan biri yapacaktı');
  });
  it('veritabanı satırına atanan kişi yazılır ve geri okunur', () => {
    expect(taskToRow(T('a', 'u2')).assigned_to).toBe('u2');
    expect(taskToRow(T('a')).assigned_to).toBeNull();
    expect(rowToTask({ id: 'a', text: 'x', due: null, done: false, assigned_to: 'u3' }).to).toBe('u3');
    expect(rowToTask({ id: 'a', text: 'x', due: null, done: false }).to).toBeUndefined();
  });
});
