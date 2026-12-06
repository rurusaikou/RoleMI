/** RoleMI -> QuickResume Web 单向导入桥接。 */
export const QUICKRESUME_ORIGIN = "https://resume.rolemi.top";
export const QUICKRESUME_URL = `${QUICKRESUME_ORIGIN}/`;

function singleLine(value, fallback) {
  const text = String(value || "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
  return (text || fallback).slice(0, 200);
}

function resumeTitle(fileName) {
  return singleLine(String(fileName || "").replace(/\.(?:pdf|docx?)$/i, ""), "基础简历");
}

/** Date#toISOString 只有 UTC；导入命名需要保留用户当地日期，因此显式附带本地偏移。 */
export function localIsoTimestamp(date = new Date()) {
  const pad = value => String(Math.abs(value)).padStart(2, "0");
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  const zone = `${sign}${pad(Math.trunc(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${zone}`;
}

export function quickResumePayload(job, resume, date = new Date()) {
  const markdown = String(resume?.markdown?.text || "").trim();
  if (!markdown) throw new Error("简历 Markdown 尚未生成，请先完成匹配分析或稍后重试。");
  return {
    jobTitle: singleLine(job?.title, "目标岗位"),
    resumeTitle: resumeTitle(resume?.source?.fileName),
    timestamp: localIsoTimestamp(date),
    markdown
  };
}

export function isQuickResumeDeepLink(value) {
  try {
    const url = new URL(value);
    return url.origin === QUICKRESUME_ORIGIN && url.pathname === "/" && Boolean(url.searchParams.get("resume"));
  } catch { return false; }
}
