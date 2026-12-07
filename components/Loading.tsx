"use client";

import { useLanguage } from "@/lib/i18n";

export default function Loading() {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16" role="status">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-zaara-200 border-t-zaara-600" />
      <p className="text-sm text-zaara-700">{t("common.loading")}</p>
    </div>
  );
}
