"use client";

import Link from "next/link";

type PageBackLinkProps = {
  href: string;
  label: string;
};

export function PageBackLink({ href, label }: PageBackLinkProps) {
  return (
    <div>
      <Link
        href={href}
        aria-label={label}
        className="group inline-flex min-h-11 w-full items-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-1 sm:w-auto"
      >
        <span className="mr-2 text-base transition group-hover:-translate-x-0.5" aria-hidden>
          ←
        </span>
        <span>{label}</span>
      </Link>
    </div>
  );
}
