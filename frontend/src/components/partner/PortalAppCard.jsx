import React, { useState } from "react";
import { Bell, Smartphone, Share, Loader2 } from "lucide-react";
import { toast } from "sonner";

// "Get the app" + "Turn on notifications" for the tailor and seller portals.
// Hidden once the app is installed and notifications are on.
export default function PortalAppCard({ app, appName }) {
  const [busy, setBusy] = useState(false);
  const { installable, installed, install, push, turnOnPush, isIOS } = app;
  const needsInstall = !installed && (installable || isIOS);
  const needsPush = push === "off" || push === "needs-install";
  if (!needsInstall && !needsPush && push !== "denied") return null;

  const onPush = async () => {
    setBusy(true);
    try {
      await turnOnPush();
      toast.success("Notifications are on for this device");
    } catch (error) {
      toast.error(error.message === "denied" ? "Notifications were blocked. Allow them in your phone's settings." : error.message);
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
            <p className="font-semibold">Put {appName} on your phone</p>
            {installable ? (
              <>
                <p className="mt-1 text-sm text-ink-soft">Opens like an app and you stay signed in.</p>
                <button type="button" onClick={install} className="btn-ink mt-3">Install app</button>
              </>
            ) : (
              <p className="mt-1 text-sm text-ink-soft">
                In Safari, tap <Share className="inline h-4 w-4 align-text-bottom" aria-label="Share" /> then
                <strong> Add to Home Screen</strong>. Open {appName} from your home screen to get order alerts.
              </p>
            )}
          </div>
        </div>
      )}

      {push === "off" && (
        <div className={`flex items-start gap-3 ${needsInstall ? "mt-4 border-t border-ink/10 pt-4" : ""}`}>
          <Bell className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-semibold">Get a notification for every new order</p>
            <button type="button" onClick={onPush} disabled={busy} className="btn-ink mt-3 disabled:opacity-60">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Turn on notifications"}
            </button>
          </div>
        </div>
      )}
      {push === "denied" && (
        <p className="flex items-start gap-3 text-sm text-ink-soft">
          <Bell className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          Notifications are blocked for this site. Turn them on in your phone or browser settings to get order alerts.
        </p>
      )}
    </section>
  );
}
