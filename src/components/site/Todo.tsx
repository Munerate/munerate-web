import { TODOS, type TodoId } from "@/content/todos";

/**
 * A fact the site needs and does not have. Rendered visibly instead of a
 * plausible guess; the full list is src/content/todos.ts.
 */
export function Todo({ id }: { id: TodoId }) {
  return (
    <span className="todo" data-todo={id}>
      {TODOS[id].label}
    </span>
  );
}
