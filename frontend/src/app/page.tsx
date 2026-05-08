import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen p-8">
      <div className="mx-auto max-w-xl rounded-lg bg-white p-6 shadow">
        <h1 className="text-2xl font-semibold">BrickOps Module 1</h1>
        <p className="mt-2 text-slate-600">Authentication and tenant setup foundation.</p>
        <div className="mt-5 flex gap-3">
          <Link className="bg-brand-500 text-white" href="/login">Login</Link>
          <Link className="bg-slate-200" href="/register">Register</Link>
        </div>
      </div>
    </main>
  );
}