import { getJob } from "@/lib/data";
import { ogCard, OG_SIZE } from "@/lib/og-card";
import { levelLabel, salaryLabel } from "@/lib/job-seo";

export const alt = "Remote job on Remote Career Board";
export const size = OG_SIZE;
export const contentType = "image/png";

// Each job's share picture: its title, company, where you can work from and the pay.
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const job = await getJob((await params).slug);
  if (!job) return ogCard({ title: "Remote jobs open to people in the US & Canada", facts: [] });
  const pay = salaryLabel(job);
  return ogCard({ eyebrow: `${job.companyName} is hiring`, title: job.title, facts: [job.locationLabel, pay ? `${pay}${job.salaryCurrency === "CAD" ? " CAD" : ""}` : "", levelLabel(job.level)] });
}
