import type { Metadata } from "next";
import { LandingView, landingMetadata } from "@/components/LandingView";
import { landingFor } from "@/lib/landings";

export const revalidate = 3600;

export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string; country: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, country } = await params;
  return landingMetadata(landingFor(slug, country));
}

export default async function RoleCountryPage({ params }: Props) {
  const { slug, country } = await params;
  return <LandingView landing={landingFor(slug, country)} />;
}
