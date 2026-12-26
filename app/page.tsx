import { Account } from "./account";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return <Account loginError={!!(await searchParams).error} />;
}
