"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useRegisterBusiness } from "@/modules/auth/hooks";

const schema = z.object({
  businessName: z.string().min(2),
  ownerName: z.string().min(2),
  mobile: z.string().regex(/^[6-9]\d{9}$/),
  password: z.string().min(8),
  email: z.string().email().optional().or(z.literal("")),
  gstin: z.string().regex(/^[0-9A-Z]{15}$/).optional().or(z.literal(""))
});

type FormData = z.infer<typeof schema>;

export default function RegisterPage() {
  const { register, handleSubmit, setError, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });
  const registerMutation = useRegisterBusiness();
  const router = useRouter();

  const onSubmit = async (data: FormData) => {
    try {
      const result = await registerMutation.mutateAsync({
        businessName: data.businessName,
        ownerName: data.ownerName,
        mobile: data.mobile,
        password: data.password,
        email: data.email || undefined,
        gstin: data.gstin || null
      });

      if (!result.onboarding.plantSetupCompleted) {
        router.push("/onboarding/plant");
        return;
      }

      if (!result.onboarding.masterSetupCompleted) {
        router.push("/onboarding/setup");
        return;
      }

      router.push("/dashboard");
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const errorCode = error.response?.data?.errorCode as string | undefined;
        const message = (error.response?.data?.message as string | undefined) ?? "Registration failed";

        if (errorCode === "AUTH_DUPLICATE_ACCOUNT" || message.toLowerCase().includes("already exists")) {
          setError("mobile", { type: "server", message: "Mobile number already registered" });
          setError("email", { type: "server", message: "Email already registered" });
          return;
        }
      }

      setError("businessName", { type: "server", message: "Unable to create account. Please try again." });
    }
  };

  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-md rounded-lg bg-white p-6 shadow">
        <h1 className="text-2xl font-semibold">Create your BrickOps account</h1>
        <p className="mt-2 text-sm text-slate-600">Start managing your brick business digitally.</p>

        <form className="mt-5 space-y-3" onSubmit={handleSubmit(onSubmit)}>
          <input placeholder="Business Name" {...register("businessName")} />
          {errors.businessName && <p className="text-xs text-red-600">{errors.businessName.message}</p>}

          <input placeholder="Owner Full Name" {...register("ownerName")} />
          {errors.ownerName && <p className="text-xs text-red-600">{errors.ownerName.message}</p>}

          <input placeholder="Mobile Number" {...register("mobile")} />
          {errors.mobile && <p className="text-xs text-red-600">{errors.mobile.message}</p>}

          <input type="password" placeholder="Password" {...register("password")} />
          {errors.password && <p className="text-xs text-red-600">{errors.password.message}</p>}

          <p className="pt-2 text-sm font-medium">Optional details</p>
          <input placeholder="Email" {...register("email")} />
          {errors.email && <p className="text-xs text-red-600">{errors.email.message}</p>}

          <input placeholder="GSTIN" {...register("gstin")} />
          {errors.gstin && <p className="text-xs text-red-600">{errors.gstin.message}</p>}

          <button className="w-full bg-brand-500 text-white" disabled={registerMutation.isPending} type="submit">
            {registerMutation.isPending ? "Creating account..." : "Create account"}
          </button>
        </form>
      </div>
    </main>
  );
}
