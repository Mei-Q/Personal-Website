import { FastLink } from "@/components/reader/fast-link";
import { ArrowUpRight } from "lucide-react";
export function ResearchBanner({ detail = false }: { detail?: boolean }) {
  const Title = detail ? "h1" : "h2";
  return (
    <section className="relative my-7 grid items-center overflow-hidden rounded-2xl bg-[#103a3b] text-white md:grid-cols-[1.3fr_1fr]">
      <div className="relative z-10 px-6 py-7 sm:p-10">
        <div className="mb-3 flex items-center gap-3 text-xs tracking-[.16em] text-teal-200">
          <span className="h-px w-7 bg-teal-300" />
          本科毕业设计 · DEM
        </div>
        <Title className="text-balance text-2xl font-semibold sm:text-3xl">
          走滑断层离散元模拟
        </Title>
        <p className="mt-3 max-w-lg text-sm leading-7 text-teal-50/85">
          从颗粒尺度、质量与重力出发，推导模型的归一化参数，再对照 YADE
          代码理解边界条件与加载方式。
        </p>
        <div className="mt-5 flex flex-wrap gap-5 text-sm">
          <FastLink
            className="inline-flex items-center gap-1 border-b border-teal-300 pb-1"
            href={detail ? "/tools#dem" : "/research"}
          >
            {detail ? "计算缩放系数" : "进入研究专题"}
            <ArrowUpRight size={16} />
          </FastLink>
          <FastLink className="text-teal-100" href="/models#fault">
            查看三维示意 ↗
          </FastLink>
        </div>
      </div>
      <svg
        viewBox="0 0 400 226"
        aria-label="沿断层反向错移的两组地层示意图"
        role="img"
        className="mx-auto w-full max-w-[420px]"
      >
        <defs>
          <pattern
            id="survey"
            width="20"
            height="20"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M20 0H0V20"
              fill="none"
              stroke="#91dfd6"
              strokeOpacity=".12"
            />
          </pattern>
        </defs>
        <rect width="400" height="226" fill="url(#survey)" />
        {[0, 1].map((i) => (
          <g key={i} transform={i ? "translate(151 38)" : "translate(34 68)"}>
            {["#52a99d", "#ecc18d", "#2d7176", "#83baa8"].map((c, j) => (
              <g
                key={c}
                transform={"translate(0 " + j * 15 + ")"}
                fill={c}
                stroke="#113e41"
                strokeWidth="1"
              >
                <path d="M0 38l86 33v15L0 53z" />
                <path
                  d="M86 71l107-46v15L86 86z"
                  style={{ filter: "brightness(.77)" }}
                />
              </g>
            ))}
            <path
              d="M0 38L107-8l86 33L86 71z"
              fill="#96d7c3"
              stroke="#103a3b"
            />
            {[1, 2, 3, 4, 5].map((n) => (
              <path
                key={n}
                d={"M" + n * 14 + " " + (38 + n * 5.45) + "l107 -46"}
                stroke="#357c75"
                strokeOpacity=".5"
              />
            ))}
            <path
              d={
                i
                  ? "M68 46l50-22m-17-1l17 1-9 12"
                  : "M123 21L73 43m10-12L73 43l17 1"
              }
              stroke="#0e4143"
              strokeWidth="3"
              fill="none"
            />
          </g>
        ))}
        <text
          x="378"
          y="210"
          fontSize="10"
          fill="#bce2d7"
          textAnchor="end"
          letterSpacing="2"
        >
          构造示意 · 非模拟结果
        </text>
      </svg>
    </section>
  );
}
