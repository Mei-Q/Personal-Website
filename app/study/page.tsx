import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { createMetadata } from "@/lib/seo";
import Workbench from "./workbench";
export const metadata = createMetadata({
  title: "我的书房",
  path: "/study",
  description: "管理阅读进度、收藏、离线资料和文献。个人记录保存在当前浏览器。"
});
export default function Page() {
  return (
    <Container className="py-10">
      <SectionHeading
        as="h1"
        title="我的书房"
        description="管理阅读进度、收藏、离线资料和文献。个人记录保存在当前浏览器。"
      />
      <div className="lab">
        <Workbench />
      </div>
    </Container>
  );
}
