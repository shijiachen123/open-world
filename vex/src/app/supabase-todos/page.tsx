import {cookies} from 'next/headers';
import {createClient} from '@/utils/supabase/server';

export const dynamic = 'force-dynamic';

type TodoRow = {id: string; name?: string | null};

export default async function SupabaseTodosPage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {data: todos, error} = await supabase.from('todos').select();

  if (error) {
    return (
      <div className="mx-auto max-w-lg space-y-3 p-6 text-foreground">
        <h1 className="vex-h3">Supabase 待办</h1>
        <p className="text-sm text-muted-foreground">查询失败：{error.message}</p>
        <p className="text-xs text-muted-foreground/80">
          在 Supabase 中创建 <code className="text-primary">todos</code> 表并配置 RLS 后刷新本页；不需要时可删除{' '}
          <code className="text-primary">src/app/supabase-todos</code>。
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg p-6 text-foreground">
      <h1 className="vex-h3 mb-4">Todos</h1>
      <ul className="list-inside list-disc space-y-1 text-sm">
        {(todos as TodoRow[] | null)?.map((todo) => (
          <li key={todo.id}>{todo.name ?? todo.id}</li>
        ))}
      </ul>
    </div>
  );
}
