import type { Metadata } from "next";
import { LandingView, landingMetadata } from "@/components/LandingView";
import { landingFor } from "@/lib/landings";

export const revalidate = 3600;

export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return landingMetadata(landingFor((await params).slug));
}

export default async function RemotePage({ params }: Props) {
  return <LandingView landing={landingFor((await params).slug)} />;
}
