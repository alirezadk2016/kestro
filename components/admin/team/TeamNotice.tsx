import { AlertIcon, CheckIcon } from "@/components/admin/icons";

/* A line saying what just happened, in the panel's two tones. */
export default function TeamNotice({ tone, text }: { tone: "ok" | "error"; text: string }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-lg border-l-2 px-4 py-3 text-sm leading-6 ${
        tone === "error"
          ? "border-red-400/80 bg-red-400/[0.08] text-red-100"
          : "border-emerald-400/80 bg-emerald-400/[0.08] text-emerald-100"
      }`}
    >
      {tone === "error" ? (
        <AlertIcon className="mt-1 h-4 w-4 flex-none text-red-300" />
      ) : (
        <CheckIcon className="mt-1 h-4 w-4 flex-none text-emerald-300" />
      )}
      {text}
    </p>
  );
}
