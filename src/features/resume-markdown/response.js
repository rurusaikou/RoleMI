/** Markdown 转换响应解析与最低完整性校验。 */
import { extractResponseContent } from "../../shared/ai/response.js";
import { resumeTextLength } from "../../shared/context/resume-text.js";

export function parseResumeMarkdownResponse(payload, rawText) {
  const content = extractResponseContent(payload);
  let data;
  try { data = JSON.parse(content.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "")); }
  catch { throw new Error("简历 Markdown 生成失败：模型返回格式异常。"); }
  const markdown = String(data?.markdown || "").trim().replace(/^```(?:markdown|md)?\s*/i, "").replace(/```\s*$/i, "").trim();
  if (!markdown) throw new Error("简历 Markdown 生成失败：模型返回为空。");
  if (resumeTextLength(markdown) < resumeTextLength(rawText) * 0.7) {
    throw new Error("简历 Markdown 生成不完整，请重试。");
  }
  return markdown;
}
