import Link from "next/link";

export default function HelpLink({
  search = "",
}: {
  /** The current filters as "?…", so the way back from Help keeps them. */
  search?: string;
}) {
  return (
    <Link
      href={`/help${search}`}
      className="text-accent text-sm font-medium hover:underline"
    >
      Help
    </Link>
  );
}
