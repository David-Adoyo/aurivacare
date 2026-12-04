import type { Metadata } from "next";
import { requireStaff } from "@/server/auth/session";
import { Card, PageHead } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input } from "@/components/app/fields";
import { adminChangePassword } from "@/server/actions/admin";

export const metadata: Metadata = { title: "Change password · Admin", robots: { index: false } };

export default async function ChangePassword() {
  await requireStaff();
  return (
    <>
      <PageHead eyebrow="Account" title="Change password">
        Use at least 12 characters. A password manager can create and remember a strong one for you.
      </PageHead>
      <Card className="max-w-[560px]">
        <ActionForm action={adminChangePassword} resetOnSuccess className="grid gap-4">
          <Input name="current" label="Current password" type="password" autoComplete="current-password" required />
          <Input name="next" label="New password" type="password" autoComplete="new-password" minLength={12} required />
          <Input name="confirm" label="Repeat new password" type="password" autoComplete="new-password" minLength={12} required />
          <SubmitButton className="btn btn-ink w-fit">Change password</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
