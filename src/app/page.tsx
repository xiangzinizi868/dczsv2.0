import { createClient } from "@supabase/supabase-js";

type ConnectionResult = {
  ok: boolean;
  familyCount: number;
  latestFamilyName: string | null;
  message: string;
};

async function getSupabaseOverview(): Promise<ConnectionResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      ok: false,
      familyCount: 0,
      latestFamilyName: null,
      message: "请先配置 NEXT_PUBLIC_SUPABASE_URL 与 NEXT_PUBLIC_SUPABASE_ANON_KEY",
    };
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { count, error } = await supabase
    .from("families")
    .select("id", { count: "exact", head: true });

  if (error) {
    return {
      ok: false,
      familyCount: 0,
      latestFamilyName: null,
      message: error.message,
    };
  }

  const { data: latestFamilies } = await supabase
    .from("families")
    .select("name")
    .order("created_at", { ascending: false })
    .limit(1);

  return {
    ok: true,
    familyCount: count ?? 0,
    latestFamilyName: latestFamilies?.[0]?.name ?? null,
    message: "Supabase 连接正常，families 表可读取",
  };
}

export default async function Home() {
  const overview = await getSupabaseOverview();

  return (
    <main className="min-h-screen overflow-hidden bg-[#f8f1e7] text-[#2d241f]">
      <section className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 py-8 sm:px-10 lg:px-12">
        <div className="absolute left-[-120px] top-[-120px] h-72 w-72 rounded-full bg-[#d85a30]/20 blur-3xl" />
        <div className="absolute bottom-[-160px] right-[-120px] h-96 w-96 rounded-full bg-[#7fb069]/20 blur-3xl" />

        <header className="relative z-10 flex items-center justify-between rounded-full border border-[#ead9c7] bg-white/50 px-4 py-3 shadow-sm backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d85a30] text-lg font-semibold text-white shadow-lg shadow-[#d85a30]/20">
              家
            </div>
            <div>
              <p className="text-sm font-semibold tracking-wide">家庭点餐系统</p>
              <p className="text-xs text-[#7a6a5d]">Next.js + Supabase</p>
            </div>
          </div>
          <div
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              overview.ok
                ? "bg-[#eaf3de] text-[#27500a]"
                : "bg-[#faece7] text-[#712b13]"
            }`}
          >
            {overview.ok ? "数据库已连接" : "等待配置"}
          </div>
        </header>

        <div className="relative z-10 grid flex-1 items-center gap-10 py-12 lg:grid-cols-[1.08fr_0.92fr]">
          <div className="space-y-8">
            <div className="inline-flex rounded-full border border-[#ead9c7] bg-white/60 px-4 py-2 text-sm text-[#7a4d33] shadow-sm backdrop-blur">
              明天吃什么，今天 30 秒决定
            </div>

            <div className="space-y-5">
              <h1 className="max-w-3xl text-5xl font-semibold leading-[1.05] tracking-[-0.04em] text-[#2d241f] sm:text-6xl lg:text-7xl">
                让一家人的每日餐单，变得简单又有温度。
              </h1>
              <p className="max-w-2xl text-lg leading-8 text-[#6f6257]">
                系统会围绕家庭口味、最近吃过的菜、场景标签和反馈权重，帮助主厨完成推荐、落单、做饭和买菜清单的完整闭环。
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {[
                ["推荐优先", "AI 从家庭候选池挑选"],
                ["手选兜底", "不满意随时换菜"],
                ["数据闭环", "反馈会影响下次推荐"],
              ].map(([title, desc]) => (
                <div
                  key={title}
                  className="rounded-3xl border border-[#ead9c7] bg-white/55 p-4 shadow-sm backdrop-blur"
                >
                  <p className="font-semibold text-[#3a2b22]">{title}</p>
                  <p className="mt-2 text-sm leading-6 text-[#7a6a5d]">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          <aside className="rounded-[2rem] border border-[#ead9c7] bg-white/70 p-5 shadow-2xl shadow-[#b06b4a]/10 backdrop-blur">
            <div className="rounded-[1.5rem] bg-[#fffaf3] p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-[#8a7666]">Supabase 数据概览</p>
                  <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#2d241f]">
                    {overview.ok ? "连接成功" : "尚未连接"}
                  </h2>
                </div>
                <div
                  className={`h-3 w-3 rounded-full ${
                    overview.ok ? "bg-[#7fb069]" : "bg-[#d85a30]"
                  }`}
                />
              </div>

              <div className="mt-8 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#f5eadc] p-4">
                  <p className="text-xs text-[#8a7666]">家庭数量</p>
                  <p className="mt-2 text-3xl font-semibold text-[#2d241f]">
                    {overview.familyCount}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#eaf3de] p-4">
                  <p className="text-xs text-[#52713b]">最新家庭</p>
                  <p className="mt-2 truncate text-lg font-semibold text-[#27500a]">
                    {overview.latestFamilyName ?? "暂无"}
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-[#ead9c7] bg-white p-4">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#b35c35]">
                  connection message
                </p>
                <p className="mt-3 text-sm leading-6 text-[#6f6257]">{overview.message}</p>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
