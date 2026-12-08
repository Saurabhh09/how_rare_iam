import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";

const links = [
  { href: "/methodology", label: "Methodology" },
  { href: "/about", label: "About" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-line/80 bg-paper/88 backdrop-blur-[6px]">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-6 px-5 sm:px-8">
        <Link href="/" className="group flex items-baseline gap-2.5">
          <span className="font-display text-[1.15rem] leading-none tracking-[-0.02em]">
            How Rare Am I
          </span>
          <span className="h-1.5 w-1.5 translate-y-[-1px] rounded-full bg-violet transition-transform duration-300 group-hover:scale-150" />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-7 sm:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="label-mono text-ink-soft transition-colors hover:text-violet"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <ButtonLink href="/quiz" size="sm" variant="outline" className="shrink-0">
          Take the quiz
        </ButtonLink>
      </div>
    </header>
  );
}
