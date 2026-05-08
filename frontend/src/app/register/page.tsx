"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useRegister } from "@/modules/auth/hooks";

const schema = z.object({
  tenantName: z.string().min(2),
  businessType: z.string().min(2),
  tenantMobile: z.string().min(10),
  tenantEmail: z.string().email(),
  ownerFullName: z.string().min(2),
  ownerMobile: z.string().min(10),
  ownerEmail: z.string().email(),
  password: z.string().min(8),
  plantName: z.string().min(2),
  plantAddress: z.string().min(5),
  plantState: z.string().min(2),
  plantDistrict: z.string().min(2)
});

type FormData = z.infer<typeof schema>;

export default function RegisterPage() {
  const { register, handleSubmit } = useForm<FormData>({ resolver: zodResolver(schema) });
  const registerMutation = useRegister();
  const router = useRouter();

  const onSubmit = async (data: FormData) => {
    await registerMutation.mutateAsync({
      tenant: {
        name: data.tenantName,
        businessType: data.businessType,
        mobile: data.tenantMobile,
        email: data.tenantEmail
      },
      owner: {
        fullName: data.ownerFullName,
        mobile: data.ownerMobile,
        email: data.ownerEmail,
        password: data.password
      },
      plant: {
        name: data.plantName,
        address: data.plantAddress,
        state: data.plantState,
        district: data.plantDistrict
      }
    });
    router.push("/login");
  };

  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-2xl rounded-lg bg-white p-6 shadow">
        <h1 className="text-xl font-semibold">Register Tenant</h1>
        <form className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2" onSubmit={handleSubmit(onSubmit)}>
          <input placeholder="Tenant name" {...register("tenantName")} />
          <input placeholder="Business type" {...register("businessType")} />
          <input placeholder="Tenant mobile" {...register("tenantMobile")} />
          <input placeholder="Tenant email" {...register("tenantEmail")} />
          <input placeholder="Owner full name" {...register("ownerFullName")} />
          <input placeholder="Owner mobile" {...register("ownerMobile")} />
          <input placeholder="Owner email" {...register("ownerEmail")} />
          <input type="password" placeholder="Password" {...register("password")} />
          <input placeholder="Plant name" {...register("plantName")} />
          <input placeholder="Plant address" {...register("plantAddress")} />
          <input placeholder="State" {...register("plantState")} />
          <input placeholder="District" {...register("plantDistrict")} />
          <button className="bg-brand-500 text-white md:col-span-2" disabled={registerMutation.isPending} type="submit">
            {registerMutation.isPending ? "Creating..." : "Create account"}
          </button>
        </form>
      </div>
    </main>
  );
}