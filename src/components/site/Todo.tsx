import type { TodoId } from "@/content/todos";

/**
 * A fact the site needs and does not have. This is a public site, so the
 * marker renders nothing: the missing item is tracked in
 * src/content/todos.ts (printed in the admin area), and the page must read
 * correctly without it. Do not write a sentence that depends on it.
 */
export function Todo({ id }: { id: TodoId }) {
  void id;
  return null;
}
