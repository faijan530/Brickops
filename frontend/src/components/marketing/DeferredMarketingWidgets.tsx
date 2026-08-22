"use client";

import dynamic from "next/dynamic";
import { Component, ReactNode, useEffect, useRef, useState } from "react";
import { DemoLeadForm } from "./DemoLeadForm";

function retryImport<T>(fn: () => Promise<T>, retriesLeft = 2, interval = 500): Promise<T> {
  return new Promise((resolve, reject) => {
    fn()
      .then(resolve)
      .catch((error) => {
        if (retriesLeft > 0) {
          setTimeout(() => {
            retryImport(fn, retriesLeft - 1, interval).then(resolve, reject);
          }, interval);
        } else {
          reject(error);
        }
      });
  });
}

class ChunkErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { hasError: boolean }> {
  constructor(props: { children: ReactNode; fallback: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("Deferred widget boundary caught error:", error);
    }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

const LazyPublicPricing = dynamic(
  () => retryImport(() => import("./PublicPricing")).then((module) => ({ default: module.PublicPricing || module.default })),
  {
    ssr: false,
    loading: () => <PricingSkeleton />
  }
);

function useNearViewport(rootMargin = "500px") {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) return;
    const node = ref.current;
    if (!node) return;

    if (!("IntersectionObserver" in window)) {
      setReady(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setReady(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [ready, rootMargin]);

  return { ref, ready };
}

export function DeferredPublicPricing({ preview = false }: { preview?: boolean }) {
  const { ref, ready } = useNearViewport("650px");
  return (
    <div ref={ref}>
      {ready ? (
        <ChunkErrorBoundary fallback={<PricingSkeleton preview={preview} />}>
          <LazyPublicPricing preview={preview} />
        </ChunkErrorBoundary>
      ) : (
        <PricingSkeleton preview={preview} />
      )}
    </div>
  );
}

export function DeferredDemoLeadForm({
  compact = false,
  title,
  subtitle
}: {
  compact?: boolean;
  title?: ReactNode;
  subtitle?: ReactNode;
}) {
  return <DemoLeadForm compact={compact} title={title} subtitle={subtitle} />;
}

function PricingSkeleton({ preview = false }: { preview?: boolean }) {
  return (
    <div aria-hidden className={`grid gap-4 ${preview ? "md:grid-cols-3" : "md:grid-cols-2 xl:grid-cols-3"}`}>
      {[1, 2, 3].map((item) => (
        <div key={item} className={`${preview ? "h-[310px]" : "h-[470px]"} animate-pulse rounded-[28px] border border-slate-200 bg-white/80 shadow-[0_14px_36px_rgba(15,27,51,0.04)]`}>
          <div className="space-y-4 p-6">
            <div className="h-3 w-20 rounded-full bg-slate-200" />
            <div className="h-6 w-3/4 rounded-full bg-slate-200" />
            <div className="h-10 w-1/2 rounded-full bg-slate-100" />
            <div className="mt-8 space-y-3">
              <div className="h-3 w-full rounded-full bg-slate-100" />
              <div className="h-3 w-5/6 rounded-full bg-slate-100" />
              <div className="h-3 w-4/6 rounded-full bg-slate-100" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function FormSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div aria-hidden className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_20px_55px_rgba(15,27,51,0.05)] sm:p-7">
      <div className={`grid gap-4 ${compact ? "" : "sm:grid-cols-2"}`}>
        {[1, 2, 3, 4, 5, 6].map((item) => <div key={item} className="h-[72px] animate-pulse rounded-2xl bg-slate-100" />)}
      </div>
      <div className="mt-4 h-[112px] animate-pulse rounded-2xl bg-slate-100" />
      <div className="mt-5 h-[52px] animate-pulse rounded-2xl bg-orange-100" />
    </div>
  );
}
