/** 简历 Markdown 转换 Prompt：只改变排版，不允许改写或省略原文事实。 */
export const RESUME_MARKDOWN_RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["markdown"],
  properties: {
    markdown: {
      type: "string",
      minLength: 1,
      maxLength: 12000,
      description: "保留全部原始信息、仅增加 Markdown 结构的完整简历"
    }
  }
};

export function resumeMarkdownMessages(rawText) {
  return [{
    role: "system",
    content: `你是简历格式转换器。把用户提供的简历原文转换为适合简历编辑器使用的 Markdown。

严格要求：
- 保留全部原始信息，不得遗漏、概括、润色、纠错或改写事实。
- 不得添加原文不存在的经历、技能、时间、数据或成果。
- 只允许调整标题层级、段落、列表、粗体和空行。
- 姓名使用一级标题；主要章节使用二级标题；公司、学校或主要项目使用三级标题；子项目可使用四级标题。
- 职位与日期可使用粗体；职责、成果和技能条目使用无序列表。
- 无法判断结构的内容按原顺序保留为普通段落。
- 联系方式必须完整保留。
- 输出必须满足 JSON Schema，markdown 字段中不要使用代码围栏。`
  }, {
    role: "user",
    content: `请将以下简历原文完整转换为 Markdown：\n\n${rawText}`
  }];
}
