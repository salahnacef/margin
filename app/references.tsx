import { ArrowUpRight } from "lucide-react";

function label(url: URL) {
  const [, service] = url.pathname.split("/");
  if (service === "aws-certification") return "Exam guide";
  const page = url.pathname
    .split("/")
    .at(-1)
    ?.replace(/\.html?$/, "");
  const title = (!page || /^what-?is|^overview$/i.test(page) ? service : page)
    .replace(/-/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2");
  return title ? title[0].toUpperCase() + title.slice(1) : "Reference";
}

export function References({ links }: { links: string[] }) {
  const urls = [...new Set(links)]
    .map((link) => new URL(link))
    .filter(
      (url) =>
        url.origin === "https://docs.aws.amazon.com" &&
        !url.username &&
        !url.password,
    );
  if (!urls.length) return null;
  return (
    <div className="references">
      <span>AWS documentation</span>
      {urls.map((url) => (
        <a
          key={url.href}
          href={url.href}
          target="_blank"
          rel="noopener noreferrer"
        >
          {label(url)} <ArrowUpRight aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}
