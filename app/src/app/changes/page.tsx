import { type Metadata } from "next";

import ReleaseChangesPage from "../_components/release/ReleaseChangesPage";
import { product } from "~/config/product";

export const metadata: Metadata = {
  title: `What changed · ${product.metadataTitle}`,
};

export default function Changes() {
  return <ReleaseChangesPage />;
}
