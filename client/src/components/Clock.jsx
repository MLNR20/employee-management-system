import { useEffect, useState } from "react";

/** The time now over today's date, ticking every second. */
export default function Clock({ className = "" }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className={className}>
      <p className="text-4xl font-bold text-gray-900">{now.toLocaleTimeString()}</p>
      <p className="mt-1 text-gray-500">
        {now.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
      </p>
    </div>
  );
}
