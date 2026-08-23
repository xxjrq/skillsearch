"use client";

import { allSkills } from "@/lib/skills";
import SkillBrowser from "@/components/SkillBrowser";

/**
 * 全部 Skill 列表页（客户端交互部分）。
 * 搜索（FlexSearch）、筛选、排序、URL 状态同步均由 SkillBrowser 内部完成；
 * 从首页搜索跳转的 ?q= 会由 useUrlStateSync 自动恢复。
 */
export default function SkillsPageInner() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-xl font-bold">全部 Skill</h1>
      <p className="mt-1 text-sm text-muted">
        收录 {allSkills.length} 个 Skill，按证据与活跃度排序。
      </p>
      <div className="mt-5">
        <SkillBrowser skills={allSkills} />
      </div>
    </div>
  );
}
