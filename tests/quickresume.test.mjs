import test from "node:test";
import assert from "node:assert/strict";
import { isQuickResumeDeepLink, localIsoTimestamp, quickResumePayload, QUICKRESUME_URL } from "../src/features/resume/quickresume.js";

test("QuickResume 导入负载使用岗位、简历文件名和原始文本", () => {
  const date = new Date(2026, 11, 5, 16, 50, 32);
  const payload = quickResumePayload(
    { title: "AI\n产品经理" },
    { source: { fileName: "基础简历.pdf" }, rawText: "原始文本", markdown: { text: "  # 姓名\n\n经历  " } },
    date
  );
  assert.equal(payload.jobTitle, "AI 产品经理");
  assert.equal(payload.resumeTitle, "基础简历");
  assert.equal(payload.markdown, "# 姓名\n\n经历");
  assert.match(payload.timestamp, /^2026-12-05T16:50:32[+-]\d{2}:\d{2}$/);
  assert.equal(localIsoTimestamp(date), payload.timestamp);
});

test("QuickResume 只接受线上站点的简历深链", () => {
  assert.equal(QUICKRESUME_URL, "https://resume.rolemi.top/");
  assert.equal(isQuickResumeDeepLink("https://resume.rolemi.top/?resume=abc"), true);
  for (const url of [
    "https://resume.rolemi.top/", "https://resume.rolemi.top/other?resume=abc",
    "http://127.0.0.1:5050/?resume=12", "https://evil.example/?resume=abc"
  ]) assert.equal(isQuickResumeDeepLink(url), false);
});
