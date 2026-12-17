import { headers } from "next/headers";
import { configured, identity, loadStudy } from "../lib/server";
import { fresh } from "../lib/study";
import { parsePack } from "../lib/pack";
import cache from "../samples/cache.json";
import rag from "../samples/rag.json";
import aws from "../samples/aws.json";
import { Studio } from "./studio";

export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ sample?: string; local?: string; error?: string }>;
}) {
  const params = await searchParams;
  const id = await identity(await headers());
  const local = !configured() && params.local === "1";
  const sample = !local && (!id || !!params.sample);
  const data = sample
    ? { revision: 0, study: fresh([cache, rag, aws].map(parsePack)) }
    : local
      ? { revision: 0, study: fresh() }
      : await loadStudy(id!);
  return (
    <Studio
      initial={data}
      mode={sample ? "sample" : local ? "local" : "cloud"}
      signedIn={!!id}
      available={configured()}
      authError={!!params.error}
    />
  );
}
