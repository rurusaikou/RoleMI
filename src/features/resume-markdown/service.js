/** 使用 AI 将完整简历原文直接转换为 Markdown。 */
import { attachJsonSchemaFormat, postResponses, validateModelSettings } from "../../shared/ai/client.js";
import { extractTokenUsage } from "../../shared/ai/response.js";
import { MODEL_REASONING_EFFORT, MODEL_TOKEN_LIMITS } from "../../shared/ai/token-limits.js";
import { RESUME_MARKDOWN_RESPONSE_SCHEMA, resumeMarkdownMessages } from "./prompt.js";
import { parseResumeMarkdownResponse } from "./response.js";

export async function generateResumeMarkdown({ resume, settings }) {
  const rawText = String(resume?.rawText || "").trim();
  if (!rawText) throw new Error("当前简历没有可转换的文本。");
  validateModelSettings(settings);
  const payload = await postResponses({
    label: "resume-markdown",
    settings,
    errorPrefix: "简历 Markdown 生成失败",
    body: attachJsonSchemaFormat({
      model: settings.model.trim(),
      temperature: 0,
      reasoning_effort: MODEL_REASONING_EFFORT.resumeMarkdown,
      max_tokens: MODEL_TOKEN_LIMITS.resumeMarkdown.outputTokens,
      messages: resumeMarkdownMessages(rawText)
    }, RESUME_MARKDOWN_RESPONSE_SCHEMA, "resume_markdown")
  });
  return { markdown: parseResumeMarkdownResponse(payload, rawText), usage: extractTokenUsage(payload) };
}
