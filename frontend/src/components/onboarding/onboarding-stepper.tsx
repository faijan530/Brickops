"use client";

type Step = {
  key: "account" | "plant" | "setup";
  label: string;
};

const steps: Step[] = [
  { key: "account", label: "Account" },
  { key: "plant", label: "Plant" },
  { key: "setup", label: "Setup" }
];

type StepperProps = {
  current: Step["key"];
};

export function OnboardingStepper({ current }: StepperProps) {
  const currentIndex = steps.findIndex((s) => s.key === current);
  const currentStepNumber = currentIndex + 1;

  return (
    <div className="mb-8">
      <p className="text-base font-semibold text-[#C2410C]">Step {currentStepNumber} of 3</p>
      <ol aria-label="Onboarding progress" className="mt-4 grid grid-cols-3 items-start gap-2">
        {steps.map((step, index) => {
          const isActive = index === currentIndex;
          const isCompleted = index < currentIndex;

          return (
            <li className="relative flex flex-col items-center text-center" key={step.key}>
              {index < steps.length - 1 ? (
                <span
                  aria-hidden
                  className={`absolute top-5 left-[50%] h-[2px] w-full ${index < currentIndex ? "bg-emerald-500" : "bg-slate-200"}`}
                />
              ) : null}
              <span
                className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border text-sm font-semibold transition
                ${isCompleted ? "border-emerald-500 bg-emerald-500 text-white" : ""}
                ${isActive ? "border-[#C2410C] bg-[#C2410C] text-white" : ""}
                ${!isActive && !isCompleted ? "border-slate-300 bg-white text-slate-600" : ""}
              `}
              >
                {isCompleted ? "✓" : index + 1}
              </span>
              <span className={`mt-2 text-sm font-medium ${isActive ? "text-[#C2410C]" : "text-slate-600"}`}>{step.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

