import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { createMetadata } from "@/lib/seo";
import Workbench from "./workbench";
export const metadata = createMetadata({
  title: "科研工具箱",
  path: "/tools",
  description:
    "在浏览器内换算坐标、检验产状、绘制剖面方向。结果供教学与初步核对。"
});
export default function Page() {
  return (
    <Container className="py-10">
      <SectionHeading
        as="h1"
        title="科研工具箱"
        description="在浏览器内换算坐标、检验产状、绘制剖面方向。结果供教学与初步核对。"
      />
      <div className="lab">
        <Workbench />
      </div>
    </Container>
  );
}
