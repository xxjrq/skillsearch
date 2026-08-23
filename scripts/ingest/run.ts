/**
 * 采集编排脚本 — 串联完整采集流程
 *
 * 用法:
 *   npx tsx scripts/ingest/run.ts              # 运行全部步骤
 *   npx tsx scripts/ingest/run.ts --step <n>   # 只运行第 n 步（从 1 开始）
 *   npx tsx scripts/ingest/run.ts --step <name> # 只运行指定名称的步骤
 *
 * 流程:
 *   采集 → 标准化 → 去重 → 分类映射 → 生成目录 → 生成搜索索引 → 验证
 */
import { execSync } from "node:child_process";

interface Step {
  name: string;
  cmd: string;
}

const steps: Step[] = [
  { name: "采集 GitHub 仓库", cmd: "tsx scripts/ingest/github-repo.ts" },
  { name: "GitHub 搜索发现", cmd: "tsx scripts/ingest/github-search.ts" },
  { name: "Awesome 列表解析", cmd: "tsx scripts/ingest/awesome-list.ts" },
  { name: "标准化", cmd: "tsx scripts/normalize/normalize.ts" },
  { name: "去重", cmd: "tsx scripts/dedupe/dedupe.ts" },
  { name: "分类映射", cmd: "tsx scripts/normalize/remap-categories.ts" },
  { name: "生成目录", cmd: "tsx scripts/generate-catalog/generate.ts" },
  { name: "生成搜索索引", cmd: "tsx scripts/generate-search-index/generate.ts" },
  { name: "数据验证", cmd: "tsx scripts/validate/validate-data.ts" },
];

function printUsage() {
  console.log("用法:");
  console.log("  npx tsx scripts/ingest/run.ts              # 运行全部步骤");
  console.log("  npx tsx scripts/ingest/run.ts --step <n>   # 只运行第 n 步（1-based）");
  console.log("  npx tsx scripts/ingest/run.ts --step <name> # 按名称匹配运行");
  console.log("\n步骤列表:");
  steps.forEach((s, i) => {
    console.log(`  ${i + 1}. ${s.name}  (${s.cmd})`);
  });
}

function runStep(step: Step, index: number) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`📌 Step ${index + 1}/${steps.length}: ${step.name}`);
  console.log(`   命令: ${step.cmd}`);
  console.log(`${"=".repeat(60)}\n`);

  try {
    execSync(step.cmd, {
      stdio: "inherit",
      cwd: process.cwd(),
    });
    console.log(`\n✅ Step ${index + 1} 完成: ${step.name}`);
  } catch {
    console.error(`\n❌ Step ${index + 1} 失败: ${step.name}`);
    console.error("   流程已中止。修复问题后可使用 --step 从失败步骤继续。");
    process.exit(1);
  }
}

function main() {
  const args = process.argv.slice(2);

  if (args.includes("--help") || args.includes("-h")) {
    printUsage();
    return;
  }

  const stepIdx = args.indexOf("--step");

  if (stepIdx !== -1) {
    const stepArg = args[stepIdx + 1];
    if (!stepArg) {
      console.error("❌ --step 需要一个参数（步骤编号或名称）\n");
      printUsage();
      process.exit(1);
    }

    // 尝试按编号匹配
    const num = parseInt(stepArg, 10);
    if (!isNaN(num) && num >= 1 && num <= steps.length) {
      runStep(steps[num - 1], num - 1);
      return;
    }

    // 按名称模糊匹配
    const matched = steps.findIndex(
      (s) => s.name.includes(stepArg) || s.cmd.includes(stepArg)
    );
    if (matched !== -1) {
      runStep(steps[matched], matched);
      return;
    }

    console.error(`❌ 未找到匹配的步骤: "${stepArg}"\n`);
    printUsage();
    process.exit(1);
  }

  // 运行全部步骤
  console.log("🚀 开始完整采集流程\n");
  console.log(`   共 ${steps.length} 个步骤\n`);

  const startTime = Date.now();

  for (let i = 0; i < steps.length; i++) {
    runStep(steps[i], i);
  }

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n${"=".repeat(60)}`);
  console.log(`✅ 全部 ${steps.length} 个步骤完成，耗时 ${elapsed}s`);
  console.log(`${"=".repeat(60)}`);
}

main();
