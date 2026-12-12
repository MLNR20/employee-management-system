const colors = [
  "bg-blue-100 text-blue-700",
  "bg-green-100 text-green-800",
  "bg-purple-100 text-purple-700",
  "bg-yellow-100 text-yellow-800",
  "bg-red-100 text-red-700",
  "bg-indigo-100 text-indigo-700",
  "bg-pink-100 text-pink-700",
  "bg-orange-100 text-orange-700",
  "bg-teal-100 text-teal-700",
];

/** A colour picked from the seed, so it looks random yet a person keeps theirs on every visit. */
export function avatarColor(seed) {
  let hash = 0;
  for (const character of String(seed)) hash = (hash * 31 + character.codePointAt(0)) >>> 0;
  return colors[hash % colors.length];
}

/**
 * A round profile icon showing the first letter of a first name:
 * <Avatar firstName={employee.first_name} seed={employee.id} />
 * It only decorates the name written beside it, so screen readers skip it.
 */
export default function Avatar({ firstName, seed }) {
  const [initial = "?"] = String(firstName ?? "").trim();
  return (
    <span
      aria-hidden="true"
      className={`flex items-center justify-center shrink-0 w-9 h-9 rounded-full text-sm font-semibold ${avatarColor(seed)}`}
    >
      {initial.toUpperCase()}
    </span>
  );
}
