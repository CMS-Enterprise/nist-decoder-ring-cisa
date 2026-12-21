"use client";

import Link from "next/link";

import { useDecoderQuery } from "~/app/_components/decoder-ring/useDecoderQuery";

/** Back to the cake as the reader left it: HelpLink carries the filters here. */
export default function BackLink() {
  const { search } = useDecoderQuery();
  return (
    <Link
      href={`/${search}`}
      className="text-accent text-sm font-medium hover:underline"
    >
      Back to the controls
    </Link>
  );
}
