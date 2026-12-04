/** Shape every server action returns to <ActionForm>. */
export type ActionState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string>;
  data?: Record<string, unknown>;
} | null;
