import React, { useState } from "react";
import { Bell, Smartphone, Share, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { usePartnerT } from "@/lib/i18n/partner";

// "Get the app" + "Turn on notifications" for the tailor and seller portals.
// Hidden once the app is installed and notifications are on.
export default function PortalAppCard({ app, appName }) {
  const { t } = usePartnerT();
  const [busy, setBusy] = useState(false);
  const { installable, installed, install, push, turnOnPush, isIOS } = app;
  const needsInstall = !installed && (installable || isIOS);
  const needsPush = push === "off" || push === "needs-install";
  if (!needsInstall && !needsPush && push !== "denied") return null;

  const onPush = async () => {
    setBusy(true);
    try {
      await turnOnPush();
      toast.success(t("app.on"));
    } catch (error) {
      toast.error(error.message === "denied" ? t("app.blockedToast") : error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-6 border border-ink/15 bg-white p-4" aria-label="Phone app">
      {needsInstall && (
        <div className="flex items-start gap-3">
          <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-semibold">{t("app.put", { app: appName })}</p>
            {installable ? (
              <>
                <p className="mt-1 text-sm text-ink-soft">{t("app.likeApp")}</p>
                <button type="button" onClick={install} className="btn-ink mt-3">{t("app.install")}</button>
              </>
            ) : (
              <p className="mt-1 text-sm text-ink-soft">
                {t("app.ios", { app: appName }).split("{icon}").map((part, i, all) => (
                  <React.Fragment key={i}>{part}{i < all.length - 1 && <Share className="inline h-4 w-4 align-text-bottom" aria-label="Share" />}</React.Fragment>
                ))}
              </p>
            )}
          </div>
        </div>
      )}

      {push === "off" && (
        <div className={`flex items-start gap-3 ${needsInstall ? "mt-4 border-t border-ink/10 pt-4" : ""}`}>
          <Bell className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-semibold">{t("app.getNotif")}</p>
            <button type="button" onClick={onPush} disabled={busy} className="btn-ink mt-3 disabled:opacity-60">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : t("app.turnOn")}
            </button>
          </div>
        </div>
      )}
      {push === "denied" && (
        <p className="flex items-start gap-3 text-sm text-ink-soft">
          <Bell className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          {t("app.blocked")}
        </p>
      )}
    </section>
  );
}
