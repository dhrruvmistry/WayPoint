import Link from "next/link";
import { PhotoPage } from "@/components/PhotoPage";
import { DESTINATIONS } from "@/lib/destinations";

export default function NotFound() {
  return (
    <PhotoPage photo={DESTINATIONS[1]} title="Page not found">
      <p>There&apos;s nothing at this address. The trip may have been deleted, or its link turned off.</p>
      <Link className="btn mt-6" href="/">Go to the start</Link>
    </PhotoPage>
  );
}
