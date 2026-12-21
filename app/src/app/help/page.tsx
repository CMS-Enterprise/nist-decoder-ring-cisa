import { type Metadata } from "next";

import HelpPage from "../_components/help/HelpPage";
import { product } from "~/config/product";

export const metadata: Metadata = {
  title: `Help · ${product.metadataTitle}`,
};

export default function Help() {
  return <HelpPage />;
}
