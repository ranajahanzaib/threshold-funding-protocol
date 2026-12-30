import Assurance from "../../lib/Assurance";
export default async function Page({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const { slug = [] } = await params;
  return <Assurance path={"/" + slug.join("/")} />;
}
