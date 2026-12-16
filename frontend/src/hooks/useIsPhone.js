import { useEffect, useState } from "react";

// True below 768px (phones). The phone "app" layout is only used there;
// tablets and computers keep the normal website.
const QUERY = "(max-width: 767px)";

export function isPhoneNow() {
  return typeof window !== "undefined" && window.matchMedia(QUERY).matches;
}

export default function useIsPhone() {
  const [phone, setPhone] = useState(isPhoneNow);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const on = () => setPhone(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return phone;
}
