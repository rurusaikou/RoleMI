import test from "node:test";
import assert from "node:assert/strict";
import { parseResumeMarkdownResponse } from "../src/features/resume-markdown/response.js";
import { resumeMarkdownMessages, RESUME_MARKDOWN_RESPONSE_SCHEMA } from "../src/features/resume-markdown/prompt.js";

test("Markdown Prompt 只允许格式转换并要求完整保留原文", () => {
  const messages = resumeMarkdownMessages("姓名\n工作经历");
  assert.match(messages[0].content, /不得遗漏、概括、润色、纠错或改写事实/);
  assert.equal(RESUME_MARKDOWN_RESPONSE_SCHEMA.required[0], "markdown");
});

test("Markdown 响应解析结构化结果并拒绝明显不完整输出", () => {
  const raw = "姓名\n工作经历\n负责系统开发和测试";
  const markdown = "# 姓名\n\n## 工作经历\n\n- 负责系统开发和测试";
  assert.equal(parseResumeMarkdownResponse({ output_text: JSON.stringify({ markdown }) }, raw), markdown);
  assert.throws(() => parseResumeMarkdownResponse({ output_text: JSON.stringify({ markdown: "# 姓名" }) }, raw), /生成不完整/);
});

test("Match 启动时并行触发 Markdown，不把它作为匹配前置依赖", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/app/task-runner.js", import.meta.url), "utf8");
  const pipeline = source.match(/export async function runResumePipeline[\s\S]*?\n}\n\n\/\*\* 复用当前 Match/)?.[0] || "";
  assert.match(pipeline, /const matchTicket = requests\.start[\s\S]*?void runResumeMarkdown\(\{ onUpdate \}\)[\s\S]*?analyzeResumeMatchWithAi/);
  assert.doesNotMatch(pipeline, /await runResumeMarkdown/);
});
