import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { createMetadata } from "@/lib/seo";
import Workbench from "./workbench";
export const metadata = createMetadata({
  title: "三维地质实验室",
  path: "/models",
  description:
    "拖动旋转，滚轮缩放，右键平移。演示地层为合成数据，导入的文件仅在本机解析。"
});
export default function Page() {
  return (
    <Container className="py-10">
      <SectionHeading
        as="h1"
        title="三维地质实验室"
        description="拖动旋转，滚轮缩放，右键平移。演示地层为合成数据，导入的文件仅在本机解析。"
      />
      <div className="lab">
        <Workbench />
      </div>
    </Container>
  );
}
