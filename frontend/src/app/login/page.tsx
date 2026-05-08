"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useLogin } from "@/modules/auth/hooks";

const schema = z.object({
  identifier: z.string().min(3),
  password: z.string().min(8)
});

type FormData = z.infer<typeof schema>;

export default function LoginPage() {
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });
  const login = useLogin();
  const router = useRouter();

  const onSubmit = async (data: FormData) => {
    const result = await login.mutateAsync(data);

    if (!result.onboarding?.plantSetupCompleted) {
      router.push("/onboarding/plant");
      return;
    }
    if (!result.onboarding?.masterSetupCompleted) {
      router.push("/onboarding/setup");
      return;
    }
    router.push("/dashboard");
  };

  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-md rounded-lg bg-white p-6 shadow">
        <h1 className="text-xl font-semibold">Login</h1>
        <form className="mt-4 space-y-3" onSubmit={handleSubmit(onSubmit)}>
          <input placeholder="Email or mobile" {...register("identifier")} />
          {errors.identifier && <p className="text-sm text-red-600">{errors.identifier.message}</p>}
          <input type="password" placeholder="Password" {...register("password")} />
          {errors.password && <p className="text-sm text-red-600">{errors.password.message}</p>}
          <button className="w-full bg-brand-500 text-white" disabled={login.isPending} type="submit">
            {login.isPending ? "Signing in..." : "Login"}
          </button>
        </form>
        <p className="mt-3 text-sm">No account? <Link className="text-brand-700" href="/register">Register</Link></p>
      </div>
    </main>
  );
}