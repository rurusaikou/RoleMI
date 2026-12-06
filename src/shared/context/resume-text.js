/** 用户可理解的简历内容字数：忽略解析排版产生的空白和内部列分隔符。 */
export function resumeTextLength(text) {
  return String(text || "").replace(/[\s｜]/g, "").length;
}
